/**
 * Modelo da entidade Amizade (tabela/coleção "amizades").
 *
 * Campos conforme o Dicionário de Dados do Documento de Requisitos:
 * id, id_solicitante, id_destinatario, status, data_pedido e data_resposta.
 */

/** Situações de uma solicitação de amizade. */
export const STATUS_AMIZADE = Object.freeze({
  PENDENTE: 'PENDENTE',
  ACEITA: 'ACEITA'
});

/**
 * Monta um novo pedido de amizade com status PENDENTE.
 * @param {{ idSolicitante: string, idDestinatario: string, agora?: Date }} dados
 * @returns {{
 *   idSolicitante: string,
 *   idDestinatario: string,
 *   status: string,
 *   dataPedido: Date,
 *   dataResposta: Date|null
 * }}
 * @see RF006
 */
export function criarAmizade({ idSolicitante, idDestinatario, agora = new Date() }) {
  return {
    idSolicitante,
    idDestinatario,
    status: STATUS_AMIZADE.PENDENTE,
    dataPedido: agora,
    dataResposta: null
  };
}
