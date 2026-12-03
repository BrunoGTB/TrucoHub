/**
 * Script da tela Amigos (amigos.html, tela T04 do protótipo, RF008).
 */
import { chamarApi } from './utils/api.js';
import { criarAvatar, exibirMensagem } from './utils/tela.js';
import { lerTokenSessao } from './utils/jogador-atual.js';

const listaPedidos = document.querySelector('#lista-pedidos');
const semPedidos = document.querySelector('#sem-pedidos');
const listaAmigos = document.querySelector('#lista-amigos');
const semAmigos = document.querySelector('#sem-amigos');
const dialogoDesfazer = document.querySelector('#dialogo-desfazer');
const textoDesfazer = document.querySelector('#texto-desfazer');

let amizadeParaDesfazer = null;

/**
 * Monta uma linha de pessoa com avatar, nome, apelido e botões de ação.
 * @param {{ jogador: object }} entrada
 * @param {HTMLElement[]} botoes
 * @returns {HTMLLIElement}
 */
function criarLinhaComAcoes(entrada, botoes) {
  const { jogador } = entrada;
  const nome = document.createElement('a');
  nome.className = 'nome';
  nome.href = `perfil.html?id=${encodeURIComponent(jogador.id)}`;
  nome.textContent = jogador.nome;
  const apelido = document.createElement('span');
  apelido.className = 'detalhe';
  apelido.textContent = jogador.apelido;
  const textos = document.createElement('div');
  textos.className = 'textos';
  textos.append(nome, apelido);
  const acoes = document.createElement('div');
  acoes.className = 'acoes';
  acoes.append(...botoes);
  const item = document.createElement('li');
  item.className = 'linha-pessoa';
  item.append(criarAvatar(jogador), textos, acoes);
  return item;
}

/**
 * Cria botão estilizado ligado a um callback.
 * @param {string} rotulo
 * @param {string} classe
 * @param {() => void} aoClicar
 * @returns {HTMLButtonElement}
 */
function criarBotao(rotulo, classe, aoClicar) {
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = classe;
  botao.textContent = rotulo;
  botao.addEventListener('click', aoClicar);
  return botao;
}

/**
 * Responde a um pedido de amizade recebido (RF007).
 * @param {string} idAmizade
 * @param {boolean} aceitar
 */
async function responderPedido(idAmizade, aceitar) {
  try {
    const resposta = await chamarApi(`/amizades/${encodeURIComponent(idAmizade)}/responder`, {
      metodo: 'POST',
      corpo: { aceitar }
    });
    exibirMensagem(resposta.mensagem, 'sucesso');
    await carregarAmigos();
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

/**
 * Cancela pedido enviado ou abre diálogo para desfazer amizade.
 * @param {{ id: string, jogador: object }} entrada
 */
function confirmarDesfazer(entrada) {
  amizadeParaDesfazer = entrada.id;
  textoDesfazer.textContent = `Remover ${entrada.jogador.nome} (${entrada.jogador.apelido})?`;
  dialogoDesfazer.returnValue = '';
  dialogoDesfazer.showModal();
}

/** Renderiza pedidos recebidos e enviados. */
function renderizarPedidos(recebidos, enviados) {
  const itens = [
    ...recebidos.map((item) =>
      criarLinhaComAcoes(item, [
        criarBotao('Aceitar', 'botao', () => responderPedido(item.id, true)),
        criarBotao('Recusar', 'botao fantasma', () => responderPedido(item.id, false))
      ])
    ),
    ...enviados.map((item) =>
      criarLinhaComAcoes(item, [
        criarBotao('Cancelar pedido', 'botao fantasma', () => desfazerPorId(item.id))
      ])
    )
  ];
  listaPedidos.replaceChildren(...itens);
  semPedidos.hidden = itens.length > 0;
}

/** Renderiza lista de amigos aceitos. */
function renderizarAmigos(amigos) {
  const itens = amigos.map((item) =>
    criarLinhaComAcoes(item, [
      criarBotao('Desfazer amizade', 'botao perigo', () => confirmarDesfazer(item))
    ])
  );
  listaAmigos.replaceChildren(...itens);
  semAmigos.hidden = itens.length > 0;
}

/** @param {string} idAmizade */
async function desfazerPorId(idAmizade) {
  try {
    await chamarApi(`/amizades/${encodeURIComponent(idAmizade)}`, { metodo: 'DELETE' });
    exibirMensagem('Amizade atualizada.', 'sucesso');
    await carregarAmigos();
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

/** Carrega amigos e pedidos da API. */
async function carregarAmigos() {
  try {
    const dados = await chamarApi('/amizades');
    renderizarPedidos(dados.pedidosRecebidos, dados.pedidosEnviados);
    renderizarAmigos(dados.amigos);
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

dialogoDesfazer.addEventListener('close', () => {
  if (dialogoDesfazer.returnValue === 'confirmar' && amizadeParaDesfazer) {
    desfazerPorId(amizadeParaDesfazer);
  }
});

if (lerTokenSessao()) {
  carregarAmigos();
}
