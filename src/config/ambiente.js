/**
 * Lê as variáveis de ambiente usadas pelo backend e aplica valores padrão.
 *
 * As variáveis podem vir do sistema ou do arquivo .env
 * (carregado com `node --env-file=.env`, veja .env.example).
 */

/** Porta usada quando PORT não é informada. */
const PORTA_PADRAO = 3000;

/** Segredo padrão para assinatura dos tokens de sessão em ambiente local. */
const SEGREDO_SESSAO_PADRAO = 'trucohub-segredo-desenvolvimento-local';

/** Tipos de banco aceitos em BANCO_DADOS. */
export const TIPO_BANCO = Object.freeze({
  MEMORIA: 'memoria',
  FIRESTORE: 'firestore'
});

/**
 * Configuração do ambiente, já validada.
 * @type {{
 *   porta: number,
 *   bancoDados: string,
 *   sessaoSegredo: string,
 *   adminEmail: string,
 *   adminSenha: string
 * }}
 */
export const ambiente = Object.freeze({
  porta: Number(process.env.PORT) || PORTA_PADRAO,
  bancoDados: process.env.BANCO_DADOS || TIPO_BANCO.MEMORIA,
  sessaoSegredo: process.env.SESSAO_SEGREDO || SEGREDO_SESSAO_PADRAO,
  adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  adminSenha: process.env.ADMIN_SENHA || ''
});
