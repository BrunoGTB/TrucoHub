/**
 * Rotas REST do módulo de Dupla (RF009 a RF011).
 */
import { Router } from 'express';

/**
 * Cria o roteador de duplas protegido por autenticação.
 * @param {import('../controllers/dupla-controller.js').DuplaController} controller
 * @param {import('express').RequestHandler} exigirAutenticacao
 * @returns {import('express').Router}
 * @see RF009
 * @see RF010
 * @see RF011
 */
export function criarDuplaRoutes(controller, exigirAutenticacao) {
  const router = Router();
  router.use(exigirAutenticacao);
  router.get('/', controller.listar);
  router.get('/amigos', controller.listarDosAmigos);
  router.get('/:id', controller.consultar);
  router.post('/', controller.formar);
  router.post('/:id/responder', controller.responder);
  return router;
}
