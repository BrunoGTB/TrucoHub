/**
 * Testes de validação (caixa-preta) de Amizade e Dupla (RF006 a RF011).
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

async function cadastrarEEntrar(page, nome, apelido, email) {
  await page.request.post('/api/jogadores', {
    data: { nome, apelido, email, senha: SENHA_PADRAO, confirmacaoSenha: SENHA_PADRAO }
  });
  await page.goto('/login.html');
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="senha"]', SENHA_PADRAO);
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/\/index\.html$/);
}

test.describe('Amizade e Dupla (RF006 a RF011)', () => {
  test.beforeAll(() => {
    fs.mkdirSync(PASTA_CAPTURAS, { recursive: true });
  });

  test('envia pedido, aceita amizade, forma dupla e aceita convite (RF006 a RF011)', async ({
    browser
  }) => {
    const contextoA = await browser.newContext();
    const contextoB = await browser.newContext();
    const pageA = await contextoA.newPage();
    const pageB = await contextoB.newPage();

    await cadastrarEEntrar(pageA, 'Ana Amiga', 'ana_amz', 'ana.amz@exemplo.com');
    await cadastrarEEntrar(pageB, 'Beto Parceiro', 'beto_amz', 'beto.amz@exemplo.com');

    await pageA.goto('/jogadores.html');
    await pageA.fill('input[name="busca"]', 'Beto Parceiro');
    await pageA
      .locator('#lista-jogadores li', { hasText: 'Beto Parceiro' })
      .locator('a:has-text("Ver perfil")')
      .click();
    await pageA.click('#botao-amizade');
    await expect(pageA.locator('#botao-amizade')).toHaveText('Pedido enviado');
    await capturarTela(pageA, 'ct05-pedido-amizade.png');

    await pageB.goto('/amigos.html');
    await expect(pageB.locator('#lista-pedidos')).toContainText('Ana Amiga');
    await pageB.click('#lista-pedidos button:has-text("Aceitar")');
    await expect(pageB.locator('#mensagem')).toHaveText('Agora vocês são amigos!');
    await expect(pageB.locator('#lista-amigos')).toContainText('Ana Amiga');
    await capturarTela(pageB, 'ct06-amigos.png');

    await pageA.goto('/formar-dupla.html');
    await pageA.selectOption('select[name="idParceiro"]', { label: 'Beto Parceiro (@beto_amz)' });
    await pageA.fill('input[name="nome"]', 'Ases do Zap');
    await pageA.click('button[type="submit"]');
    await expect(pageA).toHaveURL(/\/duplas\.html$/, { timeout: 5000 });
    await expect(pageA.locator('#lista-duplas')).toContainText('Aguardando aceite');

    await pageB.goto('/convites.html');
    await expect(pageB.locator('#lista-convites-dupla')).toContainText('Ases do Zap');
    await pageB.click('#lista-convites-dupla button:has-text("Aceitar")');
    await expect(pageB.locator('#mensagem')).toHaveText('Dupla formada!');
    await capturarTela(pageB, 'ct07-convite-dupla.png');

    await pageA.goto('/duplas.html');
    await expect(pageA.locator('#lista-duplas')).toContainText('Ativa');
    await pageA.click('a:has-text("Ver dupla")');
    await expect(pageA.locator('#dupla-nome')).toHaveText('Ases do Zap');
    await capturarTela(pageA, 'ct08-detalhe-dupla.png');

    await pageA.goto('/amigos.html');
    await pageA.click('button:has-text("Desfazer amizade")');
    await pageA.click('#dialogo-desfazer button[value="confirmar"]');
    await expect(pageA.locator('#sem-amigos')).toBeVisible();

    await contextoA.close();
    await contextoB.close();
  });
});
