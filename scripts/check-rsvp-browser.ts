import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, type Page } from 'playwright';

const url = process.env['APP_URL'] ?? 'http://127.0.0.1:4200';
const browser = await chromium.launch({ headless: true });
await mkdir('test-results', { recursive: true });
const errors: string[] = [];

async function openForm(page: Page): Promise<void> {
  await page.goto(url);
  await page.locator('.journey').waitFor();
  await page.evaluate(() => {
    const journey = document.querySelector<HTMLElement>('.journey')!;
    window.scrollTo({ top: journey.offsetHeight - innerHeight, behavior: 'instant' });
  });
  await page.waitForFunction(() => Number(document.querySelector('.stage')?.getAttribute('data-progress')) > 0.99);
  await page.getByRole('button', { name: 'Confirmar presença', exact: false }).click();
  await page.getByRole('dialog').waitFor();
}

try {
  for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844], ['small-mobile', 320, 568]] as const) {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: width < 600, hasTouch: width < 600 });
    page.setDefaultTimeout(10000);
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/assets/config/supabase.json', route => route.fulfill({ json: {
      url: 'https://rsvp-test.supabase.co', publishableKey: 'sb_publishable_browser_test',
    } }));
    const requests: Record<string, unknown>[] = [];
    let failNext = false;
    await page.route('https://rsvp-test.supabase.co/rest/v1/rpc/confirmar_presenca', async route => {
      requests.push(route.request().postDataJSON());
      if (requests.length === 1 || failNext) {
        failNext = false;
        await route.fulfill({ status: 503, body: '{}' });
      }
      else {
        await new Promise(resolve => setTimeout(resolve, 250));
        await route.fulfill({ status: 204 });
      }
    });
    await openForm(page);
    console.log(`${name}: opened form`);
    assert.equal(await page.getByRole('button', { name: 'Confirmar minha presença', exact: true }).isDisabled(), true);
    await page.getByLabel('Sim, vou participar!').check();
    await page.getByRole('button', { name: 'Confirmar minha presença', exact: true }).click();
    assert.equal(requests.length, 0);
    assert.match(await page.getByRole('alert').innerText(), /nome e sobrenome/);
    await page.locator('#rsvp-name').fill('  Ana   Maria  ');
    await page.locator('#rsvp-surname').fill('D’Ávila');
    await page.getByRole('button', { name: '+ Adicionar acompanhante', exact: true }).click();
    await page.locator('#companion-name-0').fill('João');
    await page.locator('#companion-surname-0').fill('Silva');
    await page.getByRole('button', { name: 'Confirmar minha presença', exact: true }).click();
    assert.equal(requests.length, 0, 'Must require companion classification');
    await page.locator('#companion-type-0').selectOption('adulto');
    await page.getByRole('button', { name: '+ Adicionar acompanhante', exact: true }).click();
    await page.locator('#companion-name-1').fill('Luísa');
    await page.locator('#companion-surname-1').fill('Silva');
    await page.locator('#companion-type-1').selectOption('crianca');
    await page.getByRole('button', { name: '+ Adicionar acompanhante', exact: true }).click();
    await page.getByRole('button', { name: 'Remover acompanhante 3', exact: true }).click();
    assert.equal(await page.locator('.companion').count(), 2);
    assert.equal(await page.getByRole('dialog').evaluate(el => el.scrollWidth > el.clientWidth), false);
    await page.getByRole('dialog').screenshot({ path: `test-results/${name}-rsvp-form.png` });
    console.log(`${name}: validated group`);
    await page.getByRole('button', { name: 'Confirmar minha presença', exact: true }).click();
    await page.getByRole('alert').filter({ hasText: 'Não foi possível' }).waitFor().catch(async error => {
      console.log(JSON.stringify({ viewport: name, requests: requests.length, alerts: await page.getByRole('alert').allTextContents(), fields: await page.locator('input,select').evaluateAll(elements => elements.map(element => ({ name: element.getAttribute('name'), value: (element as HTMLInputElement).value, invalid: element.classList.contains('ng-invalid') }))) }));
      await page.screenshot({ path: `test-results/${name}-rsvp-failure.png` });
      throw error;
    });
    assert.equal(requests.length, 1);
    assert.equal(await page.locator('#companion-name-1').inputValue(), 'Luísa', 'Keep entered data on error');
    await page.getByRole('button', { name: 'Confirmar minha presença', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('form')?.getAttribute('aria-busy') === 'true');
    assert.equal(await page.getByRole('button', { name: 'Enviando resposta…' }).isDisabled(), true);
    await page.getByRole('heading', { name: 'Você faz parte da festa!' }).waitFor();
    assert.equal(requests.length, 2);
    assert.deepEqual(requests[0], requests[1], 'Retry must reuse the request ID');
    assert.equal(requests[1]['p_nome'], 'Ana Maria');
    assert.equal(requests[1]['p_mensagem'], null);
    assert.deepEqual(requests[1]['p_acompanhantes'], [
      { nome: 'João', sobrenome: 'Silva', tipo: 'adulto' },
      { nome: 'Luísa', sobrenome: 'Silva', tipo: 'crianca' },
    ]);
    await page.getByRole('button', { name: 'Voltar para a aventura', exact: true }).click();
    await page.waitForFunction(() => document.body.style.overflow === '');
    await page.getByRole('button', { name: 'Ver minha resposta', exact: false }).click();
    await page.getByRole('heading', { name: 'Você faz parte da festa!' }).waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('dialog').count(), 0);

    // Reload as a different visitor; changing to No removes previously added guests.
    await openForm(page);
    await page.getByLabel('Sim, vou participar!').check();
    await page.getByRole('button', { name: '+ Adicionar acompanhante', exact: true }).click();
    await page.getByLabel('Não vou conseguir').check();
    assert.equal(await page.locator('.companion').count(), 0);
    await page.getByRole('button', { name: 'Enviar resposta', exact: true }).click();
    await page.getByRole('heading', { name: 'Obrigado por avisar!' }).waitFor();
    assert.deepEqual(requests[2]['p_acompanhantes'], []);
    assert.equal(requests[2]['p_vai_participar'], false);
    assert.equal(requests[2]['p_mensagem'], null, 'Declining without a message is valid');

    await openForm(page);
    const message = page.getByRole('textbox', { name: 'Deixe uma mensagem para o Luigi', exact: true });
    assert.equal(await message.count(), 0, 'Message must be hidden before choosing No');
    await page.getByLabel('Não vou conseguir').check();
    await message.fill('Mensagem que deve ser limpa');
    await page.getByLabel('Sim, vou participar!').check();
    assert.equal(await message.count(), 0, 'Message must be hidden for attending guests');
    await page.getByLabel('Não vou conseguir').check();
    assert.equal(await message.inputValue(), '', 'Changing to Yes clears the previous message');
    assert.equal(await message.getAttribute('maxlength'), '2000');
    await message.fill('a'.repeat(2000));
    assert.equal(await page.locator('#rsvp-message-count').innerText(), '2000/2000');
    await message.press('End');
    await message.press('b');
    assert.equal((await message.inputValue()).length, 2000, 'Native field must enforce the limit');
    const text = 'Parabéns, Luigi!\nUm abraço cheio de carinho. 💚';
    await message.fill(`  ${text}  `);
    assert.equal(await page.getByRole('dialog').evaluate(el => el.scrollWidth > el.clientWidth), false);
    await page.getByRole('dialog').evaluate(el => { el.scrollTop = 0; });
    await page.screenshot({ path: `test-results/${name}-rsvp-message.png` });
    failNext = true;
    await page.getByRole('button', { name: 'Enviar resposta', exact: true }).click();
    await page.getByRole('alert').filter({ hasText: 'Não foi possível' }).waitFor();
    assert.equal(await message.inputValue(), `  ${text}  `, 'Network errors must preserve the message');
    await page.getByRole('button', { name: 'Enviar resposta', exact: true }).click();
    await page.getByRole('heading', { name: 'Obrigado por avisar!' }).waitFor();
    assert.deepEqual(requests[3], requests[4], 'Message retries must reuse the request ID and text');
    assert.equal(requests[4]['p_mensagem'], text, 'Trim edges while preserving line breaks');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.close();
    console.log(`${name}: form, companions, optional message, 2000-character limit, switching and retries passed`);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
