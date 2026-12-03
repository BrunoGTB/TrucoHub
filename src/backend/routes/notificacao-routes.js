/**
 * Rotas REST de notificações.
 */
import { Router } from 'express';

/**
 * Cria o roteador de notificações protegido por autenticação.
 * @param {import('../controllers/notificacao-controller.js').NotificacaoController} controller
 * @param {import('express').RequestHandler} exigirAutenticacao
 * @returns {import('express').Router}
 */
export function criarNotificacaoRoutes(controller, exigirAutenticacao) {
  const router = Router();
  router.use(exigirAutenticacao);
  router.get('/', controller.listar);
  router.post('/ler', controller.marcarLidas);
  return router;
}
