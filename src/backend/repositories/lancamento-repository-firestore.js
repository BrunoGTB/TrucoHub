/**
 * Repository de lançamentos no Cloud Firestore (coleção "lancamentos").
 */
import { Timestamp } from 'firebase-admin/firestore';

/** Nome da coleção no Firestore. */
export const COLECAO_LANCAMENTOS = 'lancamentos';

/**
 * Converte um documento do Firestore em objeto Lancamento.
 * @param {import('firebase-admin/firestore').DocumentSnapshot} snapshot
 * @returns {object}
 */
function paraLancamento(snapshot) {
  const dados = snapshot.data();
  const dataHora = dados.data_hora instanceof Timestamp
    ? dados.data_hora.toDate()
    : dados.data_hora ?? null;
  return {
    id: snapshot.id,
    idPartida: dados.id_partida,
    lado: dados.lado,
    valor: dados.valor,
    ordem: dados.ordem,
    dataHora
  };
}

export class LancamentoRepositoryFirestore {
  /** @type {import('firebase-admin/firestore').CollectionReference} */
  #colecao;
  /** @type {import('firebase-admin/firestore').Firestore} */
  #firestore;

  /** @param {import('firebase-admin/firestore').Firestore} firestore */
  constructor(firestore) {
    this.#firestore = firestore;
    this.#colecao = firestore.collection(COLECAO_LANCAMENTOS);
  }

  /** @param {object} lancamento */
  async inserir(lancamento) {
    const referencia = await this.#colecao.add({
      id_partida: lancamento.idPartida,
      lado: lancamento.lado,
      valor: lancamento.valor,
      ordem: lancamento.ordem,
      data_hora: lancamento.dataHora
    });
    return paraLancamento(await referencia.get());
  }

  /** @param {string} idPartida */
  async listarPorPartida(idPartida) {
    const resultado = await this.#colecao.where('id_partida', '==', idPartida).get();
    return resultado.docs.map(paraLancamento).sort((a, b) => a.ordem - b.ordem);
  }

  /** @returns {Promise<object[]>} */
  async listarTodos() {
    const resultado = await this.#colecao.get();
    return resultado.docs.map(paraLancamento);
  }

  /** @param {string} id */
  async excluir(id) {
    await this.#colecao.doc(id).delete();
  }

  /** @param {string} idPartida */
  async excluirPorPartida(idPartida) {
    const lista = await this.listarPorPartida(idPartida);
    if (lista.length === 0) {
      return;
    }
    const lote = this.#firestore.batch();
    for (const item of lista) {
      lote.delete(this.#colecao.doc(item.id));
    }
    await lote.commit();
  }
}
