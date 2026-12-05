import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, type Page } from 'playwright';
import { journeyProgressForScroll, scrollProgressForJourney, STAGES } from '../src/app/birthday/journey';

const url = process.env['APP_URL'] ?? 'http://127.0.0.1:4200';
const browser = await chromium.launch({ headless: true });
const errors: string[] = [];
await mkdir('test-results', { recursive: true });

const progress = (page: Page): Promise<number> => page.locator('.stage').getAttribute('data-progress').then(value => Number(value));

async function seek(page: Page, value: number): Promise<void> {
  const size = await page.locator('.stage').evaluate(el => ({ width: el.clientWidth, height: el.clientHeight }));
  const raw = scrollProgressForJourney(value, size.width);
  const actual = await page.evaluate(raw => {
    const journey = document.querySelector<HTMLElement>('.journey')!;
    const stage = document.querySelector<HTMLElement>('.stage')!;
    const distance = journey.offsetHeight - stage.clientHeight;
    window.scrollTo({ top: raw * distance, behavior: 'instant' });
    return window.scrollY / distance;
  }, raw);
  await page.waitForFunction(value => Math.abs(Number(document.querySelector('.stage')?.getAttribute('data-progress')) - value) < 1e-7, journeyProgressForScroll(actual, size.width));
}

async function enter(page: Page): Promise<void> {
  await seek(page, 0.35); // Rearm only after going back before the entry.
  await seek(page, 0.385);
  const delta = await page.locator('.journey').evaluate((journey, args) => {
    const stage = document.querySelector<HTMLElement>('.stage')!;
    return (args.end - args.start) * ((journey as HTMLElement).offsetHeight - stage.clientHeight);
  }, {
    start: scrollProgressForJourney(0.385, await page.locator('.stage').evaluate(el => el.clientWidth)),
    end: scrollProgressForJourney(0.405, await page.locator('.stage').evaluate(el => el.clientWidth)),
  });
  await page.mouse.wheel(0, Math.ceil(delta) + 2);
}

async function waitForLanding(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const stage = document.querySelector('.stage');
    return stage?.getAttribute('data-auto-pipe') === 'false' && Number(stage.getAttribute('data-progress')) >= 0.815;
  }, undefined, { timeout: 6000 });
  assert.ok(await progress(page) < STAGES.landed + 0.003, 'Auto passage must stop on the floor before the second walk');
  assert.equal(await page.locator('.world-two .actor').getAttribute('data-clip'), '0');
  const finalScroll = await page.evaluate(() => scrollY);
  await page.waitForTimeout(250);
  assert.equal(await page.evaluate(() => scrollY), finalScroll, 'The page must stop automatically scrolling after landing');
}

async function checkBottom(page: Page): Promise<void> {
  const bottom = await page.locator('.journey-controls').evaluate(el => ({ bottom: el.getBoundingClientRect().bottom, height: innerHeight }));
  assert.ok(Math.abs(bottom.bottom - bottom.height) < 1, 'Controls must reach the visible bottom without an external blank strip');
}

try {
  for (const [name, width, height] of [['mobile', 390, 844], ['small-mobile', 320, 568], ['coarse-wide', 980, 1500]] as const) {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
    page.setDefaultTimeout(10000);
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url);
    await page.locator('.stage').waitFor();
    await checkBottom(page);

    // Loading or restoring into the pipe does not itself trigger an animation.
    await seek(page, 0.55);
    assert.equal(await page.locator('.stage').getAttribute('data-auto-pipe'), 'false');
    const restored = await progress(page);
    await page.waitForTimeout(180);
    assert.equal(await progress(page), restored);

    await enter(page);
    await page.waitForFunction(() => document.querySelector('.stage')?.getAttribute('data-auto-pipe') === 'true');
    await page.waitForFunction(() => Number(document.querySelector('.stage')?.getAttribute('data-progress')) > 0.5);
    const hidden = await page.locator('.actor').evaluateAll(actors => actors.every(actor => Number(actor.getAttribute('data-clip')) >= actor.getBoundingClientRect().height));
    assert.ok(hidden, 'Both actors must stay hidden during the camera transition');
    await waitForLanding(page);

    // Returning through the party pipe automatically ends on the first world's floor.
    await seek(page, 0.83);
    await seek(page, 0.755);
    const reverseDelta = await page.locator('.journey').evaluate((journey, args) => {
      const stage = document.querySelector<HTMLElement>('.stage')!;
      return (args.end - args.start) * ((journey as HTMLElement).offsetHeight - stage.clientHeight);
    }, {
      start: scrollProgressForJourney(0.755, width), end: scrollProgressForJourney(0.735, width),
    });
    await page.mouse.wheel(0, Math.floor(reverseDelta) - 2);
    await page.waitForFunction(() => document.querySelector('.stage')?.getAttribute('data-auto-pipe') === 'true');
    assert.equal(await page.locator('.world-one .actor').getAttribute('data-direction'), '-1');
    await page.waitForFunction(() => {
      const stage = document.querySelector('.stage');
      return stage?.getAttribute('data-auto-pipe') === 'false' && Number(stage.getAttribute('data-progress')) <= 0.3;
    }, undefined, { timeout: 6000 });
    assert.ok(await progress(page) > STAGES.approach - 0.003);
    assert.equal(await page.locator('.world-one .actor').getAttribute('data-clip'), '0');
    const returnedScroll = await page.evaluate(() => scrollY);
    await page.waitForTimeout(250);
    assert.equal(await page.evaluate(() => scrollY), returnedScroll);

    // A held finger must still trigger the passage when the real swipe starts.
    await seek(page, 0.35);
    await seek(page, 0.385);
    const touch = await page.context().newCDPSession(page);
    const x = width / 2;
    const y = height * 0.7;
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await page.waitForTimeout(250);
    for (let step = 1; step <= 10; step++) {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - step * 20 }] });
      await page.waitForTimeout(16);
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await touch.detach();
    await page.waitForFunction(() => document.querySelector('.stage')?.getAttribute('data-auto-pipe') === 'true');
    await waitForLanding(page);

    // A new touch cancels without rearming while still inside the same passage.
    await enter(page);
    await page.waitForFunction(() => Number(document.querySelector('.stage')?.getAttribute('data-progress')) > 0.5);
    await page.touchscreen.tap(5, height * 0.5);
    assert.equal(await page.locator('.stage').getAttribute('data-auto-pipe'), 'false');
    await page.waitForTimeout(200);
    const canceled = await progress(page);
    await page.waitForTimeout(200);
    assert.equal(await progress(page), canceled);
    assert.ok(canceled < STAGES.landed);

    // Remeasure the visible screen without restarting or rewinding the passage.
    await enter(page);
    await page.waitForFunction(() => Number(document.querySelector('.stage')?.getAttribute('data-progress')) > 0.5);
    const beforeResize = await progress(page);
    await page.setViewportSize({ width, height: height + 100 });
    assert.ok(await progress(page) >= beforeResize - 0.005);
    await waitForLanding(page);

    if (name === 'mobile') {
      await enter(page);
      await page.waitForFunction(() => Number(document.querySelector('.stage')?.getAttribute('data-progress')) > 0.5);
      await page.setViewportSize({ width: 844, height: 390 });
      await waitForLanding(page);
      await checkBottom(page);
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(120);
      await checkBottom(page);
      const heightBeforeZoom = await page.locator('.stage').evaluate(el => el.clientHeight);
      const zoom = await page.context().newCDPSession(page);
      await zoom.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1.5 });
      assert.equal(await page.locator('.stage').evaluate(el => el.clientHeight), heightBeforeZoom);
      await zoom.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 });
      await zoom.detach();

      await seek(page, 1);
      await page.getByRole('button', { name: 'Confirmar presença', exact: false }).click();
      await page.getByLabel('Sim, vou participar!').check();
      await page.locator('#rsvp-name').focus();
      const formProgress = await progress(page);
      await page.setViewportSize({ width, height: 500 });
      await page.waitForTimeout(150);
      assert.equal(await page.locator('.stage').evaluate(el => el.clientHeight), height, 'The keyboard must not resize the scene behind the dialog');
      assert.ok(Math.abs(await progress(page) - formProgress) < 0.002);
      await page.setViewportSize({ width, height });
      await page.getByRole('button', { name: 'Fechar confirmação de presença', exact: true }).click();
      await page.waitForTimeout(150);
      await checkBottom(page);
    }
    await checkBottom(page);
    const landed = await progress(page);
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(120);
    assert.ok(Math.abs(await progress(page) - landed) < 0.002, 'Viewport changes must preserve the current story position');
    await checkBottom(page);
    await page.screenshot({ path: `test-results/${name}-pipe-landed.png` });

    await page.getByRole('button', { name: 'Voltar ao início da aventura', exact: true }).click();
    await page.waitForFunction(() => Number(document.querySelector('.stage')?.getAttribute('data-progress')) < 0.001);
    await page.evaluate(() => {
      (window as unknown as { autoSeen: boolean }).autoSeen = false;
      const stage = document.querySelector('.stage')!;
      new MutationObserver(() => {
        if (stage.getAttribute('data-auto-pipe') === 'true') (window as unknown as { autoSeen: boolean }).autoSeen = true;
      }).observe(stage, { attributes: true, attributeFilter: ['data-auto-pipe'] });
    });
    await page.getByRole('button', { name: /^(02 )?A festa$/ }).click();
    await page.waitForFunction(() => Number(document.querySelector('.stage')?.getAttribute('data-progress')) > 0.83);
    assert.equal(await page.evaluate(() => (window as unknown as { autoSeen: boolean }).autoSeen), false, 'Chapter shortcuts must bypass the pipe automation');
    await page.getByRole('button', { name: 'Entrada no cano', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('.stage')?.getAttribute('data-auto-pipe') === 'true');
    await waitForLanding(page);

    await enter(page);
    await page.waitForFunction(() => document.querySelector('.stage')?.getAttribute('data-auto-pipe') === 'true');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.stage').getAttribute('data-auto-pipe'), 'false');
    await seek(page, 0.35);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enter(page);
    await waitForLanding(page);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.close();
    console.log(`PASS ${name}: auto passage, landing, interruption, rearm, viewport changes, shortcuts and reduced motion`);
  }

  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  desktop.setDefaultTimeout(10000);
  desktop.on('pageerror', error => errors.push(error.message));
  await desktop.goto(url);
  await desktop.locator('.stage').waitFor();
  await enter(desktop);
  await desktop.waitForFunction(() => Number(document.querySelector('.stage')?.getAttribute('data-progress')) > 0.4);
  await desktop.waitForTimeout(200);
  assert.equal(await desktop.locator('.stage').getAttribute('data-auto-pipe'), 'false');
  assert.ok(await progress(desktop) < 0.42, 'Desktop passage must remain manually controlled');
  await checkBottom(desktop);
  await desktop.close();
  assert.deepEqual(errors, []);
  console.log('PASS desktop: manual scrolling preserved');
} finally {
  await browser.close();
}
