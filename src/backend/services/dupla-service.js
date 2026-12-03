/**
 * Regras de negócio da Dupla (RF009 a RF011, NF007).
 */
import { paraRespostaPublica, estaExcluido } from '../models/jogador.js';
import {
  LIMITE_NOME_DUPLA,
  STATUS_DUPLA,
  criarDupla,
  estaConviteDuplaExpirado
} from '../models/dupla.js';
import { TIPO_NOTIFICACAO, criarNotificacao } from '../models/notificacao.js';
import {
  ErroConflito,
  ErroNaoEncontrado,
  ErroProibido,
  ErroValidacao
} from '../errors/app-error.js';

/** Mensagens exibidas ao usuário no módulo de duplas. */
export const MENSAGENS_DUPLA = Object.freeze({
  DADOS_INCOMPLETOS: 'Escolha o parceiro e o nome da dupla.',
  NOME_LONGO: `O nome da dupla pode ter no máximo ${LIMITE_NOME_DUPLA} caracteres.`,
  APENAS_AMIGOS: 'Só é possível formar dupla com amigos.',
  DUPLA_EXISTENTE: 'Vocês já formam uma dupla.',
  CONVITE_NAO_ENCONTRADO: 'Convite de dupla não encontrado.',
  APENAS_PARCEIRO: 'Apenas o parceiro convidado pode responder.',
  CONVITE_JA_RESPONDIDO: 'Este convite de dupla já foi respondido.',
  CONVITE_EXPIRADO: 'Este convite de dupla expirou.',
  DUPLA_NAO_ENCONTRADA: 'Dupla não encontrada.'
});

export class DuplaService {
  /** @type {object} */
  #duplaRepository;
  /** @type {object} */
  #jogadorRepository;
  /** @type {import('./amizade-service.js').AmizadeService} */
  #amizadeService;
  /** @type {object|null} */
  #notificacaoRepository;
  /** @type {() => Date} */
  #agora;

  /**
   * @param {{
   *   duplaRepository: object,
   *   jogadorRepository: object,
   *   amizadeService: import('./amizade-service.js').AmizadeService,
   *   notificacaoRepository?: object,
   *   agora?: () => Date
   * }} dependencias
   */
  constructor(dependencias) {
    this.#duplaRepository = dependencias.duplaRepository;
    this.#jogadorRepository = dependencias.jogadorRepository;
    this.#amizadeService = dependencias.amizadeService;
    this.#notificacaoRepository = dependencias.notificacaoRepository ?? null;
    this.#agora = dependencias.agora ?? (() => new Date());
  }

  /**
   * Cria uma dupla pendente e envia convite ao amigo parceiro (RF009).
   * @param {string} idJogador1
   * @param {{ idParceiro?: string, nome?: string }} dados
   * @returns {Promise<object>}
   * @see RF009
   */
  async formarDupla(idJogador1, dados) {
    const { idParceiro, nome } = dados ?? {};
    const nomeLimpo = typeof nome === 'string' ? nome.trim() : '';
    if (!idParceiro || !nomeLimpo) {
      throw new ErroValidacao(MENSAGENS_DUPLA.DADOS_INCOMPLETOS);
    }
    if (nomeLimpo.length > LIMITE_NOME_DUPLA) {
      throw new ErroValidacao(MENSAGENS_DUPLA.NOME_LONGO);
    }
    if (!(await this.#amizadeService.saoAmigos(idJogador1, idParceiro))) {
      throw new ErroProibido(MENSAGENS_DUPLA.APENAS_AMIGOS);
    }
    await this.#garantirDuplaInexistente(idJogador1, idParceiro);
    const dupla = criarDupla({
      nome: nomeLimpo,
      idJogador1,
      idJogador2: idParceiro,
      agora: this.#agora()
    });
    const salva = await this.#duplaRepository.inserir(dupla);
    return this.#enriquecerDupla(salva);
  }

  /**
   * Responde ao convite de dupla: ativa no aceite, descarta na recusa ou expiração (RF010).
   * @param {string} idJogador
   * @param {string} idDupla
   * @param {boolean} aceitar
   * @returns {Promise<{ aceita: boolean, mensagem: string, dupla?: object }>}
   * @see RF010
   * @see NF007
   */
  async responderConvite(idJogador, idDupla, aceitar) {
    const dupla = await this.#duplaRepository.buscarPorId(idDupla);
    if (!dupla) {
      throw new ErroNaoEncontrado(MENSAGENS_DUPLA.CONVITE_NAO_ENCONTRADO);
    }
    if (dupla.idJogador2 !== idJogador) {
      throw new ErroProibido(MENSAGENS_DUPLA.APENAS_PARCEIRO);
    }
    if (dupla.status !== STATUS_DUPLA.PENDENTE) {
      throw new ErroValidacao(MENSAGENS_DUPLA.CONVITE_JA_RESPONDIDO);
    }
    if (estaConviteDuplaExpirado(dupla, this.#agora())) {
      await this.#expirarConvite(dupla);
      throw new ErroValidacao(MENSAGENS_DUPLA.CONVITE_EXPIRADO);
    }
    return aceitar ? this.#aceitarConvite(dupla) : this.#recusarConvite(dupla);
  }

  /**
   * Lista duplas ativas, pendentes enviadas e convites recebidos do jogador (RF011).
   * @param {string} idJogador
   * @returns {Promise<{
   *   ativas: object[], pendentesEnviadas: object[], convitesRecebidos: object[]
   * }>}
   * @see RF011
   */
  async listarDuplasDoJogador(idJogador) {
    const duplas = await this.#duplaRepository.listarPorJogador(idJogador);
    const ativas = [];
    const pendentesEnviadas = [];
    const convitesRecebidos = [];

    for (const dupla of duplas) {
      if (estaConviteDuplaExpirado(dupla, this.#agora())) {
        await this.#expirarConvite(dupla);
        continue;
      }
      const detalhada = await this.#enriquecerDupla(dupla);
      if (dupla.status === STATUS_DUPLA.ATIVA) {
        ativas.push(detalhada);
      } else if (dupla.idJogador1 === idJogador) {
        pendentesEnviadas.push(detalhada);
      } else {
        convitesRecebidos.push(detalhada);
      }
    }

    return { ativas, pendentesEnviadas, convitesRecebidos };
  }

  /**
   * Consulta os detalhes de uma dupla específica (RF011).
   * @param {string} idDupla
   * @returns {Promise<object>}
   * @see RF011
   */
  async consultarDupla(idDupla) {
    const dupla = await this.#duplaRepository.buscarPorId(idDupla);
    if (!dupla) {
      throw new ErroNaoEncontrado(MENSAGENS_DUPLA.DUPLA_NAO_ENCONTRADA);
    }
    if (estaConviteDuplaExpirado(dupla, this.#agora())) {
      await this.#expirarConvite(dupla);
      throw new ErroNaoEncontrado(MENSAGENS_DUPLA.DUPLA_NAO_ENCONTRADA);
    }
    return this.#enriquecerDupla(dupla);
  }

  /**
   * Lista duplas ativas formadas com amigos do jogador (usado ao criar partida 2x2).
   * @param {string} idJogador
   * @returns {Promise<object[]>}
   */
  async listarDuplasDosAmigos(idJogador) {
    const idsAmigos = new Set(await this.#amizadeService.listarIdsAmigos(idJogador));
    const todas = await this.#duplaRepository.listarTodas();
    const resultado = [];
    for (const dupla of todas) {
      if (dupla.status !== STATUS_DUPLA.ATIVA) {
        continue;
      }
      if (dupla.idJogador1 === idJogador || dupla.idJogador2 === idJogador) {
        continue;
      }
      if (idsAmigos.has(dupla.idJogador1) || idsAmigos.has(dupla.idJogador2)) {
        resultado.push(await this.#enriquecerDupla(dupla));
      }
    }
    return resultado;
  }

  /**
   * Verifica se já existe dupla ativa ou não expirada para o par (RF009.2).
   * @param {string} idJogador1
   * @param {string} idParceiro
   */
  async #garantirDuplaInexistente(idJogador1, idParceiro) {
    const existente = await this.#duplaRepository.buscarPorPar(idJogador1, idParceiro);
    if (!existente) {
      return;
    }
    if (estaConviteDuplaExpirado(existente, this.#agora())) {
      await this.#expirarConvite(existente);
      return;
    }
    throw new ErroConflito(MENSAGENS_DUPLA.DUPLA_EXISTENTE);
  }

  /** @param {object} dupla */
  async #aceitarConvite(dupla) {
    const ativa = await this.#duplaRepository.atualizar(dupla.id, { status: STATUS_DUPLA.ATIVA });
    await this.#notificar(
      dupla.idJogador1,
      `Seu convite para a dupla "${dupla.nome}" foi aceito!`
    );
    return {
      aceita: true,
      mensagem: 'Dupla formada!',
      dupla: await this.#enriquecerDupla(ativa)
    };
  }

  /** @param {object} dupla */
  async #recusarConvite(dupla) {
    await this.#duplaRepository.excluir(dupla.id);
    await this.#notificar(
      dupla.idJogador1,
      `O convite para a dupla "${dupla.nome}" foi recusado.`
    );
    return { aceita: false, mensagem: 'Convite de dupla recusado.' };
  }

  /** @param {object} dupla */
  async #expirarConvite(dupla) {
    await this.#duplaRepository.excluir(dupla.id);
    await this.#notificar(
      dupla.idJogador1,
      `O convite para a dupla "${dupla.nome}" expirou sem resposta.`
    );
  }

  /**
   * @param {string} idJogador
   * @param {string} mensagem
   */
  async #notificar(idJogador, mensagem) {
    if (!this.#notificacaoRepository) {
      return;
    }
    await this.#notificacaoRepository.inserir(
      criarNotificacao({
        idJogador,
        tipo: TIPO_NOTIFICACAO.DUPLA,
        mensagem,
        agora: this.#agora()
      })
    );
  }

  /** @param {object} dupla */
  async #enriquecerDupla(dupla) {
    const [jogador1, jogador2] = await Promise.all([
      this.#obterResumoJogador(dupla.idJogador1),
      this.#obterResumoJogador(dupla.idJogador2)
    ]);
    return { ...dupla, jogador1, jogador2 };
  }

  /** @param {string} idJogador */
  async #obterResumoJogador(idJogador) {
    const jogador = await this.#jogadorRepository.buscarPorId(idJogador);
    if (!jogador || estaExcluido(jogador)) {
      return { id: idJogador, nome: 'Jogador excluído', apelido: '@excluido' };
    }
    return paraRespostaPublica(jogador);
  }
}
