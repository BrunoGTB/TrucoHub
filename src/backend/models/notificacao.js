/**
 * Modelo de Notificação exibida na tela de Convites e Notificações (T06).
 */

/** Tipos de aviso exibidos ao jogador. */
export const TIPO_NOTIFICACAO = Object.freeze({
  DUPLA: 'DUPLA',
  PARTIDA: 'PARTIDA',
  ADMINISTRACAO: 'ADMINISTRACAO'
});

/**
 * Monta uma notificação para um jogador específico.
 * @param {{ idJogador: string, tipo: string, mensagem: string, agora?: Date }} dados
 * @returns {{
 *   idJogador: string,
 *   tipo: string,
 *   mensagem: string,
 *   lida: boolean,
 *   dataCriacao: Date
 * }}
 */
export function criarNotificacao({ idJogador, tipo, mensagem, agora = new Date() }) {
  return {
    idJogador,
    tipo,
    mensagem,
    lida: false,
    dataCriacao: agora
  };
}
