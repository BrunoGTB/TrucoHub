/**
 * Script da Home (index.html, tela T03 do protótipo).
 */
import { chamarApi } from './utils/api.js';
import { saudacao } from './utils/tela.js';
import { lerJogadorAtual, lerTokenSessao } from './utils/jogador-atual.js';

/** Atualiza os cards numéricos da Home. */
function preencherEstatisticas(desempenho) {
  document.querySelector('#home-partidas').textContent = String(desempenho.partidas);
  document.querySelector('#home-vitorias').textContent = String(desempenho.vitorias);
  document.querySelector('#home-aproveitamento').textContent = `${desempenho.aproveitamento}%`;
  document.querySelector('#home-ranking').textContent = desempenho.posicaoRanking
    ? `${desempenho.posicaoRanking}º`
    : '—';
}

/** Exibe partida em andamento, convites pendentes e últimas finalizadas. */
function preencherResumoPartidas(partidas, totalConvites) {
  const ativa = partidas.find((p) => p.status === 'EM_ANDAMENTO');
  if (ativa) {
    const link = document.createElement('a');
    link.href = `partida-andamento.html?id=${encodeURIComponent(ativa.id)}`;
    link.textContent = `${ativa.confronto} (${ativa.pontosA} × ${ativa.pontosB}) — Abrir placar`;
    document.querySelector('#home-andamento').replaceChildren(link);
  }
  if (totalConvites > 0) {
    const linkConv = document.createElement('a');
    linkConv.href = 'convites.html';
    linkConv.textContent = `${totalConvites} convite(s) aguardando resposta`;
    document.querySelector('#home-convites').replaceChildren(linkConv);
  }
  const finalizadas = partidas.filter((p) => p.status === 'FINALIZADA').slice(0, 3);
  const itens = finalizadas.map((p) => {
    const li = document.createElement('li');
    li.className = 'card-item';
    const link = document.createElement('a');
    link.className = 'titulo';
    link.href = `resultado.html?id=${encodeURIComponent(p.id)}`;
    link.textContent = `${p.confronto} (${p.pontosA} × ${p.pontosB})`;
    li.append(link);
    return li;
  });
  document.querySelector('#home-ultimas').replaceChildren(...itens);
  document.querySelector('#home-sem-ultimas').hidden = itens.length > 0;
}

/** Carrega os números, partida em andamento e convites na Home. */
async function carregarHome() {
  const jogador = lerJogadorAtual();
  if (!jogador) {
    return;
  }
  const primeiroNome = jogador.nome.split(' ')[0];
  document.querySelector('#saudacao').textContent = `${saudacao()}, ${primeiroNome}`;
  try {
    const [desempenho, partidas, convitesPartida, duplas, amizades] = await Promise.all([
      chamarApi(`/competitivo/desempenho/jogador/${encodeURIComponent(jogador.id)}`),
      chamarApi('/partidas'),
      chamarApi('/partidas/convites'),
      chamarApi('/duplas'),
      chamarApi('/amizades')
    ]);
    preencherEstatisticas(desempenho);
    const total =
      convitesPartida.length + duplas.convitesRecebidos.length + amizades.pedidosRecebidos.length;
    preencherResumoPartidas(partidas, total);
  } catch (erro) {
    console.error('Erro ao carregar Home:', erro);
  }
}

if (lerTokenSessao()) {
  carregarHome();
}
