/**
 * Testes unitários do PartidaService (CRUD 3 tabelas: partida, dupla e jogador,
 * RF012 a RF016, RF023, RF005.2, NF007).
 * Executar com: npm test
 */
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { JogadorService, MENSAGENS } from '../../src/backend/services/jogador-service.js';
import { AmizadeService } from '../../src/backend/services/amizade-service.js';
import { DuplaService } from '../../src/backend/services/dupla-service.js';
import { PartidaService, MENSAGENS_PARTIDA } from '../../src/backend/services/partida-service.js';
import { TEMPO_EXPIRACAO_CONVITE_MS } from '../../src/backend/models/dupla.js';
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
  NotificacaoRepositoryMemoria
} from '../../src/backend/repositories/notificacao-repository-memoria.js';

describe('PartidaService (RF012 a RF016, RF023)', () => {
  let tempoAtual;
  let jogadorService;
  let amizadeService;
  let duplaService;
  let partidaService;
  let notificacaoRepo;
  let j1;
  let j2;
  let j3;
  let j4;
  let duplaA;
  let duplaB;

  async function cadastrar(apelido) {
    return jogadorService.cadastrarJogador({
      nome: `Nome ${apelido}`,
      apelido,
      email: `${apelido}@exemplo.com`,
      senha: 'segredo123',
      confirmacaoSenha: 'segredo123'
    });
  }

  async function fazerAmizade(a, b) {
    const pedido = await amizadeService.enviarPedido(a.id, b.id);
    await amizadeService.responderPedido(b.id, pedido.id, true);
  }

  async function formarDuplaAtiva(a, b, nome) {
    const pendente = await duplaService.formarDupla(a.id, { idParceiro: b.id, nome });
    const res = await duplaService.responderConvite(b.id, pendente.id, true);
    return res.dupla;
  }

  beforeEach(async () => {
    tempoAtual = 1_700_000_000_000;
    const agora = () => new Date(tempoAtual);
    const jogadorRepo = new JogadorRepositoryMemoria();
    const amizadeRepo = new AmizadeRepositoryMemoria();
    const duplaRepo = new DuplaRepositoryMemoria();
    const partidaRepo = new PartidaRepositoryMemoria();
    const conviteRepo = new ConvitePartidaRepositoryMemoria();
    notificacaoRepo = new NotificacaoRepositoryMemoria();

    jogadorService = new JogadorService(jogadorRepo, {
      amizadeRepository: amizadeRepo,
      partidaRepository: partidaRepo,
      duplaRepository: duplaRepo
    });
    amizadeService = new AmizadeService(amizadeRepo, jogadorRepo, { agora });
    duplaService = new DuplaService({
      duplaRepository: duplaRepo,
      jogadorRepository: jogadorRepo,
      amizadeService,
      notificacaoRepository: notificacaoRepo,
      agora
    });
    partidaService = new PartidaService({
      partidaRepository: partidaRepo,
      duplaRepository: duplaRepo,
      jogadorRepository: jogadorRepo,
      conviteRepository: conviteRepo,
      amizadeService,
      notificacaoRepository: notificacaoRepo,
      agora
    });

    [j1, j2, j3, j4] = await Promise.all([
      cadastrar('p1'),
      cadastrar('p2'),
      cadastrar('p3'),
      cadastrar('p4')
    ]);
    await fazerAmizade(j1, j2);
    await fazerAmizade(j1, j3);
    await fazerAmizade(j1, j4);
    await fazerAmizade(j3, j4);

    duplaA = await formarDuplaAtiva(j1, j2, 'Dupla Alpha');
    duplaB = await formarDuplaAtiva(j3, j4, 'Dupla Beta');
  });

  it('cria partida 2x2 com convites, valida amizade e impede mesmo jogador (RF012)', async () => {
    const partida = await partidaService.criarPartida(j1.id, {
      tipo: '2x2',
      idDuplaA: duplaA.id,
      idDuplaB: duplaB.id,
      modoAdversario: 'convidar',
      dataHoraAgendada: '2026-12-10T20:00:00Z'
    });
    assert.equal(partida.status, 'AGENDADA');
    assert.equal(partida.limitePontos, 12);
    assert.equal(partida.convites.length, 3);
    assert.equal(partida.confronto, 'Dupla Alpha × Dupla Beta');

    await assert.rejects(
      partidaService.criarPartida(j1.id, {
        tipo: '2x2',
        idDuplaA: duplaA.id,
        idDuplaB: duplaA.id,
        modoAdversario: 'convidar',
        dataHoraAgendada: '2026-12-10T20:00:00Z'
      }),
      { message: 'O jogador @p1 está nos dois lados.' }
    );

    const estranho = await cadastrar('estranho');
    await assert.rejects(
      partidaService.criarPartida(j1.id, {
        tipo: '1x1',
        idJogadorB: estranho.id,
        modoAdversario: 'convidar',
        dataHoraAgendada: '2026-12-10T20:00:00Z'
      }),
      { message: MENSAGENS_PARTIDA.APENAS_AMIGOS, statusHttp: 403 }
    );
  });

  it(
    'altera e exclui partida pelo criador e bloqueia exclusão de conta (RF014, RF015, RF005.2)',
    async () => {
    const j5 = await cadastrar('p5');
    await fazerAmizade(j1, j5);

    const partida = await partidaService.criarPartida(j1.id, {
      tipo: '1x1',
      idJogadorB: j3.id,
      modoAdversario: 'convidar',
      dataHoraAgendada: '2026-12-10T20:00:00Z'
    });

    await assert.rejects(
      jogadorService.excluirJogador(j1.id, 'segredo123'),
      { message: MENSAGENS.PARTIDA_EM_ABERTO_EXCLUSAO, statusHttp: 409 }
    );

    await assert.rejects(
      partidaService.alterarPartida(j3.id, partida.id, { idJogadorB: j5.id }),
      { message: MENSAGENS_PARTIDA.APENAS_CRIADOR, statusHttp: 403 }
    );

    const alterada = await partidaService.alterarPartida(j1.id, partida.id, {
      idJogadorB: j5.id
    });
    assert.equal(alterada.idJogadorB, j5.id);
    assert.equal(alterada.convites.length, 1);
    assert.equal(alterada.convites[0].idJogador, j5.id);

    await partidaService.excluirPartida(j1.id, partida.id);
    await assert.rejects(partidaService.consultarPartida(partida.id), {
      message: MENSAGENS_PARTIDA.PARTIDA_NAO_ENCONTRADA,
      statusHttp: 404
    });
  });

  it('responde e expira convites de partida em 3 minutos (RF016, NF007)', async () => {
    const partida = await partidaService.criarPartida(j1.id, {
      tipo: '1x1',
      idJogadorB: j3.id,
      modoAdversario: 'convidar',
      dataHoraAgendada: '2026-12-10T20:00:00Z'
    });
    const convite = partida.convites[0];
    const aceito = await partidaService.responderConvitePartida(j3.id, convite.id, true);
    assert.equal(aceito.aceito, true);

    const partida2 = await partidaService.criarPartida(j1.id, {
      tipo: '1x1',
      idJogadorB: j4.id,
      modoAdversario: 'convidar',
      dataHoraAgendada: '2026-12-11T20:00:00Z'
    });
    tempoAtual += TEMPO_EXPIRACAO_CONVITE_MS + 1;

    await assert.rejects(
      partidaService.responderConvitePartida(j4.id, partida2.convites[0].id, true),
      { message: MENSAGENS_PARTIDA.CONVITE_EXPIRADO }
    );
  });

  it('publica na lista de espera e permite entrada sem amizade (RF023)', async () => {
    const partida = await partidaService.criarPartida(j1.id, {
      tipo: '1x1',
      modoAdversario: 'espera',
      dataHoraAgendada: '2026-12-10T20:00:00Z'
    });
    assert.equal(partida.status, 'EM_ESPERA');

    const estranho = await cadastrar('estranho2');
    const emEspera = await partidaService.listarPartidasEmEspera('1x1');
    assert.equal(emEspera.length, 1);

    const preenchida = await partidaService.entrarEmPartidaEmEspera(estranho.id, partida.id);
    assert.equal(preenchida.status, 'AGENDADA');
    assert.equal(preenchida.idJogadorB, estranho.id);
    assert.equal((await partidaService.listarPartidasEmEspera()).length, 0);
  });
});
