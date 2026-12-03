/**
 * Script da tela Entrar (login.html, tela T01 do protótipo, RF001).
 */
import { chamarApi } from './utils/api.js';
import { exibirMensagem, lerFormulario } from './utils/tela.js';
import {
  lerTokenSessao,
  salvarJogadorAtual,
  salvarTokenSessao
} from './utils/jogador-atual.js';

/** Mensagens exibidas conforme o motivo do redirecionamento na query string. */
const MENSAGENS_MOTIVO = Object.freeze({
  sessao: { texto: 'Faça login para continuar.', tipo: 'erro' },
  excluida: { texto: 'Conta excluída.', tipo: 'sucesso' }
});

const formLogin = document.querySelector('#form-login');

/** Exibe aviso quando o jogador chegou redirecionado de outra página. */
function exibirMotivoRedirecionamento() {
  const motivo = new URLSearchParams(window.location.search).get('motivo');
  const aviso = MENSAGENS_MOTIVO[motivo];
  if (aviso) {
    exibirMensagem(aviso.texto, aviso.tipo);
  }
}

if (lerTokenSessao()) {
  window.location.replace('index.html');
} else {
  exibirMotivoRedirecionamento();
}

formLogin.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  try {
    const { token, jogador } = await chamarApi('/auth/login', {
      metodo: 'POST',
      corpo: lerFormulario(formLogin),
      redirecionarSemSessao: false
    });
    salvarTokenSessao(token);
    salvarJogadorAtual(jogador);
    window.location.href = 'index.html';
  } catch (erro) {
    // RF001 (FA2): limpa a senha após falha para nova tentativa.
    formLogin.elements.senha.value = '';
    exibirMensagem(erro.message, 'erro');
  }
});
