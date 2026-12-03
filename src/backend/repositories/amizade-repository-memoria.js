/**
 * Repository de amizades em memória (usado nos testes e em BANCO_DADOS=memoria).
 */
import { randomUUID } from 'node:crypto';

export class AmizadeRepositoryMemoria {
  /** @type {Map<string, object>} */
  #amizades = new Map();

  /**
   * Grava um novo registro de amizade e devolve com o id gerado.
   * @param {object} amizade
   * @returns {Promise<object>}
   */
  async inserir(amizade) {
    const salva = { id: randomUUID(), ...amizade };
    this.#amizades.set(salva.id, salva);
    return { ...salva };
  }

  /**
   * @param {string} id
   * @returns {Promise<object|null>}
   */
  async buscarPorId(id) {
    const registro = this.#amizades.get(id);
    return registro ? { ...registro } : null;
  }

  /**
   * Busca relação (pendente ou aceita) entre dois jogadores, em qualquer direção.
   * @param {string} idJogadorA
   * @param {string} idJogadorB
   * @returns {Promise<object|null>}
   */
  async buscarEntreJogadores(idJogadorA, idJogadorB) {
    for (const item of this.#amizades.values()) {
      const mesmoPar =
        (item.idSolicitante === idJogadorA && item.idDestinatario === idJogadorB) ||
        (item.idSolicitante === idJogadorB && item.idDestinatario === idJogadorA);
      if (mesmoPar) {
        return { ...item };
      }
    }
    return null;
  }

  /**
   * Lista todas as amizades e pedidos em que o jogador participa.
   * @param {string} idJogador
   * @returns {Promise<object[]>}
   */
  async listarPorJogador(idJogador) {
    return [...this.#amizades.values()]
      .filter(
        (item) => item.idSolicitante === idJogador || item.idDestinatario === idJogador
      )
      .map((item) => ({ ...item }));
  }

  /**
   * Atualiza os campos informados da amizade.
   * @param {string} id
   * @param {object} campos
   * @returns {Promise<object>}
   */
  async atualizar(id, campos) {
    const atualizada = { ...this.#amizades.get(id), ...campos, id };
    this.#amizades.set(id, atualizada);
    return { ...atualizada };
  }

  /**
   * Remove o registro de amizade ou pedido pendente.
   * @param {string} id
   * @returns {Promise<void>}
   */
  async excluir(id) {
    this.#amizades.delete(id);
  }

  /**
   * Remove todas as amizades e pedidos de um jogador (usado ao excluir conta).
   * @param {string} idJogador
   * @returns {Promise<void>}
   */
  async excluirPorJogador(idJogador) {
    for (const [id, item] of this.#amizades.entries()) {
      if (item.idSolicitante === idJogador || item.idDestinatario === idJogador) {
        this.#amizades.delete(id);
      }
    }
  }
}
