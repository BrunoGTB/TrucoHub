/**
 * Rotas REST de autenticação e sessão do Jogador (RF001).
 *
 * | Método | Caminho           | Ação                       | Requisito |
 * |--------|-------------------|----------------------------|-----------|
 * | POST   | /api/auth/login   | Autenticar jogador         | RF001     |
 * | GET    | /api/auth/sessao  | Consultar sessão ativa     | RF001     |
 * | POST   | /api/auth/logout  | Encerrar sessão            | RF001.3   |
 */
import { Router } from 'express';

/**
 * Cria o roteador de autenticação ligado ao controller e ao middleware de sessão.
 * @param {import('../controllers/autenticacao-controller.js').AutenticacaoController} controller
 * @param {import('express').RequestHandler} exigirAutenticacao
 * @returns {import('express').Router}
 * @see RF001
 */
export function criarAutenticacaoRoutes(controller, exigirAutenticacao) {
  const router = Router();
  router.post('/login', controller.entrar);
  router.get('/sessao', exigirAutenticacao, controller.consultarSessao);
  router.post('/logout', exigirAutenticacao, controller.sair);
  return router;
}
