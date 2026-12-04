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
import { AmizadeRepositoryMemoria } from './repositories/amizade-repository-memoria.js';
import { DuplaRepositoryMemoria } from './repositories/dupla-repository-memoria.js';
import { PartidaRepositoryMemoria } from './repositories/partida-repository-memoria.js';
import {
  ConvitePartidaRepositoryMemoria
} from './repositories/convite-partida-repository-memoria.js';
import {
  NotificacaoRepositoryMemoria
} from './repositories/notificacao-repository-memoria.js';
import { AutenticacaoService } from './services/autenticacao-service.js';
import { JogadorService } from './services/jogador-service.js';
import { AmizadeService } from './services/amizade-service.js';
import { DuplaService } from './services/dupla-service.js';
import { PartidaService } from './services/partida-service.js';
import { AutenticacaoController } from './controllers/autenticacao-controller.js';
import { JogadorController } from './controllers/jogador-controller.js';
import { AmizadeController } from './controllers/amizade-controller.js';
import { DuplaController } from './controllers/dupla-controller.js';
import { PartidaController } from './controllers/partida-controller.js';
import { NotificacaoController } from './controllers/notificacao-controller.js';
import { criarAutenticacaoRoutes } from './routes/autenticacao-routes.js';
import { criarJogadorRoutes } from './routes/jogador-routes.js';
import { criarAmizadeRoutes } from './routes/amizade-routes.js';
import { criarDuplaRoutes } from './routes/dupla-routes.js';
import { criarPartidaRoutes } from './routes/partida-routes.js';
import { criarNotificacaoRoutes } from './routes/notificacao-routes.js';
import { criarMiddlewareAutenticacao } from './middlewares/autenticar.js';
import { rotaNaoEncontrada, tratarErros } from './middlewares/tratar-erros.js';

const PASTA_BACKEND = path.dirname(fileURLToPath(import.meta.url));
const PASTA_FRONTEND = path.join(PASTA_BACKEND, '..', 'frontend');
const PASTA_ASSETS = path.join(PASTA_BACKEND, '..', '..', 'public', 'assets');

/**
 * Monta os serviços principais da aplicação a partir dos repositories injetados.
 * @param {object} dependencias
 * @returns {object}
 */
function criarServicos(dependencias) {
  const {
    jogadorRepository,
    amizadeRepository = new AmizadeRepositoryMemoria(),
    duplaRepository = new DuplaRepositoryMemoria(),
    partidaRepository = new PartidaRepositoryMemoria(),
    convitePartidaRepository = new ConvitePartidaRepositoryMemoria(),
    notificacaoRepository = new NotificacaoRepositoryMemoria(),
    autenticacaoService,
    sessaoSegredo,
    agora
  } = dependencias;
  const relogio = agora ? () => new Date(agora()) : () => new Date();
  const servicoAutenticacao = autenticacaoService
    ?? new AutenticacaoService(jogadorRepository, { segredo: sessaoSegredo, agora });
  const jogadorService = new JogadorService(jogadorRepository, {
    amizadeRepository,
    partidaRepository,
    duplaRepository
  });
  const amizadeService = new AmizadeService(
    amizadeRepository,
    jogadorRepository,
    { agora: relogio }
  );
  const duplaService = new DuplaService({
    duplaRepository,
    jogadorRepository,
    amizadeService,
    notificacaoRepository,
    agora: relogio
  });
  const partidaService = new PartidaService({
    partidaRepository,
    duplaRepository,
    jogadorRepository,
    conviteRepository: convitePartidaRepository,
    amizadeService,
    notificacaoRepository,
    agora: relogio
  });
  return {
    servicoAutenticacao,
    jogadorService,
    amizadeService,
    duplaService,
    partidaService,
    notificacaoRepository
  };
}

/**
 * Cria a aplicação Express.
 * @param {object} dependencias Repositories e opções opcionais de teste.
 * @returns {import('express').Express}
 */
export function criarApp(dependencias) {
  const app = express();
  app.use(express.json());

  const servicos = criarServicos(dependencias);
  const exigirAutenticacao = criarMiddlewareAutenticacao(servicos.servicoAutenticacao);

  app.use(
    '/api/auth',
    criarAutenticacaoRoutes(
      new AutenticacaoController(servicos.servicoAutenticacao),
      exigirAutenticacao
    )
  );
  app.use(
    '/api/jogadores',
    criarJogadorRoutes(
      new JogadorController(servicos.jogadorService, servicos.servicoAutenticacao),
      exigirAutenticacao
    )
  );
  app.use(
    '/api/amizades',
    criarAmizadeRoutes(new AmizadeController(servicos.amizadeService), exigirAutenticacao)
  );
  app.use(
    '/api/duplas',
    criarDuplaRoutes(new DuplaController(servicos.duplaService), exigirAutenticacao)
  );
  app.use(
    '/api/partidas',
    criarPartidaRoutes(new PartidaController(servicos.partidaService), exigirAutenticacao)
  );
  app.use(
    '/api/notificacoes',
    criarNotificacaoRoutes(
      new NotificacaoController(servicos.notificacaoRepository),
      exigirAutenticacao
    )
  );
  app.use('/api', rotaNaoEncontrada);

  app.use(express.static(path.join(PASTA_FRONTEND, 'pages')));
  app.use('/css', express.static(path.join(PASTA_FRONTEND, 'css')));
  app.use('/js', express.static(path.join(PASTA_FRONTEND, 'js')));
  app.use('/assets', express.static(PASTA_ASSETS));

  app.use(tratarErros);
  return app;
}
