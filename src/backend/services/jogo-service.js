/**
 * Regras de negócio da condução da partida: iniciar, registrar pontos,
 * desfazer lançamento e finalizar (RF017 a RF019).
 */
import { LADO, LIMITE_PONTOS, STATUS_PARTIDA } from '../models/partida.js';
import { STATUS_CONVITE, estaConvitePartidaExpirado } from '../models/convite-partida.js';
import { VALORES_DE_MAO, criarLancamento } from '../models/lancamento.js';
import { TIPO_NOTIFICACAO, criarNotificacao } from '../models/notificacao.js';
import {
  ErroNaoEncontrado,
  ErroProibido,
  ErroValidacao
} from '../errors/app-error.js';

/** Mensagens exibidas ao usuário durante a partida. */
export const MENSAGENS_JOGO = Object.freeze({
  AGUARDANDO_ADVERSARIO: 'Aguardando adversário na lista de espera.',
  PARTIDA_JA_INICIADA: 'Esta partida não está aguardando início.',
  PARTIDA_NAO_INICIADA: 'A partida não está em andamento.',
  APENAS_CRIADOR: 'Somente o criador pode iniciar a partida e registrar pontos.',
  VALOR_MAO_INVALIDO: 'O valor da mão deve ser 1, 3, 6, 9 ou 12 pontos.',
  LADO_INVALIDO: 'Informe o lado vencedor da mão (A ou B).',
  SEM_LANCAMENTO_DESFAZER: 'Nenhum lançamento para desfazer.',
  NAO_ATINGIU_LIMITE: 'Nenhum lado somou 12 pontos ainda.'
});

export class JogoService {
  /** @type {object} */
  #partidaRepository;
  /** @type {object} */
  #conviteRepository;
  /** @type {object} */
  #lancamentoRepository;
  /** @type {object} */
  #jogadorRepository;
  /** @type {import('./partida-service.js').PartidaService} */
  #partidaService;
  /** @type {object|null} */
  #notificacaoRepository;
  /** @type {() => Date} */
  #agora;

  /** @param {object} dependencias */
  constructor(dependencias) {
    this.#partidaRepository = dependencias.partidaRepository;
    this.#conviteRepository = dependencias.conviteRepository;
    this.#lancamentoRepository = dependencias.lancamentoRepository;
    this.#jogadorRepository = dependencias.jogadorRepository;
    this.#partidaService = dependencias.partidaService;
    this.#notificacaoRepository = dependencias.notificacaoRepository ?? null;
    this.#agora = dependencias.agora ?? (() => new Date());
  }

  /**
   * Inicia uma partida agendada após todos os convites aceitos (RF017).
   * @param {string} idJogador
   * @param {string} idPartida
   * @returns {Promise<object>}
   * @see RF017
   */
  async iniciarPartida(idJogador, idPartida) {
    const partida = await this.#obterPartida(idPartida);
    this.#garantirCriador(partida, idJogador);
    if (partida.status === STATUS_PARTIDA.EM_ESPERA) {
      throw new ErroValidacao(MENSAGENS_JOGO.AGUARDANDO_ADVERSARIO);
    }
    if (partida.status !== STATUS_PARTIDA.AGENDADA) {
      throw new ErroValidacao(MENSAGENS_JOGO.PARTIDA_JA_INICIADA);
    }
    await this.#garantirConvitesAceitos(partida);
    await this.#partidaRepository.atualizar(idPartida, {
      status: STATUS_PARTIDA.EM_ANDAMENTO,
      dataHoraInicio: this.#agora()
    });
    return this.consultarPlacar(idPartida);
  }

  /**
   * Registra os pontos de uma mão (1, 3, 6, 9 ou 12) limitando o placar a 12 (RF018).
   * @param {string} idJogador
   * @param {string} idPartida
   * @param {{ lado?: string, valor?: number }} dados
   * @returns {Promise<object>}
   * @see RF018
   */
  async registrarPontos(idJogador, idPartida, dados) {
    const partida = await this.#obterPartida(idPartida);
    this.#garantirCriador(partida, idJogador);
    this.#garantirEmAndamento(partida);
    const { lado, valor } = this.#validarMao(dados);

    const atuais = await this.#lancamentoRepository.listarPorPartida(idPartida);
    const lancamento = criarLancamento({
      idPartida,
      lado,
      valor,
      ordem: atuais.length + 1,
      agora: this.#agora()
    });
    await this.#lancamentoRepository.inserir(lancamento);

    const pontosA = lado === LADO.A
      ? Math.min(LIMITE_PONTOS, partida.pontosA + valor)
      : partida.pontosA;
    const pontosB = lado === LADO.B
      ? Math.min(LIMITE_PONTOS, partida.pontosB + valor)
      : partida.pontosB;
    await this.#partidaRepository.atualizar(idPartida, { pontosA, pontosB });
    return this.consultarPlacar(idPartida);
  }

  /**
   * Desfaz o último lançamento e recalcula o placar (RF018 FA3, RF019 FA1).
   * @param {string} idJogador
   * @param {string} idPartida
   * @returns {Promise<object>}
   * @see RF018
   * @see RF019
   */
  async desfazerUltimoLancamento(idJogador, idPartida) {
    const partida = await this.#obterPartida(idPartida);
    this.#garantirCriador(partida, idJogador);
    this.#garantirEmAndamento(partida);

    const lancamentos = await this.#lancamentoRepository.listarPorPartida(idPartida);
    if (lancamentos.length === 0) {
      throw new ErroValidacao(MENSAGENS_JOGO.SEM_LANCAMENTO_DESFAZER);
    }
    const ultimo = lancamentos.at(-1);
    await this.#lancamentoRepository.excluir(ultimo.id);
    const placar = this.#recalcularPlacar(lancamentos.slice(0, -1));
    await this.#partidaRepository.atualizar(idPartida, placar);
    return this.consultarPlacar(idPartida);
  }

  /**
   * Finaliza a partida quando um dos lados somou 12 pontos (RF019).
   * @param {string} idJogador
   * @param {string} idPartida
   * @returns {Promise<object>}
   * @see RF019
   */
  async finalizarPartida(idJogador, idPartida) {
    const partida = await this.#obterPartida(idPartida);
    this.#garantirCriador(partida, idJogador);
    this.#garantirEmAndamento(partida);
    if (partida.pontosA < LIMITE_PONTOS && partida.pontosB < LIMITE_PONTOS) {
      throw new ErroValidacao(MENSAGENS_JOGO.NAO_ATINGIU_LIMITE);
    }

    const ladoVencedor = partida.pontosA >= LIMITE_PONTOS ? LADO.A : LADO.B;
    await this.#partidaRepository.atualizar(idPartida, {
      status: STATUS_PARTIDA.FINALIZADA,
      ladoVencedor,
      dataHoraFim: this.#agora()
    });
    const resultado = await this.consultarPlacar(idPartida);
    await this.#notificarResultado(resultado, idJogador);
    return resultado;
  }

  /**
   * Consulta o placar completo e histórico de lançamentos da partida (RF013, RF018).
   * @param {string} idPartida
   * @returns {Promise<object>}
   * @see RF018
   */
  async consultarPlacar(idPartida) {
    const [partida, lancamentos] = await Promise.all([
      this.#partidaService.consultarPartida(idPartida),
      this.#lancamentoRepository.listarPorPartida(idPartida)
    ]);
    const duracaoMinutos = partida.dataHoraInicio && partida.dataHoraFim
      ? Math.max(
          1,
          Math.round((new Date(partida.dataHoraFim) - new Date(partida.dataHoraInicio)) / 60000)
        )
      : null;
    return {
      ...partida,
      lancamentos,
      atingiuLimite: partida.pontosA >= LIMITE_PONTOS || partida.pontosB >= LIMITE_PONTOS,
      duracaoMinutos
    };
  }

  /** @param {string} idPartida */
  async #obterPartida(idPartida) {
    const partida = await this.#partidaRepository.buscarPorId(idPartida);
    if (!partida) {
      throw new ErroNaoEncontrado('Partida não encontrada.');
    }
    return partida;
  }

  /** @param {object} partida @param {string} idJogador */
  #garantirCriador(partida, idJogador) {
    if (partida.idCriador !== idJogador) {
      throw new ErroProibido(MENSAGENS_JOGO.APENAS_CRIADOR);
    }
  }

  /** @param {object} partida */
  #garantirEmAndamento(partida) {
    if (partida.status !== STATUS_PARTIDA.EM_ANDAMENTO) {
      throw new ErroValidacao(MENSAGENS_JOGO.PARTIDA_NAO_INICIADA);
    }
  }

  /** @param {{ lado?: string, valor?: number }} dados */
  #validarMao(dados) {
    const { lado, valor } = dados ?? {};
    if (![LADO.A, LADO.B].includes(lado)) {
      throw new ErroValidacao(MENSAGENS_JOGO.LADO_INVALIDO);
    }
    const numero = Number(valor);
    if (!VALORES_DE_MAO.includes(numero)) {
      throw new ErroValidacao(MENSAGENS_JOGO.VALOR_MAO_INVALIDO);
    }
    return { lado, valor: numero };
  }

  /** @param {object} partida */
  async #garantirConvitesAceitos(partida) {
    const convites = await this.#conviteRepository.listarPorPartida(partida.id);
    const pendentes = [];
    for (const convite of convites) {
      if (estaConvitePartidaExpirado(convite, this.#agora())) {
        await this.#conviteRepository.atualizar(convite.id, { status: STATUS_CONVITE.EXPIRADO });
        pendentes.push(convite.idJogador);
      } else if (convite.status !== STATUS_CONVITE.ACEITO) {
        pendentes.push(convite.idJogador);
      }
    }
    if (pendentes.length === 0) {
      return;
    }
    const jogadores = await Promise.all(
      pendentes.map((id) => this.#jogadorRepository.buscarPorId(id))
    );
    const apelidos = jogadores.map((item) => item?.apelido ?? '@jogador').join(', ');
    throw new ErroValidacao(`Aguardando a resposta de ${apelidos}.`);
  }

  /** @param {object[]} lancamentos */
  #recalcularPlacar(lancamentos) {
    let pontosA = 0;
    let pontosB = 0;
    for (const item of lancamentos) {
      if (item.lado === LADO.A) {
        pontosA = Math.min(LIMITE_PONTOS, pontosA + item.valor);
      } else {
        pontosB = Math.min(LIMITE_PONTOS, pontosB + item.valor);
      }
    }
    return { pontosA, pontosB };
  }

  /** @param {object} resultado @param {string} idCriador */
  async #notificarResultado(resultado, idCriador) {
    if (!this.#notificacaoRepository) {
      return;
    }
    const ids = new Set();
    for (const chave of ['jogadorA', 'jogadorB']) {
      if (resultado[chave]?.id) {
        ids.add(resultado[chave].id);
      }
    }
    for (const chave of ['duplaA', 'duplaB']) {
      const dupla = resultado[chave];
      if (dupla) {
        ids.add(dupla.idJogador1);
        ids.add(dupla.idJogador2);
      }
    }
    ids.delete(idCriador);
    for (const idJogador of ids) {
      await this.#notificacaoRepository.inserir(
        criarNotificacao({
          idJogador,
          tipo: TIPO_NOTIFICACAO.PARTIDA,
          mensagem:
            `Partida encerrada: ${resultado.confronto} ` +
            `(${resultado.pontosA} × ${resultado.pontosB}).`,
          agora: this.#agora()
        })
      );
    }
  }
}
