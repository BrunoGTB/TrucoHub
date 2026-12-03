/**
 * Script da tela Formar dupla (formar-dupla.html, tela T09 do protótipo, RF009).
 */
import { chamarApi } from './utils/api.js';
import { exibirMensagem, lerFormulario } from './utils/tela.js';
import { lerTokenSessao } from './utils/jogador-atual.js';

const ESPERA_REDIRECIONAR_MS = 1000;

const formDupla = document.querySelector('#form-dupla');
const campoParceiro = formDupla.elements.idParceiro;
const semAmigos = document.querySelector('#sem-amigos');
const painelForm = document.querySelector('#painel-form');

/** Carrega os amigos para preencher o seletor de parceiro. */
async function carregarAmigos() {
  try {
    const { amigos } = await chamarApi('/amizades');
    if (amigos.length === 0) {
      semAmigos.hidden = false;
      return;
    }
    for (const item of amigos) {
      const opcao = document.createElement('option');
      opcao.value = item.jogador.id;
      opcao.textContent = `${item.jogador.nome} (${item.jogador.apelido})`;
      campoParceiro.append(opcao);
    }
    painelForm.hidden = false;
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

formDupla.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  try {
    await chamarApi('/duplas', { metodo: 'POST', corpo: lerFormulario(formDupla) });
    exibirMensagem('Convite de dupla enviado!', 'sucesso');
    setTimeout(() => {
      window.location.href = 'duplas.html';
    }, ESPERA_REDIRECIONAR_MS);
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
});

if (lerTokenSessao()) {
  carregarAmigos();
}
