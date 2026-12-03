/**
 * Monta a aplicação Express: middlewares, rotas da API e arquivos do frontend.
 *
 * As dependências são criadas de fora para dentro
 * (repository -> service -> controller -> routes), o que permite trocar o
 * repository nos testes sem alterar as outras camadas.
 */
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AutenticacaoService } from './services/autenticacao-service.js';
import { JogadorService } from './services/jogador-service.js';
import { AutenticacaoController } from './controllers/autenticacao-controller.js';
import { JogadorController } from './controllers/jogador-controller.js';
import { criarAutenticacaoRoutes } from './routes/autenticacao-routes.js';
import { criarJogadorRoutes } from './routes/jogador-routes.js';
import { criarMiddlewareAutenticacao } from './middlewares/autenticar.js';
import { rotaNaoEncontrada, tratarErros } from './middlewares/tratar-erros.js';

const PASTA_BACKEND = path.dirname(fileURLToPath(import.meta.url));
const PASTA_FRONTEND = path.join(PASTA_BACKEND, '..', 'frontend');
const PASTA_ASSETS = path.join(PASTA_BACKEND, '..', '..', 'public', 'assets');

/**
 * Cria a aplicação Express.
 * @param {{
 *   jogadorRepository: object,
 *   autenticacaoService?: AutenticacaoService,
 *   sessaoSegredo?: string,
 *   agora?: () => number
 * }} dependencias Dependências injetadas na aplicação.
 * @returns {import('express').Express}
 */
export function criarApp({ jogadorRepository, autenticacaoService, sessaoSegredo, agora }) {
  const app = express();
  app.use(express.json());

  const servicoAutenticacao = autenticacaoService
    ?? new AutenticacaoService(jogadorRepository, { segredo: sessaoSegredo, agora });
  const exigirAutenticacao = criarMiddlewareAutenticacao(servicoAutenticacao);

  const autenticacaoController = new AutenticacaoController(servicoAutenticacao);
  app.use('/api/auth', criarAutenticacaoRoutes(autenticacaoController, exigirAutenticacao));

  const jogadorService = new JogadorService(jogadorRepository);
  const jogadorController = new JogadorController(jogadorService, servicoAutenticacao);
  app.use('/api/jogadores', criarJogadorRoutes(jogadorController, exigirAutenticacao));
  app.use('/api', rotaNaoEncontrada);

  // Frontend estático: as páginas ficam na raiz do site, como no deploy do Netlify.
  app.use(express.static(path.join(PASTA_FRONTEND, 'pages')));
  app.use('/css', express.static(path.join(PASTA_FRONTEND, 'css')));
  app.use('/js', express.static(path.join(PASTA_FRONTEND, 'js')));
  app.use('/assets', express.static(PASTA_ASSETS));

  app.use(tratarErros);
  return app;
}
