/**
 * Testes de ponta a ponta da API de jogo e competitivo (RF017 a RF022).
 * Executar com: npm test
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { criarApp } from '../../src/backend/app.js';
import {
  JogadorRepositoryMemoria
} from '../../src/backend/repositories/jogador-repository-memoria.js';

const PORTA_LIVRE = 0;

describe('API /api/partidas (jogo) e /api/competitivo', () => {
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
    return { id: resposta.corpo.id, token: resposta.headers.get('x-sessao-token') };
  }

  it('inicia partida, lança pontos, finaliza e atualiza desempenho e ranking', async () => {
    const j1 = await criarJogador('jogo_j1');
    const j2 = await criarJogador('jogo_j2');
    const pedido = await requisitar('/amizades', 'POST', { idDestinatario: j2.id }, j1.token);
    await requisitar(`/amizades/${pedido.corpo.id}/responder`, 'POST', { aceitar: true }, j2.token);

    const partida = await requisitar(
      '/partidas',
      'POST',
      {
        tipo: '1x1',
        idJogadorB: j2.id,
        modoAdversario: 'convidar',
        dataHoraAgendada: new Date().toISOString()
      },
      j1.token
    );
    const idConvite = partida.corpo.convites[0].id;
    await requisitar(
      `/partidas/convites/${idConvite}/responder`,
      'POST',
      { aceitar: true },
      j2.token
    );

    const iniciada = await requisitar(
      `/partidas/${partida.corpo.id}/iniciar`,
      'POST',
      {},
      j1.token
    );
    assert.equal(iniciada.status, 200);
    assert.equal(iniciada.corpo.status, 'EM_ANDAMENTO');

    await requisitar(
      `/partidas/${partida.corpo.id}/pontos`,
      'POST',
      { lado: 'A', valor: 3 },
      j1.token
    );
    const doze = await requisitar(
      `/partidas/${partida.corpo.id}/pontos`,
      'POST',
      { lado: 'A', valor: 9 },
      j1.token
    );
    assert.equal(doze.corpo.pontosA, 12);

    const finalizada = await requisitar(
      `/partidas/${partida.corpo.id}/finalizar`,
      'POST',
      {},
      j1.token
    );
    assert.equal(finalizada.status, 200);
    assert.equal(finalizada.corpo.ladoVencedor, 'A');

    const desempenho = await requisitar(
      `/competitivo/desempenho/jogador/${j1.id}`,
      'GET',
      undefined,
      j1.token
    );
    assert.equal(desempenho.corpo.vitorias, 1);

    const ranking = await requisitar(
      '/competitivo/ranking?tipo=geral&periodo=sempre',
      'GET',
      undefined,
      j1.token
    );
    assert.equal(ranking.corpo.itens[0].id, j1.id);
  });
});
