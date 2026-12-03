/**
 * Controller de autenticação: traduz requisições de login, sessão e logout
 * em chamadas ao AutenticacaoService. Não contém regra de negócio.
 */
import { CABECALHO_SESSAO_TOKEN } from '../utils/sessao.js';

/** Status HTTP de sucesso usados pelo controller. */
const STATUS_SUCESSO = Object.freeze({
  OK: 200,
  SEM_CONTEUDO: 204
});

export class AutenticacaoController {
  /** @type {import('../services/autenticacao-service.js').AutenticacaoService} */
  #service;

  /** @param {import('../services/autenticacao-service.js').AutenticacaoService} service */
  constructor(service) {
    this.#service = service;
  }

  /**
   * POST /api/auth/login
   * @see RF001
   */
  entrar = async (req, res) => {
    const resultado = await this.#service.autenticar(req.body);
    res.setHeader(CABECALHO_SESSAO_TOKEN, resultado.token);
    res.status(STATUS_SUCESSO.OK).json(resultado);
  };

  /**
   * GET /api/auth/sessao
   * @see RF001
   */
  consultarSessao = async (req, res) => {
    res.status(STATUS_SUCESSO.OK).json({ jogador: req.jogadorAutenticado });
  };

  /**
   * POST /api/auth/logout
   * @see RF001
   */
  sair = async (req, res) => {
    this.#service.encerrarSessao(req.tokenSessao);
    res.status(STATUS_SUCESSO.SEM_CONTEUDO).end();
  };
}
