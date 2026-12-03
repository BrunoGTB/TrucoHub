/**
 * Script da Home (index.html, tela T03 do protótipo).
 * Personaliza a saudação para o jogador autenticado.
 */
import { saudacao } from './utils/tela.js';
import { lerJogadorAtual, lerTokenSessao } from './utils/jogador-atual.js';

const jogador = lerJogadorAtual();

if (lerTokenSessao() && jogador) {
  const primeiroNome = jogador.nome.split(' ')[0];
  document.querySelector('#saudacao').textContent = `${saudacao()}, ${primeiroNome}`;
}
