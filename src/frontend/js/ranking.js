/**
 * Script da tela Ranking (ranking.html, tela T15, RF022).
 */
import { chamarApi } from './utils/api.js';
import { exibirMensagem } from './utils/tela.js';
import { lerJogadorAtual, lerTokenSessao } from './utils/jogador-atual.js';

const secaoPodio = document.querySelector('#secao-podio');
const listaRanking = document.querySelector('#lista-ranking');
const semRanking = document.querySelector('#sem-ranking');
const filtroPeriodo = document.querySelector('#filtro-periodo');

let tipoAtual = 'geral';

/** Monta card de destaque do pódio (1º ao 3º). */
function criarCardPodio(item) {
  const card = document.createElement('div');
  card.className = 'podio-card';
  const pos = document.createElement('span');
  pos.className = 'etiqueta';
  pos.textContent = `${item.posicao}º lugar`;
  const nome = document.createElement('strong');
  nome.textContent = item.nome;
  const info = document.createElement('span');
  info.className = 'texto-suave';
  info.textContent = `${item.vitorias} vitórias · ${item.aproveitamento}%`;
  card.append(pos, nome, info);
  return card;
}

/** Monta linha da lista de classificação. */
function criarLinhaRanking(item) {
  const meuId = lerJogadorAtual()?.id;
  const titulo = document.createElement('a');
  titulo.className = 'titulo';
  titulo.href = tipoAtual === 'duplas'
    ? `dupla-detalhe.html?id=${encodeURIComponent(item.id)}`
    : `perfil.html?id=${encodeURIComponent(item.id)}`;
  titulo.textContent = `${item.posicao}º · ${item.nome}${item.apelido ? ` (${item.apelido})` : ''}`;

  const detalhe = document.createElement('span');
  detalhe.className = 'detalhe';
  detalhe.textContent =
    `${item.partidas} partidas · ${item.vitorias} vitórias · ` +
    `${item.aproveitamento}% · saldo ${item.saldoPontos}`;

  const info = document.createElement('div');
  info.className = 'info';
  info.append(titulo, detalhe);

  const linha = document.createElement('li');
  linha.className = 'card-item';
  linha.append(info);
  if (item.id === meuId) {
    const voce = document.createElement('span');
    voce.className = 'etiqueta sucesso';
    voce.textContent = 'Você';
    linha.append(voce);
  }
  return linha;
}

/** Carrega e exibe o ranking filtrado. */
async function carregarRanking() {
  try {
    const periodo = filtroPeriodo.value;
    const { itens } = await chamarApi(
      `/competitivo/ranking?tipo=${encodeURIComponent(tipoAtual)}` +
      `&periodo=${encodeURIComponent(periodo)}`
    );
    const temPartidas = itens.some((item) => item.partidas > 0);
    secaoPodio.replaceChildren(...(temPartidas ? itens.slice(0, 3).map(criarCardPodio) : []));
    secaoPodio.hidden = !temPartidas;
    listaRanking.replaceChildren(...(temPartidas ? itens.map(criarLinhaRanking) : []));
    semRanking.hidden = temPartidas;
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

document.querySelectorAll('.aba-filtro').forEach((botao) => {
  botao.addEventListener('click', () => {
    document.querySelector('.aba-filtro.ativa')?.classList.remove('ativa');
    botao.classList.add('ativa');
    tipoAtual = botao.dataset.tipo;
    carregarRanking();
  });
});

filtroPeriodo.addEventListener('change', carregarRanking);

if (lerTokenSessao()) {
  carregarRanking();
}
