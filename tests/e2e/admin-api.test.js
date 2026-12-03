/**
 * Testes de ponta a ponta da API de administração (/api/admin/*).
 * Executar com: npm test
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { criarApp } from '../../src/backend/app.js';
import { PERFIL } from '../../src/backend/models/jogador.js';
import {
  JogadorRepositoryMemoria
} from '../../src/backend/repositories/jogador-repository-memoria.js';

const PORTA_LIVRE = 0;

describe('API /api/admin', () => {
  let servidor;
  let urlBase;
  let jogadorRepo;

  before(async () => {
    jogadorRepo = new JogadorRepositoryMemoria();
    const app = criarApp({ jogadorRepository: jogadorRepo });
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
    const email = `${apelido}@exemplo.com`;
    const resposta = await requisitar('/jogadores', 'POST', {
      nome: `Nome ${apelido}`,
      apelido,
      email,
      senha: 'senhaForte1',
      confirmacaoSenha: 'senhaForte1'
    });
    return { id: resposta.corpo.id, email, token: resposta.headers.get('x-sessao-token') };
  }

  it('bloqueia jogador comum e permite banir e reativar como Admin (RF024, RF025)', async () => {
    const comum = await criarJogador('comum_adm');
    const contaAdmin = await criarJogador('chefe_adm');
    await jogadorRepo.atualizar(contaAdmin.id, { perfil: PERFIL.ADMIN });
    const loginAdmin = await requisitar('/auth/login', 'POST', {
      email: contaAdmin.email,
      senha: 'senhaForte1'
    });
    const tokenAdmin = loginAdmin.corpo.token;

    const negado = await requisitar('/admin/jogadores', 'GET', undefined, comum.token);
    assert.equal(negado.status, 403);
    assert.equal(negado.corpo.mensagem, 'Área restrita a contas de Admin.');

    const banido = await requisitar(
      `/admin/jogadores/${comum.id}/banir`,
      'POST',
      {},
      tokenAdmin
    );
    assert.equal(banido.status, 200);
    assert.equal(banido.corpo.status, 'BANIDO');

    const sessaoBanida = await requisitar('/auth/sessao', 'GET', undefined, comum.token);
    assert.equal(sessaoBanida.status, 403);

    const reativado = await requisitar(
      `/admin/jogadores/${comum.id}/reativar`,
      'POST',
      {},
      tokenAdmin
    );
    assert.equal(reativado.status, 200);
    assert.equal(reativado.corpo.status, 'ATIVO');
  });
});
