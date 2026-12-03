/**
 * Testes unitários do DuplaService (RF009 a RF011, NF007).
 * Executar com: npm test
 */
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { JogadorService } from '../../src/backend/services/jogador-service.js';
import { AmizadeService } from '../../src/backend/services/amizade-service.js';
import { DuplaService, MENSAGENS_DUPLA } from '../../src/backend/services/dupla-service.js';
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
  NotificacaoRepositoryMemoria
} from '../../src/backend/repositories/notificacao-repository-memoria.js';

describe('DuplaService (RF009 a RF011)', () => {
  let tempoAtual;
  let jogadorRepo;
  let duplaService;
  let amizadeService;
  let notificacaoRepo;
  let joao;
  let maria;
  let pedro;

  beforeEach(async () => {
    tempoAtual = 1_700_000_000_000;
    const agora = () => new Date(tempoAtual);
    jogadorRepo = new JogadorRepositoryMemoria();
    const amizadeRepo = new AmizadeRepositoryMemoria();
    const duplaRepo = new DuplaRepositoryMemoria();
    notificacaoRepo = new NotificacaoRepositoryMemoria();
    const jogadorService = new JogadorService(jogadorRepo);
    amizadeService = new AmizadeService(amizadeRepo, jogadorRepo, { agora });
    duplaService = new DuplaService({
      duplaRepository: duplaRepo,
      jogadorRepository: jogadorRepo,
      amizadeService,
      notificacaoRepository: notificacaoRepo,
      agora
    });

    joao = await jogadorService.cadastrarJogador({
      nome: 'João Silva',
      apelido: 'joao',
      email: 'joao@exemplo.com',
      senha: 'segredo123',
      confirmacaoSenha: 'segredo123'
    });
    maria = await jogadorService.cadastrarJogador({
      nome: 'Maria Souza',
      apelido: 'maria',
      email: 'maria@exemplo.com',
      senha: 'segredo123',
      confirmacaoSenha: 'segredo123'
    });
    pedro = await jogadorService.cadastrarJogador({
      nome: 'Pedro Lima',
      apelido: 'pedro',
      email: 'pedro@exemplo.com',
      senha: 'segredo123',
      confirmacaoSenha: 'segredo123'
    });

    const pedido = await amizadeService.enviarPedido(joao.id, maria.id);
    await amizadeService.responderPedido(maria.id, pedido.id, true);
  });

  it('exige amizade para formar dupla e impede dupla duplicada (RF009)', async () => {
    await assert.rejects(
      duplaService.formarDupla(joao.id, { idParceiro: pedro.id, nome: 'Reis do Zap' }),
      { message: MENSAGENS_DUPLA.APENAS_AMIGOS, statusHttp: 403 }
    );

    const dupla = await duplaService.formarDupla(joao.id, {
      idParceiro: maria.id,
      nome: 'Reis do Zap'
    });
    assert.equal(dupla.status, 'PENDENTE');

    await assert.rejects(
      duplaService.formarDupla(maria.id, { idParceiro: joao.id, nome: 'Outra Dupla' }),
      { message: MENSAGENS_DUPLA.DUPLA_EXISTENTE, statusHttp: 409 }
    );
  });

  it('ativa a dupla no aceite e notifica o criador (RF010.1)', async () => {
    const pendente = await duplaService.formarDupla(joao.id, {
      idParceiro: maria.id,
      nome: 'Reis do Zap'
    });
    const resposta = await duplaService.responderConvite(maria.id, pendente.id, true);
    assert.equal(resposta.aceita, true);
    assert.equal(resposta.dupla.status, 'ATIVA');

    const lista = await duplaService.listarDuplasDoJogador(joao.id);
    assert.equal(lista.ativas.length, 1);
    assert.equal(lista.ativas[0].jogador2.apelido, '@maria');

    const avisos = await notificacaoRepo.listarPorJogador(joao.id);
    assert.equal(avisos.length, 1);
  });

  it(
    'descarta a dupla na recusa e após expiração de 3 min (RF010.2, RF010.3, NF007)',
    async () => {
    const pendente = await duplaService.formarDupla(joao.id, {
      idParceiro: maria.id,
      nome: 'Reis do Zap'
    });
    tempoAtual += TEMPO_EXPIRACAO_CONVITE_MS + 1;

    await assert.rejects(duplaService.responderConvite(maria.id, pendente.id, true), {
      message: MENSAGENS_DUPLA.CONVITE_EXPIRADO
    });
    const avisos = await notificacaoRepo.listarPorJogador(joao.id);
    assert.match(avisos[0].mensagem, /expirou/);

    const nova = await duplaService.formarDupla(joao.id, {
      idParceiro: maria.id,
      nome: 'Nova Chance'
    });
    const recusada = await duplaService.responderConvite(maria.id, nova.id, false);
    assert.equal(recusada.aceita, false);
    const lista = await duplaService.listarDuplasDoJogador(joao.id);
    assert.equal(lista.ativas.length, 0);
  });
});
