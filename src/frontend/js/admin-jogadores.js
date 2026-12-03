/**
 * Script da tela Admin · Jogadores (admin-jogadores.html, T19, RF024, RF025, RF005.4).
 */
import { chamarApi } from './utils/api.js';
import { exibirMensagem } from './utils/tela.js';
import { lerJogadorAtual, lerTokenSessao } from './utils/jogador-atual.js';

const lista = document.querySelector('#lista-admin-jogadores');
const dialogo = document.querySelector('#dialogo-admin');
const tituloDialogo = document.querySelector('#titulo-dialogo-admin');
const textoDialogo = document.querySelector('#texto-dialogo-admin');
const formBusca = document.querySelector('#form-busca-admin');

let acaoPendente = null;

/** Cria botão estilizado ligado a um callback. */
function criarBotao(rotulo, classe, aoClicar) {
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = classe;
  botao.textContent = rotulo;
  botao.addEventListener('click', aoClicar);
  return botao;
}

/** Abre diálogo de confirmação para banir, reativar ou excluir. */
function confirmarAcao({ titulo, texto, executar }) {
  acaoPendente = executar;
  tituloDialogo.textContent = titulo;
  textoDialogo.textContent = texto;
  dialogo.returnValue = '';
  dialogo.showModal();
}

/** Cria botões de moderação para outro jogador. */
function criarBotoesModeracao(jogador) {
  const botoes = [];
  if (jogador.status === 'BANIDO') {
    botoes.push(
      criarBotao('Reativar', 'botao', () =>
        confirmarAcao({
          titulo: `Reativar ${jogador.apelido}?`,
          texto: 'A conta volta a entrar no TrucoHub e no ranking.',
          executar: async () => {
            await chamarApi(`/admin/jogadores/${encodeURIComponent(jogador.id)}/reativar`, {
              metodo: 'POST'
            });
            exibirMensagem('Jogador reativado.', 'sucesso');
          }
        })
      )
    );
  } else {
    botoes.push(
      criarBotao('Banir', 'botao secundario', () =>
        confirmarAcao({
          titulo: `Banir ${jogador.apelido}?`,
          texto: 'A conta não entra mais no TrucoHub e sai do ranking.',
          executar: async () => {
            await chamarApi(`/admin/jogadores/${encodeURIComponent(jogador.id)}/banir`, {
              metodo: 'POST'
            });
            exibirMensagem('Jogador banido.', 'sucesso');
          }
        })
      )
    );
  }
  botoes.push(
    criarBotao('Excluir', 'botao perigo', () =>
      confirmarAcao({
        titulo: `Excluir a conta de ${jogador.apelido}?`,
        texto: 'Esta ação não pode ser desfeita.',
        executar: async () => {
          await chamarApi(`/admin/jogadores/${encodeURIComponent(jogador.id)}`, {
            metodo: 'DELETE'
          });
          exibirMensagem('Jogador excluído.', 'sucesso');
        }
      })
    )
  );
  return botoes;
}

/** Monta card do jogador na lista de administração. */
function criarCardJogador(jogador) {
  const titulo = document.createElement('span');
  titulo.className = 'titulo';
  titulo.textContent = `${jogador.nome} (${jogador.apelido})`;
  const detalhe = document.createElement('span');
  detalhe.className = 'detalhe';
  detalhe.textContent = `${jogador.email} · ${jogador.totalPartidas} partidas`;
  const info = document.createElement('div');
  info.className = 'info';
  info.append(titulo, detalhe);

  const acoes = document.createElement('div');
  acoes.className = 'acoes';
  const etiqueta = document.createElement('span');
  etiqueta.className = jogador.status === 'BANIDO' ? 'etiqueta erro' : 'etiqueta sucesso';
  etiqueta.textContent = jogador.status === 'BANIDO' ? 'Banido' : 'Ativo';
  acoes.append(etiqueta);
  if (jogador.id !== lerJogadorAtual()?.id) {
    acoes.append(...criarBotoesModeracao(jogador));
  }
  const li = document.createElement('li');
  li.className = 'card-item';
  li.append(info, acoes);
  return li;
}

/** Busca jogadores para moderação. */
async function carregarJogadores(busca = '') {
  try {
    const jogadores = await chamarApi(`/admin/jogadores?busca=${encodeURIComponent(busca)}`);
    lista.replaceChildren(...jogadores.map(criarCardJogador));
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

dialogo.addEventListener('close', async () => {
  if (dialogo.returnValue !== 'confirmar' || !acaoPendente) {
    return;
  }
  try {
    await acaoPendente();
    await carregarJogadores(formBusca.elements.busca.value.trim());
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
});

formBusca.addEventListener('submit', (evento) => {
  evento.preventDefault();
  carregarJogadores(formBusca.elements.busca.value.trim());
});

if (lerTokenSessao()) {
  if (lerJogadorAtual()?.perfil !== 'ADMIN') {
    document.querySelector('#sem-permissao').hidden = false;
  } else {
    document.querySelector('#conteudo-admin').hidden = false;
    carregarJogadores();
  }
}
