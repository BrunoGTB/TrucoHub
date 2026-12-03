/**
 * Script da tela Partidas em espera (espera.html, tela T18, RF023).
 */
import { chamarApi } from './utils/api.js';
import { exibirMensagem } from './utils/tela.js';
import { lerTokenSessao } from './utils/jogador-atual.js';

const ESPERA_REDIRECIONAR_MS = 1000;

const seletorDupla = document.querySelector('#seletor-dupla');
const avisoSemDupla = document.querySelector('#aviso-sem-dupla');
const listaEspera = document.querySelector('#lista-espera');
const semEspera = document.querySelector('#sem-espera');

let filtroTipo = '';
let temDuplaAtiva = false;

/** Formata data e hora em pt-BR. */
function formatarDataHora(dataIso) {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short'
  }).format(new Date(dataIso));
}

/** Entra na partida selecionada (RF023). */
async function entrarNaPartida(partida) {
  try {
    const idDupla = partida.tipo === '2x2' ? seletorDupla.value : undefined;
    await chamarApi(`/partidas/${encodeURIComponent(partida.id)}/entrar`, {
      metodo: 'POST',
      corpo: { idDupla }
    });
    exibirMensagem('Você entrou na partida!', 'sucesso');
    setTimeout(() => {
      window.location.href = 'partidas.html';
    }, ESPERA_REDIRECIONAR_MS);
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
    await carregarListaEspera();
  }
}

/** Monta o cartão de uma partida em espera. */
function criarCardEspera(partida) {
  const titulo = document.createElement('span');
  titulo.className = 'titulo';
  titulo.textContent = partida.confronto;
  const detalhe = document.createElement('span');
  detalhe.className = 'detalhe';
  detalhe.textContent = `${partida.tipo} · ${formatarDataHora(partida.dataHoraAgendada)}`;
  const info = document.createElement('div');
  info.className = 'info';
  info.append(titulo, detalhe);

  const entrar = document.createElement('button');
  entrar.type = 'button';
  entrar.className = 'botao';
  entrar.textContent = 'Entrar';
  if (partida.tipo === '2x2' && !temDuplaAtiva) {
    entrar.disabled = true;
    entrar.title = 'Forme uma dupla para entrar em partidas 2×2.';
  }
  entrar.addEventListener('click', () => entrarNaPartida(partida));

  const item = document.createElement('li');
  item.className = 'card-item';
  item.append(info, entrar);
  return item;
}

/** Carrega as partidas em espera filtradas por tipo. */
async function carregarListaEspera() {
  const query = filtroTipo ? `?tipo=${encodeURIComponent(filtroTipo)}` : '';
  const partidas = await chamarApi(`/partidas/espera${query}`);
  listaEspera.replaceChildren(...partidas.map(criarCardEspera));
  semEspera.hidden = partidas.length > 0;
}

/** Inicializa duplas do jogador e a lista em espera. */
async function inicializar() {
  try {
    const duplas = await chamarApi('/duplas');
    temDuplaAtiva = duplas.ativas.length > 0;
    avisoSemDupla.hidden = temDuplaAtiva;
    for (const dupla of duplas.ativas) {
      const opcao = document.createElement('option');
      opcao.value = dupla.id;
      opcao.textContent = dupla.nome;
      seletorDupla.append(opcao);
    }
    if (temDuplaAtiva) {
      seletorDupla.value = duplas.ativas[0].id;
    }
    await carregarListaEspera();
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

document.querySelectorAll('.aba-filtro').forEach((botao) => {
  botao.addEventListener('click', async () => {
    document.querySelector('.aba-filtro.ativa')?.classList.remove('ativa');
    botao.classList.add('ativa');
    filtroTipo = botao.dataset.tipo;
    await carregarListaEspera();
  });
});

if (lerTokenSessao()) {
  inicializar();
}
