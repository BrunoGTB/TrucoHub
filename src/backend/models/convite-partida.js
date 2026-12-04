/**
 * Modelo da entidade ConvitePartida (tabela/coleção "convites_partida").
 *
 * Tabela intermediária do relacionamento N:N entre Partida e Jogador (RF012, RF016).
 */
import { TEMPO_EXPIRACAO_CONVITE_MS } from './dupla.js';

/** Situações possíveis de um convite de partida. */
export const STATUS_CONVITE = Object.freeze({
  PENDENTE: 'PENDENTE',
  ACEITO: 'ACEITO',
  RECUSADO: 'RECUSADO',
  EXPIRADO: 'EXPIRADO'
});

/**
 * Monta um convite de partida pendente com validade de 3 minutos (NF007).
 * @param {{ idPartida: string, idJogador: string, agora?: Date }} dados
 * @returns {object}
 * @see RF012
 * @see RF016
 * @see NF007
 */
export function criarConvitePartida({ idPartida, idJogador, agora = new Date() }) {
  return {
    idPartida,
    idJogador,
    status: STATUS_CONVITE.PENDENTE,
    dataEnvio: agora,
    dataExpiracao: new Date(agora.getTime() + TEMPO_EXPIRACAO_CONVITE_MS),
    dataResposta: null
  };
}

/**
 * Indica se o convite de partida pendente ultrapassou o prazo de 3 minutos.
 * @param {{ status: string, dataExpiracao: Date }} convite
 * @param {Date} [agora]
 * @returns {boolean}
 * @see RF016
 * @see NF007
 */
export function estaConvitePartidaExpirado(convite, agora = new Date()) {
  if (convite.status !== STATUS_CONVITE.PENDENTE) {
    return false;
  }
  return new Date(convite.dataExpiracao).getTime() <= agora.getTime();
}
