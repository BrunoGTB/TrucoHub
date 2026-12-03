/**
 * Repository de amizades no Cloud Firestore (coleção "amizades").
 */
import { Timestamp } from 'firebase-admin/firestore';

/** Nome da coleção no Firestore. */
export const COLECAO_AMIZADES = 'amizades';

/**
 * Converte a amizade do código para o documento do Firestore.
 * @param {object} amizade
 * @returns {Record<string, unknown>}
 */
function paraDocumento(amizade) {
  const mapaCampos = {
    idSolicitante: 'id_solicitante',
    idDestinatario: 'id_destinatario',
    status: 'status',
    dataPedido: 'data_pedido',
    dataResposta: 'data_resposta'
  };
  const documento = {};
  for (const [campoCodigo, campoBanco] of Object.entries(mapaCampos)) {
    if (amizade[campoCodigo] !== undefined) {
      documento[campoBanco] = amizade[campoCodigo];
    }
  }
  return documento;
}

/**
 * Converte um documento do Firestore em objeto Amizade.
 * @param {import('firebase-admin/firestore').DocumentSnapshot} snapshot
 * @returns {object}
 */
function paraAmizade(snapshot) {
  const dados = snapshot.data();
  const paraData = (valor) => (valor instanceof Timestamp ? valor.toDate() : valor ?? null);
  return {
    id: snapshot.id,
    idSolicitante: dados.id_solicitante,
    idDestinatario: dados.id_destinatario,
    status: dados.status,
    dataPedido: paraData(dados.data_pedido),
    dataResposta: paraData(dados.data_resposta)
  };
}

export class AmizadeRepositoryFirestore {
  /** @type {import('firebase-admin/firestore').CollectionReference} */
  #colecao;
  /** @type {import('firebase-admin/firestore').Firestore} */
  #firestore;

  /** @param {import('firebase-admin/firestore').Firestore} firestore */
  constructor(firestore) {
    this.#firestore = firestore;
    this.#colecao = firestore.collection(COLECAO_AMIZADES);
  }

  /** @param {object} amizade */
  async inserir(amizade) {
    const referencia = await this.#colecao.add(paraDocumento(amizade));
    return paraAmizade(await referencia.get());
  }

  /** @param {string} id */
  async buscarPorId(id) {
    const snapshot = await this.#colecao.doc(id).get();
    return snapshot.exists ? paraAmizade(snapshot) : null;
  }

  /**
   * Busca relação existente entre dois jogadores em qualquer direção.
   * @param {string} idJogadorA
   * @param {string} idJogadorB
   */
  async buscarEntreJogadores(idJogadorA, idJogadorB) {
    const primeiro = await this.#colecao
      .where('id_solicitante', '==', idJogadorA)
      .where('id_destinatario', '==', idJogadorB)
      .limit(1)
      .get();
    if (!primeiro.empty) {
      return paraAmizade(primeiro.docs[0]);
    }
    const segundo = await this.#colecao
      .where('id_solicitante', '==', idJogadorB)
      .where('id_destinatario', '==', idJogadorA)
      .limit(1)
      .get();
    return segundo.empty ? null : paraAmizade(segundo.docs[0]);
  }

  /** @param {string} idJogador */
  async listarPorJogador(idJogador) {
    const [enviados, recebidos] = await Promise.all([
      this.#colecao.where('id_solicitante', '==', idJogador).get(),
      this.#colecao.where('id_destinatario', '==', idJogador).get()
    ]);
    return [...enviados.docs, ...recebidos.docs].map(paraAmizade);
  }

  /**
   * @param {string} id
   * @param {object} campos
   */
  async atualizar(id, campos) {
    const referencia = this.#colecao.doc(id);
    await referencia.update(paraDocumento(campos));
    return paraAmizade(await referencia.get());
  }

  /** @param {string} id */
  async excluir(id) {
    await this.#colecao.doc(id).delete();
  }

  /** @param {string} idJogador */
  async excluirPorJogador(idJogador) {
    const registros = await this.listarPorJogador(idJogador);
    if (registros.length === 0) {
      return;
    }
    const lote = this.#firestore.batch();
    for (const item of registros) {
      lote.delete(this.#colecao.doc(item.id));
    }
    await lote.commit();
  }
}
