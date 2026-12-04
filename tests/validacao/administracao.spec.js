/**
 * Testes de validação (caixa-preta) da área de Administração (RF024, RF025, RF005.4, RF015.2).
 * Executar com: npm run test:validacao
 */
import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';

const PASTA_CAPTURAS = path.resolve('teste/capturas');
const SENHA_PADRAO = 'senhaForte123';

async function capturarTela(page, nomeArquivo) {
  await page.screenshot({ path: path.join(PASTA_CAPTURAS, nomeArquivo), fullPage: true });
}

test.describe('Administração (RF024, RF025)', () => {
  test.beforeAll(() => {
    fs.mkdirSync(PASTA_CAPTURAS, { recursive: true });
  });

  test('restringe acesso a jogador comum e permite banir, reativar e moderar partidas', async ({
    browser
  }) => {
    const contextoComum = await browser.newContext();
    const contextoAdmin = await browser.newContext();
    const pageComum = await contextoComum.newPage();
    const pageAdmin = await contextoAdmin.newPage();

    await pageComum.request.post('/api/jogadores', {
      data: {
        nome: 'Alvo Moderacao',
        apelido: 'alvo_adm',
        email: 'alvo.adm@exemplo.com',
        senha: SENHA_PADRAO,
        confirmacaoSenha: SENHA_PADRAO
      }
    });
    await pageComum.goto('/login.html');
    await pageComum.fill('input[name="email"]', 'alvo.adm@exemplo.com');
    await pageComum.fill('input[name="senha"]', SENHA_PADRAO);
    await pageComum.click('button[type="submit"]');
    await expect(pageComum).toHaveURL(/\/index\.html$/);
    await expect(pageComum.locator('.sidebar a[href="admin-jogadores.html"]')).toHaveCount(0);

    await pageComum.goto('/admin-jogadores.html');
    await expect(pageComum.locator('#sem-permissao')).toContainText(
      'Área restrita a contas de Admin.'
    );

    // Login como Admin (semeado via ADMIN_EMAIL e ADMIN_SENHA)
    await pageAdmin.goto('/login.html');
    await pageAdmin.fill('input[name="email"]', 'admin@trucohub.com');
    await pageAdmin.fill('input[name="senha"]', 'admin1234');
    await pageAdmin.click('button[type="submit"]');
    await expect(pageAdmin).toHaveURL(/\/index\.html$/);
    await pageAdmin.click('.sidebar a[href="admin-jogadores.html"]');
    await expect(pageAdmin).toHaveURL(/\/admin-jogadores\.html$/);

    const cardAlvo = pageAdmin.locator('#lista-admin-jogadores li', { hasText: '@alvo_adm' });
    await cardAlvo.locator('button:has-text("Banir")').click();
    await pageAdmin.click('#dialogo-admin button[value="confirmar"]');
    await expect(pageAdmin.locator('#mensagem')).toHaveText('Jogador banido.');
    await capturarTela(pageAdmin, 'ct16-admin-jogadores.png');

    await cardAlvo.locator('button:has-text("Reativar")').click();
    await pageAdmin.click('#dialogo-admin button[value="confirmar"]');
    await expect(pageAdmin.locator('#mensagem')).toHaveText('Jogador reativado.');

    await pageAdmin.click('a[href="admin-partidas.html"]');
    await expect(pageAdmin).toHaveURL(/\/admin-partidas\.html$/);
    await capturarTela(pageAdmin, 'ct17-admin-partidas.png');

    await contextoComum.close();
    await contextoAdmin.close();
  });
});
