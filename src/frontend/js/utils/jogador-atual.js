/**
 * Sessão e dados do jogador autenticado no navegador (RF001).
 *
 * O token assinado e o resumo do jogador ficam no localStorage. Quando o
 * armazenamento estiver bloqueado (ex.: navegação privada), as funções
 * tratam a falha sem quebrar a página.
 */

/** Chave do jogador autenticado no armazenamento local do navegador. */
const CHAVE_JOGADOR_ATUAL = 'trucohub.jogadorAtual';

/** Chave do token de sessão no armazenamento local do navegador. */
const CHAVE_TOKEN_SESSAO = 'trucohub.tokenSessao';

/**
 * @typedef {{
 *   id: string, nome: string, apelido: string, perfil?: string, fotoUrl?: string|null
 * }} JogadorAtual
 */

/** @returns {JogadorAtual | null} */
export function lerJogadorAtual() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_JOGADOR_ATUAL));
  } catch {
    return null;
  }
}

/**
 * Guarda (ou limpa, com null) o jogador autenticado.
 * @param {JogadorAtual | null} jogador
 */
export function salvarJogadorAtual(jogador) {
  try {
    if (jogador) {
      const { id, nome, apelido, perfil = 'JOGADOR', fotoUrl = null } = jogador;
      localStorage.setItem(
        CHAVE_JOGADOR_ATUAL,
        JSON.stringify({ id, nome, apelido, perfil, fotoUrl })
      );
    } else {
      localStorage.removeItem(CHAVE_JOGADOR_ATUAL);
    }
  } catch {
    // Armazenamento bloqueado: segue sem persistir o jogador.
  }
}

/**
 * Lê o token de sessão salvo no navegador.
 * @returns {string | null}
 * @see RF001
 */
export function lerTokenSessao() {
  try {
    return localStorage.getItem(CHAVE_TOKEN_SESSAO);
  } catch {
    return null;
  }
}

/**
 * Salva (ou remove, com null) o token de sessão no navegador.
 * @param {string | null} token
 * @see RF001
 * @see NF010
 */
export function salvarTokenSessao(token) {
  try {
    if (token) {
      localStorage.setItem(CHAVE_TOKEN_SESSAO, token);
    } else {
      localStorage.removeItem(CHAVE_TOKEN_SESSAO);
    }
  } catch {
    // Armazenamento bloqueado: segue sem persistir o token.
  }
}

/**
 * Remove o token e os dados do jogador autenticado ao encerrar a sessão.
 * @see RF001
 */
export function limparSessao() {
  salvarJogadorAtual(null);
  salvarTokenSessao(null);
}

/**
 * Diz se o jogador informado é o jogador autenticado.
 * @param {string} id
 * @returns {boolean}
 */
export function ehJogadorAtual(id) {
  return lerJogadorAtual()?.id === id;
}
