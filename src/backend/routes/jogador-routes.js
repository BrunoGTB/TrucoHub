/**
 * Rotas REST da conta do Jogador (CRUD de uma tabela).
 *
 * | Método | Caminho              | Ação                     | Requisito |
 * |--------|----------------------|--------------------------|-----------|
 * | POST   | /api/jogadores       | Cadastrar jogador        | RF002     |
 * | GET    | /api/jogadores       | Buscar jogadores (?busca)| RF003     |
 * | GET    | /api/jogadores/:id   | Consultar jogador        | RF003     |
 * | PATCH  | /api/jogadores/:id   | Alterar jogador          | RF004     |
 * | DELETE | /api/jogadores/:id   | Excluir jogador          | RF005     |
 */
import { Router } from 'express';
import { exigirProprioJogador } from '../middlewares/autenticar.js';

/**
 * Cria o roteador de jogadores ligado ao controller informado.
 * Apenas o cadastro é público; as demais rotas exigem sessão ativa (RF001.1).
 * @param {import('../controllers/jogador-controller.js').JogadorController} controller
 * @param {import('express').RequestHandler} exigirAutenticacao
 * @returns {import('express').Router}
 */
export function criarJogadorRoutes(controller, exigirAutenticacao) {
  const router = Router();
  router.post('/', controller.cadastrar);
  router.get('/', exigirAutenticacao, controller.listar);
  router.get('/:id', exigirAutenticacao, controller.consultar);
  router.patch('/:id', exigirAutenticacao, exigirProprioJogador, controller.alterar);
  router.delete('/:id', exigirAutenticacao, exigirProprioJogador, controller.excluir);
  return router;
}
