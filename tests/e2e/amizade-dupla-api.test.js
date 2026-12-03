/**
 * Testes de ponta a ponta da API de amizades, duplas e notificações.
 * Executar com: npm test
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { criarApp } from '../../src/backend/app.js';
import {
  JogadorRepositoryMemoria
} from '../../src/backend/repositories/jogador-repository-memoria.js';

const PORTA_LIVRE = 0;

describe('API /api/amizades e /api/duplas', () => {
  let servidor;
  let urlBase;

  before(async () => {
    const app = criarApp({ jogadorRepository: new JogadorRepositoryMemoria() });
    servidor = app.listen(PORTA_LIVRE);
    await new Promise((resolve) => servidor.once('listening', resolve));
    urlBase = `http://localhost:${servidor.address().port}/api`;
  });

  after(() => servidor.close());

  async function requisitar(caminho, metodo = 'GET', corpo, token) {
    const headers = {};
    if (corpo) {
      headers['Content-Type'] = 'application/json';
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const resposta = await fetch(`${urlBase}${caminho}`, {
      method: metodo,
      headers,
      body: corpo ? JSON.stringify(corpo) : undefined
    });
    const texto = await resposta.text();
    return {
      status: resposta.status,
      headers: resposta.headers,
      corpo: texto ? JSON.parse(texto) : null
    };
  }

  async function criarJogador(apelido) {
    const resposta = await requisitar('/jogadores', 'POST', {
      nome: `Jogador ${apelido}`,
      apelido,
      email: `${apelido}@exemplo.com`,
      senha: 'senhaForte1',
      confirmacaoSenha: 'senhaForte1'
    });
    assert.equal(resposta.status, 201);
    return { id: resposta.corpo.id, token: resposta.headers.get('x-sessao-token') };
  }

  it('executa fluxo completo de amizade e formação de dupla (RF006 a RF011)', async () => {
    const joao = await criarJogador('joao_api');
    const maria = await criarJogador('maria_api');

    const pedido = await requisitar(
      '/amizades',
      'POST',
      { idDestinatario: maria.id },
      joao.token
    );
    assert.equal(pedido.status, 201);

    const aceite = await requisitar(
      `/amizades/${pedido.corpo.id}/responder`,
      'POST',
      { aceitar: true },
      maria.token
    );
    assert.equal(aceite.status, 200);
    assert.equal(aceite.corpo.aceita, true);

    const formacao = await requisitar(
      '/duplas',
      'POST',
      { idParceiro: maria.id, nome: 'Reis do Zap' },
      joao.token
    );
    assert.equal(formacao.status, 201);

    const aceiteDupla = await requisitar(
      `/duplas/${formacao.corpo.id}/responder`,
      'POST',
      { aceitar: true },
      maria.token
    );
    assert.equal(aceiteDupla.status, 200);
    assert.equal(aceiteDupla.corpo.dupla.status, 'ATIVA');

    const detalhe = await requisitar(
      `/duplas/${formacao.corpo.id}`,
      'GET',
      undefined,
      joao.token
    );
    assert.equal(detalhe.status, 200);
    assert.equal(detalhe.corpo.nome, 'Reis do Zap');
  });
});
