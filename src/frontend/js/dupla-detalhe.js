/**
 * Script da tela Detalhe da dupla (dupla-detalhe.html, tela T10, RF011).
 */
import { chamarApi } from './utils/api.js';
import { exibirMensagem } from './utils/tela.js';
import { lerTokenSessao } from './utils/jogador-atual.js';

const idDupla = new URLSearchParams(window.location.search).get('id');

/** Carrega os dados da dupla pelo id informado na URL. */
async function carregarDetalhe() {
  if (!idDupla) {
    exibirMensagem('Dupla não informada.', 'erro');
    return;
  }
  try {
    const dupla = await chamarApi(`/duplas/${encodeURIComponent(idDupla)}`);
    document.querySelector('#dupla-nome').textContent = dupla.nome;
    document.querySelector('#dupla-jogadores').textContent =
      `${dupla.jogador1.nome} (${dupla.jogador1.apelido}) e ` +
      `${dupla.jogador2.nome} (${dupla.jogador2.apelido})`;
    document.title = `${dupla.nome} | TrucoHub`;
    document.querySelector('#conteudo-dupla').hidden = false;
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

if (lerTokenSessao()) {
  carregarDetalhe();
}
