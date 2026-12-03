/**
 * Modelo da entidade Lancamento (tabela/coleção "lancamentos").
 *
 * Registra cada mão lançada no placar da partida (RF018, RF022.4).
 */

/** Valores permitidos por mão no truco (RF018.1). */
export const VALORES_DE_MAO = Object.freeze([1, 3, 6, 9, 12]);

/**
 * Monta um novo lançamento de pontos para uma partida.
 * @param {{ idPartida: string, lado: 'A'|'B', valor: number, ordem: number, agora?: Date }} dados
 * @returns {object}
 * @see RF018
 */
export function criarLancamento({ idPartida, lado, valor, ordem, agora = new Date() }) {
  return {
    idPartida,
    lado,
    valor,
    ordem,
    dataHora: agora
  };
}
