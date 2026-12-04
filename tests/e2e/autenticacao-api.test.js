/**
 * Testes de ponta a ponta da API de autenticação (/api/auth/*).
 * Executar com: npm test
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { criarApp } from '../../src/backend/app.js';
import {
  JogadorRepositoryMemoria
} from '../../src/backend/repositories/jogador-repository-memoria.js';
import { STATUS } from '../../src/backend/models/jogador.js';
import {
  MAX_TENTATIVAS_LOGIN,
  MENSAGENS_AUTENTICACAO
} from '../../src/backend/services/autenticacao-service.js';

const PORTA_LIVRE = 0;

describe('API /api/auth', () => {
  let servidor;
  let urlBase;
  let repository;

  before(async () => {
    repository = new JogadorRepositoryMemoria();
    const app = criarApp({ jogadorRepository: repository });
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

  async function criarConta(sufixo) {
    const email = `auth_${sufixo}@exemplo.com`;
    const senha = 'senhaForte1';
    const resposta = await requisitar('/jogadores', 'POST', {
      nome: `Jogador ${sufixo}`,
      apelido: `auth_${sufixo}`,
      email,
      senha,
      confirmacaoSenha: senha
    });
    assert.equal(resposta.status, 201);
    return { id: resposta.corpo.id, email, senha };
  }

  it('autentica, consulta sessão com token renovado e encerra sessão (RF001)', async () => {
    const conta = await criarConta('fluxo');

    const login = await requisitar('/auth/login', 'POST', {
      email: conta.email,
      senha: conta.senha
    });
    assert.equal(login.status, 200);
    assert.ok(login.corpo.token);
    assert.ok(login.headers.get('x-sessao-token'));

    const sessao = await requisitar('/auth/sessao', 'GET', undefined, login.corpo.token);
    assert.equal(sessao.status, 200);
    assert.equal(sessao.corpo.jogador.id, conta.id);
    assert.ok(sessao.headers.get('x-sessao-token'));
    assert.equal(sessao.headers.get('cache-control'), 'no-store');
    assert.equal(sessao.headers.get('etag'), null);

    const logout = await requisitar('/auth/logout', 'POST', undefined, login.corpo.token);
    assert.equal(logout.status, 204);

    const aposLogout = await requisitar('/auth/sessao', 'GET', undefined, login.corpo.token);
    assert.equal(aposLogout.status, 401);
  });

  it('bloqueia rotas protegidas sem token (RF001.1)', async () => {
    const sessao = await requisitar('/auth/sessao');
    assert.equal(sessao.status, 401);
    assert.equal(sessao.corpo.mensagem, MENSAGENS_AUTENTICACAO.NAO_AUTENTICADO);
  });

  it('rejeita conta banida com status 403 (RF001.4)', async () => {
    const conta = await criarConta('banido');
    await repository.atualizar(conta.id, { status: STATUS.BANIDO });

    const login = await requisitar('/auth/login', 'POST', {
      email: conta.email,
      senha: conta.senha
    });
    assert.equal(login.status, 403);
    assert.equal(login.corpo.mensagem, MENSAGENS_AUTENTICACAO.CONTA_BANIDA);
  });

  it('bloqueia login com 429 após 5 senhas erradas (NF011)', async () => {
    const conta = await criarConta('bloqueio');
    for (let i = 0; i < MAX_TENTATIVAS_LOGIN; i += 1) {
      const falha = await requisitar('/auth/login', 'POST', {
        email: conta.email,
        senha: 'errada123'
      });
      assert.equal(falha.status, 401);
    }

    const bloqueado = await requisitar('/auth/login', 'POST', {
      email: conta.email,
      senha: conta.senha
    });
    assert.equal(bloqueado.status, 429);
    assert.equal(bloqueado.corpo.mensagem, MENSAGENS_AUTENTICACAO.CONTA_BLOQUEADA);
  });
});
