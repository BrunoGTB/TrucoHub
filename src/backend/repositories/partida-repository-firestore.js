/**
 * Repository de partidas no Cloud Firestore (coleção "partidas").
 */
import { Timestamp } from 'firebase-admin/firestore';
import { STATUS_PARTIDA } from '../models/partida.js';

/** Nome da coleção no Firestore. */
export const COLECAO_PARTIDAS = 'partidas';

/**
 * Converte a partida do código para o documento do Firestore.
 * @param {object} partida
 * @returns {Record<string, unknown>}
 */
function paraDocumento(partida) {
  const mapaCampos = {
    tipo: 'tipo',
    idCriador: 'id_criador',
    idDuplaA: 'id_dupla_a',
    idDuplaB: 'id_dupla_b',
    idJogadorA: 'id_jogador_a',
    idJogadorB: 'id_jogador_b',
    dataHoraAgendada: 'data_hora_agendada',
    limitePontos: 'limite_pontos',
    pontosA: 'pontos_a',
    pontosB: 'pontos_b',
    status: 'status',
    ladoVencedor: 'lado_vencedor',
    dataHoraInicio: 'data_hora_inicio',
    dataHoraFim: 'data_hora_fim'
  };
  const documento = {};
  for (const [campoCodigo, campoBanco] of Object.entries(mapaCampos)) {
    if (partida[campoCodigo] !== undefined) {
      documento[campoBanco] = partida[campoCodigo];
    }
  }
  return documento;
}

/**
 * Converte um documento do Firestore em objeto Partida.
 * @param {import('firebase-admin/firestore').DocumentSnapshot} snapshot
 * @returns {object}
 */
function paraPartida(snapshot) {
  const dados = snapshot.data();
  const paraData = (valor) => (valor instanceof Timestamp ? valor.toDate() : valor ?? null);
  return {
    id: snapshot.id,
    tipo: dados.tipo,
    idCriador: dados.id_criador,
    idDuplaA: dados.id_dupla_a ?? null,
    idDuplaB: dados.id_dupla_b ?? null,
    idJogadorA: dados.id_jogador_a ?? null,
    idJogadorB: dados.id_jogador_b ?? null,
    dataHoraAgendada: paraData(dados.data_hora_agendada),
    limitePontos: dados.limite_pontos,
    pontosA: dados.pontos_a ?? 0,
    pontosB: dados.pontos_b ?? 0,
    status: dados.status,
    ladoVencedor: dados.lado_vencedor ?? null,
    dataHoraInicio: paraData(dados.data_hora_inicio),
    dataHoraFim: paraData(dados.data_hora_fim)
  };
}

export class PartidaRepositoryFirestore {
  /** @type {import('firebase-admin/firestore').CollectionReference} */
  #colecao;

  /** @param {import('firebase-admin/firestore').Firestore} firestore */
  constructor(firestore) {
    this.#colecao = firestore.collection(COLECAO_PARTIDAS);
  }

  /** @param {object} partida */
  async inserir(partida) {
    const referencia = await this.#colecao.add(paraDocumento(partida));
    return paraPartida(await referencia.get());
  }

  /** @param {string} id */
  async buscarPorId(id) {
    const snapshot = await this.#colecao.doc(id).get();
    return snapshot.exists ? paraPartida(snapshot) : null;
  }

  /** @returns {Promise<object[]>} */
  async listarTodas() {
    const resultado = await this.#colecao.get();
    return resultado.docs.map(paraPartida);
  }

  /** @returns {Promise<object[]>} */
  async listarEmEspera() {
    const resultado = await this.#colecao
      .where('status', '==', STATUS_PARTIDA.EM_ESPERA)
      .get();
    return resultado.docs.map(paraPartida);
  }

  /**
   * @param {string} idJogador
   * @param {string[]} idsDuplas
   * @returns {Promise<object[]>}
   */
  async listarPorJogadorOuDuplas(idJogador, idsDuplas) {
    const conjuntoDuplas = new Set(idsDuplas);
    const todas = await this.listarTodas();
    return todas.filter((partida) =>
      partida.idCriador === idJogador ||
      partida.idJogadorA === idJogador ||
      partida.idJogadorB === idJogador ||
      conjuntoDuplas.has(partida.idDuplaA) ||
      conjuntoDuplas.has(partida.idDuplaB)
    );
  }

  /**
   * @param {string} id
   * @param {object} campos
   */
  async atualizar(id, campos) {
    const referencia = this.#colecao.doc(id);
    await referencia.update(paraDocumento(campos));
    return paraPartida(await referencia.get());
  }

  /** @param {string} id */
  async excluir(id) {
    await this.#colecao.doc(id).delete();
  }
}
