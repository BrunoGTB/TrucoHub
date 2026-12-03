/**
 * Testes de ponta a ponta da API de jogadores: sobe a aplicação Express
 * em uma porta livre, com o repository em memória, e faz requisições HTTP reais.
 * Executar com: npm test
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { criarApp } from '../../src/backend/app.js';
import {
  JogadorRepositoryMemoria
} from '../../src/backend/repositories/jogador-repository-memoria.js';
import { MENSAGENS_AUTENTICACAO } from '../../src/backend/services/autenticacao-service.js';

/** Porta 0 faz o sistema escolher uma porta livre. */
const PORTA_LIVRE = 0;

describe('API /api/jogadores', () => {
  let servidor;
  let urlBase;

  before(async () => {
    const app = criarApp({ jogadorRepository: new JogadorRepositoryMemoria() });
    servidor = app.listen(PORTA_LIVRE);
    await new Promise((resolve) => servidor.once('listening', resolve));
    urlBase = `http://localhost:${servidor.address().port}/api/jogadores`;
  });

  after(() => servidor.close());

  /** Envia uma requisição JSON com token opcional e devolve { status, headers, corpo }. */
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

  /** Cadastra um jogador válido pela API e devolve { id, token }. */
  async function cadastrarJogador(apelido) {
    const resposta = await requisitar('', 'POST', {
      nome: 'Carlos',
      apelido,
      email: `${apelido}@exemplo.com`,
      senha: 'senhaForte1',
      confirmacaoSenha: 'senhaForte1'
    });
    assert.equal(resposta.status, 201);
    return {
      id: resposta.corpo.id,
      token: resposta.headers.get('x-sessao-token')
    };
  }

  it('cadastra o jogador e responde 201 com o apelido normalizado e token (RF002)', async () => {
    const resposta = await requisitar('', 'POST', {
      nome: 'Carlos',
      apelido: 'carlao',
      email: 'carlos@exemplo.com',
      senha: 'senhaForte1',
      confirmacaoSenha: 'senhaForte1'
    });
    assert.equal(resposta.status, 201);
    assert.equal(resposta.corpo.apelido, '@carlao');
    assert.equal(resposta.corpo.senhaHash, undefined);
    assert.ok(resposta.headers.get('x-sessao-token'));
  });

  it('responde 400 com a mensagem do requisito quando faltam campos', async () => {
    const resposta = await requisitar('', 'POST', { nome: 'Sem resto' });
    assert.equal(resposta.status, 400);
    assert.equal(resposta.corpo.mensagem, 'Preencha todos os campos.');
  });

  it('responde 400 para JSON malformado', async () => {
    const resposta = await fetch(urlBase, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{ invalido'
    });
    assert.equal(resposta.status, 400);
  });

  it('exige autenticação nas rotas protegidas (RF001.1)', async () => {
    const lista = await requisitar('');
    assert.equal(lista.status, 401);
    assert.equal(lista.corpo.mensagem, MENSAGENS_AUTENTICACAO.NAO_AUTENTICADO);
  });

  it('busca pelo nome e consulta pelo id (RF003)', async () => {
    const { id, token } = await cadastrarJogador('busca_rf003');

    const busca = await requisitar('?busca=busca_rf', 'GET', undefined, token);
    assert.equal(busca.status, 200);
    assert.equal(busca.corpo.length, 1);

    const consulta = await requisitar(`/${id}`, 'GET', undefined, token);
    assert.equal(consulta.status, 200);
    assert.equal(consulta.corpo.apelido, '@busca_rf003');

    const inexistente = await requisitar('/id-inexistente', 'GET', undefined, token);
    assert.equal(inexistente.status, 404);
  });

  it('altera o nome do próprio jogador e impede alterar outro (RF004)', async () => {
    const dono = await cadastrarJogador('altera_rf004');
    const outro = await cadastrarJogador('outro_rf004');

    const bloqueado = await requisitar(
      `/${dono.id}`,
      'PATCH',
      { nome: 'Invasor' },
      outro.token
    );
    assert.equal(bloqueado.status, 403);
    assert.equal(bloqueado.corpo.mensagem, MENSAGENS_AUTENTICACAO.PERMISSAO_NEGADA);

    const alteracao = await requisitar(
      `/${dono.id}`,
      'PATCH',
      { nome: 'Carlos Alberto' },
      dono.token
    );
    assert.equal(alteracao.status, 200);
    assert.equal(alteracao.corpo.nome, 'Carlos Alberto');
  });

  it('exclui a própria conta com a senha e impede excluir outro jogador (RF005)', async () => {
    const dono = await cadastrarJogador('exclui_rf005');
    const outro = await cadastrarJogador('outro_exclui');

    const bloqueado = await requisitar(
      `/${dono.id}`,
      'DELETE',
      { senha: 'senhaForte1' },
      outro.token
    );
    assert.equal(bloqueado.status, 403);

    const senhaErrada = await requisitar(
      `/${dono.id}`,
      'DELETE',
      { senha: 'outraSenha1' },
      dono.token
    );
    assert.equal(senhaErrada.status, 401);

    const exclusao = await requisitar(
      `/${dono.id}`,
      'DELETE',
      { senha: 'senhaForte1' },
      dono.token
    );
    assert.equal(exclusao.status, 204);

    const consultaAposExclusao = await requisitar(`/${dono.id}`, 'GET', undefined, outro.token);
    assert.equal(consultaAposExclusao.status, 404);
  });
});
