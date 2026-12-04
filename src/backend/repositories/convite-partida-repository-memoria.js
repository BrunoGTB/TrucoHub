/**
 * Repository de convites de partida em memória.
 */
import { randomUUID } from 'node:crypto';

export class ConvitePartidaRepositoryMemoria {
  /** @type {Map<string, object>} */
  #convites = new Map();

  /** @param {object} convite */
  async inserir(convite) {
    const salvo = { id: randomUUID(), ...convite };
    this.#convites.set(salvo.id, salvo);
    return { ...salvo };
  }

  /** @param {object[]} convites */
  async inserirVarios(convites) {
    const salvos = [];
    for (const convite of convites) {
      salvos.push(await this.inserir(convite));
    }
    return salvos;
  }

  /** @param {string} id */
  async buscarPorId(id) {
    const convite = this.#convites.get(id);
    return convite ? { ...convite } : null;
  }

  /** @param {string} idPartida */
  async listarPorPartida(idPartida) {
    return [...this.#convites.values()]
      .filter((convite) => convite.idPartida === idPartida)
      .map((convite) => ({ ...convite }));
  }

  /** @param {string} idJogador */
  async listarPorJogador(idJogador) {
    return [...this.#convites.values()]
      .filter((convite) => convite.idJogador === idJogador)
      .map((convite) => ({ ...convite }));
  }

  /**
   * @param {string} id
   * @param {object} campos
   */
  async atualizar(id, campos) {
    const atualizado = { ...this.#convites.get(id), ...campos, id };
    this.#convites.set(id, atualizado);
    return { ...atualizado };
  }

  /** @param {string} idPartida */
  async excluirPorPartida(idPartida) {
    for (const [id, convite] of this.#convites.entries()) {
      if (convite.idPartida === idPartida) {
        this.#convites.delete(id);
      }
    }
  }

  /**
   * @param {string} idPartida
   * @param {string[]} idsJogadores
   */
  async excluirPorPartidaEJogadores(idPartida, idsJogadores) {
    const alvos = new Set(idsJogadores);
    for (const [id, convite] of this.#convites.entries()) {
      if (convite.idPartida === idPartida && alvos.has(convite.idJogador)) {
        this.#convites.delete(id);
      }
    }
  }

  /** @param {string} idJogador */
  async excluirPorJogador(idJogador) {
    for (const [id, convite] of this.#convites.entries()) {
      if (convite.idJogador === idJogador) {
        this.#convites.delete(id);
      }
    }
  }
}
