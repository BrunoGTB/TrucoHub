/**
 * Testes unitários do AutenticacaoService, com relógio injetado e repository em memória.
 * Executar com: npm test
 */
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  AutenticacaoService,
  MAX_TENTATIVAS_LOGIN,
  MENSAGENS_AUTENTICACAO,
  TEMPO_BLOQUEIO_LOGIN_MS
} from '../../src/backend/services/autenticacao-service.js';
import { JogadorService } from '../../src/backend/services/jogador-service.js';
import {
  JogadorRepositoryMemoria
} from '../../src/backend/repositories/jogador-repository-memoria.js';
import { STATUS } from '../../src/backend/models/jogador.js';
import { DURACAO_SESSAO_MS } from '../../src/backend/utils/sessao.js';

const SEGREDO_TESTE = 'segredo-teste-unitario-trucohub';
const SENHA_VALIDA = 'segredo123';
const EMAIL_VALIDO = 'maria@exemplo.com';

describe('AutenticacaoService', () => {
  let repository;
  let jogadorService;
  let autenticacaoService;
  let tempoAtual;
  let jogadorCadastrado;

  beforeEach(async () => {
    tempoAtual = 1_700_000_000_000;
    repository = new JogadorRepositoryMemoria();
    jogadorService = new JogadorService(repository);
    autenticacaoService = new AutenticacaoService(repository, {
      segredo: SEGREDO_TESTE,
      agora: () => tempoAtual
    });
    jogadorCadastrado = await jogadorService.cadastrarJogador({
      nome: 'Maria Souza',
      apelido: 'maria',
      email: EMAIL_VALIDO,
      senha: SENHA_VALIDA,
      confirmacaoSenha: SENHA_VALIDA
    });
  });

  describe('autenticar (RF001, NF011)', () => {
    it('autentica jogador válido e devolve token sem senhaHash', async () => {
      const resultado = await autenticacaoService.autenticar({
        email: '  MARIA@Exemplo.com ',
        senha: SENHA_VALIDA
      });
      assert.ok(resultado.token);
      assert.equal(resultado.jogador.id, jogadorCadastrado.id);
      assert.equal(resultado.jogador.senhaHash, undefined);
    });

    it('rejeita campos vazios com mensagem do requisito', async () => {
      await assert.rejects(autenticacaoService.autenticar({ email: '', senha: SENHA_VALIDA }), {
        message: MENSAGENS_AUTENTICACAO.CAMPOS_OBRIGATORIOS,
        statusHttp: 400
      });
      await assert.rejects(autenticacaoService.autenticar({ email: EMAIL_VALIDO, senha: '' }), {
        message: MENSAGENS_AUTENTICACAO.CAMPOS_OBRIGATORIOS,
        statusHttp: 400
      });
    });

    it('rejeita e-mail inexistente ou senha incorreta (RF001.2)', async () => {
      await assert.rejects(
        autenticacaoService.autenticar({ email: 'outro@exemplo.com', senha: SENHA_VALIDA }),
        { message: MENSAGENS_AUTENTICACAO.CREDENCIAIS_INVALIDAS, statusHttp: 401 }
      );
      await assert.rejects(
        autenticacaoService.autenticar({ email: EMAIL_VALIDO, senha: 'errada123' }),
        { message: MENSAGENS_AUTENTICACAO.CREDENCIAIS_INVALIDAS, statusHttp: 401 }
      );
    });

    it('rejeita conta banida (RF001.4)', async () => {
      await repository.atualizar(jogadorCadastrado.id, { status: STATUS.BANIDO });
      await assert.rejects(
        autenticacaoService.autenticar({ email: EMAIL_VALIDO, senha: SENHA_VALIDA }),
        { message: MENSAGENS_AUTENTICACAO.CONTA_BANIDA, statusHttp: 403 }
      );
    });

    it('rejeita conta excluída', async () => {
      await jogadorService.excluirJogador(jogadorCadastrado.id, SENHA_VALIDA);
      await assert.rejects(
        autenticacaoService.autenticar({ email: EMAIL_VALIDO, senha: SENHA_VALIDA }),
        { message: MENSAGENS_AUTENTICACAO.CREDENCIAIS_INVALIDAS, statusHttp: 401 }
      );
    });

    it('bloqueia o e-mail por 15 minutos após 5 senhas erradas e libera depois (NF011)', async () => {
      for (let i = 0; i < MAX_TENTATIVAS_LOGIN; i += 1) {
        await assert.rejects(
          autenticacaoService.autenticar({ email: EMAIL_VALIDO, senha: 'errada123' }),
          { statusHttp: 401 }
        );
      }

      await assert.rejects(
        autenticacaoService.autenticar({ email: EMAIL_VALIDO, senha: SENHA_VALIDA }),
        { message: MENSAGENS_AUTENTICACAO.CONTA_BLOQUEADA, statusHttp: 429 }
      );

      tempoAtual += TEMPO_BLOQUEIO_LOGIN_MS;
      const resultado = await autenticacaoService.autenticar({
        email: EMAIL_VALIDO,
        senha: SENHA_VALIDA
      });
      assert.ok(resultado.token);
    });

    it('zera o contador de falhas após um login válido', async () => {
      for (let i = 0; i < MAX_TENTATIVAS_LOGIN - 1; i += 1) {
        await assert.rejects(
          autenticacaoService.autenticar({ email: EMAIL_VALIDO, senha: 'errada123' }),
          { statusHttp: 401 }
        );
      }

      await autenticacaoService.autenticar({ email: EMAIL_VALIDO, senha: SENHA_VALIDA });

      await assert.rejects(
        autenticacaoService.autenticar({ email: EMAIL_VALIDO, senha: 'errada123' }),
        { message: MENSAGENS_AUTENTICACAO.CREDENCIAIS_INVALIDAS, statusHttp: 401 }
      );
    });
  });

  describe('validarSessao e encerrarSessao (RF001.3, NF010)', () => {
    it('valida e renova a sessão por mais 30 minutos a cada requisição (NF010)', async () => {
      const { token } = await autenticacaoService.autenticar({
        email: EMAIL_VALIDO,
        senha: SENHA_VALIDA
      });

      tempoAtual += 20 * 60 * 1000;
      const { jogador, novoToken } = await autenticacaoService.validarSessao(token);
      assert.equal(jogador.id, jogadorCadastrado.id);
      assert.notEqual(novoToken, token);

      tempoAtual += 20 * 60 * 1000;
      await assert.rejects(autenticacaoService.validarSessao(token), {
        message: MENSAGENS_AUTENTICACAO.NAO_AUTENTICADO,
        statusHttp: 401
      });
      const renovada = await autenticacaoService.validarSessao(novoToken);
      assert.equal(renovada.jogador.id, jogadorCadastrado.id);
    });

    it('rejeita token expirado após 30 minutos e token adulterado (NF010)', async () => {
      const { token } = await autenticacaoService.autenticar({
        email: EMAIL_VALIDO,
        senha: SENHA_VALIDA
      });

      await assert.rejects(autenticacaoService.validarSessao(`${token}adulterado`), {
        message: MENSAGENS_AUTENTICACAO.NAO_AUTENTICADO,
        statusHttp: 401
      });

      tempoAtual += DURACAO_SESSAO_MS + 1;
      await assert.rejects(autenticacaoService.validarSessao(token), {
        message: MENSAGENS_AUTENTICACAO.NAO_AUTENTICADO,
        statusHttp: 401
      });
    });

    it('invalida o token imediatamente ao encerrar a sessão (RF001.3)', async () => {
      const { token } = await autenticacaoService.autenticar({
        email: EMAIL_VALIDO,
        senha: SENHA_VALIDA
      });

      autenticacaoService.encerrarSessao(token);
      await assert.rejects(autenticacaoService.validarSessao(token), {
        message: MENSAGENS_AUTENTICACAO.NAO_AUTENTICADO,
        statusHttp: 401
      });
    });
  });
});
