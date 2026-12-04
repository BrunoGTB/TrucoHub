/**
 * Script da tela Meu desempenho (desempenho.html, tela T16, RF020).
 */
import { chamarApi } from './utils/api.js';
import { exibirMensagem } from './utils/tela.js';
import { lerJogadorAtual, lerTokenSessao } from './utils/jogador-atual.js';

/** Cria um card com o desempenho em uma dupla. */
function criarCardDupla(dupla) {
  const li = document.createElement('li');
  li.className = 'card-item';
  const info = document.createElement('div');
  info.className = 'info';
  const titulo = document.createElement('span');
  titulo.className = 'titulo';
  titulo.textContent = dupla.nome;
  const detalhe = document.createElement('span');
  detalhe.className = 'detalhe';
  detalhe.textContent =
    `${dupla.partidas} partidas · ${dupla.vitorias} vitórias · ${dupla.aproveitamento}%`;
  info.append(titulo, detalhe);
  li.append(info);
  return li;
}

/** Carrega e exibe o desempenho do jogador autenticado. */
async function carregarDesempenho() {
  const idJogador = lerJogadorAtual()?.id;
  if (!idJogador) {
    return;
  }
  try {
    const dados = await chamarApi(
      `/competitivo/desempenho/jogador/${encodeURIComponent(idJogador)}`
    );
    document.querySelector('#des-partidas').textContent = String(dados.partidas);
    document.querySelector('#des-vitorias').textContent = String(dados.vitorias);
    document.querySelector('#des-derrotas').textContent = String(dados.derrotas);
    document.querySelector('#des-aproveitamento').textContent = `${dados.aproveitamento}%`;
    document.querySelector('#sem-desempenho').hidden = dados.partidas > 0;
    document.querySelector('#resumo-1x1').textContent =
      `${dados.individual.partidas} partidas · ${dados.individual.vitorias} vitórias · ` +
      `${dados.individual.aproveitamento}% de aproveitamento`;
    const itens = dados.porDupla.map(criarCardDupla);
    document.querySelector('#lista-por-dupla').replaceChildren(...itens);
    document.querySelector('#sem-por-dupla').hidden = itens.length > 0;
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

if (lerTokenSessao()) {
  carregarDesempenho();
}
