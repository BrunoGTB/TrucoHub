/**
 * Controller de duplas (RF009 a RF011).
 */

const STATUS_SUCESSO = Object.freeze({
  OK: 200,
  CRIADO: 201
});

export class DuplaController {
  /** @type {import('../services/dupla-service.js').DuplaService} */
  #service;

  /** @param {import('../services/dupla-service.js').DuplaService} service */
  constructor(service) {
    this.#service = service;
  }

  /**
   * GET /api/duplas
   * @see RF011
   */
  listar = async (req, res) => {
    const dados = await this.#service.listarDuplasDoJogador(req.jogadorAutenticado.id);
    res.status(STATUS_SUCESSO.OK).json(dados);
  };

  /**
   * GET /api/duplas/amigos
   * @see RF012
   */
  listarDosAmigos = async (req, res) => {
    const duplas = await this.#service.listarDuplasDosAmigos(req.jogadorAutenticado.id);
    res.status(STATUS_SUCESSO.OK).json(duplas);
  };

  /**
   * GET /api/duplas/:id
   * @see RF011
   */
  consultar = async (req, res) => {
    const dupla = await this.#service.consultarDupla(req.params.id);
    res.status(STATUS_SUCESSO.OK).json(dupla);
  };

  /**
   * POST /api/duplas
   * @see RF009
   */
  formar = async (req, res) => {
    const dupla = await this.#service.formarDupla(req.jogadorAutenticado.id, req.body);
    res.status(STATUS_SUCESSO.CRIADO).json(dupla);
  };

  /**
   * POST /api/duplas/:id/responder
   * @see RF010
   */
  responder = async (req, res) => {
    const resultado = await this.#service.responderConvite(
      req.jogadorAutenticado.id,
      req.params.id,
      Boolean(req.body?.aceitar)
    );
    res.status(STATUS_SUCESSO.OK).json(resultado);
  };
}
