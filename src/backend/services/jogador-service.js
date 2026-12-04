/**
 * Regras de negócio da conta do Jogador (CRUD de uma tabela, RF002 a RF005).
 *
 * O service não conhece HTTP nem o banco: recebe um repository pelo construtor
 * (inversão de dependência) e lança erros da aplicação com mensagens em pt-BR,
 * iguais às do Documento de Requisitos.
 */
import {
  LIMITES,
  PREFIXO_APELIDO,
  criarJogador,
  estaExcluido,
  paraRespostaPublica
} from '../models/jogador.js';
import { STATUS_PARTIDA_ABERTA } from '../models/partida.js';
import {
  ErroConflito,
  ErroNaoEncontrado,
  ErroSenhaIncorreta,
  ErroValidacao
} from '../errors/app-error.js';
import { gerarHashSenha, verificarSenha } from '../utils/senha.js';

/** Mensagens exibidas ao usuário. */
export const MENSAGENS = Object.freeze({
  CAMPOS_OBRIGATORIOS: 'Preencha todos os campos.',
  SENHA_CURTA: `A senha precisa ter pelo menos ${LIMITES.SENHA_MIN} caracteres.`,
  SENHAS_DIFERENTES: 'As senhas não conferem.',
  APELIDO_EM_USO: 'Este apelido já está em uso.',
  EMAIL_EM_USO: 'Já existe conta com este e-mail.',
  EMAIL_INVALIDO: 'Informe um e-mail válido.',
  APELIDO_INVALIDO: 'O apelido deve ter apenas letras, números, ponto ou sublinhado.',
  NOME_LONGO: `O nome pode ter no máximo ${LIMITES.NOME_MAX} caracteres.`,
  APELIDO_LONGO: `O apelido pode ter no máximo ${LIMITES.APELIDO_MAX} caracteres.`,
  EMAIL_LONGO: `O e-mail pode ter no máximo ${LIMITES.EMAIL_MAX} caracteres.`,
  FOTO_INVALIDA: 'Informe um endereço de foto válido (http ou https).',
  EMAIL_NAO_ALTERAVEL: 'O e-mail não pode ser alterado.',
  NADA_PARA_ALTERAR: 'Informe ao menos um campo para alterar.',
  SENHA_OBRIGATORIA_EXCLUSAO: 'Digite sua senha para confirmar.',
  SENHA_ATUAL_OBRIGATORIA: 'Digite a senha atual para trocar a senha.',
  JOGADOR_NAO_ENCONTRADO: 'Jogador não encontrado.',
  PARTIDA_EM_ABERTO_EXCLUSAO: 'Finalize ou exclua suas partidas antes de excluir a conta.'
});

/** Formato simples de e-mail: algo@dominio.tld, sem espaços. */
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Apelido: "@" seguido de letras, números, ponto ou sublinhado. */
const REGEX_APELIDO = /^@[\p{L}\p{N}._]+$/u;

/** Protocolos aceitos no endereço da foto. */
const PROTOCOLOS_FOTO = ['http:', 'https:'];

/**
 * Remove acentos e passa para minúsculas, para a busca ignorar os dois.
 * @param {string} texto
 * @returns {string}
 */
function normalizarParaBusca(texto) {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

/**
 * Garante o prefixo "@" no apelido e remove espaços nas pontas.
 * @param {string} apelido
 * @returns {string}
 */
function normalizarApelido(apelido) {
  const apelidoLimpo = apelido.trim();
  if (apelidoLimpo.startsWith(PREFIXO_APELIDO)) {
    return apelidoLimpo;
  }
  return `${PREFIXO_APELIDO}${apelidoLimpo}`;
}

/**
 * Indica se o valor está vazio (undefined, null ou só espaços).
 * @param {unknown} valor
 * @returns {boolean}
 */
function estaVazio(valor) {
  return valor === undefined || valor === null || String(valor).trim() === '';
}

export class JogadorService {
  /** @type {import('../repositories/jogador-repository-memoria.js').JogadorRepositoryMemoria} */
  #repository;
  /** @type {object|null} */
  #amizadeRepository;
  /** @type {object|null} */
  #partidaRepository;
  /** @type {object|null} */
  #duplaRepository;

  /**
   * @param {object} repository Qualquer repository com a interface de jogador
   *   (JogadorRepositoryFirestore ou JogadorRepositoryMemoria).
   * @param {{
   *   amizadeRepository?: object,
   *   partidaRepository?: object,
   *   duplaRepository?: object
   * }} [dependencias]
   */
  constructor(repository, dependencias = {}) {
    this.#repository = repository;
    this.#amizadeRepository = dependencias.amizadeRepository ?? null;
    this.#partidaRepository = dependencias.partidaRepository ?? null;
    this.#duplaRepository = dependencias.duplaRepository ?? null;
  }

  /**
   * Cadastra um novo jogador.
   * @param {{
   *   nome: string, apelido: string, email: string, senha: string, confirmacaoSenha: string
   * }} dados
   * @returns {Promise<object>} Jogador cadastrado, sem dados sensíveis.
   * @throws {ErroValidacao} Campos vazios, senha curta ou senhas diferentes.
   * @throws {ErroConflito} Apelido ou e-mail já usados (RF002.1, RF002.2).
   * @see RF002
   */
  async cadastrarJogador(dados) {
    const { nome, apelido, email, senha, confirmacaoSenha } = dados ?? {};
    if ([nome, apelido, email, senha, confirmacaoSenha].some(estaVazio)) {
      throw new ErroValidacao(MENSAGENS.CAMPOS_OBRIGATORIOS);
    }

    const nomeLimpo = this.#validarNome(nome);
    const apelidoNormalizado = this.#validarApelido(apelido);
    const emailNormalizado = this.#validarEmail(email);
    this.#validarSenha(senha, confirmacaoSenha);

    await this.#garantirApelidoDisponivel(apelidoNormalizado);
    if (await this.#repository.buscarPorEmail(emailNormalizado)) {
      throw new ErroConflito(MENSAGENS.EMAIL_EM_USO);
    }

    const novoJogador = criarJogador({
      nome: nomeLimpo,
      apelido: apelidoNormalizado,
      email: emailNormalizado,
      senhaHash: await gerarHashSenha(senha)
    });
    const jogadorSalvo = await this.#repository.inserir(novoJogador);
    return paraRespostaPublica(jogadorSalvo);
  }

  /**
   * Busca jogadores ativos cujo nome ou apelido contenha o texto informado.
   * Sem texto, lista todos os ativos. Banidos e excluídos não aparecem (RF003.4).
   * @param {string} [texto] Parte do nome ou do apelido.
   * @returns {Promise<object[]>} Jogadores ordenados pelo nome.
   * @see RF003
   */
  async buscarJogadores(texto = '') {
    const termo = normalizarParaBusca(texto.trim());
    const ativos = await this.#repository.listarAtivos();
    return ativos
      .filter((jogador) =>
        normalizarParaBusca(jogador.nome).includes(termo) ||
        normalizarParaBusca(jogador.apelido).includes(termo))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
      .map(paraRespostaPublica);
  }

  /**
   * Consulta o perfil de um jogador pelo id.
   * @param {string} id
   * @returns {Promise<object>} Jogador sem dados sensíveis.
   * @throws {ErroNaoEncontrado} Jogador inexistente ou excluído.
   * @see RF003
   */
  async consultarJogador(id) {
    const jogador = await this.#obterJogadorExistente(id);
    return paraRespostaPublica(jogador);
  }

  /**
   * Altera nome, apelido, foto e/ou senha. O e-mail não pode ser alterado.
   * Só os campos enviados são alterados. Para trocar a senha, é preciso
   * informar a senha atual (tela T17 do protótipo).
   * @param {string} id
   * @param {{
   *   nome?: string, apelido?: string, fotoUrl?: string|null, email?: string,
   *   senhaAtual?: string, senha?: string, confirmacaoSenha?: string
   * }} dados
   * @returns {Promise<object>} Jogador atualizado, sem dados sensíveis.
   * @throws {ErroValidacao | ErroConflito | ErroNaoEncontrado | ErroSenhaIncorreta}
   * @see RF004
   */
  async alterarJogador(id, dados) {
    const jogadorAtual = await this.#obterJogadorExistente(id);
    if (dados?.email !== undefined) {
      throw new ErroValidacao(MENSAGENS.EMAIL_NAO_ALTERAVEL);
    }
    const alteracoes = await this.#montarAlteracoes(dados ?? {}, jogadorAtual);
    if (Object.keys(alteracoes).length === 0) {
      throw new ErroValidacao(MENSAGENS.NADA_PARA_ALTERAR);
    }
    const jogadorAtualizado = await this.#repository.atualizar(jogadorAtual.id, alteracoes);
    return paraRespostaPublica(jogadorAtualizado);
  }

  /**
   * Valida os campos enviados na alteração e devolve só os que mudam.
   * @param {object} dados Campos enviados (veja alterarJogador).
   * @param {object} jogadorAtual Jogador como está no banco.
   * @returns {Promise<object>} Alterações prontas para o repository.
   * @see RF004
   */
  async #montarAlteracoes(dados, jogadorAtual) {
    const { nome, apelido, fotoUrl, senha, confirmacaoSenha, senhaAtual } = dados;
    const alteracoes = {};
    if (nome !== undefined) {
      alteracoes.nome = this.#validarNome(nome);
    }
    if (apelido !== undefined) {
      const apelidoNormalizado = this.#validarApelido(apelido);
      await this.#garantirApelidoDisponivel(apelidoNormalizado, jogadorAtual.id);
      alteracoes.apelido = apelidoNormalizado;
    }
    if (fotoUrl !== undefined) {
      alteracoes.fotoUrl = this.#validarFotoUrl(fotoUrl);
    }
    if (senha !== undefined) {
      await this.#conferirSenhaAtual(senhaAtual, jogadorAtual.senhaHash);
      this.#validarSenha(senha, confirmacaoSenha);
      alteracoes.senhaHash = await gerarHashSenha(senha);
    }
    return alteracoes;
  }

  /**
   * Exclui a conta do jogador, após confirmar a senha (RF005.1).
   * A exclusão é lógica: data_exclusao é preenchida e o registro continua no banco,
   * para as partidas finalizadas manterem o histórico (RF005.3).
   *
   * Pendente para quando existir a entidade Partida: impedir a exclusão de quem
   * participa de partida agendada ou em andamento (RF005.2).
   * @param {string} id
   * @param {string} senha Senha atual do jogador.
   * @returns {Promise<void>}
   * @throws {ErroValidacao | ErroSenhaIncorreta | ErroNaoEncontrado}
   * @see RF005
   */
  async excluirJogador(id, senha) {
    if (estaVazio(senha)) {
      throw new ErroValidacao(MENSAGENS.SENHA_OBRIGATORIA_EXCLUSAO);
    }
    const jogador = await this.#obterJogadorExistente(id);
    if (!(await verificarSenha(senha, jogador.senhaHash))) {
      throw new ErroSenhaIncorreta();
    }
    await this.#garantirSemPartidasEmAberto(jogador.id);
    await this.#repository.atualizar(jogador.id, { dataExclusao: new Date() });
    if (this.#amizadeRepository) {
      await this.#amizadeRepository.excluirPorJogador(jogador.id);
    }
  }

  /**
   * Impede excluir conta com partida agendada, em espera ou em andamento (RF005.2).
   * @param {string} idJogador
   */
  async #garantirSemPartidasEmAberto(idJogador) {
    if (!this.#partidaRepository) {
      return;
    }
    const duplas = this.#duplaRepository
      ? await this.#duplaRepository.listarPorJogador(idJogador)
      : [];
    const partidas = await this.#partidaRepository.listarPorJogadorOuDuplas(
      idJogador,
      duplas.map((dupla) => dupla.id)
    );
    const temAberta = partidas.some((partida) => STATUS_PARTIDA_ABERTA.includes(partida.status));
    if (temAberta) {
      throw new ErroConflito(MENSAGENS.PARTIDA_EM_ABERTO_EXCLUSAO);
    }
  }

  /**
   * Confere a senha atual antes de trocar a senha.
   * @param {string|undefined} senhaAtual
   * @param {string} senhaHash Hash guardado do jogador.
   * @throws {ErroValidacao | ErroSenhaIncorreta}
   */
  async #conferirSenhaAtual(senhaAtual, senhaHash) {
    if (estaVazio(senhaAtual)) {
      throw new ErroValidacao(MENSAGENS.SENHA_ATUAL_OBRIGATORIA);
    }
    if (!(await verificarSenha(senhaAtual, senhaHash))) {
      throw new ErroSenhaIncorreta();
    }
  }

  /**
   * Busca o jogador e lança erro se ele não existir ou estiver excluído.
   * @param {string} id
   */
  async #obterJogadorExistente(id) {
    const jogador = await this.#repository.buscarPorId(id);
    if (!jogador || estaExcluido(jogador)) {
      throw new ErroNaoEncontrado(MENSAGENS.JOGADOR_NAO_ENCONTRADO);
    }
    return jogador;
  }

  /**
   * Lança erro se o apelido já pertence a outro jogador (RF002.1).
   * @param {string} apelido Apelido já normalizado.
   * @param {string} [idIgnorado] Id do próprio jogador, na alteração.
   */
  async #garantirApelidoDisponivel(apelido, idIgnorado) {
    const donoDoApelido = await this.#repository.buscarPorApelido(apelido);
    if (donoDoApelido && donoDoApelido.id !== idIgnorado) {
      throw new ErroConflito(MENSAGENS.APELIDO_EM_USO);
    }
  }

  /** @param {string} nome */
  #validarNome(nome) {
    if (estaVazio(nome)) {
      throw new ErroValidacao(MENSAGENS.CAMPOS_OBRIGATORIOS);
    }
    const nomeLimpo = String(nome).trim();
    if (nomeLimpo.length > LIMITES.NOME_MAX) {
      throw new ErroValidacao(MENSAGENS.NOME_LONGO);
    }
    return nomeLimpo;
  }

  /** @param {string} apelido */
  #validarApelido(apelido) {
    if (estaVazio(apelido)) {
      throw new ErroValidacao(MENSAGENS.CAMPOS_OBRIGATORIOS);
    }
    const apelidoNormalizado = normalizarApelido(String(apelido));
    if (apelidoNormalizado.length > LIMITES.APELIDO_MAX) {
      throw new ErroValidacao(MENSAGENS.APELIDO_LONGO);
    }
    if (!REGEX_APELIDO.test(apelidoNormalizado)) {
      throw new ErroValidacao(MENSAGENS.APELIDO_INVALIDO);
    }
    return apelidoNormalizado;
  }

  /** @param {string} email */
  #validarEmail(email) {
    const emailNormalizado = String(email).trim().toLowerCase();
    if (emailNormalizado.length > LIMITES.EMAIL_MAX) {
      throw new ErroValidacao(MENSAGENS.EMAIL_LONGO);
    }
    if (!REGEX_EMAIL.test(emailNormalizado)) {
      throw new ErroValidacao(MENSAGENS.EMAIL_INVALIDO);
    }
    return emailNormalizado;
  }

  /**
   * Valida o tamanho mínimo (RF002.3) e a confirmação da senha.
   * @param {string} senha
   * @param {string} confirmacaoSenha
   */
  #validarSenha(senha, confirmacaoSenha) {
    if (typeof senha !== 'string' || senha.length < LIMITES.SENHA_MIN) {
      throw new ErroValidacao(MENSAGENS.SENHA_CURTA);
    }
    if (senha !== confirmacaoSenha) {
      throw new ErroValidacao(MENSAGENS.SENHAS_DIFERENTES);
    }
  }

  /**
   * Aceita null ou string vazia (remove a foto) ou um endereço http/https.
   * @param {string|null} fotoUrl
   * @returns {string|null}
   */
  #validarFotoUrl(fotoUrl) {
    if (estaVazio(fotoUrl)) {
      return null;
    }
    const endereco = String(fotoUrl).trim();
    let protocolo;
    try {
      protocolo = new URL(endereco).protocol;
    } catch {
      throw new ErroValidacao(MENSAGENS.FOTO_INVALIDA);
    }
    if (!PROTOCOLOS_FOTO.includes(protocolo) || endereco.length > LIMITES.FOTO_URL_MAX) {
      throw new ErroValidacao(MENSAGENS.FOTO_INVALIDA);
    }
    return endereco;
  }
}
