/**
 * Rotas REST da área de Administração (RF024, RF025, RF005.4, RF015.2).
 */
import { Router } from 'express';
import { exigirAdmin } from '../middlewares/autenticar.js';

/**
 * Cria o roteador administrativo restrito a contas de Admin.
 * @param {import('../controllers/admin-controller.js').AdminController} controller
 * @param {import('express').RequestHandler} exigirAutenticacao
 * @returns {import('express').Router}
 * @see RF024
 * @see RF025
 */
export function criarAdminRoutes(controller, exigirAutenticacao) {
  const router = Router();
  router.use(exigirAutenticacao, exigirAdmin);
  router.get('/jogadores', controller.listarJogadores);
  router.post('/jogadores/:id/banir', controller.banirJogador);
  router.post('/jogadores/:id/reativar', controller.reativarJogador);
  router.delete('/jogadores/:id', controller.excluirJogador);
  router.get('/partidas', controller.listarPartidas);
  router.delete('/partidas/:id', controller.excluirPartida);
  return router;
}
