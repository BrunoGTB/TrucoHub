/**
 * Repository de duplas em memória.
 */
import { randomUUID } from 'node:crypto';
import { criarChavePar } from '../models/dupla.js';

export class DuplaRepositoryMemoria {
  /** @type {Map<string, object>} */
  #duplas = new Map();

  /** @param {object} dupla */
  async inserir(dupla) {
    const salva = { id: randomUUID(), ...dupla };
    this.#duplas.set(salva.id, salva);
    return { ...salva };
  }

  /** @param {string} id */
  async buscarPorId(id) {
    const dupla = this.#duplas.get(id);
    return dupla ? { ...dupla } : null;
  }

  /**
   * Busca qualquer dupla (ativa ou pendente) formada pelos mesmos dois jogadores.
   * @param {string} idJogadorA
   * @param {string} idJogadorB
   */
  async buscarPorPar(idJogadorA, idJogadorB) {
    const chave = criarChavePar(idJogadorA, idJogadorB);
    for (const dupla of this.#duplas.values()) {
      if (dupla.chavePar === chave) {
        return { ...dupla };
      }
    }
    return null;
  }

  /** @param {string} idJogador */
  async listarPorJogador(idJogador) {
    return [...this.#duplas.values()]
      .filter((dupla) => dupla.idJogador1 === idJogador || dupla.idJogador2 === idJogador)
      .map((dupla) => ({ ...dupla }));
  }

  /** @returns {Promise<object[]>} */
  async listarTodas() {
    return [...this.#duplas.values()].map((dupla) => ({ ...dupla }));
  }

  /**
   * @param {string} id
   * @param {object} campos
   */
  async atualizar(id, campos) {
    const atualizada = { ...this.#duplas.get(id), ...campos, id };
    this.#duplas.set(id, atualizada);
    return { ...atualizada };
  }

  /** @param {string} id */
  async excluir(id) {
    this.#duplas.delete(id);
  }
}
