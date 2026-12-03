/**
 * Regras de negócio da Amizade (RF006 a RF008).
 */
import { STATUS, estaExcluido, paraRespostaPublica } from '../models/jogador.js';
import { STATUS_AMIZADE, criarAmizade } from '../models/amizade.js';
import {
  ErroConflito,
  ErroNaoEncontrado,
  ErroProibido,
  ErroValidacao
} from '../errors/app-error.js';

/** Mensagens exibidas ao usuário no módulo de amizades. */
export const MENSAGENS_AMIZADE = Object.freeze({
  PROPRIO_JOGADOR: 'Você não pode enviar pedido de amizade para si mesmo.',
  JOGADOR_INDISPONIVEL: 'Jogador não encontrado.',
  RELACAO_EXISTENTE: 'Vocês já são amigos ou já existe um pedido pendente.',
  PEDIDO_NAO_ENCONTRADO: 'Pedido de amizade não encontrado.',
  APENAS_DESTINATARIO: 'Apenas o destinatário pode responder ao pedido.',
  APENAS_ENVOLVIDOS: 'Você não participa desta amizade.',
  PEDIDO_JA_ACEITO: 'Este pedido de amizade já foi aceito.'
});

export class AmizadeService {
  /** @type {object} */
  #amizadeRepository;
  /** @type {object} */
  #jogadorRepository;
  /** @type {() => Date} */
  #agora;

  /**
   * @param {object} amizadeRepository
   * @param {object} jogadorRepository
   * @param {{ agora?: () => Date }} [opcoes]
   */
  constructor(amizadeRepository, jogadorRepository, opcoes = {}) {
    this.#amizadeRepository = amizadeRepository;
    this.#jogadorRepository = jogadorRepository;
    this.#agora = opcoes.agora ?? (() => new Date());
  }

  /**
   * Envia um pedido de amizade para outro jogador ativo (RF006).
   * @param {string} idSolicitante
   * @param {string} idDestinatario
   * @returns {Promise<object>}
   * @see RF006
   */
  async enviarPedido(idSolicitante, idDestinatario) {
    if (!idDestinatario || idSolicitante === idDestinatario) {
      throw new ErroValidacao(MENSAGENS_AMIZADE.PROPRIO_JOGADOR);
    }
    const destinatario = await this.#jogadorRepository.buscarPorId(idDestinatario);
    if (!destinatario || estaExcluido(destinatario) || destinatario.status === STATUS.BANIDO) {
      throw new ErroNaoEncontrado(MENSAGENS_AMIZADE.JOGADOR_INDISPONIVEL);
    }
    const existente = await this.#amizadeRepository.buscarEntreJogadores(
      idSolicitante,
      idDestinatario
    );
    if (existente) {
      throw new ErroConflito(MENSAGENS_AMIZADE.RELACAO_EXISTENTE);
    }
    const amizade = criarAmizade({ idSolicitante, idDestinatario, agora: this.#agora() });
    return this.#amizadeRepository.inserir(amizade);
  }

  /**
   * Cancela um pedido de amizade ainda pendente enviado pelo solicitante (RF006 FA2).
   * @param {string} idJogador
   * @param {string} idAmizade
   * @returns {Promise<void>}
   * @see RF006
   */
  async cancelarPedido(idJogador, idAmizade) {
    const registro = await this.#obterRegistro(idAmizade);
    if (registro.idSolicitante !== idJogador) {
      throw new ErroProibido(MENSAGENS_AMIZADE.APENAS_ENVOLVIDOS);
    }
    if (registro.status !== STATUS_AMIZADE.PENDENTE) {
      throw new ErroValidacao(MENSAGENS_AMIZADE.PEDIDO_JA_ACEITO);
    }
    await this.#amizadeRepository.excluir(idAmizade);
  }

  /**
   * Aceita ou recusa um pedido de amizade recebido (RF007).
   * @param {string} idJogador
   * @param {string} idAmizade
   * @param {boolean} aceitar
   * @returns {Promise<{ aceita: boolean, mensagem: string, amizade?: object }>}
   * @see RF007
   */
  async responderPedido(idJogador, idAmizade, aceitar) {
    const registro = await this.#obterRegistro(idAmizade);
    if (registro.idDestinatario !== idJogador) {
      throw new ErroProibido(MENSAGENS_AMIZADE.APENAS_DESTINATARIO);
    }
    if (registro.status !== STATUS_AMIZADE.PENDENTE) {
      throw new ErroValidacao(MENSAGENS_AMIZADE.PEDIDO_JA_ACEITO);
    }
    if (!aceitar) {
      await this.#amizadeRepository.excluir(idAmizade);
      return { aceita: false, mensagem: 'Pedido de amizade recusado.' };
    }
    const atualizada = await this.#amizadeRepository.atualizar(idAmizade, {
      status: STATUS_AMIZADE.ACEITA,
      dataResposta: this.#agora()
    });
    return { aceita: true, mensagem: 'Agora vocês são amigos!', amizade: atualizada };
  }

  /**
   * Desfaz uma amizade aceita (ou cancela pedido se solicitante) (RF008 FA2).
   * @param {string} idJogador
   * @param {string} idAmizade
   * @returns {Promise<void>}
   * @see RF008
   */
  async desfazerAmizade(idJogador, idAmizade) {
    const registro = await this.#obterRegistro(idAmizade);
    const participa =
      registro.idSolicitante === idJogador || registro.idDestinatario === idJogador;
    if (!participa) {
      throw new ErroProibido(MENSAGENS_AMIZADE.APENAS_ENVOLVIDOS);
    }
    await this.#amizadeRepository.excluir(idAmizade);
  }

  /**
   * Lista amigos aceitos, pedidos recebidos e pedidos enviados (RF008).
   * @param {string} idJogador
   * @returns {Promise<{ amigos: object[], pedidosRecebidos: object[], pedidosEnviados: object[] }>}
   * @see RF008
   */
  async listarAmigosEPedidos(idJogador) {
    const registros = await this.#amizadeRepository.listarPorJogador(idJogador);
    const amigos = [];
    const pedidosRecebidos = [];
    const pedidosEnviados = [];

    for (const item of registros) {
      const outroId =
        item.idSolicitante === idJogador ? item.idDestinatario : item.idSolicitante;
      const outro = await this.#jogadorRepository.buscarPorId(outroId);
      if (!outro || estaExcluido(outro)) {
        continue;
      }
      const entrada = { id: item.id, status: item.status, jogador: paraRespostaPublica(outro) };
      if (item.status === STATUS_AMIZADE.ACEITA) {
        amigos.push(entrada);
      } else if (item.idDestinatario === idJogador) {
        pedidosRecebidos.push(entrada);
      } else {
        pedidosEnviados.push(entrada);
      }
    }

    return { amigos, pedidosRecebidos, pedidosEnviados };
  }

  /**
   * Indica se dois jogadores são amigos (amizade aceita).
   * @param {string} idJogadorA
   * @param {string} idJogadorB
   * @returns {Promise<boolean>}
   */
  async saoAmigos(idJogadorA, idJogadorB) {
    const registro = await this.#amizadeRepository.buscarEntreJogadores(idJogadorA, idJogadorB);
    return registro?.status === STATUS_AMIZADE.ACEITA;
  }

  /**
   * Devolve os IDs de todos os amigos aceitos do jogador.
   * @param {string} idJogador
   * @returns {Promise<string[]>}
   */
  async listarIdsAmigos(idJogador) {
    const { amigos } = await this.listarAmigosEPedidos(idJogador);
    return amigos.map((item) => item.jogador.id);
  }

  /** @param {string} idAmizade */
  async #obterRegistro(idAmizade) {
    const registro = await this.#amizadeRepository.buscarPorId(idAmizade);
    if (!registro) {
      throw new ErroNaoEncontrado(MENSAGENS_AMIZADE.PEDIDO_NAO_ENCONTRADO);
    }
    return registro;
  }
}
