/**
 * Rotas REST do módulo competitivo: desempenho e ranking (RF020 a RF022).
 */
import { Router } from 'express';

/**
 * Cria o roteador competitivo protegido por autenticação.
 * @param {import('../controllers/competitivo-controller.js').CompetitivoController} controller
 * @param {import('express').RequestHandler} exigirAutenticacao
 * @returns {import('express').Router}
 * @see RF020
 * @see RF021
 * @see RF022
 */
export function criarCompetitivoRoutes(controller, exigirAutenticacao) {
  const router = Router();
  router.use(exigirAutenticacao);
  router.get('/desempenho/jogador/:id', controller.desempenhoJogador);
  router.get('/desempenho/dupla/:id', controller.desempenhoDupla);
  router.get('/ranking', controller.ranking);
  return router;
}
