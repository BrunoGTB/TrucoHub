/**
 * Modelo da entidade Dupla (tabela/coleção "duplas").
 *
 * Campos conforme o Dicionário de Dados do Documento de Requisitos:
 * id, nome, id_jogador1, id_jogador2, status, data_criacao e data_expiracao.
 */

/** Situações possíveis de uma dupla. */
export const STATUS_DUPLA = Object.freeze({
  PENDENTE: 'PENDENTE',
  ATIVA: 'ATIVA'
});

/** Tamanho máximo permitido para o nome da dupla. */
export const LIMITE_NOME_DUPLA = 40;

/** Prazo para o parceiro responder ao convite de dupla: 3 minutos (NF007). */
export const TEMPO_EXPIRACAO_CONVITE_MS = 180 * 1000;

/**
 * Gera chave única e ordenada para o par de jogadores (RF009.2).
 * @param {string} idJogadorA
 * @param {string} idJogadorB
 * @returns {string}
 */
export function criarChavePar(idJogadorA, idJogadorB) {
  return [idJogadorA, idJogadorB].sort().join(':');
}

/**
 * Monta uma nova dupla com status PENDENTE e prazo de 3 minutos.
 * @param {{ nome: string, idJogador1: string, idJogador2: string, agora?: Date }} dados
 * @returns {object}
 * @see RF009
 * @see NF007
 */
export function criarDupla({ nome, idJogador1, idJogador2, agora = new Date() }) {
  return {
    nome,
    idJogador1,
    idJogador2,
    chavePar: criarChavePar(idJogador1, idJogador2),
    status: STATUS_DUPLA.PENDENTE,
    dataCriacao: agora,
    dataExpiracao: new Date(agora.getTime() + TEMPO_EXPIRACAO_CONVITE_MS)
  };
}

/**
 * Indica se o convite de dupla pendente já passou do prazo de 3 minutos.
 * @param {{ status: string, dataExpiracao: Date }} dupla
 * @param {Date} [agora]
 * @returns {boolean}
 * @see RF010
 * @see NF007
 */
export function estaConviteDuplaExpirado(dupla, agora = new Date()) {
  if (dupla.status !== STATUS_DUPLA.PENDENTE) {
    return false;
  }
  return new Date(dupla.dataExpiracao).getTime() <= agora.getTime();
}
