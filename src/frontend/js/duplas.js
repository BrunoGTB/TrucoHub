/**
 * Script da tela Minhas duplas (duplas.html, tela T08 do protótipo, RF011).
 */
import { chamarApi } from './utils/api.js';
import { exibirMensagem } from './utils/tela.js';
import { lerTokenSessao } from './utils/jogador-atual.js';

const secaoConvites = document.querySelector('#secao-convites');
const listaConvites = document.querySelector('#lista-convites');
const listaDuplas = document.querySelector('#lista-duplas');
const semDuplas = document.querySelector('#sem-duplas');

/**
 * Cria um cartão de dupla ativa ou aguardando aceite.
 * @param {object} dupla
 * @returns {HTMLLIElement}
 */
function criarCardDupla(dupla) {
  const titulo = document.createElement('span');
  titulo.className = 'titulo';
  titulo.textContent = dupla.nome;
  const jogadores = document.createElement('span');
  jogadores.className = 'detalhe';
  jogadores.textContent =
    `${dupla.jogador1.nome} (${dupla.jogador1.apelido}) e ` +
    `${dupla.jogador2.nome} (${dupla.jogador2.apelido})`;
  const info = document.createElement('div');
  info.className = 'info';
  info.append(titulo, jogadores);

  const acoes = document.createElement('div');
  acoes.className = 'acoes';
  const etiqueta = document.createElement('span');
  etiqueta.className = dupla.status === 'ATIVA' ? 'etiqueta sucesso' : 'etiqueta';
  etiqueta.textContent = dupla.status === 'ATIVA' ? 'Ativa' : 'Aguardando aceite';
  acoes.append(etiqueta);
  if (dupla.status === 'ATIVA') {
    const ver = document.createElement('a');
    ver.className = 'botao fantasma';
    ver.href = `dupla-detalhe.html?id=${encodeURIComponent(dupla.id)}`;
    ver.textContent = 'Ver dupla';
    acoes.append(ver);
  }
  const item = document.createElement('li');
  item.className = 'card-item';
  item.append(info, acoes);
  return item;
}

/**
 * Cria um cartão de convite de dupla recebido com Aceitar e Recusar.
 * @param {object} dupla
 * @returns {HTMLLIElement}
 */
function criarCardConvite(dupla) {
  const titulo = document.createElement('span');
  titulo.className = 'titulo';
  titulo.textContent = dupla.nome;
  const detalhe = document.createElement('span');
  detalhe.className = 'detalhe';
  detalhe.textContent = `Convite de ${dupla.jogador1.nome} (${dupla.jogador1.apelido})`;
  const info = document.createElement('div');
  info.className = 'info';
  info.append(titulo, detalhe);

  const aceitar = document.createElement('button');
  aceitar.type = 'button';
  aceitar.className = 'botao';
  aceitar.textContent = 'Aceitar';
  aceitar.addEventListener('click', () => responder(dupla.id, true));

  const recusar = document.createElement('button');
  recusar.type = 'button';
  recusar.className = 'botao fantasma';
  recusar.textContent = 'Recusar';
  recusar.addEventListener('click', () => responder(dupla.id, false));

  const acoes = document.createElement('div');
  acoes.className = 'acoes';
  acoes.append(aceitar, recusar);
  const item = document.createElement('li');
  item.className = 'card-item';
  item.append(info, acoes);
  return item;
}

/** @param {string} idDupla @param {boolean} aceitar */
async function responder(idDupla, aceitar) {
  try {
    const resposta = await chamarApi(`/duplas/${encodeURIComponent(idDupla)}/responder`, {
      metodo: 'POST',
      corpo: { aceitar }
    });
    exibirMensagem(resposta.mensagem, 'sucesso');
    await carregarDuplas();
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
    await carregarDuplas();
  }
}

/** Carrega as duplas e convites da API. */
async function carregarDuplas() {
  try {
    const dados = await chamarApi('/duplas');
    listaConvites.replaceChildren(...dados.convitesRecebidos.map(criarCardConvite));
    secaoConvites.hidden = dados.convitesRecebidos.length === 0;

    const minhas = [...dados.ativas, ...dados.pendentesEnviadas];
    listaDuplas.replaceChildren(...minhas.map(criarCardDupla));
    semDuplas.hidden = minhas.length > 0;
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

if (lerTokenSessao()) {
  carregarDuplas();
}
