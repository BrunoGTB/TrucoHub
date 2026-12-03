/**
 * Geração e verificação de token de sessão assinado com HMAC-SHA256,
 * usando apenas o módulo nativo node:crypto.
 *
 * Formato: "<payload em base64url>.<assinatura em base64url>".
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

/** Duração da sessão sem interação: 30 minutos (NF010). */
export const DURACAO_SESSAO_MS = 30 * 60 * 1000;

/** Cabeçalho HTTP usado para enviar o token renovado ao cliente. */
export const CABECALHO_SESSAO_TOKEN = 'X-Sessao-Token';

/** Prefixo padrão do cabeçalho Authorization. */
export const PREFIXO_BEARER = 'Bearer ';

/** Separador entre o payload codificado e a assinatura HMAC. */
export const SEPARADOR_TOKEN = '.';

/**
 * Assina os dados codificados com HMAC-SHA256 em base64url.
 * @param {string} dadosBase64
 * @param {string} segredo
 * @returns {string}
 */
function assinarPayload(dadosBase64, segredo) {
  return createHmac('sha256', segredo).update(dadosBase64).digest('base64url');
}

/**
 * Gera um token de sessão assinado para o jogador autenticado.
 * @param {{ id: string, perfil: string }} jogador
 * @param {string} segredo
 * @param {number} [agora]
 * @returns {string}
 * @see RF001
 * @see NF010
 */
export function gerarTokenSessao(jogador, segredo, agora = Date.now()) {
  const payload = {
    id: jogador.id,
    perfil: jogador.perfil,
    iat: agora,
    exp: agora + DURACAO_SESSAO_MS
  };
  const dadosBase64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const assinatura = assinarPayload(dadosBase64, segredo);
  return `${dadosBase64}${SEPARADOR_TOKEN}${assinatura}`;
}

/**
 * Verifica a assinatura e o prazo de validade do token de sessão.
 * @param {string} token
 * @param {string} segredo
 * @param {number} [agora]
 * @returns {{ id: string, perfil: string, iat: number, exp: number }|null}
 * @see RF001
 * @see NF010
 */
export function verificarTokenSessao(token, segredo, agora = Date.now()) {
  if (typeof token !== 'string' || !token.includes(SEPARADOR_TOKEN)) {
    return null;
  }
  const partes = token.split(SEPARADOR_TOKEN);
  if (partes.length !== 2) {
    return null;
  }
  const [dadosBase64, assinaturaInformada] = partes;
  const assinaturaEsperada = assinarPayload(dadosBase64, segredo);
  const bufferInformado = Buffer.from(assinaturaInformada);
  const bufferEsperado = Buffer.from(assinaturaEsperada);
  if (bufferInformado.length !== bufferEsperado.length) {
    return null;
  }
  if (!timingSafeEqual(bufferInformado, bufferEsperado)) {
    return null;
  }
  return extrairPayloadValido(dadosBase64, agora);
}

/**
 * Decodifica o payload JSON e confere se ainda não expirou.
 * @param {string} dadosBase64
 * @param {number} agora
 * @returns {{ id: string, perfil: string, iat: number, exp: number }|null}
 */
function extrairPayloadValido(dadosBase64, agora) {
  try {
    const payload = JSON.parse(Buffer.from(dadosBase64, 'base64url').toString('utf8'));
    if (!payload?.id || typeof payload.exp !== 'number' || payload.exp <= agora) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

/**
 * Extrai o token Bearer do cabeçalho Authorization.
 * @param {string|undefined} cabecalhoAutorizacao
 * @returns {string|null}
 */
export function extrairTokenCabecalho(cabecalhoAutorizacao) {
  if (typeof cabecalhoAutorizacao !== 'string') {
    return null;
  }
  if (!cabecalhoAutorizacao.startsWith(PREFIXO_BEARER)) {
    return null;
  }
  const token = cabecalhoAutorizacao.slice(PREFIXO_BEARER.length).trim();
  return token || null;
}
