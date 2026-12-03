/**
 * Repository de notificações no Cloud Firestore (coleção "notificacoes").
 */
import { Timestamp } from 'firebase-admin/firestore';

/** Nome da coleção no Firestore. */
export const COLECAO_NOTIFICACOES = 'notificacoes';

/**
 * Converte um documento do Firestore em objeto Notificacao.
 * @param {import('firebase-admin/firestore').DocumentSnapshot} snapshot
 * @returns {object}
 */
function paraNotificacao(snapshot) {
  const dados = snapshot.data();
  const data = dados.data_criacao instanceof Timestamp
    ? dados.data_criacao.toDate()
    : dados.data_criacao ?? null;
  return {
    id: snapshot.id,
    idJogador: dados.id_jogador,
    tipo: dados.tipo,
    mensagem: dados.mensagem,
    lida: Boolean(dados.lida),
    dataCriacao: data
  };
}

export class NotificacaoRepositoryFirestore {
  /** @type {import('firebase-admin/firestore').CollectionReference} */
  #colecao;
  /** @type {import('firebase-admin/firestore').Firestore} */
  #firestore;

  /** @param {import('firebase-admin/firestore').Firestore} firestore */
  constructor(firestore) {
    this.#firestore = firestore;
    this.#colecao = firestore.collection(COLECAO_NOTIFICACOES);
  }

  /** @param {object} notificacao */
  async inserir(notificacao) {
    const referencia = await this.#colecao.add({
      id_jogador: notificacao.idJogador,
      tipo: notificacao.tipo,
      mensagem: notificacao.mensagem,
      lida: notificacao.lida,
      data_criacao: notificacao.dataCriacao
    });
    return paraNotificacao(await referencia.get());
  }

  /** @param {string} idJogador */
  async listarPorJogador(idJogador) {
    const resultado = await this.#colecao.where('id_jogador', '==', idJogador).get();
    return resultado.docs
      .map(paraNotificacao)
      .sort((a, b) => new Date(b.dataCriacao) - new Date(a.dataCriacao));
  }

  /** @param {string} idJogador */
  async marcarTodasComoLidas(idJogador) {
    const resultado = await this.#colecao
      .where('id_jogador', '==', idJogador)
      .where('lida', '==', false)
      .get();
    if (resultado.empty) {
      return;
    }
    const lote = this.#firestore.batch();
    for (const doc of resultado.docs) {
      lote.update(doc.ref, { lida: true });
    }
    await lote.commit();
  }
}
