/**
 * Regras de negócio do CRUD de Partida (3 tabelas: Partida, Dupla e Jogador),
 * convites de partida e lista de espera (RF012 a RF016, RF023, NF007).
 */
import { STATUS, estaExcluido, paraRespostaPublica } from '../models/jogador.js';
import { STATUS_DUPLA } from '../models/dupla.js';
import {
  LADO,
  STATUS_PARTIDA,
  TIPO_PARTIDA,
  criarPartida,
  montarConfronto
} from '../models/partida.js';
import {
  STATUS_CONVITE,
  criarConvitePartida,
  estaConvitePartidaExpirado
} from '../models/convite-partida.js';
import { TIPO_NOTIFICACAO, criarNotificacao } from '../models/notificacao.js';
import {
  ErroConflito,
  ErroNaoEncontrado,
  ErroProibido,
  ErroValidacao
} from '../errors/app-error.js';

/** Mensagens exibidas ao usuário no módulo de partidas. */
export const MENSAGENS_PARTIDA = Object.freeze({
  DADOS_INCOMPLETOS: 'Preencha todos os dados da partida.',
  SEM_DUPLA_ATIVA: 'Forme uma dupla para jogar 2×2.',
  APENAS_AMIGOS: 'Só é possível convidar amigos.',
  PARTIDA_NAO_ENCONTRADA: 'Partida não encontrada.',
  APENAS_CRIADOR: 'Somente o criador pode alterar, iniciar ou excluir a partida.',
  NAO_ALTERAVEL: 'Somente partidas agendadas podem ser alteradas.',
  FINALIZADA_SO_ADMIN: 'Partidas finalizadas só podem ser excluídas pela administração.',
  JA_TEM_ADVERSARIO: 'Esta partida já tem adversário.',
  JA_ESTA_NA_PARTIDA: 'Você já está nesta partida.',
  CONVITE_NAO_ENCONTRADO: 'Convite de partida não encontrado.',
  CONVITE_EXPIRADO: 'Este convite de partida expirou.',
  CONVITE_JA_RESPONDIDO: 'Este convite de partida já foi respondido.'
});

export class PartidaService {
  /** @type {object} */
  #partidaRepository;
  /** @type {object} */
  #duplaRepository;
  /** @type {object} */
  #jogadorRepository;
  /** @type {object} */
  #conviteRepository;
  /** @type {import('./amizade-service.js').AmizadeService} */
  #amizadeService;
  /** @type {object|null} */
  #notificacaoRepository;
  /** @type {() => Date} */
  #agora;

  /**
   * @param {object} dependencias
   */
  constructor(dependencias) {
    this.#partidaRepository = dependencias.partidaRepository;
    this.#duplaRepository = dependencias.duplaRepository;
    this.#jogadorRepository = dependencias.jogadorRepository;
    this.#conviteRepository = dependencias.conviteRepository;
    this.#amizadeService = dependencias.amizadeService;
    this.#notificacaoRepository = dependencias.notificacaoRepository ?? null;
    this.#agora = dependencias.agora ?? (() => new Date());
  }

  /**
   * Cria uma partida 2x2 ou 1x1, enviando convites ou publicando na lista de espera (RF012).
   * @param {string} idCriador
   * @param {object} dados
   * @returns {Promise<object>}
   * @see RF012
   */
  async criarPartida(idCriador, dados) {
    const { tipo, idDuplaA, idDuplaB, idJogadorB, dataHoraAgendada, modoAdversario } = dados ?? {};
    const dataAgendada = this.#validarDataECamposBase(tipo, dataHoraAgendada);
    const emEspera = modoAdversario === 'espera';

    const modelo = tipo === TIPO_PARTIDA.DUPLAS
      ? await this.#prepararPartidaDuplas(idCriador, { idDuplaA, idDuplaB, emEspera, dataAgendada })
      : await this.#prepararPartidaIndividual(idCriador, { idJogadorB, emEspera, dataAgendada });

    const partidaSalva = await this.#partidaRepository.inserir(modelo.partida);
    await this.#criarConvitesIniciais(partidaSalva.id, modelo.convidados);
    return this.#enriquecerPartida(partidaSalva);
  }

  /**
   * Lista as partidas do jogador autenticado (RF013).
   * @param {string} idJogador
   * @returns {Promise<object[]>}
   * @see RF013
   */
  async listarPartidasDoJogador(idJogador) {
    const duplas = await this.#duplaRepository.listarPorJogador(idJogador);
    const partidas = await this.#partidaRepository.listarPorJogadorOuDuplas(
      idJogador,
      duplas.map((dupla) => dupla.id)
    );
    const ordenadas = partidas.sort(
      (a, b) => new Date(b.dataHoraAgendada) - new Date(a.dataHoraAgendada)
    );
    return Promise.all(ordenadas.map((partida) => this.#enriquecerPartida(partida)));
  }

  /**
   * Consulta os detalhes de uma partida específica (RF013).
   * @param {string} idPartida
   * @returns {Promise<object>}
   * @see RF013
   */
  async consultarPartida(idPartida) {
    const partida = await this.#obterPartida(idPartida);
    return this.#enriquecerPartida(partida);
  }

  /**
   * Altera data, horário ou adversário de uma partida agendada ou em espera (RF014).
   * @param {string} idJogador
   * @param {string} idPartida
   * @param {object} dados
   * @returns {Promise<object>}
   * @see RF014
   */
  async alterarPartida(idJogador, idPartida, dados) {
    const partida = await this.#obterPartida(idPartida);
    this.#garantirCriador(partida, idJogador);
    if (![STATUS_PARTIDA.AGENDADA, STATUS_PARTIDA.EM_ESPERA].includes(partida.status)) {
      throw new ErroValidacao(MENSAGENS_PARTIDA.NAO_ALTERAVEL);
    }

    const alteracoes = await this.#montarAlteracoes(idJogador, partida, dados ?? {});
    const atualizada = await this.#partidaRepository.atualizar(idPartida, alteracoes.campos);
    await this.#atualizarConvitesNaAlteracao(partida, alteracoes.novosAdversarios);
    return this.#enriquecerPartida(atualizada);
  }

  /**
   * Exclui partida agendada/em espera ou cancela partida em andamento (RF015).
   * @param {string} idJogador
   * @param {string} idPartida
   * @returns {Promise<{ cancelada: boolean }>}
   * @see RF015
   */
  async excluirPartida(idJogador, idPartida) {
    const partida = await this.#obterPartida(idPartida);
    if (partida.status === STATUS_PARTIDA.FINALIZADA) {
      throw new ErroProibido(MENSAGENS_PARTIDA.FINALIZADA_SO_ADMIN);
    }
    this.#garantirCriador(partida, idJogador);
    const enriquecida = await this.#enriquecerPartida(partida);
    const destinatarios = this.#obterParticipantesExceto(enriquecida, idJogador);

    if (partida.status === STATUS_PARTIDA.EM_ANDAMENTO) {
      await this.#partidaRepository.atualizar(idPartida, { status: STATUS_PARTIDA.CANCELADA });
      await this.#notificarVarios(
        destinatarios,
        `A partida ${enriquecida.confronto} foi cancelada pelo criador.`
      );
      return { cancelada: true };
    }

    await this.#conviteRepository.excluirPorPartida(idPartida);
    await this.#partidaRepository.excluir(idPartida);
    await this.#notificarVarios(
      destinatarios,
      `A partida ${enriquecida.confronto} foi excluída pelo criador.`
    );
    return { cancelada: false };
  }

  /**
   * Lista convites de partida pendentes recebidos pelo jogador (RF016).
   * @param {string} idJogador
   * @returns {Promise<object[]>}
   * @see RF016
   */
  async listarConvitesPendentes(idJogador) {
    const convites = await this.#conviteRepository.listarPorJogador(idJogador);
    const pendentes = [];
    for (const convite of convites) {
      if (convite.status !== STATUS_CONVITE.PENDENTE) {
        continue;
      }
      const partida = await this.#partidaRepository.buscarPorId(convite.idPartida);
      if (!partida) {
        continue;
      }
      if (estaConvitePartidaExpirado(convite, this.#agora())) {
        await this.#marcarConviteExpirado(convite, partida);
        continue;
      }
      pendentes.push({ ...convite, partida: await this.#enriquecerPartida(partida) });
    }
    return pendentes;
  }

  /**
   * Aceita ou recusa um convite de partida (RF016).
   * @param {string} idJogador
   * @param {string} idConvite
   * @param {boolean} aceitar
   * @returns {Promise<{ aceito: boolean, mensagem: string }>}
   * @see RF016
   * @see NF007
   */
  async responderConvitePartida(idJogador, idConvite, aceitar) {
    const convite = await this.#conviteRepository.buscarPorId(idConvite);
    if (!convite || convite.idJogador !== idJogador) {
      throw new ErroNaoEncontrado(MENSAGENS_PARTIDA.CONVITE_NAO_ENCONTRADO);
    }
    if (convite.status !== STATUS_CONVITE.PENDENTE) {
      throw new ErroValidacao(MENSAGENS_PARTIDA.CONVITE_JA_RESPONDIDO);
    }
    const partida = await this.#obterPartida(convite.idPartida);
    if (estaConvitePartidaExpirado(convite, this.#agora())) {
      await this.#marcarConviteExpirado(convite, partida);
      throw new ErroValidacao(MENSAGENS_PARTIDA.CONVITE_EXPIRADO);
    }

    const status = aceitar ? STATUS_CONVITE.ACEITO : STATUS_CONVITE.RECUSADO;
    await this.#conviteRepository.atualizar(idConvite, { status, dataResposta: this.#agora() });
    if (!aceitar) {
      const jogador = await this.#jogadorRepository.buscarPorId(idJogador);
      await this.#notificarVarios(
        [partida.idCriador],
        `${jogador?.apelido ?? 'Um convidado'} recusou o convite da partida.`
      );
      return { aceito: false, mensagem: 'Convite recusado.' };
    }
    return { aceito: true, mensagem: 'Convite aceito! Partida confirmada na sua agenda.' };
  }

  /**
   * Lista partidas em espera filtradas opcionalmente por tipo (RF023).
   * @param {string} [tipo]
   * @returns {Promise<object[]>}
   * @see RF023
   */
  async listarPartidasEmEspera(tipo = '') {
    const partidas = await this.#partidaRepository.listarEmEspera();
    const filtradas = tipo && [TIPO_PARTIDA.DUPLAS, TIPO_PARTIDA.INDIVIDUAL].includes(tipo)
      ? partidas.filter((partida) => partida.tipo === tipo)
      : partidas;
    return Promise.all(filtradas.map((partida) => this.#enriquecerPartida(partida)));
  }

  /**
   * Preenche a vaga adversária de uma partida em espera sem exigir amizade (RF023).
   * @param {string} idJogador
   * @param {string} idPartida
   * @param {{ idDupla?: string }} [dados]
   * @returns {Promise<object>}
   * @see RF023
   */
  async entrarEmPartidaEmEspera(idJogador, idPartida, dados = {}) {
    const partida = await this.#obterPartida(idPartida);
    if (partida.status !== STATUS_PARTIDA.EM_ESPERA) {
      throw new ErroConflito(MENSAGENS_PARTIDA.JA_TEM_ADVERSARIO);
    }
    if (partida.tipo === TIPO_PARTIDA.DUPLAS) {
      return this.#entrarEmEsperaDuplas(idJogador, partida, dados.idDupla);
    }
    if (partida.idJogadorA === idJogador) {
      throw new ErroValidacao(MENSAGENS_PARTIDA.JA_ESTA_NA_PARTIDA);
    }
    const atualizada = await this.#partidaRepository.atualizar(partida.id, {
      idJogadorB: idJogador,
      status: STATUS_PARTIDA.AGENDADA
    });
    await this.#notificarVarios([partida.idCriador], 'Um adversário entrou na sua partida!');
    return this.#enriquecerPartida(atualizada);
  }

  /** @param {string} idJogador @param {object} partida @param {string|undefined} idDupla */
  async #entrarEmEsperaDuplas(idJogador, partida, idDupla) {
    const duplaA = await this.#duplaRepository.buscarPorId(partida.idDuplaA);
    if (duplaA && (duplaA.idJogador1 === idJogador || duplaA.idJogador2 === idJogador)) {
      throw new ErroValidacao(MENSAGENS_PARTIDA.JA_ESTA_NA_PARTIDA);
    }
    const duplaB = await this.#validarDuplaDoJogador(idJogador, idDupla);
    await this.#garantirJogadoresDistintos(
      [duplaA.idJogador1, duplaA.idJogador2],
      [duplaB.idJogador1, duplaB.idJogador2]
    );
    const atualizada = await this.#partidaRepository.atualizar(partida.id, {
      idDuplaB: duplaB.id,
      status: STATUS_PARTIDA.AGENDADA
    });
    const idParceiro = duplaB.idJogador1 === idJogador ? duplaB.idJogador2 : duplaB.idJogador1;
    await this.#criarConvitesIniciais(partida.id, [idParceiro]);
    await this.#notificarVarios([partida.idCriador], `A dupla "${duplaB.nome}" entrou na partida!`);
    return this.#enriquecerPartida(atualizada);
  }

  /** @param {string} tipo @param {string|Date} dataHoraAgendada */
  #validarDataECamposBase(tipo, dataHoraAgendada) {
    if (![TIPO_PARTIDA.DUPLAS, TIPO_PARTIDA.INDIVIDUAL].includes(tipo) || !dataHoraAgendada) {
      throw new ErroValidacao(MENSAGENS_PARTIDA.DADOS_INCOMPLETOS);
    }
    const data = new Date(dataHoraAgendada);
    if (Number.isNaN(data.getTime())) {
      throw new ErroValidacao(MENSAGENS_PARTIDA.DADOS_INCOMPLETOS);
    }
    return data;
  }

  /** @param {string} idCriador @param {object} dados */
  async #prepararPartidaDuplas(idCriador, { idDuplaA, idDuplaB, emEspera, dataAgendada }) {
    const duplaA = await this.#validarDuplaDoJogador(idCriador, idDuplaA);
    const idParceiro = duplaA.idJogador1 === idCriador ? duplaA.idJogador2 : duplaA.idJogador1;
    if (emEspera) {
      const partida = criarPartida({
        tipo: TIPO_PARTIDA.DUPLAS,
        idCriador,
        idDuplaA: duplaA.id,
        dataHoraAgendada: dataAgendada,
        status: STATUS_PARTIDA.EM_ESPERA
      });
      return { partida, convidados: [idParceiro] };
    }
    if (!idDuplaB) {
      throw new ErroValidacao(MENSAGENS_PARTIDA.DADOS_INCOMPLETOS);
    }
    const duplaB = await this.#validarDuplaAtiva(idDuplaB);
    await this.#garantirJogadoresDistintos(
      [duplaA.idJogador1, duplaA.idJogador2],
      [duplaB.idJogador1, duplaB.idJogador2]
    );
    await this.#garantirTodosAmigos(idCriador, [idParceiro, duplaB.idJogador1, duplaB.idJogador2]);
    const partida = criarPartida({
      tipo: TIPO_PARTIDA.DUPLAS,
      idCriador,
      idDuplaA: duplaA.id,
      idDuplaB: duplaB.id,
      dataHoraAgendada: dataAgendada,
      status: STATUS_PARTIDA.AGENDADA
    });
    return { partida, convidados: [idParceiro, duplaB.idJogador1, duplaB.idJogador2] };
  }

  /** @param {string} idCriador @param {object} dados */
  async #prepararPartidaIndividual(idCriador, { idJogadorB, emEspera, dataAgendada }) {
    if (emEspera) {
      const partida = criarPartida({
        tipo: TIPO_PARTIDA.INDIVIDUAL,
        idCriador,
        idJogadorA: idCriador,
        dataHoraAgendada: dataAgendada,
        status: STATUS_PARTIDA.EM_ESPERA
      });
      return { partida, convidados: [] };
    }
    if (!idJogadorB) {
      throw new ErroValidacao(MENSAGENS_PARTIDA.DADOS_INCOMPLETOS);
    }
    await this.#garantirJogadoresDistintos([idCriador], [idJogadorB]);
    await this.#validarJogadorAtivo(idJogadorB);
    await this.#garantirTodosAmigos(idCriador, [idJogadorB]);
    const partida = criarPartida({
      tipo: TIPO_PARTIDA.INDIVIDUAL,
      idCriador,
      idJogadorA: idCriador,
      idJogadorB,
      dataHoraAgendada: dataAgendada,
      status: STATUS_PARTIDA.AGENDADA
    });
    return { partida, convidados: [idJogadorB] };
  }

  /** @param {string} idCriador @param {object} partida @param {object} dados */
  async #montarAlteracoes(idCriador, partida, dados) {
    const campos = {};
    if (dados.dataHoraAgendada !== undefined) {
      campos.dataHoraAgendada = this.#validarDataECamposBase(partida.tipo, dados.dataHoraAgendada);
    }
    let novosAdversarios = null;
    if (partida.tipo === TIPO_PARTIDA.DUPLAS && dados.idDuplaB) {
      const duplaA = await this.#duplaRepository.buscarPorId(partida.idDuplaA);
      const duplaB = await this.#validarDuplaAtiva(dados.idDuplaB);
      await this.#garantirJogadoresDistintos(
        [duplaA.idJogador1, duplaA.idJogador2],
        [duplaB.idJogador1, duplaB.idJogador2]
      );
      await this.#garantirTodosAmigos(idCriador, [duplaB.idJogador1, duplaB.idJogador2]);
      campos.idDuplaB = duplaB.id;
      campos.status = STATUS_PARTIDA.AGENDADA;
      novosAdversarios = [duplaB.idJogador1, duplaB.idJogador2];
    } else if (partida.tipo === TIPO_PARTIDA.INDIVIDUAL && dados.idJogadorB) {
      await this.#garantirJogadoresDistintos([partida.idJogadorA], [dados.idJogadorB]);
      await this.#validarJogadorAtivo(dados.idJogadorB);
      await this.#garantirTodosAmigos(idCriador, [dados.idJogadorB]);
      campos.idJogadorB = dados.idJogadorB;
      campos.status = STATUS_PARTIDA.AGENDADA;
      novosAdversarios = [dados.idJogadorB];
    }
    if (Object.keys(campos).length === 0) {
      throw new ErroValidacao(MENSAGENS_PARTIDA.DADOS_INCOMPLETOS);
    }
    return { campos, novosAdversarios };
  }

  /** @param {object} partida @param {string[]|null} novosAdversarios */
  async #atualizarConvitesNaAlteracao(partida, novosAdversarios) {
    if (!novosAdversarios) {
      return;
    }
    const antigos = await this.#obterIdsAdversarios(partida);
    const retirados = antigos.filter((id) => !novosAdversarios.includes(id));
    if (retirados.length > 0) {
      await this.#conviteRepository.excluirPorPartidaEJogadores(partida.id, retirados);
    }
    const existentes = await this.#conviteRepository.listarPorPartida(partida.id);
    const jaConvidados = new Set(existentes.map((item) => item.idJogador));
    const incluir = novosAdversarios.filter((id) => !jaConvidados.has(id));
    await this.#criarConvitesIniciais(partida.id, incluir);
  }

  /** @param {string} idJogador @param {string|undefined} idDupla */
  async #validarDuplaDoJogador(idJogador, idDupla) {
    if (!idDupla) {
      throw new ErroValidacao(MENSAGENS_PARTIDA.SEM_DUPLA_ATIVA);
    }
    const dupla = await this.#validarDuplaAtiva(idDupla);
    if (dupla.idJogador1 !== idJogador && dupla.idJogador2 !== idJogador) {
      throw new ErroProibido(MENSAGENS_PARTIDA.SEM_DUPLA_ATIVA);
    }
    return dupla;
  }

  /** @param {string} idDupla */
  async #validarDuplaAtiva(idDupla) {
    const dupla = await this.#duplaRepository.buscarPorId(idDupla);
    if (!dupla || dupla.status !== STATUS_DUPLA.ATIVA) {
      throw new ErroValidacao(MENSAGENS_PARTIDA.SEM_DUPLA_ATIVA);
    }
    return dupla;
  }

  /** @param {string} idJogador */
  async #validarJogadorAtivo(idJogador) {
    const jogador = await this.#jogadorRepository.buscarPorId(idJogador);
    if (!jogador || estaExcluido(jogador) || jogador.status === STATUS.BANIDO) {
      throw new ErroNaoEncontrado('Jogador não encontrado.');
    }
  }

  /** @param {string[]} ladoA @param {string[]} ladoB */
  async #garantirJogadoresDistintos(ladoA, ladoB) {
    const repetido = ladoB.find((id) => ladoA.includes(id));
    if (!repetido) {
      return;
    }
    const jogador = await this.#jogadorRepository.buscarPorId(repetido);
    throw new ErroValidacao(
      `O jogador ${jogador?.apelido ?? ''} está nos dois lados.`.replace('  ', ' ')
    );
  }

  /** @param {string} idCriador @param {string[]} convidados */
  async #garantirTodosAmigos(idCriador, convidados) {
    for (const id of convidados) {
      if (!(await this.#amizadeService.saoAmigos(idCriador, id))) {
        throw new ErroProibido(MENSAGENS_PARTIDA.APENAS_AMIGOS);
      }
    }
  }

  /** @param {string} idPartida @param {string[]} idsJogadores */
  async #criarConvitesIniciais(idPartida, idsJogadores) {
    const agora = this.#agora();
    const convites = idsJogadores.map((idJogador) =>
      criarConvitePartida({ idPartida, idJogador, agora })
    );
    await this.#conviteRepository.inserirVarios(convites);
  }

  /** @param {string} idPartida */
  async #obterPartida(idPartida) {
    const partida = await this.#partidaRepository.buscarPorId(idPartida);
    if (!partida) {
      throw new ErroNaoEncontrado(MENSAGENS_PARTIDA.PARTIDA_NAO_ENCONTRADA);
    }
    return partida;
  }

  /** @param {object} partida @param {string} idJogador */
  #garantirCriador(partida, idJogador) {
    if (partida.idCriador !== idJogador) {
      throw new ErroProibido(MENSAGENS_PARTIDA.APENAS_CRIADOR);
    }
  }

  /** @param {object} convite @param {object} partida */
  async #marcarConviteExpirado(convite, partida) {
    await this.#conviteRepository.atualizar(convite.id, {
      status: STATUS_CONVITE.EXPIRADO,
      dataResposta: this.#agora()
    });
    const jogador = await this.#jogadorRepository.buscarPorId(convite.idJogador);
    await this.#notificarVarios(
      [partida.idCriador],
      `O convite de ${jogador?.apelido ?? 'um jogador'} para a partida expirou.`
    );
  }

  /** @param {object} partida */
  async #obterIdsAdversarios(partida) {
    if (partida.tipo === TIPO_PARTIDA.INDIVIDUAL) {
      return partida.idJogadorB ? [partida.idJogadorB] : [];
    }
    if (!partida.idDuplaB) {
      return [];
    }
    const duplaB = await this.#duplaRepository.buscarPorId(partida.idDuplaB);
    return duplaB ? [duplaB.idJogador1, duplaB.idJogador2] : [];
  }

  /** @param {object} partidaEnriquecida @param {string} idIgnorado */
  #obterParticipantesExceto(partidaEnriquecida, idIgnorado) {
    const ids = new Set();
    for (const chave of ['jogadorA', 'jogadorB']) {
      if (partidaEnriquecida[chave]?.id) {
        ids.add(partidaEnriquecida[chave].id);
      }
    }
    for (const chave of ['duplaA', 'duplaB']) {
      const dupla = partidaEnriquecida[chave];
      if (dupla) {
        ids.add(dupla.idJogador1);
        ids.add(dupla.idJogador2);
      }
    }
    ids.delete(idIgnorado);
    return [...ids];
  }

  /** @param {string[]} idsJogadores @param {string} mensagem */
  async #notificarVarios(idsJogadores, mensagem) {
    if (!this.#notificacaoRepository) {
      return;
    }
    for (const idJogador of idsJogadores) {
      await this.#notificacaoRepository.inserir(
        criarNotificacao({
          idJogador,
          tipo: TIPO_NOTIFICACAO.PARTIDA,
          mensagem,
          agora: this.#agora()
        })
      );
    }
  }

  /** @param {object} partida */
  async #enriquecerPartida(partida) {
    const [mapaDuplas, mapaJogadores, convites] = await Promise.all([
      this.#carregarDuplasDaPartida(partida),
      this.#carregarJogadoresDaPartida(partida),
      this.#sincronizarConvites(partida)
    ]);
    return {
      ...partida,
      confronto: montarConfronto(partida, mapaDuplas, mapaJogadores),
      duplaA: partida.idDuplaA ? mapaDuplas.get(partida.idDuplaA) ?? null : null,
      duplaB: partida.idDuplaB ? mapaDuplas.get(partida.idDuplaB) ?? null : null,
      jogadorA: partida.idJogadorA ? mapaJogadores.get(partida.idJogadorA) ?? null : null,
      jogadorB: partida.idJogadorB ? mapaJogadores.get(partida.idJogadorB) ?? null : null,
      convites
    };
  }

  /** @param {object} partida */
  async #carregarDuplasDaPartida(partida) {
    const mapa = new Map();
    for (const id of [partida.idDuplaA, partida.idDuplaB].filter(Boolean)) {
      const dupla = await this.#duplaRepository.buscarPorId(id);
      if (dupla) {
        mapa.set(dupla.id, dupla);
      }
    }
    return mapa;
  }

  /** @param {object} partida */
  async #carregarJogadoresDaPartida(partida) {
    const ids = new Set(
      [partida.idCriador, partida.idJogadorA, partida.idJogadorB].filter(Boolean)
    );
    for (const idDupla of [partida.idDuplaA, partida.idDuplaB].filter(Boolean)) {
      const dupla = await this.#duplaRepository.buscarPorId(idDupla);
      if (dupla) {
        ids.add(dupla.idJogador1);
        ids.add(dupla.idJogador2);
      }
    }
    const mapa = new Map();
    for (const id of ids) {
      const jogador = await this.#jogadorRepository.buscarPorId(id);
      mapa.set(
        id,
        jogador && !estaExcluido(jogador)
          ? paraRespostaPublica(jogador)
          : { id, nome: 'Jogador excluído', apelido: '@excluido' }
      );
    }
    return mapa;
  }

  /** @param {object} partida */
  async #sincronizarConvites(partida) {
    const convites = await this.#conviteRepository.listarPorPartida(partida.id);
    const resultado = [];
    for (const convite of convites) {
      if (estaConvitePartidaExpirado(convite, this.#agora())) {
        await this.#marcarConviteExpirado(convite, partida);
        resultado.push({ ...convite, status: STATUS_CONVITE.EXPIRADO });
      } else {
        resultado.push(convite);
      }
    }
    return resultado;
  }
}
