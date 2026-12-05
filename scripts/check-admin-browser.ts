import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.env['APP_URL'] ?? 'http://127.0.0.1:4200';
const browser = await chromium.launch({ headless: true });
await mkdir('test-results', { recursive: true });
const errors: string[] = [];
const sample = {
  resumo: { total: 5, adultos: 3, criancas: 2, confirmacoes: 2 },
  pessoas: [
    { id: 'a:0', nome: 'Ana', sobrenome: 'D’Ávila', tipo: 'adulto', responsavel: 'Ana D’Ávila', principal: true },
    { id: 'b:1', nome: 'Bia', sobrenome: 'Silva', tipo: 'crianca', responsavel: 'José Silva', principal: false },
    { id: 'b:0', nome: 'José', sobrenome: 'Silva', tipo: 'adulto', responsavel: 'José Silva', principal: true },
    { id: 'a:2', nome: 'Luísa', sobrenome: 'D’Ávila', tipo: 'crianca', responsavel: 'Ana D’Ávila', principal: false },
    { id: 'a:1', nome: 'Rafael', sobrenome: 'D’Ávila', tipo: 'adulto', responsavel: 'Ana D’Ávila', principal: false },
  ],
};

try {
  for (const [name, width, height] of [['desktop', 1440, 1000], ['mobile', 390, 844], ['small-mobile', 320, 568]] as const) {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: width < 600, hasTouch: width < 600 });
    page.setDefaultTimeout(15000);
    page.on('pageerror', error => errors.push(error.message));
    let mode: 'data' | 'empty' | 'error' = 'data';
    await page.route('**/assets/config/supabase.json', route => route.fulfill({ json: {
      url: 'https://admin-test.supabase.co', publishableKey: 'sb_publishable_test',
    } }));
    await page.route('https://admin-test.supabase.co/rest/v1/rpc/listar_confirmados_organizacao', async route => {
      await new Promise(resolve => setTimeout(resolve, 100));
      if (mode === 'error') return route.fulfill({ status: 503, body: '{}' });
      return route.fulfill({ json: mode === 'empty' ? { resumo: { total: 0, adultos: 0, criancas: 0, confirmacoes: 0 }, pessoas: [] } : sample });
    });
    await page.goto(`${base}/admin/organizacao`);
    await page.waitForFunction(() => document.querySelector('[data-testid=total]')?.textContent?.trim() === '5');
    assert.equal(await page.locator('[data-testid=adultos]').innerText(), '3');
    assert.equal(await page.locator('[data-testid=criancas]').innerText(), '2');
    assert.equal(await page.locator('.person-row').count(), 5);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.screenshot({ path: `test-results/${name}-organization.png`, fullPage: true });
    await page.getByRole('button', { name: 'Crianças', exact: true }).click();
    assert.equal(await page.locator('.person-row').count(), 2);
    await page.getByRole('searchbox', { name: 'Buscar por nome ou responsável' }).fill('jose');
    assert.equal(await page.locator('.person-row').count(), 1);
    assert.match(await page.locator('.person-row').innerText(), /Bia Silva/);
    assert.equal(await page.locator('[data-testid=total]').innerText(), '5', 'Search must not change overall totals');
    await page.getByRole('searchbox', { name: 'Buscar por nome ou responsável' }).fill('inexistente');
    await page.getByRole('heading', { name: 'Nenhum convidado encontrado' }).waitFor();
    await page.getByRole('button', { name: 'Limpar filtros', exact: true }).click();
    assert.equal(await page.locator('.person-row').count(), 5);
    mode = 'error';
    await page.getByRole('button', { name: 'Atualizar lista', exact: false }).click();
    await page.getByRole('alert').waitFor();
    assert.equal(await page.locator('.person-row').count(), 5, 'Keep the last successful list on refresh failure');
    mode = 'empty';
    await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
    await page.getByRole('heading', { name: 'A aventura está só começando' }).waitFor();
    assert.equal(await page.locator('[data-testid=total]').innerText(), '0');
    mode = 'error';
    await page.reload();
    await page.getByRole('heading', { name: 'A lista ainda não foi carregada' }).waitFor();
    assert.equal(await page.locator('[data-testid=total]').innerText(), '—', 'Initial errors must not imply zero confirmations');
    mode = 'data';
    await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
    await page.waitForFunction(() => document.querySelectorAll('.person-row').length === 5);
    await page.reload();
    await page.waitForFunction(() => document.querySelectorAll('.person-row').length === 5);
    await page.getByRole('link', { name: 'Ver convite', exact: true }).click();
    await page.locator('.journey').waitFor();
    assert.equal(new URL(page.url()).pathname, '/');
    await page.goBack();
    await page.getByRole('heading', { name: 'Lista de convidados' }).waitFor();
    await page.close();
    console.log(`PASS ${name}: direct route, counts, search, filters, refresh, errors, empty state and navigation`);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
