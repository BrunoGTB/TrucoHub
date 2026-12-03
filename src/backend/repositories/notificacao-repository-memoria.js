/**
 * Repository de notificações em memória.
 */
import { randomUUID } from 'node:crypto';

export class NotificacaoRepositoryMemoria {
  /** @type {Map<string, object>} */
  #notificacoes = new Map();

  /** @param {object} notificacao */
  async inserir(notificacao) {
    const salva = { id: randomUUID(), ...notificacao };
    this.#notificacoes.set(salva.id, salva);
    return { ...salva };
  }

  /** @param {string} idJogador */
  async listarPorJogador(idJogador) {
    return [...this.#notificacoes.values()]
      .filter((item) => item.idJogador === idJogador)
      .sort((a, b) => new Date(b.dataCriacao) - new Date(a.dataCriacao))
      .map((item) => ({ ...item }));
  }

  /** @param {string} idJogador */
  async marcarTodasComoLidas(idJogador) {
    for (const [id, item] of this.#notificacoes.entries()) {
      if (item.idJogador === idJogador && !item.lida) {
        this.#notificacoes.set(id, { ...item, lida: true });
      }
    }
  }
}
