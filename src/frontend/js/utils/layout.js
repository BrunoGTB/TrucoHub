/**
 * Casca de navegação comum às telas da área logada, como no protótipo do
 * Figma: sidebar no desktop e barra inferior no mobile.
 *
 * Exige sessão ativa (RF001.1): sem token salvo, redireciona para login.html.
 * Para contas de Admin, exibe o item Administração no menu lateral (RF001 FA7).
 */
import { chamarApi } from './api.js';
import { criarAvatar } from './tela.js';
import {
  lerJogadorAtual,
  lerTokenSessao,
  limparSessao,
  salvarJogadorAtual
} from './jogador-atual.js';

/** Itens de navegação; os sem href ainda não existem. */
const ITENS = [
  { chave: 'home', rotulo: 'Home', href: 'index.html', mobile: true },
  { chave: 'amigos', rotulo: 'Amigos', href: 'amigos.html', mobile: true },
  { chave: 'duplas', rotulo: 'Duplas', href: 'duplas.html', mobile: true },
  { chave: 'partidas', rotulo: 'Partidas', href: 'partidas.html', mobile: true },
  { chave: 'espera', rotulo: 'Em espera', href: 'espera.html', mobile: false },
  { chave: 'ranking', rotulo: 'Ranking', href: 'ranking.html', mobile: false },
  { chave: 'perfil', rotulo: 'Perfil', href: 'perfil.html', mobile: true }
];

/** Item exclusivo de contas com perfil ADMIN (RF001 FA7, RF024). */
const ITEM_ADMIN = {
  chave: 'admin',
  rotulo: 'Administração',
  href: 'admin-jogadores.html',
  mobile: false
};

/** Status HTTP que invalidam a sessão do jogador (não autenticado ou conta banida). */
const STATUS_SESSAO_INVALIDA = [401, 403];

/**
 * Redireciona para a tela Entrar se não houver sessão local (RF001.1).
 * @returns {boolean}
 */
function verificarSessaoObrigatoria() {
  if (lerTokenSessao() && lerJogadorAtual()) {
    return true;
  }
  limparSessao();
  window.location.replace('login.html?motivo=sessao');
  return false;
}

/**
 * Confirma no backend se a sessão continua válida e atualiza os dados locais.
 * Ignora cancelamentos de requisição durante trocas rápidas de página ou falhas
 * transitórias de rede, encerrando a sessão apenas quando o backend recusa o token.
 */
async function validarSessaoEmSegundoPlano() {
  try {
    const { jogador } = await chamarApi('/auth/sessao');
    salvarJogadorAtual(jogador);
    atualizarUsuario(jogador);
  } catch (erro) {
    if (!STATUS_SESSAO_INVALIDA.includes(erro?.status)) {
      return;
    }
    console.error('Erro ao validar sessão:', erro);
    limparSessao();
    window.location.replace('login.html?motivo=sessao');
  }
}

/**
 * Lista os itens do menu conforme o perfil do jogador autenticado.
 * @param {import('./jogador-atual.js').JogadorAtual | null} jogador
 * @returns {typeof ITENS}
 */
function obterItensNavegacao(jogador) {
  if (jogador?.perfil === 'ADMIN') {
    return [...ITENS, ITEM_ADMIN];
  }
  return ITENS;
}

/**
 * Cria um ícone do Figma; a cor segue o texto (classes .icone-* no CSS).
 * @param {string} chave Nome do arquivo em /assets/icons.
 * @returns {HTMLSpanElement}
 */
export function criarIcone(chave) {
  const icone = document.createElement('span');
  icone.className = `icone icone-${chave}`;
  icone.setAttribute('aria-hidden', 'true');
  return icone;
}

/**
 * Logo compacta do Figma (símbolo + TRUCOHUB) com link para a Home.
 * @returns {HTMLAnchorElement}
 */
export function criarLogo() {
  const logo = document.createElement('a');
  logo.className = 'logo';
  logo.href = 'index.html';
  const simbolo = document.createElement('img');
  simbolo.src = 'assets/images/logo-simbolo.svg';
  simbolo.alt = '';
  simbolo.width = 34;
  simbolo.height = 30;
  const nome = document.createElement('span');
  nome.textContent = 'TRUCOHUB';
  logo.append(simbolo, nome);
  return logo;
}

/**
 * Cria um item de navegação (link, ou item desabilitado quando não tem href).
 * @param {(typeof ITENS)[number]} item
 * @param {string} classe "item-menu" (sidebar) ou "aba" (barra inferior)
 * @returns {HTMLElement}
 */
function criarItem(item, classe) {
  const elemento = document.createElement(item.href ? 'a' : 'span');
  elemento.className = classe;
  if (item.href) {
    elemento.href = item.href;
  } else {
    elemento.setAttribute('aria-disabled', 'true');
    elemento.title = 'Em breve';
  }
  if (item.chave === document.body.dataset.pagina) {
    elemento.classList.add('ativa');
    elemento.setAttribute('aria-current', 'page');
  }
  const rotulo = document.createElement('span');
  rotulo.textContent = item.rotulo;
  elemento.append(criarIcone(item.chave), rotulo);
  return elemento;
}

/**
 * Atualiza o nome e o avatar da sidebar depois de o jogador editar o perfil.
 * @param {{ nome: string, fotoUrl?: string|null }} jogador
 */
export function atualizarUsuario(jogador) {
  const bloco = document.querySelector('.usuario');
  bloco?.querySelector('.avatar').replaceWith(criarAvatar(jogador));
  const nome = bloco?.querySelector('.usuario-nome');
  if (nome) {
    nome.textContent = jogador.nome;
  }
}

/**
 * Encerra a sessão no backend, limpa os dados locais e volta para Entrar.
 * @see RF001
 */
export async function sair() {
  try {
    await chamarApi('/auth/logout', { metodo: 'POST', redirecionarSemSessao: false });
  } catch (erro) {
    console.error('Erro ao encerrar sessão:', erro);
  }
  limparSessao();
  window.location.href = 'login.html';
}

/**
 * Bloco do jogador no rodapé da sidebar: avatar, nome e "Sair".
 * @returns {HTMLDivElement}
 */
function criarUsuario() {
  const jogador = lerJogadorAtual();
  const nome = document.createElement('div');
  nome.className = 'usuario-nome';
  nome.textContent = jogador?.nome ?? 'Jogador';
  const acao = document.createElement('button');
  acao.className = 'usuario-acao';
  acao.type = 'button';
  acao.textContent = 'Sair';
  acao.addEventListener('click', sair);
  const textos = document.createElement('div');
  textos.append(nome, acao);
  const bloco = document.createElement('div');
  bloco.className = 'usuario';
  bloco.append(criarAvatar(jogador ?? { nome: '' }), textos);
  return bloco;
}

/** @returns {HTMLElement} Sidebar do desktop. */
function criarSidebar() {
  const jogador = lerJogadorAtual();
  const marca = document.createElement('div');
  marca.className = 'marca';
  marca.append(criarLogo());
  const menu = document.createElement('nav');
  menu.className = 'menu';
  menu.setAttribute('aria-label', 'Navegação principal');
  menu.append(...obterItensNavegacao(jogador).map((item) => criarItem(item, 'item-menu')));
  const sidebar = document.createElement('aside');
  sidebar.className = 'sidebar';
  sidebar.append(marca, menu, criarUsuario());
  return sidebar;
}

/** @returns {HTMLElement} Barra inferior do mobile. */
function criarBarraInferior() {
  const barra = document.createElement('nav');
  barra.className = 'barra-inferior';
  barra.setAttribute('aria-label', 'Navegação principal');
  barra.append(...ITENS.filter((item) => item.mobile).map((item) => criarItem(item, 'aba')));
  return barra;
}

/** Monta a casca em volta do <main> da página. */
function montarCasca() {
  const principal = document.querySelector('main');
  const casca = document.createElement('div');
  casca.className = 'casca';
  principal.replaceWith(casca);
  casca.append(criarSidebar(), principal);
  if (!('subpagina' in document.body.dataset)) {
    casca.append(criarBarraInferior());
  }
}

if (verificarSessaoObrigatoria()) {
  montarCasca();
  validarSessaoEmSegundoPlano();
}
