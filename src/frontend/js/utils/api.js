/**
 * Chamada à API REST do backend, usada por todas as telas.
 *
 * As telas não acessam o banco: todas as operações passam pela API (/api/*),
 * enviando o token de sessão e renovando-o a cada resposta (NF010, BP04).
 */
import { lerTokenSessao, limparSessao, salvarTokenSessao } from './jogador-atual.js';

/** Endereço base da API. Relativo = mesmo servidor que entregou a página. */
const URL_API = '/api';

/** Status HTTP de resposta sem corpo (exclusão e logout). */
const STATUS_SEM_CONTEUDO = 204;

/** Status HTTP de sessão ausente ou expirada. */
const STATUS_NAO_AUTORIZADO = 401;

/** Cabeçalho devolvido pela API com o token renovado. */
const CABECALHO_SESSAO_TOKEN = 'X-Sessao-Token';

/** Páginas públicas que não redirecionam automaticamente em resposta 401. */
const PAGINAS_PUBLICAS = ['login.html', 'cadastro.html'];

/** Mensagem para falha de rede ou servidor fora do ar. */
const MENSAGEM_FALHA_CONEXAO = 'Não foi possível falar com o servidor. Tente novamente.';

/**
 * Monta os cabeçalhos HTTP com JSON e token Bearer, quando presentes.
 * @param {object | undefined} corpo
 * @returns {Record<string, string>}
 */
function montarCabecalhos(corpo) {
  const cabecalhos = {};
  if (corpo) {
    cabecalhos['Content-Type'] = 'application/json';
  }
  const token = lerTokenSessao();
  if (token) {
    cabecalhos.Authorization = `Bearer ${token}`;
  }
  return cabecalhos;
}

/**
 * Envia a requisição; falha de rede vira um erro com mensagem amigável.
 * @param {string} caminho
 * @param {string} metodo
 * @param {object} [corpo]
 * @returns {Promise<Response>}
 */
async function enviar(caminho, metodo, corpo) {
  const cabecalhos = montarCabecalhos(corpo);
  try {
    return await fetch(`${URL_API}${caminho}`, {
      method: metodo,
      cache: 'no-store',
      headers: Object.keys(cabecalhos).length > 0 ? cabecalhos : undefined,
      body: corpo ? JSON.stringify(corpo) : undefined
    });
  } catch {
    throw new Error(MENSAGEM_FALHA_CONEXAO);
  }
}

/**
 * Atualiza o token salvo quando a API envia um novo token renovado (NF010).
 * @param {Response} resposta
 */
function atualizarTokenSePresente(resposta) {
  const novoToken = resposta.headers.get(CABECALHO_SESSAO_TOKEN);
  if (novoToken) {
    salvarTokenSessao(novoToken);
  }
}

/**
 * Redireciona para a tela de login quando a sessão expirou ou foi invalidada.
 */
function redirecionarParaLogin() {
  const paginaAtual = window.location.pathname.split('/').pop() || 'index.html';
  limparSessao();
  if (!PAGINAS_PUBLICAS.includes(paginaAtual)) {
    window.location.replace('login.html?motivo=sessao');
  }
}

/**
 * Faz uma requisição à API e devolve o JSON da resposta.
 * Lança Error com a mensagem do backend quando a resposta não é de sucesso.
 * @param {string} caminho Caminho a partir de URL_API (ex.: "/jogadores/123").
 * @param {{ metodo?: string, corpo?: object, redirecionarSemSessao?: boolean }} [opcoes]
 * @returns {Promise<any>}
 */
export async function chamarApi(
  caminho,
  { metodo = 'GET', corpo, redirecionarSemSessao = true } = {}
) {
  const resposta = await enviar(caminho, metodo, corpo);
  atualizarTokenSePresente(resposta);
  if (resposta.status === STATUS_SEM_CONTEUDO) {
    return null;
  }
  // Sem backend (ex.: site estático sem a function), a resposta não é JSON.
  let dados;
  try {
    dados = await resposta.json();
  } catch {
    throw new Error(MENSAGEM_FALHA_CONEXAO);
  }
  if (resposta.status === STATUS_NAO_AUTORIZADO && redirecionarSemSessao) {
    redirecionarParaLogin();
  }
  if (!resposta.ok) {
    const erro = new Error(dados.mensagem ?? MENSAGEM_FALHA_CONEXAO);
    erro.status = resposta.status;
    throw erro;
  }
  return dados;
}
