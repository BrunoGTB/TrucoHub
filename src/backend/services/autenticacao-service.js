/**
 * Regras de negócio da autenticação e controle de sessão do jogador (RF001, NF010, NF011).
 *
 * O service recebe o repository de jogadores por injeção de dependência
 * (BP04) e emite tokens HMAC-SHA256 com renovação deslizante de 30 minutos.
 */
import { ambiente } from '../../config/ambiente.js';
import { STATUS, estaExcluido, paraRespostaPublica } from '../models/jogador.js';
import {
  ErroMuitasTentativas,
  ErroNaoAutenticado,
  ErroProibido,
  ErroValidacao
} from '../errors/app-error.js';
import { verificarSenha } from '../utils/senha.js';
import { gerarTokenSessao, verificarTokenSessao } from '../utils/sessao.js';

/** Máximo de senhas erradas seguidas antes de bloquear o login (NF011). */
export const MAX_TENTATIVAS_LOGIN = 5;

/** Tempo de bloqueio do e-mail após atingir o limite de tentativas (NF011). */
export const TEMPO_BLOQUEIO_LOGIN_MS = 15 * 60 * 1000;

/** Mensagens exibidas ao usuário na autenticação e controle de acesso. */
export const MENSAGENS_AUTENTICACAO = Object.freeze({
  CAMPOS_OBRIGATORIOS: 'Informe e-mail e senha.',
  CREDENCIAIS_INVALIDAS: 'E-mail ou senha inválidos.',
  CONTA_BANIDA: 'Sua conta foi banida. Fale com a administração do TrucoHub.',
  CONTA_BLOQUEADA: 'Muitas tentativas incorretas. Tente novamente em 15 minutos.',
  NAO_AUTENTICADO: 'Faça login para continuar.',
  PERMISSAO_NEGADA: 'Você só pode alterar ou excluir a própria conta.'
});

/**
 * Indica se o valor está vazio (undefined, null ou só espaços).
 * @param {unknown} valor
 * @returns {boolean}
 */
function estaVazio(valor) {
  return valor === undefined || valor === null || String(valor).trim() === '';
}

export class AutenticacaoService {
  /** @type {import('../repositories/jogador-repository-memoria.js').JogadorRepositoryMemoria} */
  #jogadorRepository;
  /** @type {string} */
  #segredo;
  /** @type {() => number} */
  #agora;
  /** @type {Map<string, { falhas: number, bloqueadoAte: number }>} */
  #tentativasPorEmail = new Map();
  /** @type {Map<string, number>} */
  #tokensRevogados = new Map();

  /**
   * @param {object} jogadorRepository Repository de jogadores.
   * @param {{ segredo?: string, agora?: () => number }} [opcoes]
   */
  constructor(jogadorRepository, opcoes = {}) {
    this.#jogadorRepository = jogadorRepository;
    this.#segredo = opcoes.segredo ?? ambiente.sessaoSegredo;
    this.#agora = opcoes.agora ?? (() => Date.now());
  }

  /**
   * Autentica o jogador com e-mail e senha e inicia uma sessão de 30 minutos.
   * @param {{ email?: string, senha?: string }} dados
   * @returns {Promise<{ token: string, jogador: object }>}
   * @throws {ErroValidacao | ErroMuitasTentativas | ErroNaoAutenticado | ErroProibido}
   * @see RF001
   * @see NF010
   * @see NF011
   */
  async autenticar(dados) {
    const { email, senha } = dados ?? {};
    if (estaVazio(email) || estaVazio(senha)) {
      throw new ErroValidacao(MENSAGENS_AUTENTICACAO.CAMPOS_OBRIGATORIOS);
    }
    const emailNormalizado = String(email).trim().toLowerCase();
    this.#verificarBloqueio(emailNormalizado);
    const jogador = await this.#validarCredenciais(emailNormalizado, String(senha));
    this.#tentativasPorEmail.delete(emailNormalizado);
    if (jogador.status === STATUS.BANIDO) {
      throw new ErroProibido(MENSAGENS_AUTENTICACAO.CONTA_BANIDA);
    }
    return {
      token: this.gerarTokenParaJogador(jogador),
      jogador: paraRespostaPublica(jogador)
    };
  }

  /**
   * Valida o token atual e devolve um novo token renovado por mais 30 minutos.
   * @param {string|null} token
   * @returns {Promise<{ jogador: object, novoToken: string }>}
   * @throws {ErroNaoAutenticado | ErroProibido}
   * @see RF001
   * @see NF010
   */
  async validarSessao(token) {
    this.#limparTokensRevogados();
    if (!token || this.#tokensRevogados.has(token)) {
      throw new ErroNaoAutenticado(MENSAGENS_AUTENTICACAO.NAO_AUTENTICADO);
    }
    const payload = verificarTokenSessao(token, this.#segredo, this.#agora());
    if (!payload) {
      throw new ErroNaoAutenticado(MENSAGENS_AUTENTICACAO.NAO_AUTENTICADO);
    }
    const jogador = await this.#jogadorRepository.buscarPorId(payload.id);
    if (!jogador || estaExcluido(jogador)) {
      throw new ErroNaoAutenticado(MENSAGENS_AUTENTICACAO.NAO_AUTENTICADO);
    }
    if (jogador.status === STATUS.BANIDO) {
      throw new ErroProibido(MENSAGENS_AUTENTICACAO.CONTA_BANIDA);
    }
    return {
      jogador: paraRespostaPublica(jogador),
      novoToken: this.gerarTokenParaJogador(jogador)
    };
  }

  /**
   * Revoga o token informado ao encerrar a sessão (logout).
   * @param {string|null} token
   * @see RF001
   */
  encerrarSessao(token) {
    this.#limparTokensRevogados();
    if (!token) {
      return;
    }
    const payload = verificarTokenSessao(token, this.#segredo, this.#agora());
    if (payload) {
      this.#tokensRevogados.set(token, payload.exp);
    }
  }

  /**
   * Gera um token de sessão assinado para o jogador informado.
   * @param {{ id: string, perfil: string }} jogador
   * @returns {string}
   * @see RF002
   * @see NF010
   */
  gerarTokenParaJogador(jogador) {
    return gerarTokenSessao(jogador, this.#segredo, this.#agora());
  }

  /**
   * Busca o jogador e confere a senha; registra falha se não corresponder.
   * @param {string} emailNormalizado
   * @param {string} senha
   * @returns {Promise<object>}
   */
  async #validarCredenciais(emailNormalizado, senha) {
    const jogador = await this.#jogadorRepository.buscarPorEmail(emailNormalizado);
    if (!jogador || !(await verificarSenha(senha, jogador.senhaHash))) {
      this.#registrarFalha(emailNormalizado);
      throw new ErroNaoAutenticado(MENSAGENS_AUTENTICACAO.CREDENCIAIS_INVALIDAS);
    }
    return jogador;
  }

  /**
   * Impede tentativas enquanto o bloqueio de 15 minutos estiver ativo (NF011).
   * @param {string} emailNormalizado
   */
  #verificarBloqueio(emailNormalizado) {
    const registro = this.#tentativasPorEmail.get(emailNormalizado);
    if (!registro || registro.bloqueadoAte === 0) {
      return;
    }
    if (registro.bloqueadoAte > this.#agora()) {
      throw new ErroMuitasTentativas(MENSAGENS_AUTENTICACAO.CONTA_BLOQUEADA);
    }
    // Bloqueio expirou: reinicia o contador para novas tentativas.
    this.#tentativasPorEmail.delete(emailNormalizado);
  }

  /**
   * Incrementa as tentativas erradas e ativa o bloqueio na 5ª falha (NF011).
   * @param {string} emailNormalizado
   */
  #registrarFalha(emailNormalizado) {
    const atual = this.#tentativasPorEmail.get(emailNormalizado) ?? { falhas: 0, bloqueadoAte: 0 };
    const falhas = atual.falhas + 1;
    const bloqueadoAte = falhas >= MAX_TENTATIVAS_LOGIN
      ? this.#agora() + TEMPO_BLOQUEIO_LOGIN_MS
      : 0;
    this.#tentativasPorEmail.set(emailNormalizado, { falhas, bloqueadoAte });
  }

  /** Remove da lista de revogação tokens que já passaram do prazo de validade. */
  #limparTokensRevogados() {
    const agora = this.#agora();
    for (const [token, expiraEm] of this.#tokensRevogados.entries()) {
      if (expiraEm <= agora) {
        this.#tokensRevogados.delete(token);
      }
    }
  }
}
