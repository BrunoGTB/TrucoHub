/**
 * Modelo da entidade Partida (tabela/coleção "partidas").
 *
 * Tabela principal do CRUD de três tabelas (Partida, Dupla e Jogador, RF012 a RF015).
 */

/** Tipos de partida suportados. */
export const TIPO_PARTIDA = Object.freeze({
  DUPLAS: '2x2',
  INDIVIDUAL: '1x1'
});

/** Situações possíveis da partida. */
export const STATUS_PARTIDA = Object.freeze({
  EM_ESPERA: 'EM_ESPERA',
  AGENDADA: 'AGENDADA',
  EM_ANDAMENTO: 'EM_ANDAMENTO',
  FINALIZADA: 'FINALIZADA',
  CANCELADA: 'CANCELADA'
});

/** Pontuação fixa que encerra uma partida (RF012.5). */
export const LIMITE_PONTOS = 12;

/** Lados da mesa de truco. */
export const LADO = Object.freeze({
  A: 'A',
  B: 'B'
});

/** Status que indicam partida ainda não encerrada (RF005.2). */
export const STATUS_PARTIDA_ABERTA = Object.freeze([
  STATUS_PARTIDA.EM_ESPERA,
  STATUS_PARTIDA.AGENDADA,
  STATUS_PARTIDA.EM_ANDAMENTO
]);

/**
 * Monta uma nova partida com placar inicial 0 x 0 e limite de 12 pontos.
 * @param {{
 *   tipo: string,
 *   idCriador: string,
 *   idDuplaA?: string|null,
 *   idDuplaB?: string|null,
 *   idJogadorA?: string|null,
 *   idJogadorB?: string|null,
 *   dataHoraAgendada: Date,
 *   status: string
 * }} dados
 * @returns {object}
 * @see RF012
 */
export function criarPartida(dados) {
  return {
    tipo: dados.tipo,
    idCriador: dados.idCriador,
    idDuplaA: dados.idDuplaA ?? null,
    idDuplaB: dados.idDuplaB ?? null,
    idJogadorA: dados.idJogadorA ?? null,
    idJogadorB: dados.idJogadorB ?? null,
    dataHoraAgendada: dados.dataHoraAgendada,
    limitePontos: LIMITE_PONTOS,
    pontosA: 0,
    pontosB: 0,
    status: dados.status,
    ladoVencedor: null,
    dataHoraInicio: null,
    dataHoraFim: null
  };
}

/**
 * Monta o texto legível do confronto (ex.: "Dupla A × Dupla B" ou "Dupla A × Em espera").
 * @param {object} partida
 * @param {Map<string, object>} mapaDuplas
 * @param {Map<string, object>} mapaJogadores
 * @returns {string}
 */
export function montarConfronto(partida, mapaDuplas, mapaJogadores) {
  const nomeLadoA = obterNomeLado(partida, LADO.A, mapaDuplas, mapaJogadores);
  const nomeLadoB = obterNomeLado(partida, LADO.B, mapaDuplas, mapaJogadores) || 'Em espera';
  return `${nomeLadoA} × ${nomeLadoB}`;
}

/**
 * Obtém o nome de exibição de um lado da partida (dupla em 2x2 ou jogador em 1x1).
 * @param {object} partida
 * @param {'A'|'B'} lado
 * @param {Map<string, object>} mapaDuplas
 * @param {Map<string, object>} mapaJogadores
 * @returns {string|null}
 */
export function obterNomeLado(partida, lado, mapaDuplas, mapaJogadores) {
  if (partida.tipo === TIPO_PARTIDA.DUPLAS) {
    const idDupla = lado === LADO.A ? partida.idDuplaA : partida.idDuplaB;
    return idDupla ? mapaDuplas.get(idDupla)?.nome ?? 'Dupla' : null;
  }
  const idJogador = lado === LADO.A ? partida.idJogadorA : partida.idJogadorB;
  if (!idJogador) {
    return null;
  }
  const jogador = mapaJogadores.get(idJogador);
  return jogador ? jogador.nome : 'Jogador excluído';
}
