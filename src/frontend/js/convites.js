/**
 * Script da tela Convites e notificações (convites.html, tela T06, RF007 e RF010).
 */
import { chamarApi } from './utils/api.js';
import { criarAvatar, exibirMensagem } from './utils/tela.js';
import { lerTokenSessao } from './utils/jogador-atual.js';

const listaConvitesDupla = document.querySelector('#lista-convites-dupla');
const semConvitesDupla = document.querySelector('#sem-convites-dupla');
const listaPedidosAmizade = document.querySelector('#lista-pedidos-amizade');
const semPedidosAmizade = document.querySelector('#sem-pedidos-amizade');
const listaNotificacoes = document.querySelector('#lista-notificacoes');
const semNotificacoes = document.querySelector('#sem-notificacoes');

/**
 * Calcula texto amigável com o tempo restante até expirar o convite.
 * @param {string} dataExpiracao
 * @returns {string}
 */
function formatarExpiracao(dataExpiracao) {
  const segundos = Math.max(0, Math.ceil((new Date(dataExpiracao) - Date.now()) / 1000));
  const minutos = Math.floor(segundos / 60);
  const resto = segundos % 60;
  return `expira em ${minutos}m ${String(resto).padStart(2, '0')}s`;
}

/**
 * @param {string} rotulo
 * @param {string} classe
 * @param {() => void} aoClicar
 */
function criarBotao(rotulo, classe, aoClicar) {
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = classe;
  botao.textContent = rotulo;
  botao.addEventListener('click', aoClicar);
  return botao;
}

/** @param {string} idAmizade @param {boolean} aceitar */
async function responderAmizade(idAmizade, aceitar) {
  try {
    const resposta = await chamarApi(`/amizades/${encodeURIComponent(idAmizade)}/responder`, {
      metodo: 'POST',
      corpo: { aceitar }
    });
    exibirMensagem(resposta.mensagem, 'sucesso');
    await carregarTudo();
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

/** @param {string} idDupla @param {boolean} aceitar */
async function responderDupla(idDupla, aceitar) {
  try {
    const resposta = await chamarApi(`/duplas/${encodeURIComponent(idDupla)}/responder`, {
      metodo: 'POST',
      corpo: { aceitar }
    });
    exibirMensagem(resposta.mensagem, 'sucesso');
    await carregarTudo();
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
    await carregarTudo();
  }
}

/** Renderiza os convites de dupla pendentes. */
function renderizarConvitesDupla(convites) {
  const itens = convites.map((dupla) => {
    const titulo = document.createElement('span');
    titulo.className = 'titulo';
    titulo.textContent = dupla.nome;
    const detalhe = document.createElement('span');
    detalhe.className = 'detalhe';
    detalhe.textContent =
      `Convite de ${dupla.jogador1.nome} (${dupla.jogador1.apelido}) · ` +
      formatarExpiracao(dupla.dataExpiracao);
    const info = document.createElement('div');
    info.className = 'info';
    info.append(titulo, detalhe);
    const acoes = document.createElement('div');
    acoes.className = 'acoes';
    acoes.append(
      criarBotao('Aceitar', 'botao', () => responderDupla(dupla.id, true)),
      criarBotao('Recusar', 'botao fantasma', () => responderDupla(dupla.id, false))
    );
    const item = document.createElement('li');
    item.className = 'card-item';
    item.append(info, acoes);
    return item;
  });
  listaConvitesDupla.replaceChildren(...itens);
  semConvitesDupla.hidden = itens.length > 0;
}

/** Renderiza pedidos de amizade recebidos. */
function renderizarPedidosAmizade(pedidos) {
  const itens = pedidos.map((pedido) => {
    const { jogador } = pedido;
    const nome = document.createElement('span');
    nome.className = 'nome';
    nome.textContent = jogador.nome;
    const apelido = document.createElement('span');
    apelido.className = 'detalhe';
    apelido.textContent = jogador.apelido;
    const textos = document.createElement('div');
    textos.className = 'textos';
    textos.append(nome, apelido);
    const acoes = document.createElement('div');
    acoes.className = 'acoes';
    acoes.append(
      criarBotao('Aceitar', 'botao', () => responderAmizade(pedido.id, true)),
      criarBotao('Recusar', 'botao fantasma', () => responderAmizade(pedido.id, false))
    );
    const item = document.createElement('li');
    item.className = 'linha-pessoa';
    item.append(criarAvatar(jogador), textos, acoes);
    return item;
  });
  listaPedidosAmizade.replaceChildren(...itens);
  semPedidosAmizade.hidden = itens.length > 0;
}

/** Renderiza notificações do jogador. */
function renderizarNotificacoes(notificacoes) {
  const itens = notificacoes.map((aviso) => {
    const texto = document.createElement('span');
    texto.className = 'titulo';
    texto.textContent = aviso.mensagem;
    const info = document.createElement('div');
    info.className = 'info';
    info.append(texto);
    const item = document.createElement('li');
    item.className = 'card-item';
    item.append(info);
    return item;
  });
  listaNotificacoes.replaceChildren(...itens);
  semNotificacoes.hidden = itens.length > 0;
}

/** Carrega convites de dupla, pedidos de amizade e notificações. */
async function carregarTudo() {
  try {
    const [amizades, duplas, notificacoes] = await Promise.all([
      chamarApi('/amizades'),
      chamarApi('/duplas'),
      chamarApi('/notificacoes')
    ]);
    renderizarConvitesDupla(duplas.convitesRecebidos);
    renderizarPedidosAmizade(amizades.pedidosRecebidos);
    renderizarNotificacoes(notificacoes);
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

document.querySelector('#botao-marcar-lidas').addEventListener('click', async () => {
  try {
    await chamarApi('/notificacoes/ler', { metodo: 'POST' });
    exibirMensagem('Avisos marcados como lidos.', 'sucesso');
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
});

if (lerTokenSessao()) {
  carregarTudo();
}
