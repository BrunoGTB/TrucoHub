/**
 * Script da tela Convites e notificações (convites.html, tela T06, RF007, RF010, RF016).
 */
import { chamarApi } from './utils/api.js';
import { criarAvatar, exibirMensagem } from './utils/tela.js';
import { lerTokenSessao } from './utils/jogador-atual.js';

const listaConvitesPartida = document.querySelector('#lista-convites-partida');
const semConvitesPartida = document.querySelector('#sem-convites-partida');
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

/** @param {string} caminho @param {boolean} aceitar */
async function responderConviteApi(caminho, aceitar) {
  try {
    const resposta = await chamarApi(caminho, { metodo: 'POST', corpo: { aceitar } });
    exibirMensagem(resposta.mensagem, 'sucesso');
    await carregarTudo();
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
    await carregarTudo();
  }
}

/** Renderiza os convites de partida pendentes (RF016). */
function renderizarConvitesPartida(convites) {
  const itens = convites.map((convite) => {
    const titulo = document.createElement('span');
    titulo.className = 'titulo';
    titulo.textContent = convite.partida.confronto;
    const detalhe = document.createElement('span');
    detalhe.className = 'detalhe';
    detalhe.textContent =
      `${convite.partida.tipo} · ${formatarExpiracao(convite.dataExpiracao)}`;
    const info = document.createElement('div');
    info.className = 'info';
    info.append(titulo, detalhe);
    const acoes = document.createElement('div');
    acoes.className = 'acoes';
    acoes.append(
      criarBotao('Aceitar', 'botao', () =>
        responderConviteApi(`/partidas/convites/${encodeURIComponent(convite.id)}/responder`, true)
      ),
      criarBotao('Recusar', 'botao fantasma', () =>
        responderConviteApi(
          `/partidas/convites/${encodeURIComponent(convite.id)}/responder`,
          false
        )
      )
    );
    const item = document.createElement('li');
    item.className = 'card-item';
    item.append(info, acoes);
    return item;
  });
  listaConvitesPartida.replaceChildren(...itens);
  semConvitesPartida.hidden = itens.length > 0;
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
      criarBotao('Aceitar', 'botao', () =>
        responderConviteApi(`/duplas/${encodeURIComponent(dupla.id)}/responder`, true)
      ),
      criarBotao('Recusar', 'botao fantasma', () =>
        responderConviteApi(`/duplas/${encodeURIComponent(dupla.id)}/responder`, false)
      )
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
      criarBotao('Aceitar', 'botao', () =>
        responderConviteApi(`/amizades/${encodeURIComponent(pedido.id)}/responder`, true)
      ),
      criarBotao('Recusar', 'botao fantasma', () =>
        responderConviteApi(`/amizades/${encodeURIComponent(pedido.id)}/responder`, false)
      )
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

/** Carrega convites de partida, de dupla, pedidos de amizade e notificações. */
async function carregarTudo() {
  try {
    const [amizades, duplas, convitesPartida, notificacoes] = await Promise.all([
      chamarApi('/amizades'),
      chamarApi('/duplas'),
      chamarApi('/partidas/convites'),
      chamarApi('/notificacoes')
    ]);
    renderizarConvitesPartida(convitesPartida);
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
