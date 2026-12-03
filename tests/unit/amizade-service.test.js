/**
 * Testes unitários do AmizadeService (RF006 a RF008).
 * Executar com: npm test
 */
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { JogadorService } from '../../src/backend/services/jogador-service.js';
import {
  AmizadeService,
  MENSAGENS_AMIZADE
} from '../../src/backend/services/amizade-service.js';
import {
  JogadorRepositoryMemoria
} from '../../src/backend/repositories/jogador-repository-memoria.js';
import {
  AmizadeRepositoryMemoria
} from '../../src/backend/repositories/amizade-repository-memoria.js';

describe('AmizadeService (RF006 a RF008)', () => {
  let jogadorRepo;
  let amizadeRepo;
  let jogadorService;
  let amizadeService;
  let joao;
  let maria;

  beforeEach(async () => {
    jogadorRepo = new JogadorRepositoryMemoria();
    amizadeRepo = new AmizadeRepositoryMemoria();
    jogadorService = new JogadorService(jogadorRepo, { amizadeRepository: amizadeRepo });
    amizadeService = new AmizadeService(amizadeRepo, jogadorRepo);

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
  });

  it('envia pedido de amizade e impede auto-pedido ou duplicado (RF006)', async () => {
    await assert.rejects(amizadeService.enviarPedido(joao.id, joao.id), {
      message: MENSAGENS_AMIZADE.PROPRIO_JOGADOR
    });

    const pedido = await amizadeService.enviarPedido(joao.id, maria.id);
    assert.equal(pedido.status, 'PENDENTE');

    await assert.rejects(amizadeService.enviarPedido(maria.id, joao.id), {
      message: MENSAGENS_AMIZADE.RELACAO_EXISTENTE,
      statusHttp: 409
    });
  });

  it('aceita e recusa pedido de amizade somente pelo destinatário (RF007)', async () => {
    const pedido = await amizadeService.enviarPedido(joao.id, maria.id);

    await assert.rejects(amizadeService.responderPedido(joao.id, pedido.id, true), {
      message: MENSAGENS_AMIZADE.APENAS_DESTINATARIO,
      statusHttp: 403
    });

    const resposta = await amizadeService.responderPedido(maria.id, pedido.id, true);
    assert.equal(resposta.aceita, true);
    assert.equal(await amizadeService.saoAmigos(joao.id, maria.id), true);
  });

  it('lista amigos e pedidos pendentes e permite desfazer amizade (RF008)', async () => {
    const pedido = await amizadeService.enviarPedido(joao.id, maria.id);
    const pendentesMaria = await amizadeService.listarAmigosEPedidos(maria.id);
    assert.equal(pendentesMaria.pedidosRecebidos.length, 1);

    await amizadeService.responderPedido(maria.id, pedido.id, true);
    const listaJoao = await amizadeService.listarAmigosEPedidos(joao.id);
    assert.equal(listaJoao.amigos.length, 1);
    assert.equal(listaJoao.amigos[0].jogador.apelido, '@maria');

    await amizadeService.desfazerAmizade(joao.id, pedido.id);
    assert.equal(await amizadeService.saoAmigos(joao.id, maria.id), false);
  });

  it('remove amizades ao excluir conta do jogador (RF005)', async () => {
    const pedido = await amizadeService.enviarPedido(joao.id, maria.id);
    await amizadeService.responderPedido(maria.id, pedido.id, true);
    await jogadorService.excluirJogador(joao.id, 'segredo123');
    const listaMaria = await amizadeService.listarAmigosEPedidos(maria.id);
    assert.equal(listaMaria.amigos.length, 0);
  });
});
