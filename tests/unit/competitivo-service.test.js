/**
 * Testes unitários do CompetitivoService (RF020 a RF022, RF024.3).
 * Executar com: npm test
 */
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { JogadorService } from '../../src/backend/services/jogador-service.js';
import { AmizadeService } from '../../src/backend/services/amizade-service.js';
import { DuplaService } from '../../src/backend/services/dupla-service.js';
import { PartidaService } from '../../src/backend/services/partida-service.js';
import { JogoService } from '../../src/backend/services/jogo-service.js';
import { CompetitivoService } from '../../src/backend/services/competitivo-service.js';
import { STATUS } from '../../src/backend/models/jogador.js';
import {
  JogadorRepositoryMemoria
} from '../../src/backend/repositories/jogador-repository-memoria.js';
import {
  AmizadeRepositoryMemoria
} from '../../src/backend/repositories/amizade-repository-memoria.js';
import {
  DuplaRepositoryMemoria
} from '../../src/backend/repositories/dupla-repository-memoria.js';
import {
  PartidaRepositoryMemoria
} from '../../src/backend/repositories/partida-repository-memoria.js';
import {
  ConvitePartidaRepositoryMemoria
} from '../../src/backend/repositories/convite-partida-repository-memoria.js';
import {
  LancamentoRepositoryMemoria
} from '../../src/backend/repositories/lancamento-repository-memoria.js';

describe('CompetitivoService (RF020 a RF022)', () => {
  let jogadorRepo;
  let partidaService;
  let jogoService;
  let competitivoService;
  let j1;
  let j2;

  beforeEach(async () => {
    jogadorRepo = new JogadorRepositoryMemoria();
    const amizadeRepo = new AmizadeRepositoryMemoria();
    const duplaRepo = new DuplaRepositoryMemoria();
    const partidaRepo = new PartidaRepositoryMemoria();
    const conviteRepo = new ConvitePartidaRepositoryMemoria();
    const lancamentoRepo = new LancamentoRepositoryMemoria();

    const jogadorService = new JogadorService(jogadorRepo);
    const amizadeService = new AmizadeService(amizadeRepo, jogadorRepo);
    new DuplaService({
      duplaRepository: duplaRepo,
      jogadorRepository: jogadorRepo,
      amizadeService
    });
    partidaService = new PartidaService({
      partidaRepository: partidaRepo,
      duplaRepository: duplaRepo,
      jogadorRepository: jogadorRepo,
      conviteRepository: conviteRepo,
      amizadeService
    });
    jogoService = new JogoService({
      partidaRepository: partidaRepo,
      conviteRepository: conviteRepo,
      lancamentoRepository: lancamentoRepo,
      jogadorRepository: jogadorRepo,
      partidaService
    });
    competitivoService = new CompetitivoService({
      partidaRepository: partidaRepo,
      duplaRepository: duplaRepo,
      jogadorRepository: jogadorRepo
    });

    j1 = await jogadorService.cadastrarJogador({
      nome: 'Ana',
      apelido: 'ana',
      email: 'ana@exemplo.com',
      senha: 'segredo123',
      confirmacaoSenha: 'segredo123'
    });
    j2 = await jogadorService.cadastrarJogador({
      nome: 'Beto',
      apelido: 'beto',
      email: 'beto@exemplo.com',
      senha: 'segredo123',
      confirmacaoSenha: 'segredo123'
    });
    const pedido = await amizadeService.enviarPedido(j1.id, j2.id);
    await amizadeService.responderPedido(j2.id, pedido.id, true);
  });

  it('calcula desempenho, ranking e exclui jogador banido (RF020, RF022, RF024.3)', async () => {
    const p1 = await partidaService.criarPartida(j1.id, {
      tipo: '1x1',
      idJogadorB: j2.id,
      modoAdversario: 'convidar',
      dataHoraAgendada: new Date().toISOString()
    });
    await partidaService.responderConvitePartida(j2.id, p1.convites[0].id, true);
    await jogoService.iniciarPartida(j1.id, p1.id);
    await jogoService.registrarPontos(j1.id, p1.id, { lado: 'A', valor: 12 });
    await jogoService.finalizarPartida(j1.id, p1.id);

    const pCancelada = await partidaService.criarPartida(j1.id, {
      tipo: '1x1',
      idJogadorB: j2.id,
      modoAdversario: 'convidar',
      dataHoraAgendada: new Date().toISOString()
    });
    await partidaService.responderConvitePartida(j2.id, pCancelada.convites[0].id, true);
    await jogoService.iniciarPartida(j1.id, pCancelada.id);
    await partidaService.excluirPartida(j1.id, pCancelada.id);

    const desempenho = await competitivoService.consultarDesempenhoJogador(j1.id);
    assert.equal(desempenho.partidas, 1);
    assert.equal(desempenho.vitorias, 1);
    assert.equal(desempenho.aproveitamento, 100);
    assert.equal(desempenho.posicaoRanking, 1);

    const ranking1x1 = await competitivoService.consultarRanking({
      tipo: '1x1',
      periodo: 'semana'
    });
    assert.equal(ranking1x1.itens[0].id, j1.id);

    await jogadorRepo.atualizar(j1.id, { status: STATUS.BANIDO });
    const rankingSemBanido = await competitivoService.consultarRanking({ tipo: 'geral' });
    assert.equal(rankingSemBanido.itens.some((item) => item.id === j1.id), false);
  });
});
