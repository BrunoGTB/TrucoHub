/**
 * Testes de ponta a ponta da API de partidas (/api/partidas/*).
 * Executar com: npm test
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { criarApp } from '../../src/backend/app.js';
import {
  JogadorRepositoryMemoria
} from '../../src/backend/repositories/jogador-repository-memoria.js';

const PORTA_LIVRE = 0;

describe('API /api/partidas', () => {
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

  async function fazerAmizade(a, b) {
    const pedido = await requisitar('/amizades', 'POST', { idDestinatario: b.id }, a.token);
    await requisitar(`/amizades/${pedido.corpo.id}/responder`, 'POST', { aceitar: true }, b.token);
  }

  it('executa CRUD completo de partida e lista de espera (RF012 a RF016, RF023)', async () => {
    const j1 = await criarJogador('part_j1');
    const j2 = await criarJogador('part_j2');
    const j3 = await criarJogador('part_j3');
    await fazerAmizade(j1, j2);

    const criada = await requisitar(
      '/partidas',
      'POST',
      {
        tipo: '1x1',
        idJogadorB: j2.id,
        modoAdversario: 'convidar',
        dataHoraAgendada: '2026-12-12T20:00:00Z'
      },
      j1.token
    );
    assert.equal(criada.status, 201);

    const alterada = await requisitar(
      `/partidas/${criada.corpo.id}`,
      'PATCH',
      { dataHoraAgendada: '2026-12-13T21:00:00Z' },
      j1.token
    );
    assert.equal(alterada.status, 200);

    const espera = await requisitar(
      '/partidas',
      'POST',
      { tipo: '1x1', modoAdversario: 'espera', dataHoraAgendada: '2026-12-14T20:00:00Z' },
      j1.token
    );
    assert.equal(espera.status, 201);
    assert.equal(espera.corpo.status, 'EM_ESPERA');

    const entrou = await requisitar(
      `/partidas/${espera.corpo.id}/entrar`,
      'POST',
      {},
      j3.token
    );
    assert.equal(entrou.status, 200);
    assert.equal(entrou.corpo.status, 'AGENDADA');

    const excluida = await requisitar(
      `/partidas/${criada.corpo.id}`,
      'DELETE',
      undefined,
      j1.token
    );
    assert.equal(excluida.status, 204);
  });
});
