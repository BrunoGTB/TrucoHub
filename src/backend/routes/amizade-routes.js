/**
 * Rotas REST do módulo de Amizade (RF006 a RF008).
 */
import { Router } from 'express';

/**
 * Cria o roteador de amizades protegido por autenticação.
 * @param {import('../controllers/amizade-controller.js').AmizadeController} controller
 * @param {import('express').RequestHandler} exigirAutenticacao
 * @returns {import('express').Router}
 * @see RF006
 * @see RF007
 * @see RF008
 */
export function criarAmizadeRoutes(controller, exigirAutenticacao) {
  const router = Router();
  router.use(exigirAutenticacao);
  router.get('/', controller.listar);
  router.post('/', controller.enviarPedido);
  router.post('/:id/responder', controller.responder);
  router.delete('/:id', controller.excluir);
  return router;
}
