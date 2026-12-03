/**
 * Rotas REST do módulo de Partida (RF012 a RF016, RF023).
 */
import { Router } from 'express';

/**
 * Cria o roteador de partidas protegido por autenticação.
 * @param {import('../controllers/partida-controller.js').PartidaController} controller
 * @param {import('express').RequestHandler} exigirAutenticacao
 * @returns {import('express').Router}
 * @see RF012
 * @see RF013
 * @see RF014
 * @see RF015
 * @see RF016
 * @see RF023
 */
export function criarPartidaRoutes(controller, exigirAutenticacao) {
  const router = Router();
  router.use(exigirAutenticacao);
  router.get('/', controller.listar);
  router.get('/espera', controller.listarEmEspera);
  router.get('/convites', controller.listarConvites);
  router.get('/:id', controller.consultar);
  router.post('/', controller.criar);
  router.patch('/:id', controller.alterar);
  router.delete('/:id', controller.excluir);
  router.post('/:id/entrar', controller.entrarEmEspera);
  router.post('/:id/iniciar', controller.iniciar);
  router.get('/:id/placar', controller.consultarPlacar);
  router.post('/:id/pontos', controller.registrarPontos);
  router.delete('/:id/pontos/ultimo', controller.desfazerPonto);
  router.post('/:id/finalizar', controller.finalizar);
  router.post('/convites/:id/responder', controller.responderConvite);
  return router;
}
