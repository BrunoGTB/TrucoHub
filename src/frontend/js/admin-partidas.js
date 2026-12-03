/**
 * Script da tela Admin · Partidas (admin-partidas.html, T20, RF015.2).
 */
import { chamarApi } from './utils/api.js';
import { exibirMensagem } from './utils/tela.js';
import { lerJogadorAtual, lerTokenSessao } from './utils/jogador-atual.js';

const lista = document.querySelector('#lista-admin-partidas');
const semPartidas = document.querySelector('#sem-partidas');
const dialogo = document.querySelector('#dialogo-partida-admin');
const textoDialogo = document.querySelector('#texto-dialogo-partida');
const formBusca = document.querySelector('#form-busca-partidas');

let idPartidaSelecionada = null;

/** Monta card de partida para exclusão administrativa. */
function criarCardPartida(partida) {
  const titulo = document.createElement('span');
  titulo.className = 'titulo';
  titulo.textContent = partida.confronto;
  const detalhe = document.createElement('span');
  detalhe.className = 'detalhe';
  detalhe.textContent =
    `${partida.tipo} · ${partida.status} · Placar: ${partida.pontosA} × ${partida.pontosB}`;
  const info = document.createElement('div');
  info.className = 'info';
  info.append(titulo, detalhe);

  const excluir = document.createElement('button');
  excluir.type = 'button';
  excluir.className = 'botao perigo';
  excluir.textContent = 'Excluir';
  excluir.addEventListener('click', () => {
    idPartidaSelecionada = partida.id;
    const data = new Date(partida.dataHoraAgendada).toLocaleDateString('pt-BR');
    textoDialogo.textContent =
      `${partida.confronto}, de ${data}, será removida e deixará de contar ` +
      'no ranking e no desempenho dos jogadores. Essa ação não pode ser desfeita.';
    dialogo.returnValue = '';
    dialogo.showModal();
  });

  const li = document.createElement('li');
  li.className = 'card-item';
  li.append(info, excluir);
  return li;
}

/** Lista partidas do sistema. */
async function carregarPartidas(busca = '') {
  try {
    const partidas = await chamarApi(`/admin/partidas?busca=${encodeURIComponent(busca)}`);
    lista.replaceChildren(...partidas.map(criarCardPartida));
    semPartidas.hidden = partidas.length > 0;
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

dialogo.addEventListener('close', async () => {
  if (dialogo.returnValue !== 'confirmar' || !idPartidaSelecionada) {
    return;
  }
  try {
    await chamarApi(`/admin/partidas/${encodeURIComponent(idPartidaSelecionada)}`, {
      metodo: 'DELETE'
    });
    exibirMensagem('Partida excluída.', 'sucesso');
    await carregarPartidas(formBusca.elements.busca.value.trim());
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
});

formBusca.addEventListener('submit', (evento) => {
  evento.preventDefault();
  carregarPartidas(formBusca.elements.busca.value.trim());
});

if (lerTokenSessao()) {
  if (lerJogadorAtual()?.perfil !== 'ADMIN') {
    document.querySelector('#sem-permissao').hidden = false;
  } else {
    document.querySelector('#conteudo-admin').hidden = false;
    carregarPartidas();
  }
}
