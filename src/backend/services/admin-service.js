/**
 * Regras de negócio da Administração: banir, reativar e excluir jogadores
 * e excluir partidas (RF024, RF025, RF005.4, RF015.2).
 */
import { STATUS, estaExcluido, paraRespostaPublica } from '../models/jogador.js';
import {
  STATUS_PARTIDA,
  STATUS_PARTIDA_ABERTA,
  montarConfronto
} from '../models/partida.js';
import { TIPO_NOTIFICACAO, criarNotificacao } from '../models/notificacao.js';
import {
  ErroNaoEncontrado,
  ErroProibido,
  ErroValidacao
} from '../errors/app-error.js';

/** Mensagens exibidas na área de Administração. */
export const MENSAGENS_ADMIN = Object.freeze({
  PROPRIA_CONTA_BANIR: 'Você não pode banir a própria conta.',
  PROPRIA_CONTA_EXCLUIR: 'Você não pode excluir a própria conta.',
  JOGADOR_NAO_ENCONTRADO: 'Jogador não encontrado.',
  PARTIDA_NAO_ENCONTRADA: 'Partida não encontrada.'
});

export class AdminService {
  /** @type {object} */
  #jogadorRepository;
  /** @type {object} */
  #amizadeRepository;
  /** @type {object} */
  #duplaRepository;
  /** @type {object} */
  #partidaRepository;
  /** @type {object} */
  #conviteRepository;
  /** @type {object} */
  #lancamentoRepository;
  /** @type {object|null} */
  #notificacaoRepository;
  /** @type {() => Date} */
  #agora;

  /** @param {object} dependencias */
  constructor(dependencias) {
    this.#jogadorRepository = dependencias.jogadorRepository;
    this.#amizadeRepository = dependencias.amizadeRepository;
    this.#duplaRepository = dependencias.duplaRepository;
    this.#partidaRepository = dependencias.partidaRepository;
    this.#conviteRepository = dependencias.conviteRepository;
    this.#lancamentoRepository = dependencias.lancamentoRepository;
    this.#notificacaoRepository = dependencias.notificacaoRepository ?? null;
    this.#agora = dependencias.agora ?? (() => new Date());
  }

  /**
   * Lista todas as contas não excluídas (ativas e banidas) para moderação (RF024).
   * @param {string} [busca]
   * @returns {Promise<object[]>}
   * @see RF024
   */
  async listarJogadores(busca = '') {
    const termo = busca.trim().toLowerCase();
    const [jogadores, duplas, partidas] = await Promise.all([
      this.#jogadorRepository.listarNaoExcluidos(),
      this.#duplaRepository.listarTodas(),
      this.#partidaRepository.listarTodas()
    ]);
    return jogadores
      .filter(
        (j) =>
          !termo ||
          j.nome.toLowerCase().includes(termo) ||
          j.apelido.toLowerCase().includes(termo)
      )
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
      .map((j) => ({
        ...paraRespostaPublica(j),
        totalPartidas: this.#contarPartidasDoJogador(j.id, duplas, partidas)
      }));
  }

  /**
   * Bane a conta do jogador e cancela suas partidas em aberto (RF024).
   * @param {string} idAdmin
   * @param {string} idAlvo
   * @returns {Promise<object>}
   * @see RF024
   */
  async banirJogador(idAdmin, idAlvo) {
    if (idAdmin === idAlvo) {
      throw new ErroValidacao(MENSAGENS_ADMIN.PROPRIA_CONTA_BANIR);
    }
    const jogador = await this.#obterJogadorNaoExcluido(idAlvo);
    const atualizado = await this.#jogadorRepository.atualizar(idAlvo, { status: STATUS.BANIDO });
    await this.#cancelarPartidasEmAberto(
      idAlvo,
      `Uma partida foi cancelada porque ${jogador.apelido} foi banido.`
    );
    return paraRespostaPublica(atualizado);
  }

  /**
   * Reativa a conta de um jogador banido (RF025).
   * @param {string} idAlvo
   * @returns {Promise<object>}
   * @see RF025
   */
  async reativarJogador(idAlvo) {
    await this.#obterJogadorNaoExcluido(idAlvo);
    const atualizado = await this.#jogadorRepository.atualizar(idAlvo, { status: STATUS.ATIVO });
    return paraRespostaPublica(atualizado);
  }

  /**
   * Exclui logicamente qualquer jogador, cancelando partidas abertas e limpando vínculos (RF005.4).
   * @param {string} idAdmin
   * @param {string} idAlvo
   * @returns {Promise<void>}
   * @see RF005
   */
  async excluirJogador(idAdmin, idAlvo) {
    if (idAdmin === idAlvo) {
      throw new ErroProibido(MENSAGENS_ADMIN.PROPRIA_CONTA_EXCLUIR);
    }
    const jogador = await this.#obterJogadorNaoExcluido(idAlvo);
    await this.#cancelarPartidasEmAberto(
      idAlvo,
      `Uma partida foi cancelada porque a conta de ${jogador.apelido} foi excluída.`
    );
    await Promise.all([
      this.#amizadeRepository.excluirPorJogador(idAlvo),
      this.#conviteRepository.excluirPorJogador(idAlvo),
      this.#jogadorRepository.atualizar(idAlvo, { dataExclusao: this.#agora() })
    ]);
  }

  /**
   * Lista todas as partidas do sistema, inclusive finalizadas (RF015.2).
   * @param {string} [busca]
   * @returns {Promise<object[]>}
   * @see RF015
   */
  async listarPartidas(busca = '') {
    const termo = busca.trim().toLowerCase();
    const [partidas, duplas, jogadores] = await Promise.all([
      this.#partidaRepository.listarTodas(),
      this.#duplaRepository.listarTodas(),
      this.#jogadorRepository.listarNaoExcluidos()
    ]);
    const mapaDuplas = new Map(duplas.map((d) => [d.id, d]));
    const mapaJogadores = new Map(jogadores.map((j) => [j.id, j]));
    return partidas
      .map((p) => ({ ...p, confronto: montarConfronto(p, mapaDuplas, mapaJogadores) }))
      .filter((p) => !termo || p.confronto.toLowerCase().includes(termo))
      .sort((a, b) => new Date(b.dataHoraAgendada) - new Date(a.dataHoraAgendada));
  }

  /**
   * Exclui qualquer partida (inclusive finalizadas), retirando do ranking e desempenho (RF015.2).
   * @param {string} idPartida
   * @returns {Promise<void>}
   * @see RF015
   */
  async excluirPartida(idPartida) {
    const partida = await this.#partidaRepository.buscarPorId(idPartida);
    if (!partida) {
      throw new ErroNaoEncontrado(MENSAGENS_ADMIN.PARTIDA_NAO_ENCONTRADA);
    }
    const participantes = await this.#obterParticipantesDaPartida(partida);
    await Promise.all([
      this.#conviteRepository.excluirPorPartida(idPartida),
      this.#lancamentoRepository.excluirPorPartida(idPartida),
      this.#partidaRepository.excluir(idPartida)
    ]);
    await this.#notificarVarios(
      participantes,
      'Uma partida sua foi removida pela administração do TrucoHub.'
    );
  }

  /** @param {string} idJogador */
  async #obterJogadorNaoExcluido(idJogador) {
    const jogador = await this.#jogadorRepository.buscarPorId(idJogador);
    if (!jogador || estaExcluido(jogador)) {
      throw new ErroNaoEncontrado(MENSAGENS_ADMIN.JOGADOR_NAO_ENCONTRADO);
    }
    return jogador;
  }

  /** @param {string} idJogador @param {object[]} duplas @param {object[]} partidas */
  #contarPartidasDoJogador(idJogador, duplas, partidas) {
    const idsDuplas = new Set(
      duplas
        .filter((d) => d.idJogador1 === idJogador || d.idJogador2 === idJogador)
        .map((d) => d.id)
    );
    return partidas.filter(
      (p) =>
        p.idJogadorA === idJogador ||
        p.idJogadorB === idJogador ||
        idsDuplas.has(p.idDuplaA) ||
        idsDuplas.has(p.idDuplaB)
    ).length;
  }

  /** @param {string} idJogador @param {string} mensagem */
  async #cancelarPartidasEmAberto(idJogador, mensagem) {
    const duplas = await this.#duplaRepository.listarPorJogador(idJogador);
    const partidas = await this.#partidaRepository.listarPorJogadorOuDuplas(
      idJogador,
      duplas.map((d) => d.id)
    );
    for (const partida of partidas) {
      if (!STATUS_PARTIDA_ABERTA.includes(partida.status)) {
        continue;
      }
      await this.#partidaRepository.atualizar(partida.id, { status: STATUS_PARTIDA.CANCELADA });
      const envolvidos = await this.#obterParticipantesDaPartida(partida);
      await this.#notificarVarios(
        envolvidos.filter((id) => id !== idJogador),
        mensagem
      );
    }
  }

  /** @param {object} partida */
  async #obterParticipantesDaPartida(partida) {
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
          tipo: TIPO_NOTIFICACAO.ADMINISTRACAO,
          mensagem,
          agora: this.#agora()
        })
      );
    }
  }
}
