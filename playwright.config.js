/**
 * Configuração do Playwright para os testes de validação (caixa-preta).
 * Sobe o servidor em modo memória na porta 3100 com uma conta Admin de teste.
 */
import { defineConfig } from '@playwright/test';

const PORTA_VALIDACAO = 3100;

export default defineConfig({
  testDir: './tests/validacao',
  workers: 1,
  fullyParallel: false,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORTA_VALIDACAO}`,
    viewport: { width: 1280, height: 720 },
    headless: true
  },
  webServer: {
    command:
      `PORT=${PORTA_VALIDACAO} BANCO_DADOS=memoria ` +
      'ADMIN_EMAIL=admin@trucohub.com ADMIN_SENHA=admin1234 node src/backend/server.js',
    url: `http://localhost:${PORTA_VALIDACAO}/login.html`,
    reuseExistingServer: false
  }
});
