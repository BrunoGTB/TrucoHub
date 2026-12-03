/**
 * Testes unitários do AdminService (RF024, RF025, RF005.4, RF015.2).
 * Executar com: npm test
 */
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { PERFIL, STATUS } from '../../src/backend/models/jogador.js';
import { JogadorService } from '../../src/backend/services/jogador-service.js';
import { AmizadeService } from '../../src/backend/services/amizade-service.js';
import { DuplaService } from '../../src/backend/services/dupla-service.js';
import { PartidaService } from '../../src/backend/services/partida-service.js';
import { JogoService } from '../../src/backend/services/jogo-service.js';
import { AdminService, MENSAGENS_ADMIN } from '../../src/backend/services/admin-service.js';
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
import {
  NotificacaoRepositoryMemoria
} from '../../src/backend/repositories/notificacao-repository-memoria.js';

describe('AdminService (RF024, RF025, RF005.4, RF015.2)', () => {
  let jogadorRepo;
  let partidaService;
  let jogoService;
  let adminService;
  let admin;
  let j1;
  let j2;

  beforeEach(async () => {
    jogadorRepo = new JogadorRepositoryMemoria();
    const amizadeRepo = new AmizadeRepositoryMemoria();
    const duplaRepo = new DuplaRepositoryMemoria();
    const partidaRepo = new PartidaRepositoryMemoria();
    const conviteRepo = new ConvitePartidaRepositoryMemoria();
    const lancamentoRepo = new LancamentoRepositoryMemoria();
    const notificacaoRepo = new NotificacaoRepositoryMemoria();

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
    adminService = new AdminService({
      jogadorRepository: jogadorRepo,
      amizadeRepository: amizadeRepo,
      duplaRepository: duplaRepo,
      partidaRepository: partidaRepo,
      conviteRepository: conviteRepo,
      lancamentoRepository: lancamentoRepo,
      notificacaoRepository: notificacaoRepo
    });

    const contaAdmin = await jogadorService.cadastrarJogador({
      nome: 'Administrador',
      apelido: 'admin',
      email: 'admin@trucohub.com',
      senha: 'segredo123',
      confirmacaoSenha: 'segredo123'
    });
    admin = await jogadorRepo.atualizar(contaAdmin.id, { perfil: PERFIL.ADMIN });

    j1 = await jogadorService.cadastrarJogador({
      nome: 'Jogador A',
      apelido: 'joga',
      email: 'joga@exemplo.com',
      senha: 'segredo123',
      confirmacaoSenha: 'segredo123'
    });
    j2 = await jogadorService.cadastrarJogador({
      nome: 'Jogador B',
      apelido: 'jogb',
      email: 'jogb@exemplo.com',
      senha: 'segredo123',
      confirmacaoSenha: 'segredo123'
    });
    const pedido = await amizadeService.enviarPedido(j1.id, j2.id);
    await amizadeService.responderPedido(j2.id, pedido.id, true);
  });

  it('bane, reativa e impede banir a própria conta (RF024, RF025)', async () => {
    await assert.rejects(adminService.banirJogador(admin.id, admin.id), {
      message: MENSAGENS_ADMIN.PROPRIA_CONTA_BANIR
    });

    const partida = await partidaService.criarPartida(j1.id, {
      tipo: '1x1',
      idJogadorB: j2.id,
      modoAdversario: 'convidar',
      dataHoraAgendada: '2026-12-20T20:00:00Z'
    });

    const banido = await adminService.banirJogador(admin.id, j1.id);
    assert.equal(banido.status, STATUS.BANIDO);

    const partidaApos = await partidaService.consultarPartida(partida.id);
    assert.equal(partidaApos.status, 'CANCELADA');

    const reativado = await adminService.reativarJogador(j1.id);
    assert.equal(reativado.status, STATUS.ATIVO);
  });

  it('exclui partida finalizada e exclui conta de jogador (RF015.2, RF005.4)', async () => {
    const partida = await partidaService.criarPartida(j1.id, {
      tipo: '1x1',
      idJogadorB: j2.id,
      modoAdversario: 'convidar',
      dataHoraAgendada: '2026-12-20T20:00:00Z'
    });
    await partidaService.responderConvitePartida(j2.id, partida.convites[0].id, true);
    await jogoService.iniciarPartida(j1.id, partida.id);
    await jogoService.registrarPontos(j1.id, partida.id, { lado: 'A', valor: 12 });
    await jogoService.finalizarPartida(j1.id, partida.id);

    await adminService.excluirPartida(partida.id);
    assert.equal((await adminService.listarPartidas()).length, 0);

    await adminService.excluirJogador(admin.id, j1.id);
    const restantes = await adminService.listarJogadores();
    assert.equal(restantes.some((item) => item.id === j1.id), false);
  });
});
