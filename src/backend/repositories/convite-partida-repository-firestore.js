/**
 * Repository de convites de partida no Cloud Firestore (coleção "convites_partida").
 */
import { Timestamp } from 'firebase-admin/firestore';

/** Nome da coleção no Firestore. */
export const COLECAO_CONVITES_PARTIDA = 'convites_partida';

/**
 * Converte o convite do código para o documento do Firestore.
 * @param {object} convite
 * @returns {Record<string, unknown>}
 */
function paraDocumento(convite) {
  const mapaCampos = {
    idPartida: 'id_partida',
    idJogador: 'id_jogador',
    status: 'status',
    dataEnvio: 'data_envio',
    dataExpiracao: 'data_expiracao',
    dataResposta: 'data_resposta'
  };
  const documento = {};
  for (const [campoCodigo, campoBanco] of Object.entries(mapaCampos)) {
    if (convite[campoCodigo] !== undefined) {
      documento[campoBanco] = convite[campoCodigo];
    }
  }
  return documento;
}

/**
 * Converte um documento do Firestore em objeto ConvitePartida.
 * @param {import('firebase-admin/firestore').DocumentSnapshot} snapshot
 * @returns {object}
 */
function paraConvite(snapshot) {
  const dados = snapshot.data();
  const paraData = (valor) => (valor instanceof Timestamp ? valor.toDate() : valor ?? null);
  return {
    id: snapshot.id,
    idPartida: dados.id_partida,
    idJogador: dados.id_jogador,
    status: dados.status,
    dataEnvio: paraData(dados.data_envio),
    dataExpiracao: paraData(dados.data_expiracao),
    dataResposta: paraData(dados.data_resposta)
  };
}

export class ConvitePartidaRepositoryFirestore {
  /** @type {import('firebase-admin/firestore').CollectionReference} */
  #colecao;
  /** @type {import('firebase-admin/firestore').Firestore} */
  #firestore;

  /** @param {import('firebase-admin/firestore').Firestore} firestore */
  constructor(firestore) {
    this.#firestore = firestore;
    this.#colecao = firestore.collection(COLECAO_CONVITES_PARTIDA);
  }

  /** @param {object} convite */
  async inserir(convite) {
    const referencia = await this.#colecao.add(paraDocumento(convite));
    return paraConvite(await referencia.get());
  }

  /** @param {object[]} convites */
  async inserirVarios(convites) {
    if (convites.length === 0) {
      return [];
    }
    const lote = this.#firestore.batch();
    const referencias = convites.map((convite) => {
      const ref = this.#colecao.doc();
      lote.set(ref, paraDocumento(convite));
      return ref;
    });
    await lote.commit();
    const snapshots = await Promise.all(referencias.map((ref) => ref.get()));
    return snapshots.map(paraConvite);
  }

  /** @param {string} id */
  async buscarPorId(id) {
    const snapshot = await this.#colecao.doc(id).get();
    return snapshot.exists ? paraConvite(snapshot) : null;
  }

  /** @param {string} idPartida */
  async listarPorPartida(idPartida) {
    const resultado = await this.#colecao.where('id_partida', '==', idPartida).get();
    return resultado.docs.map(paraConvite);
  }

  /** @param {string} idJogador */
  async listarPorJogador(idJogador) {
    const resultado = await this.#colecao.where('id_jogador', '==', idJogador).get();
    return resultado.docs.map(paraConvite);
  }

  /**
   * @param {string} id
   * @param {object} campos
   */
  async atualizar(id, campos) {
    const referencia = this.#colecao.doc(id);
    await referencia.update(paraDocumento(campos));
    return paraConvite(await referencia.get());
  }

  /** @param {string} idPartida */
  async excluirPorPartida(idPartida) {
    const lista = await this.listarPorPartida(idPartida);
    await this.#excluirLista(lista);
  }

  /**
   * @param {string} idPartida
   * @param {string[]} idsJogadores
   */
  async excluirPorPartidaEJogadores(idPartida, idsJogadores) {
    const alvos = new Set(idsJogadores);
    const lista = await this.listarPorPartida(idPartida);
    await this.#excluirLista(lista.filter((item) => alvos.has(item.idJogador)));
  }

  /** @param {string} idJogador */
  async excluirPorJogador(idJogador) {
    const lista = await this.listarPorJogador(idJogador);
    await this.#excluirLista(lista);
  }

  /** @param {object[]} itens */
  async #excluirLista(itens) {
    if (itens.length === 0) {
      return;
    }
    const lote = this.#firestore.batch();
    for (const item of itens) {
      lote.delete(this.#colecao.doc(item.id));
    }
    await lote.commit();
  }
}
