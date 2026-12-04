/**
 * Middlewares de autenticação e autorização de acesso às rotas da API.
 */
import { ErroProibido } from '../errors/app-error.js';
import { PERFIL } from '../models/jogador.js';
import { MENSAGENS_AUTENTICACAO } from '../services/autenticacao-service.js';
import { CABECALHO_SESSAO_TOKEN, extrairTokenCabecalho } from '../utils/sessao.js';

/**
 * Cria o middleware que exige sessão válida e renova o token no cabeçalho (NF010).
 * @param {import('../services/autenticacao-service.js').AutenticacaoService} autenticacaoService
 * @returns {import('express').RequestHandler}
 * @see RF001
 * @see NF010
 */
export function criarMiddlewareAutenticacao(autenticacaoService) {
  return async (req, res, next) => {
    const token = extrairTokenCabecalho(req.headers.authorization);
    const { jogador, novoToken } = await autenticacaoService.validarSessao(token);
    req.jogadorAutenticado = jogador;
    req.tokenSessao = token;
    res.setHeader(CABECALHO_SESSAO_TOKEN, novoToken);
    next();
  };
}

/**
 * Garante que o jogador autenticado só altere ou exclua a própria conta (RF004.1).
 * @param {import('express').Request} req
 * @param {import('express').Response} _res
 * @param {import('express').NextFunction} next
 * @see RF004
 * @see RF005
 */
export function exigirProprioJogador(req, _res, next) {
  if (req.jogadorAutenticado?.id !== req.params.id) {
    return next(new ErroProibido(MENSAGENS_AUTENTICACAO.PERMISSAO_NEGADA));
  }
  return next();
}

/**
 * Restringe a rota a contas com perfil ADMIN (RF024.1, RF025.1).
 * @param {import('express').Request} req
 * @param {import('express').Response} _res
 * @param {import('express').NextFunction} next
 * @see RF024
 * @see RF025
 */
export function exigirAdmin(req, _res, next) {
  if (req.jogadorAutenticado?.perfil !== PERFIL.ADMIN) {
    return next(new ErroProibido('Área restrita a contas de Admin.'));
  }
  return next();
}
