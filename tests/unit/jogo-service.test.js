/**
 * Testes unitários do JogoService (RF017 a RF019).
 * Executar com: npm test
 */
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { JogadorService } from '../../src/backend/services/jogador-service.js';
import { AmizadeService } from '../../src/backend/services/amizade-service.js';
import { DuplaService } from '../../src/backend/services/dupla-service.js';
import { PartidaService } from '../../src/backend/services/partida-service.js';
import { JogoService, MENSAGENS_JOGO } from '../../src/backend/services/jogo-service.js';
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

describe('JogoService (RF017 a RF019)', () => {
  let partidaService;
  let jogoService;
  let j1;
  let j2;

  beforeEach(async () => {
    const jogadorRepo = new JogadorRepositoryMemoria();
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

    j1 = await jogadorService.cadastrarJogador({
      nome: 'Jogador Um',
      apelido: 'jog1',
      email: 'jog1@exemplo.com',
      senha: 'segredo123',
      confirmacaoSenha: 'segredo123'
    });
    j2 = await jogadorService.cadastrarJogador({
      nome: 'Jogador Dois',
      apelido: 'jog2',
      email: 'jog2@exemplo.com',
      senha: 'segredo123',
      confirmacaoSenha: 'segredo123'
    });
    const pedido = await amizadeService.enviarPedido(j1.id, j2.id);
    await amizadeService.responderPedido(j2.id, pedido.id, true);
  });

  it('exige convites aceitos e criador para iniciar partida (RF017)', async () => {
    const partida = await partidaService.criarPartida(j1.id, {
      tipo: '1x1',
      idJogadorB: j2.id,
      modoAdversario: 'convidar',
      dataHoraAgendada: '2026-12-15T20:00:00Z'
    });

    await assert.rejects(jogoService.iniciarPartida(j1.id, partida.id), {
      message: 'Aguardando a resposta de @jog2.'
    });

    await partidaService.responderConvitePartida(j2.id, partida.convites[0].id, true);
    await assert.rejects(jogoService.iniciarPartida(j2.id, partida.id), {
      message: MENSAGENS_JOGO.APENAS_CRIADOR,
      statusHttp: 403
    });

    const iniciada = await jogoService.iniciarPartida(j1.id, partida.id);
    assert.equal(iniciada.status, 'EM_ANDAMENTO');
  });

  it('soma pontos, limita em 12, desfaz último lançamento e finaliza (RF018, RF019)', async () => {
    const partida = await partidaService.criarPartida(j1.id, {
      tipo: '1x1',
      idJogadorB: j2.id,
      modoAdversario: 'convidar',
      dataHoraAgendada: '2026-12-15T20:00:00Z'
    });
    await partidaService.responderConvitePartida(j2.id, partida.convites[0].id, true);
    await jogoService.iniciarPartida(j1.id, partida.id);

    await assert.rejects(jogoService.registrarPontos(j1.id, partida.id, { lado: 'A', valor: 5 }), {
      message: MENSAGENS_JOGO.VALOR_MAO_INVALIDO
    });

    await jogoService.registrarPontos(j1.id, partida.id, { lado: 'A', valor: 6 });
    const comDoze = await jogoService.registrarPontos(j1.id, partida.id, { lado: 'A', valor: 9 });
    assert.equal(comDoze.pontosA, 12);
    assert.equal(comDoze.atingiuLimite, true);

    const desfeito = await jogoService.desfazerUltimoLancamento(j1.id, partida.id);
    assert.equal(desfeito.pontosA, 6);

    await jogoService.registrarPontos(j1.id, partida.id, { lado: 'B', valor: 12 });
    const finalizada = await jogoService.finalizarPartida(j1.id, partida.id);
    assert.equal(finalizada.status, 'FINALIZADA');
    assert.equal(finalizada.ladoVencedor, 'B');
  });
});
