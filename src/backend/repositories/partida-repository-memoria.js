/**
 * Repository de partidas em memória.
 */
import { randomUUID } from 'node:crypto';
import { STATUS_PARTIDA } from '../models/partida.js';

export class PartidaRepositoryMemoria {
  /** @type {Map<string, object>} */
  #partidas = new Map();

  /** @param {object} partida */
  async inserir(partida) {
    const salva = { id: randomUUID(), ...partida };
    this.#partidas.set(salva.id, salva);
    return { ...salva };
  }

  /** @param {string} id */
  async buscarPorId(id) {
    const partida = this.#partidas.get(id);
    return partida ? { ...partida } : null;
  }

  /** @returns {Promise<object[]>} */
  async listarTodas() {
    return [...this.#partidas.values()].map((partida) => ({ ...partida }));
  }

  /** @returns {Promise<object[]>} */
  async listarEmEspera() {
    return [...this.#partidas.values()]
      .filter((partida) => partida.status === STATUS_PARTIDA.EM_ESPERA)
      .map((partida) => ({ ...partida }));
  }

  /**
   * Lista partidas em que o jogador participa (diretamente ou por uma de suas duplas).
   * @param {string} idJogador
   * @param {string[]} idsDuplas
   * @returns {Promise<object[]>}
   */
  async listarPorJogadorOuDuplas(idJogador, idsDuplas) {
    const conjuntoDuplas = new Set(idsDuplas);
    return [...this.#partidas.values()]
      .filter((partida) =>
        partida.idCriador === idJogador ||
        partida.idJogadorA === idJogador ||
        partida.idJogadorB === idJogador ||
        conjuntoDuplas.has(partida.idDuplaA) ||
        conjuntoDuplas.has(partida.idDuplaB)
      )
      .map((partida) => ({ ...partida }));
  }

  /**
   * @param {string} id
   * @param {object} campos
   */
  async atualizar(id, campos) {
    const atualizada = { ...this.#partidas.get(id), ...campos, id };
    this.#partidas.set(id, atualizada);
    return { ...atualizada };
  }

  /** @param {string} id */
  async excluir(id) {
    this.#partidas.delete(id);
  }
}
