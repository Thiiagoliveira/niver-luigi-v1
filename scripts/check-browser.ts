import { chromium, type Page } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { journeyProgressForScroll, MOBILE_JOURNEY_SCROLL_SCALE, scrollProgressForJourney, STAGES } from '../src/app/birthday/journey';

const url = process.env['APP_URL'] ?? 'http://localhost:4200';
const browser = await chromium.launch({ headless: true });
await mkdir('test-results', { recursive: true });
const failures: string[] = [];

async function scrollTo(page: Page, progress: number): Promise<void> {
  const width = await page.locator('.stage').evaluate(el => el.clientWidth);
  const scrollProgress = scrollProgressForJourney(progress, width);
  const target = await page.evaluate(p => {
    const main = document.querySelector<HTMLElement>('.journey')!;
    const stage = document.querySelector<HTMLElement>('.stage')!;
    window.scrollTo({ top: p * (main.offsetHeight - stage.clientHeight), behavior: 'instant' });
    return window.scrollY / (main.offsetHeight - stage.clientHeight);
  }, scrollProgress);
  // Wait for touch easing to settle at the browser's rounded scroll position.
  await page.waitForFunction(p => Math.abs(Number(document.querySelector('.stage')?.getAttribute('data-progress')) - p) < 0.0000001, journeyProgressForScroll(target, width));
}

async function waitForGuestPause(page: Page): Promise<void> {
  // CSS pause requests settle on the next rendering frame, not in the click handler.
  await page.waitForFunction(() => Array.from(document.querySelectorAll('.world-two .film')).every(film =>
    film.getAnimations().every(animation => animation.playState === 'paused' && !animation.pending)));
}

try {
  for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844], ['small-mobile', 320, 568]] as const) {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: width < 600, hasTouch: width < 600 });
    page.on('pageerror', error => failures.push(error.message));
    page.on('response', response => { if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`); });
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForSelector('.actor');
    await page.waitForFunction(() => document.querySelector('app-party-scene')?.getAttribute('data-dancing') === 'false');
    assert.equal(await page.locator('.stage').getAttribute('data-phase'), 'intro');
    assert.equal(await page.locator('.world-one .actor').getAttribute('data-frame'), '0');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    if (width <= 600) {
      const distance = await page.locator('.journey').evaluate(el => el.clientHeight - innerHeight);
      const oldDistance = Math.max(8 * height, 4800 - height);
      assert.ok(Math.abs(distance - oldDistance * MOBILE_JOURNEY_SCROLL_SCALE) < 1, 'Phone scroll distance must shrink only by the shortened walking phases');
      await scrollTo(page, STAGES.walk);
      const start = await page.evaluate(() => scrollY);
      await scrollTo(page, STAGES.approach);
      const end = await page.evaluate(() => scrollY);
      assert.ok(Math.abs((end - start) / ((STAGES.approach - STAGES.walk) * oldDistance) - 0.4) < 0.003, 'Walking to the first pipe must need 60% less scrolling');
      await scrollTo(page, 0);
    }
    await page.screenshot({ path: `test-results/${name}-01-start.png` });

    if (width < 600) {
      const touch = await page.context().newCDPSession(page);
      const x = width / 2;
      const y = height * 0.72;
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let step = 1; step <= 12; step++) {
        await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - step * 20 }] });
        await page.waitForTimeout(16);
      }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForFunction(() => Number(document.querySelector('.stage')?.getAttribute('data-progress')) > 0.01);
      await touch.detach();
    }

    // Real wheel input must advance both the position and the walking cycle.
    await scrollTo(page, 0.12);
    await page.mouse.wheel(0, 80);
    await page.waitForFunction(() => {
      const frame = Number(document.querySelector('.world-one .actor')?.getAttribute('data-frame'));
      return frame >= 1 && frame <= 6;
    }, undefined, { timeout: 1500 });
    await page.waitForFunction(() => document.querySelector('.world-one .actor')?.getAttribute('data-frame') === '0', undefined, { timeout: 2000 });
    assert.equal(await page.locator('.world-one .actor').getAttribute('data-frame'), '0');

    await scrollTo(page, 0.4325);
    const clip = await page.locator('.world-one .actor').evaluate(el => ({
      clip: Number(el.getAttribute('data-clip')), height: el.getBoundingClientRect().height,
      opacity: getComputedStyle(el).opacity, style: getComputedStyle(el).clipPath,
    }));
    assert.ok(clip.clip > 0 && clip.clip < clip.height, 'Entry must progressively clip, without opacity');
    assert.equal(clip.opacity, '1');
    assert.ok(clip.style.startsWith('inset'));
    await page.screenshot({ path: `test-results/${name}-02-pipe.png` });

    await scrollTo(page, 0.57);
    const traveling = await page.locator('.actor').evaluateAll(actors => actors.map(actor => ({
      clip: Number(actor.getAttribute('data-clip')), height: actor.getBoundingClientRect().height,
    })));
    assert.ok(traveling.every(a => a.clip >= a.height));
    await page.screenshot({ path: `test-results/${name}-03-transition.png` });

    await scrollTo(page, 0.7075);
    assert.equal(await page.locator('.world-two [data-guest="luigi"]').count(), 0, 'Luigi must not dance inside the pipe');
    const exitClip = Number(await page.locator('.world-two .actor').getAttribute('data-clip'));
    assert.ok(exitClip > 0 && exitClip < clip.height);
    await page.screenshot({ path: `test-results/${name}-04-emerging.png` });
    await scrollTo(page, 1);
    assert.equal(await page.locator('.stage').getAttribute('data-phase'), 'party');
    assert.equal(await page.locator('.world-two .actor').getAttribute('data-mode'), 'thumbs-up');
    assert.equal(await page.locator('.world-two .actor').getAttribute('data-frame'), '8');
    assert.equal(await page.getByRole('img', { name: 'Luigi dando joinha', exact: true }).count(), 1);
    assert.equal(await page.locator('.world-two .mountains, .world-two .hills, .world-two .paper-tree').count(), 0);
    assert.equal(await page.locator('app-party-scene [data-guest]').count(), 4);
    assert.equal(await page.locator('.world-two [data-guest="luigi"]').count(), 0);
    await page.waitForFunction(() => document.querySelector('app-party-scene')?.getAttribute('data-dancing') === 'true');
    const sample = () => page.locator('.world-two').evaluate(el => ({
      luigi: getComputedStyle(el.querySelector('.actor')!).transform,
      luigiPose: getComputedStyle(el.querySelector('.actor .sprite')!).backgroundPosition,
      guests: Array.from(el.querySelectorAll('.film')).map(film => getComputedStyle(film).transform),
    }));
    const beforeDance = await sample();
    await page.waitForTimeout(380);
    const afterDance = await sample();
    assert.equal(beforeDance.luigi, afterDance.luigi, 'Luigi must remain at the arrival position');
    assert.equal(beforeDance.luigiPose, afterDance.luigiPose, 'Thumbs-up must remain a still pose');
    assert.equal(await page.locator('.world-two .actor').evaluate(el => el.getAnimations({ subtree: true }).length), 0);
    assert.equal(afterDance.guests.length, 4);
    assert.ok(afterDance.guests.every((transform, index) => transform !== beforeDance.guests[index]), 'All four guests must continue dancing beside the still Luigi');
    const pause = page.getByRole('button', { name: 'Pausar festa', exact: true });
    await pause.click();
    await page.waitForFunction(() => document.querySelector('app-party-scene')?.getAttribute('data-dancing') === 'false');
    await waitForGuestPause(page);
    const frozen = await sample();
    await page.waitForTimeout(380);
    assert.deepEqual((await sample()).guests, frozen.guests, 'Pause must freeze every guest');
    assert.equal((await sample()).luigiPose, beforeDance.luigiPose);
    await page.getByRole('button', { name: 'Retomar festa', exact: true }).click();
    await page.waitForTimeout(380);
    assert.ok((await sample()).guests.some((transform, index) => transform !== frozen.guests[index]));
    await page.getByRole('button', { name: 'Reduzir animações e parallax', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('app-party-scene')?.getAttribute('data-dancing') === 'false');
    assert.equal(await page.locator('app-party-scene').getAttribute('data-dancing'), 'false');
    assert.equal(await page.getByRole('button', { name: 'Festa em modo de movimento reduzido' }).isDisabled(), true);
    assert.ok((await sample()).guests.every(transform => transform === 'none'));
    await page.getByRole('button', { name: 'Reduzir animações e parallax', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('app-party-scene')?.getAttribute('data-dancing') === 'true');
    assert.equal(await page.locator('app-party-scene').getAttribute('data-dancing'), 'true');
    await page.screenshot({ path: `test-results/${name}-05-party.png` });

    await scrollTo(page, 0.88);
    assert.equal(await page.locator('.world-two .actor').getAttribute('data-direction'), '-1');
    assert.equal(await page.locator('.world-two .actor').getAttribute('data-mode'), 'journey');
    assert.equal(await page.locator('.world-two [data-guest="luigi"]').count(), 0);
    assert.equal(await page.locator('.world-two .actor').getAttribute('aria-label'), 'Luigi', 'Reverse scroll must leave the thumbs-up pose and restore walking');
    await scrollTo(page, 0.4325);
    assert.equal(Number(await page.locator('.world-one .actor').getAttribute('data-clip')), clip.clip);
    await scrollTo(page, 0);
    assert.equal(await page.locator('.stage').getAttribute('data-camera'), '0');
    await page.waitForFunction(() => document.querySelector('app-party-scene')?.getAttribute('data-dancing') === 'false');
    await waitForGuestPause(page);
    const outside = await sample();
    await page.waitForTimeout(230);
    assert.deepEqual((await sample()).guests, outside.guests, 'Offscreen guests must remain paused');

    // Chapter shortcuts use the same scroll choreography.
    await page.getByRole('button', { name: /^(02 )?A festa$/ }).click();
    await page.waitForFunction(() => Number(document.querySelector('.stage')?.getAttribute('data-progress')) > 0.83);
    await page.getByRole('button', { name: 'Voltar ao início da aventura', exact: true }).click();
    await page.waitForFunction(() => Number(document.querySelector('.stage')?.getAttribute('data-progress')) < 0.001);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    console.log(`PASS ${name}: full journey, static Luigi thumbs-up, four dancing guests, pause/resume, reduced motion and reverse walking`);
    await page.close();
  }

  const reduced = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await reduced.goto(url);
  assert.equal(await reduced.locator('.motion-toggle').getAttribute('aria-pressed'), 'true');
  await scrollTo(reduced, 0.25);
  assert.equal(await reduced.locator('.world-one .mountains').evaluate(el => getComputedStyle(el).transform), 'matrix(1, 0, 0, 1, 0, 0)');
  await scrollTo(reduced, 1);
  assert.equal(await reduced.locator('.stage').getAttribute('data-phase'), 'party');
  assert.equal(await reduced.locator('.world-two .actor').getAttribute('data-mode'), 'thumbs-up');
  assert.equal(await reduced.locator('app-party-scene').getAttribute('data-dancing'), 'false');
  assert.equal(await reduced.getByRole('button', { name: 'Festa em modo de movimento reduzido' }).isDisabled(), true);
  assert.ok(await reduced.locator('.film').evaluateAll(films => films.every(film => getComputedStyle(film).animationName === 'none')));
  console.log('PASS reduced motion: parallax disabled and complete adventure remains available');
  assert.deepEqual(failures, [], 'No JavaScript or asset loading errors');
} finally {
  await browser.close();
}
