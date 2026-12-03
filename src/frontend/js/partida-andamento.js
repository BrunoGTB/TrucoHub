/**
 * Script da tela Partida em andamento (partida-andamento.html, tela T13, RF017 a RF019).
 */
import { chamarApi } from './utils/api.js';
import { exibirMensagem } from './utils/tela.js';
import { lerJogadorAtual, lerTokenSessao } from './utils/jogador-atual.js';

const VALORES_MAO = [1, 3, 6, 9, 12];
const INTERVALO_ATUALIZACAO_MS = 1500;
const idPartida = new URLSearchParams(window.location.search).get('id');

const dialogoFinalizar = document.querySelector('#dialogo-finalizar');
let temporizador = null;
let ehCriador = false;

/** Obtém o nome de exibição do lado A ou B. */
function obterNomeLado(partida, lado) {
  if (partida.tipo === '2x2') {
    return (lado === 'A' ? partida.duplaA?.nome : partida.duplaB?.nome) ?? `Lado ${lado}`;
  }
  return (lado === 'A' ? partida.jogadorA?.nome : partida.jogadorB?.nome) ?? `Lado ${lado}`;
}

/** Cria botões +1, +3, +6, +9 e +12 para o lado informado (RF018.1, NF002). */
function montarBotoesLado(container, lado) {
  const botoes = VALORES_MAO.map((valor) => {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'botao secundario';
    botao.textContent = `+${valor}`;
    botao.dataset.lado = lado;
    botao.dataset.valor = String(valor);
    botao.addEventListener('click', () => registrarPonto(lado, valor));
    return botao;
  });
  container.replaceChildren(...botoes);
}

/** Atualiza os elementos do placar na tela. */
function renderizarPlacar(placar) {
  if (placar.status === 'FINALIZADA') {
    clearInterval(temporizador);
    window.location.replace(`resultado.html?id=${encodeURIComponent(placar.id)}`);
    return;
  }
  ehCriador = lerJogadorAtual()?.id === placar.idCriador;
  document.querySelector('#titulo-confronto').textContent = placar.confronto;
  document.querySelector('#aviso-papel').textContent = ehCriador
    ? 'Você criou esta partida: só você lança e desfaz os pontos.'
    : 'Acompanhando o placar em tempo real.';
  document.querySelector('#nome-lado-a').textContent = obterNomeLado(placar, 'A');
  document.querySelector('#nome-lado-b').textContent = obterNomeLado(placar, 'B');
  document.querySelector('#pontos-a').textContent = String(placar.pontosA);
  document.querySelector('#pontos-b').textContent = String(placar.pontosB);
  document.querySelector('#botoes-a').hidden = !ehCriador;
  document.querySelector('#botoes-b').hidden = !ehCriador;
  document.querySelector('#acoes-criador').hidden = !ehCriador;
  document.querySelector('#botao-finalizar').hidden = !placar.atingiuLimite;
  document.querySelector('#conteudo-placar').hidden = false;

  if (ehCriador && placar.atingiuLimite && !dialogoFinalizar.open) {
    document.querySelector('#texto-finalizar').textContent =
      `Placar atual: ${placar.pontosA} × ${placar.pontosB}. Deseja encerrar a partida?`;
    dialogoFinalizar.returnValue = '';
    dialogoFinalizar.showModal();
  }
}

/** @param {'A'|'B'} lado @param {number} valor */
async function registrarPonto(lado, valor) {
  try {
    const placar = await chamarApi(`/partidas/${encodeURIComponent(idPartida)}/pontos`, {
      metodo: 'POST',
      corpo: { lado, valor }
    });
    renderizarPlacar(placar);
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

/** Busca o placar atualizado da API. */
async function atualizarPlacar() {
  if (!idPartida) {
    exibirMensagem('Partida não informada.', 'erro');
    return;
  }
  try {
    renderizarPlacar(await chamarApi(`/partidas/${encodeURIComponent(idPartida)}/placar`));
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

document.querySelector('#botao-desfazer').addEventListener('click', async () => {
  try {
    const placar = await chamarApi(`/partidas/${encodeURIComponent(idPartida)}/pontos/ultimo`, {
      metodo: 'DELETE'
    });
    renderizarPlacar(placar);
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
});

document.querySelector('#botao-finalizar').addEventListener('click', async () => {
  try {
    await chamarApi(`/partidas/${encodeURIComponent(idPartida)}/finalizar`, { metodo: 'POST' });
    window.location.href = `resultado.html?id=${encodeURIComponent(idPartida)}`;
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
});

document.querySelector('#botao-cancelar-partida').addEventListener('click', async () => {
  try {
    await chamarApi(`/partidas/${encodeURIComponent(idPartida)}`, { metodo: 'DELETE' });
    window.location.href = 'partidas.html';
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
});

dialogoFinalizar.addEventListener('close', async () => {
  if (dialogoFinalizar.returnValue === 'encerrar') {
    await chamarApi(`/partidas/${encodeURIComponent(idPartida)}/finalizar`, { metodo: 'POST' });
    window.location.href = `resultado.html?id=${encodeURIComponent(idPartida)}`;
  } else if (dialogoFinalizar.returnValue === 'desfazer') {
    const placar = await chamarApi(`/partidas/${encodeURIComponent(idPartida)}/pontos/ultimo`, {
      metodo: 'DELETE'
    });
    renderizarPlacar(placar);
  }
});

if (lerTokenSessao()) {
  montarBotoesLado(document.querySelector('#botoes-a'), 'A');
  montarBotoesLado(document.querySelector('#botoes-b'), 'B');
  atualizarPlacar();
  temporizador = setInterval(atualizarPlacar, INTERVALO_ATUALIZACAO_MS);
}
