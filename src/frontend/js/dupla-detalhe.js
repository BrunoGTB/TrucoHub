/**
 * Script da tela Detalhe da dupla (dupla-detalhe.html, tela T10, RF011, RF021).
 */
import { chamarApi } from './utils/api.js';
import { exibirMensagem } from './utils/tela.js';
import { lerTokenSessao } from './utils/jogador-atual.js';

const idDupla = new URLSearchParams(window.location.search).get('id');

/** Carrega os dados da dupla e seu desempenho competitivo. */
async function carregarDetalhe() {
  if (!idDupla) {
    exibirMensagem('Dupla não informada.', 'erro');
    return;
  }
  try {
    const [dupla, desempenho] = await Promise.all([
      chamarApi(`/duplas/${encodeURIComponent(idDupla)}`),
      chamarApi(`/competitivo/desempenho/dupla/${encodeURIComponent(idDupla)}`)
    ]);
    document.querySelector('#dupla-nome').textContent = dupla.nome;
    document.querySelector('#dupla-jogadores').textContent =
      `${dupla.jogador1.nome} (${dupla.jogador1.apelido}) e ` +
      `${dupla.jogador2.nome} (${dupla.jogador2.apelido})`;
    document.querySelector('#stat-partidas').textContent = String(desempenho.partidas);
    document.querySelector('#stat-vitorias').textContent = String(desempenho.vitorias);
    document.querySelector('#stat-aproveitamento').textContent = `${desempenho.aproveitamento}%`;
    document.querySelector('#stat-ranking').textContent = desempenho.posicaoRanking
      ? `${desempenho.posicaoRanking}º`
      : '—';
    document.title = `${dupla.nome} | TrucoHub`;
    document.querySelector('#conteudo-dupla').hidden = false;
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

if (lerTokenSessao()) {
  carregarDetalhe();
}
