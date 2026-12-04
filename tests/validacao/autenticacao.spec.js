/**
 * Testes de validação (caixa-preta) do fluxo de autenticação e conta do jogador
 * (RF001 a RF005, NF011).
 * Executar com: npm run test:validacao
 */
import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';

const PASTA_CAPTURAS = path.resolve('teste/capturas');
const SENHA_PADRAO = 'senhaForte123';

/**
 * Salva captura de tela na pasta padrão dos testes de validação.
 * @param {import('@playwright/test').Page} page
 * @param {string} nomeArquivo
 */
async function capturarTela(page, nomeArquivo) {
  await page.screenshot({ path: path.join(PASTA_CAPTURAS, nomeArquivo), fullPage: true });
}

test.describe('Autenticação e Conta do Jogador (RF001 a RF005)', () => {
  test.beforeAll(() => {
    fs.mkdirSync(PASTA_CAPTURAS, { recursive: true });
  });

  test('bloqueia acesso sem autenticação e redireciona para Entrar (RF001.1)', async ({ page }) => {
    for (const rota of ['/index.html', '/jogadores.html', '/perfil.html', '/editar-perfil.html']) {
      await page.goto(rota);
      await expect(page).toHaveURL(/\/login\.html\?motivo=sessao$/);
      await expect(page.locator('#mensagem')).toHaveText('Faça login para continuar.');
    }
    await capturarTela(page, 'ct01-acesso-sem-login.png');
  });

  test('cadastra conta, inicia sessão e abre a Home (RF002)', async ({ page }) => {
    await page.goto('/cadastro.html');
    await page.fill('input[name="nome"]', 'Gabriel Batista');
    await page.fill('input[name="apelido"]', 'gabriel_val');
    await page.fill('input[name="email"]', 'gabriel.val@exemplo.com');
    await page.fill('input[name="senha"]', SENHA_PADRAO);
    await page.fill('input[name="confirmacaoSenha"]', SENHA_PADRAO);
    await page.click('button[type="submit"]');

    await expect(page.locator('#mensagem')).toContainText('Conta criada com sucesso!');
    await expect(page).toHaveURL(/\/index\.html$/, { timeout: 5000 });
    await expect(page.locator('#saudacao')).toContainText('Gabriel');
    await expect(page.locator('.usuario-nome')).toHaveText('Gabriel Batista');
    await capturarTela(page, 'ct02-cadastro-home.png');
  });

  test('valida campos vazios, senha errada e bloqueio após 5 falhas (RF001, NF011)', async ({
    page
  }) => {
    const emailBloqueio = 'bloqueio.val@exemplo.com';
    const resposta = await page.request.post('/api/jogadores', {
      data: {
        nome: 'Bruno Custodio',
        apelido: 'bruno_bloq',
        email: emailBloqueio,
        senha: SENHA_PADRAO,
        confirmacaoSenha: SENHA_PADRAO
      }
    });
    expect(resposta.status()).toBe(201);

    await page.goto('/login.html');
    await page.click('button[type="submit"]');
    await expect(page.locator('#mensagem')).toHaveText('Informe e-mail e senha.');

    for (let tentativa = 0; tentativa < 5; tentativa += 1) {
      await page.fill('input[name="email"]', emailBloqueio);
      await page.fill('input[name="senha"]', 'senhaErrada999');
      await page.click('button[type="submit"]');
      await expect(page.locator('#mensagem')).toHaveText('E-mail ou senha inválidos.');
      await expect(page.locator('input[name="senha"]')).toHaveValue('');
    }

    await page.fill('input[name="email"]', emailBloqueio);
    await page.fill('input[name="senha"]', SENHA_PADRAO);
    await page.click('button[type="submit"]');
    await expect(page.locator('#mensagem')).toHaveText(
      'Muitas tentativas incorretas. Tente novamente em 15 minutos.'
    );
    await capturarTela(page, 'ct03-bloqueio-login.png');
  });

  test('realiza login, busca jogador, edita perfil, sai e exclui conta (RF001 a RF005)', async ({
    page
  }) => {
    const emailConta = 'fluxo.val@exemplo.com';
    await page.request.post('/api/jogadores', {
      data: {
        nome: 'Carlos Truco',
        apelido: 'carlos_fluxo',
        email: emailConta,
        senha: SENHA_PADRAO,
        confirmacaoSenha: SENHA_PADRAO
      }
    });

    await page.goto('/login.html');
    await page.fill('input[name="email"]', emailConta);
    await page.fill('input[name="senha"]', SENHA_PADRAO);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/index\.html$/);

    await page.click('a[href="jogadores.html"]');
    await expect(page).toHaveURL(/\/jogadores\.html$/);
    await expect(page.locator('#lista-jogadores')).toContainText('Carlos Truco');

    await page.click('.sidebar a[href="perfil.html"]');
    await expect(page).toHaveURL(/\/perfil\.html$/);
    await expect(page.locator('#perfil-nome')).toHaveText('Carlos Truco');

    await page.click('#botao-sair');
    await expect(page).toHaveURL(/\/login\.html$/);

    await page.fill('input[name="email"]', emailConta);
    await page.fill('input[name="senha"]', SENHA_PADRAO);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/index\.html$/);

    await page.goto('/editar-perfil.html');
    await page.fill('#form-edicao input[name="nome"]', 'Carlos Atualizado');
    await page.click('#form-edicao button[type="submit"]');
    await expect(page.locator('#mensagem')).toHaveText('Perfil atualizado com sucesso!');
    await capturarTela(page, 'ct04-editar-perfil.png');

    await page.fill('#form-exclusao input[name="senha"]', SENHA_PADRAO);
    await page.click('#form-exclusao button[type="submit"]');
    await page.click('#dialogo-exclusao button[value="confirmar"]');
    await expect(page).toHaveURL(/\/login\.html\?motivo=excluida$/, { timeout: 5000 });
    await expect(page.locator('#mensagem')).toHaveText('Conta excluída.');
  });

  test('mantém sessão ativa ao abortar validação na navegação rápida', async ({ page }) => {
    const emailNav = 'navegacao.val@exemplo.com';
    await page.request.post('/api/jogadores', {
      data: {
        nome: 'Pedro Navega',
        apelido: 'pedro_nav',
        email: emailNav,
        senha: SENHA_PADRAO,
        confirmacaoSenha: SENHA_PADRAO
      }
    });

    await page.goto('/login.html');
    await page.fill('input[name="email"]', emailNav);
    await page.fill('input[name="senha"]', SENHA_PADRAO);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/index\.html$/);

    let abortarProxima = true;
    await page.route('**/api/auth/sessao', async (route) => {
      if (abortarProxima) {
        abortarProxima = false;
        await route.abort();
        return;
      }
      await route.continue();
    });

    await page.click('.sidebar a[href="amigos.html"]');
    await expect(page).toHaveURL(/\/amigos\.html$/);
    await page.click('.sidebar a[href="duplas.html"]');
    await expect(page).toHaveURL(/\/duplas\.html$/);
    await expect(page.locator('.usuario-nome')).toHaveText('Pedro Navega');
  });
});
