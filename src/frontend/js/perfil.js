/**
 * Script da tela Perfil do jogador (perfil.html, tela T07 do protótipo, RF003, RF006).
 */
import { chamarApi } from './utils/api.js';
import { criarAvatar, exibirMensagem, formatarMesAno } from './utils/tela.js';
import {
  ehJogadorAtual,
  lerJogadorAtual,
  lerTokenSessao,
  salvarJogadorAtual
} from './utils/jogador-atual.js';
import { sair } from './utils/layout.js';

const idPerfil = new URLSearchParams(window.location.search).get('id') ?? lerJogadorAtual()?.id;
const botaoAmizade = document.querySelector('#botao-amizade');

let estadoRelacao = { tipo: 'nenhum', idAmizade: null };

/**
 * Mostra os dados do jogador no cartão do perfil.
 * @param {object} jogador
 */
function preencherPerfil(jogador) {
  const proprio = ehJogadorAtual(jogador.id);
  const desde = jogador.dataCadastro
    ? ` · no TrucoHub desde ${formatarMesAno(jogador.dataCadastro)}`
    : '';
  document.querySelector('#perfil-avatar').replaceChildren(criarAvatar(jogador, 'grande'));
  document.querySelector('#perfil-nome').textContent = jogador.nome;
  document.querySelector('#perfil-detalhe').textContent = `${jogador.apelido}${desde}`;
  document.querySelector('#acoes-proprio').hidden = !proprio;
  document.querySelector('#acoes-outro').hidden = proprio;
  document.title = `${jogador.nome} | TrucoHub`;
  if (proprio) {
    salvarJogadorAtual(jogador);
  }
}

/** Atualiza o texto do botão de amizade conforme a relação com o jogador exibido. */
async function atualizarEstadoAmizade(idAlvo) {
  const dados = await chamarApi('/amizades');
  const amigo = dados.amigos.find((item) => item.jogador.id === idAlvo);
  if (amigo) {
    estadoRelacao = { tipo: 'amigo', idAmizade: amigo.id };
    botaoAmizade.textContent = 'Amigos (desfazer)';
    return;
  }
  const enviado = dados.pedidosEnviados.find((item) => item.jogador.id === idAlvo);
  if (enviado) {
    estadoRelacao = { tipo: 'enviado', idAmizade: enviado.id };
    botaoAmizade.textContent = 'Pedido enviado';
    return;
  }
  const recebido = dados.pedidosRecebidos.find((item) => item.jogador.id === idAlvo);
  if (recebido) {
    estadoRelacao = { tipo: 'recebido', idAmizade: recebido.id };
    botaoAmizade.textContent = 'Aceitar amizade';
    return;
  }
  estadoRelacao = { tipo: 'nenhum', idAmizade: null };
  botaoAmizade.textContent = 'Adicionar amigo';
}

/** Carrega o perfil da API; sem id, mostra o aviso de nenhum perfil. */
async function carregarPerfil() {
  if (!idPerfil) {
    document.querySelector('#sem-jogador').hidden = false;
    return;
  }
  try {
    const [jogador, desempenho] = await Promise.all([
      chamarApi(`/jogadores/${encodeURIComponent(idPerfil)}`),
      chamarApi(`/competitivo/desempenho/jogador/${encodeURIComponent(idPerfil)}`)
    ]);
    preencherPerfil(jogador);
    document.querySelector('#perf-partidas').textContent = String(desempenho.partidas);
    document.querySelector('#perf-vitorias').textContent = String(desempenho.vitorias);
    document.querySelector('#perf-derrotas').textContent = String(desempenho.derrotas);
    document.querySelector('#perf-aproveitamento').textContent = `${desempenho.aproveitamento}%`;
    if (!ehJogadorAtual(jogador.id)) {
      await atualizarEstadoAmizade(jogador.id);
    }
    document.querySelector('#conteudo-perfil').hidden = false;
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
    document.querySelector('#sem-jogador').hidden = false;
  }
}

botaoAmizade.addEventListener('click', async () => {
  try {
    if (estadoRelacao.tipo === 'nenhum') {
      await chamarApi('/amizades', { metodo: 'POST', corpo: { idDestinatario: idPerfil } });
      exibirMensagem('Pedido de amizade enviado!', 'sucesso');
    } else if (estadoRelacao.tipo === 'recebido') {
      await chamarApi(`/amizades/${encodeURIComponent(estadoRelacao.idAmizade)}/responder`, {
        metodo: 'POST',
        corpo: { aceitar: true }
      });
      exibirMensagem('Agora vocês são amigos!', 'sucesso');
    } else {
      await chamarApi(`/amizades/${encodeURIComponent(estadoRelacao.idAmizade)}`, {
        metodo: 'DELETE'
      });
      exibirMensagem('Pedido cancelado ou amizade desfeita.', 'sucesso');
    }
    await atualizarEstadoAmizade(idPerfil);
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
});

document.querySelector('#botao-sair').addEventListener('click', sair);

if (lerTokenSessao()) {
  carregarPerfil();
}
