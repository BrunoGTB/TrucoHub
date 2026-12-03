/**
 * Repository de lançamentos de pontos em memória.
 */
import { randomUUID } from 'node:crypto';

export class LancamentoRepositoryMemoria {
  /** @type {Map<string, object>} */
  #lancamentos = new Map();

  /** @param {object} lancamento */
  async inserir(lancamento) {
    const salvo = { id: randomUUID(), ...lancamento };
    this.#lancamentos.set(salvo.id, salvo);
    return { ...salvo };
  }

  /** @param {string} idPartida */
  async listarPorPartida(idPartida) {
    return [...this.#lancamentos.values()]
      .filter((item) => item.idPartida === idPartida)
      .sort((a, b) => a.ordem - b.ordem)
      .map((item) => ({ ...item }));
  }

  /** @returns {Promise<object[]>} */
  async listarTodos() {
    return [...this.#lancamentos.values()].map((item) => ({ ...item }));
  }

  /** @param {string} id */
  async excluir(id) {
    this.#lancamentos.delete(id);
  }

  /** @param {string} idPartida */
  async excluirPorPartida(idPartida) {
    for (const [id, item] of this.#lancamentos.entries()) {
      if (item.idPartida === idPartida) {
        this.#lancamentos.delete(id);
      }
    }
  }
}
