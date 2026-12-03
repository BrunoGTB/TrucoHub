/**
 * Script da tela Partidas (partidas.html, tela T11, RF013 a RF015, RF017).
 */
import { chamarApi } from './utils/api.js';
import { exibirMensagem } from './utils/tela.js';
import { lerJogadorAtual, lerTokenSessao } from './utils/jogador-atual.js';

const ROTULOS_STATUS = Object.freeze({
  EM_ESPERA: 'Em espera',
  AGENDADA: 'Agendada',
  EM_ANDAMENTO: 'Em andamento',
  FINALIZADA: 'Finalizada',
  CANCELADA: 'Cancelada'
});

const listaPartidas = document.querySelector('#lista-partidas');
const semPartidas = document.querySelector('#sem-partidas');
const dialogoExcluir = document.querySelector('#dialogo-excluir');
const textoExcluir = document.querySelector('#texto-excluir');

let todasPartidas = [];
let abaAtual = 'agendadas';
let partidaParaExcluir = null;

/** Formata data e hora em pt-BR. */
function formatarDataHora(dataIso) {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short'
  }).format(new Date(dataIso));
}

/** Filtra partidas pela aba selecionada (RF013.1). */
function filtrarPorAba(partidas, aba) {
  if (aba === 'andamento') {
    return partidas.filter((item) => item.status === 'EM_ANDAMENTO');
  }
  if (aba === 'historico') {
    return partidas.filter((item) => ['FINALIZADA', 'CANCELADA'].includes(item.status));
  }
  return partidas.filter((item) => ['AGENDADA', 'EM_ESPERA'].includes(item.status));
}

/** Cria botões conforme criador e status da partida. */
function criarAcoesPartida(partida) {
  const acoes = document.createElement('div');
  acoes.className = 'acoes';
  const etiqueta = document.createElement('span');
  etiqueta.className = 'etiqueta';
  etiqueta.textContent = ROTULOS_STATUS[partida.status] ?? partida.status;
  acoes.append(etiqueta);

  const criador = lerJogadorAtual()?.id === partida.idCriador;
  const agendadaOuEspera = ['AGENDADA', 'EM_ESPERA'].includes(partida.status);
  if (criador && partida.status === 'AGENDADA') {
    const iniciar = document.createElement('button');
    iniciar.type = 'button';
    iniciar.className = 'botao';
    iniciar.textContent = 'Iniciar';
    iniciar.addEventListener('click', () => iniciarPartida(partida.id));
    acoes.append(iniciar);
  }
  if (criador && agendadaOuEspera) {
    const editar = document.createElement('a');
    editar.className = 'botao fantasma';
    editar.href = `nova-partida.html?editar=${encodeURIComponent(partida.id)}`;
    editar.textContent = 'Editar';

    const excluir = document.createElement('button');
    excluir.type = 'button';
    excluir.className = 'botao perigo';
    excluir.textContent = 'Excluir';
    excluir.addEventListener('click', () => abrirConfirmacaoExclusao(partida));
    acoes.append(editar, excluir);
  }
  if (partida.status === 'EM_ANDAMENTO') {
    const continuar = document.createElement('a');
    continuar.className = 'botao';
    continuar.href = `partida-andamento.html?id=${encodeURIComponent(partida.id)}`;
    continuar.textContent = 'Continuar';
    acoes.append(continuar);
  }
  if (partida.status === 'FINALIZADA') {
    const resultado = document.createElement('a');
    resultado.className = 'botao fantasma';
    resultado.href = `resultado.html?id=${encodeURIComponent(partida.id)}`;
    resultado.textContent = 'Ver resultado';
    acoes.append(resultado);
  }
  return acoes;
}

/** Inicia uma partida agendada (RF017). */
async function iniciarPartida(idPartida) {
  try {
    await chamarApi(`/partidas/${encodeURIComponent(idPartida)}/iniciar`, { metodo: 'POST' });
    window.location.href = `partida-andamento.html?id=${encodeURIComponent(idPartida)}`;
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

/** Monta um cartão da lista de partidas (RF013.2). */
function criarCardPartida(partida) {
  const titulo = document.createElement('span');
  titulo.className = 'titulo';
  titulo.textContent = partida.confronto;
  const detalhe = document.createElement('span');
  detalhe.className = 'detalhe';
  detalhe.textContent =
    `${partida.tipo} · ${formatarDataHora(partida.dataHoraAgendada)} · ` +
    `Placar: ${partida.pontosA} × ${partida.pontosB}`;
  const info = document.createElement('div');
  info.className = 'info';
  info.append(titulo, detalhe);

  const item = document.createElement('li');
  item.className = 'card-item';
  item.append(info, criarAcoesPartida(partida));
  return item;
}

/** Abre diálogo de confirmação da exclusão (RF015). */
function abrirConfirmacaoExclusao(partida) {
  partidaParaExcluir = partida;
  textoExcluir.textContent = `Deseja excluir a partida ${partida.confronto}?`;
  dialogoExcluir.returnValue = '';
  dialogoExcluir.showModal();
}

/** Renderiza a aba ativa. */
function renderizarLista() {
  const visiveis = filtrarPorAba(todasPartidas, abaAtual);
  listaPartidas.replaceChildren(...visiveis.map(criarCardPartida));
  semPartidas.hidden = visiveis.length > 0;
}

/** Carrega as partidas do jogador. */
async function carregarPartidas() {
  try {
    todasPartidas = await chamarApi('/partidas');
    renderizarLista();
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

document.querySelectorAll('.aba-filtro').forEach((botao) => {
  botao.addEventListener('click', () => {
    document.querySelector('.aba-filtro.ativa')?.classList.remove('ativa');
    botao.classList.add('ativa');
    abaAtual = botao.dataset.aba;
    renderizarLista();
  });
});

dialogoExcluir.addEventListener('close', async () => {
  if (dialogoExcluir.returnValue !== 'confirmar' || !partidaParaExcluir) {
    return;
  }
  try {
    await chamarApi(`/partidas/${encodeURIComponent(partidaParaExcluir.id)}`, {
      metodo: 'DELETE'
    });
    exibirMensagem('Partida excluída.', 'sucesso');
    await carregarPartidas();
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
});

if (lerTokenSessao()) {
  carregarPartidas();
}
