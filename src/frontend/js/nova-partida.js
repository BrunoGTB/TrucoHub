/**
 * Script da tela Nova partida / Editar partida (nova-partida.html, T12, RF012, RF014).
 */
import { chamarApi } from './utils/api.js';
import { exibirMensagem } from './utils/tela.js';
import { lerTokenSessao } from './utils/jogador-atual.js';

const ESPERA_REDIRECIONAR_MS = 1000;
const idEdicao = new URLSearchParams(window.location.search).get('editar');

const formPartida = document.querySelector('#form-partida');
const campoTipo = formPartida.elements.tipo;
const campoData = formPartida.elements.dataHoraAgendada;
const campoDuplaA = formPartida.elements.idDuplaA;
const campoModo = formPartida.elements.modoAdversario;
const campoDuplaB = formPartida.elements.idDuplaB;
const campoJogadorB = formPartida.elements.idJogadorB;
const botaoEnviar = document.querySelector('#botao-enviar');

/** Atualiza os campos visíveis conforme tipo (2x2 ou 1x1) e modo. */
function atualizarVisibilidadeCampos() {
  const emDuplas = campoTipo.value === '2x2';
  const convidar = campoModo.value === 'convidar';
  document.querySelector('#campo-dupla-a').hidden = !emDuplas;
  document.querySelector('#campo-dupla-b').hidden = !(emDuplas && convidar);
  document.querySelector('#campo-jogador-b').hidden = !(!emDuplas && convidar);
  if (!idEdicao) {
    botaoEnviar.textContent = convidar
      ? 'Criar e enviar convites'
      : 'Publicar na lista de espera';
  }
}

/** Preenche opções de um <select>. */
function preencherSelect(select, itens, obterTexto) {
  for (const item of itens) {
    const opcao = document.createElement('option');
    opcao.value = item.id;
    opcao.textContent = obterTexto(item);
    select.append(opcao);
  }
}

/** Converte data ISO para o formato aceito em input datetime-local. */
function paraInputDataLocal(dataIso) {
  const data = new Date(dataIso);
  const deslocada = new Date(data.getTime() - data.getTimezoneOffset() * 60000);
  return deslocada.toISOString().slice(0, 16);
}

/** Carrega duplas, amigos e dados da partida quando em modo edição. */
async function inicializar() {
  try {
    const [duplas, duplasAmigos, amizades] = await Promise.all([
      chamarApi('/duplas'),
      chamarApi('/duplas/amigos'),
      chamarApi('/amizades')
    ]);
    preencherSelect(campoDuplaA, duplas.ativas, (item) => item.nome);
    preencherSelect(campoDuplaB, duplasAmigos, (item) => item.nome);
    preencherSelect(
      campoJogadorB,
      amizades.amigos.map((item) => item.jogador),
      (item) => `${item.nome} (${item.apelido})`
    );
    if (!idEdicao && duplas.ativas.length === 0) {
      campoTipo.value = '1x1';
      campoTipo.querySelector('option[value="2x2"]').disabled = true;
      exibirMensagem('Forme uma dupla para jogar 2×2.', 'erro');
    }
    if (idEdicao) {
      await carregarEdicao();
    }
    atualizarVisibilidadeCampos();
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

/** Carrega a partida existente para edição (RF014). */
async function carregarEdicao() {
  const partida = await chamarApi(`/partidas/${encodeURIComponent(idEdicao)}`);
  document.querySelector('#titulo-pagina').textContent = 'Editar partida';
  botaoEnviar.textContent = 'Salvar alterações';
  campoTipo.value = partida.tipo;
  campoTipo.disabled = true;
  campoDuplaA.value = partida.idDuplaA ?? '';
  campoDuplaA.disabled = true;
  document.querySelector('#campo-modo').hidden = true;
  campoModo.value = 'convidar';
  campoData.value = paraInputDataLocal(partida.dataHoraAgendada);
  campoDuplaB.value = partida.idDuplaB ?? '';
  campoJogadorB.value = partida.idJogadorB ?? '';
}

/** Monta o corpo da requisição de criação ou edição. */
function montarPayloadPartida() {
  if (idEdicao) {
    return {
      dataHoraAgendada: campoData.value,
      idDuplaB: campoTipo.value === '2x2' ? campoDuplaB.value || undefined : undefined,
      idJogadorB: campoTipo.value === '1x1' ? campoJogadorB.value || undefined : undefined
    };
  }
  return {
    tipo: campoTipo.value,
    dataHoraAgendada: campoData.value,
    modoAdversario: campoModo.value,
    idDuplaA: campoDuplaA.value || undefined,
    idDuplaB: campoDuplaB.value || undefined,
    idJogadorB: campoJogadorB.value || undefined
  };
}

/** Envia criação (POST) ou alteração (PATCH) da partida. */
async function enviarFormulario(evento) {
  evento.preventDefault();
  try {
    const caminho = idEdicao ? `/partidas/${encodeURIComponent(idEdicao)}` : '/partidas';
    await chamarApi(caminho, {
      metodo: idEdicao ? 'PATCH' : 'POST',
      corpo: montarPayloadPartida()
    });
    const texto = idEdicao
      ? 'Partida alterada com sucesso!'
      : campoModo.value === 'espera'
        ? 'Partida publicada na lista de espera.'
        : 'Partida criada! Convites enviados.';
    exibirMensagem(texto, 'sucesso');
    setTimeout(() => {
      window.location.href = 'partidas.html';
    }, ESPERA_REDIRECIONAR_MS);
  } catch (erro) {
    exibirMensagem(erro.message, 'erro');
  }
}

campoTipo.addEventListener('change', atualizarVisibilidadeCampos);
campoModo.addEventListener('change', atualizarVisibilidadeCampos);
formPartida.addEventListener('submit', enviarFormulario);

if (lerTokenSessao()) {
  inicializar();
}
