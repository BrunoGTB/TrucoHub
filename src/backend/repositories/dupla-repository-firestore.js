/**
 * Repository de duplas no Cloud Firestore (coleção "duplas").
 */
import { Timestamp } from 'firebase-admin/firestore';
import { criarChavePar } from '../models/dupla.js';

/** Nome da coleção no Firestore. */
export const COLECAO_DUPLAS = 'duplas';

/**
 * Converte a dupla do código para o documento do Firestore.
 * @param {object} dupla
 * @returns {Record<string, unknown>}
 */
function paraDocumento(dupla) {
  const mapaCampos = {
    nome: 'nome',
    idJogador1: 'id_jogador1',
    idJogador2: 'id_jogador2',
    chavePar: 'chave_par',
    status: 'status',
    dataCriacao: 'data_criacao',
    dataExpiracao: 'data_expiracao'
  };
  const documento = {};
  for (const [campoCodigo, campoBanco] of Object.entries(mapaCampos)) {
    if (dupla[campoCodigo] !== undefined) {
      documento[campoBanco] = dupla[campoCodigo];
    }
  }
  return documento;
}

/**
 * Converte um documento do Firestore em objeto Dupla.
 * @param {import('firebase-admin/firestore').DocumentSnapshot} snapshot
 * @returns {object}
 */
function paraDupla(snapshot) {
  const dados = snapshot.data();
  const paraData = (valor) => (valor instanceof Timestamp ? valor.toDate() : valor ?? null);
  return {
    id: snapshot.id,
    nome: dados.nome,
    idJogador1: dados.id_jogador1,
    idJogador2: dados.id_jogador2,
    chavePar: dados.chave_par,
    status: dados.status,
    dataCriacao: paraData(dados.data_criacao),
    dataExpiracao: paraData(dados.data_expiracao)
  };
}

export class DuplaRepositoryFirestore {
  /** @type {import('firebase-admin/firestore').CollectionReference} */
  #colecao;

  /** @param {import('firebase-admin/firestore').Firestore} firestore */
  constructor(firestore) {
    this.#colecao = firestore.collection(COLECAO_DUPLAS);
  }

  /** @param {object} dupla */
  async inserir(dupla) {
    const referencia = await this.#colecao.add(paraDocumento(dupla));
    return paraDupla(await referencia.get());
  }

  /** @param {string} id */
  async buscarPorId(id) {
    const snapshot = await this.#colecao.doc(id).get();
    return snapshot.exists ? paraDupla(snapshot) : null;
  }

  /**
   * @param {string} idJogadorA
   * @param {string} idJogadorB
   */
  async buscarPorPar(idJogadorA, idJogadorB) {
    const chave = criarChavePar(idJogadorA, idJogadorB);
    const resultado = await this.#colecao.where('chave_par', '==', chave).limit(1).get();
    return resultado.empty ? null : paraDupla(resultado.docs[0]);
  }

  /** @param {string} idJogador */
  async listarPorJogador(idJogador) {
    const [comoPrimeiro, comoSegundo] = await Promise.all([
      this.#colecao.where('id_jogador1', '==', idJogador).get(),
      this.#colecao.where('id_jogador2', '==', idJogador).get()
    ]);
    return [...comoPrimeiro.docs, ...comoSegundo.docs].map(paraDupla);
  }

  /** @returns {Promise<object[]>} */
  async listarTodas() {
    const resultado = await this.#colecao.get();
    return resultado.docs.map(paraDupla);
  }

  /**
   * @param {string} id
   * @param {object} campos
   */
  async atualizar(id, campos) {
    const referencia = this.#colecao.doc(id);
    await referencia.update(paraDocumento(campos));
    return paraDupla(await referencia.get());
  }

  /** @param {string} id */
  async excluir(id) {
    await this.#colecao.doc(id).delete();
  }
}
