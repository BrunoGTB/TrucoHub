/**
 * Script da tela Resultado da partida (resultado.html, tela T14, RF019).
 */
import { chamarApi } from './utils/api.js';
import { exibirMensagem } from './utils/tela.js';
import { lerTokenSessao } from './utils/jogador-atual.js';

const idPartida = new URLSearchParams(window.location.search).get('id');

/** Obtém o nome de exibição do lado A ou B. */
function obterNomeLado(partida, lado) {
  if (partida.tipo === '2x2') {
    return (lado === 'A' ? partida.duplaA?.nome : partida.duplaB?.nome) ?? `Lado ${lado}`;
  }
  return (lado === 'A' ? partida.jogadorA?.nome : partida.jogadorB?.nome) ?? `Lado ${lado}`;
}

/** Carrega o resultado final da partida. */
async function carregarResultado() {
  if (!idPartida) {
    exibirMensagem('Partida não informada.', 'erro');
    return;
  }
  try {
    const partida = await chamarApi(`/partidas/${encodeURIComponent(idPartida)}/placar`);
    const nomeA = obterNomeLado(partida, 'A');
    const nomeB = obterNomeLado(partida, 'B');
    const vencedor = partida.ladoVencedor === 'A' ? nomeA : nomeB;
    document.querySelector('#subtitulo-resultado').textContent = partida.confronto;
    document.querySelector('#res-nome-a').textContent = nomeA;
    document.querySelector('#res-nome-b').textContent = nomeB;
    document.querySelector('#res-pontos-a').textContent = String(partida.pontosA);
    document.querySelector('#res-pontos-b').textContent = String(partida.pontosB);
    document.querySelector(
      partida.ladoVencedor === 'A' ? '#card-lado-a' : '#card-lado-b'
    ).classList.add('vencedor');
    document.querySelector('#texto-vencedor').textContent = `Vencedor: ${vencedor}`;
    document.querySelector('#texto-duracao').textContent = partida.duracaoMinutos
      ? `Duração: ${partida.duracaoMinutos} min · ${partida.lancamentos.length} mãos registradas`
      : `${partida.lancamentos.length} mãos registradas`;
    document.querySelector('#conteudo-resultado').hidden = false;
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

if (lerTokenSessao()) {
  carregarResultado();
}
