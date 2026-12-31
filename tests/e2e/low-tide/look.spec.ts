import { expect, test, type Page } from '@playwright/test';
import { evidence, watchForProblems } from '../support';
import {
  expectAllOnScreen,
  loseRound,
  open,
  PHONE,
  pickFirst,
  press,
  state,
  tap,
  untilCalm,
  untilFilled,
  unwanted,
  wanted,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const SIDEWAYS = { width: PHONE.height, height: PHONE.width };

async function look(page: Page, name: string) {
  await expectAllOnScreen(page);
  await evidence(page, name);
}

test('every state of a round is drawn without a problem', async ({ page }) => {
  test.slow(!!process.env.EVIDENCE_DIR, 'really draws');
  const problems = watchForProblems(page);
  await open(page);
  await look(page, 'low-tide-ready');
  await tap(page);
  await untilFilled(page, 6);
  await pickFirst(page, unwanted, wanted);
  await untilCalm(page);
  await press(page, 'Space');
  await page.clock.runFor(700);
  await look(page, 'low-tide-playing');

  while ((await state(page)).waveMs === 0) await pickFirst(page, wanted, unwanted);
  await page.clock.runFor(200);
  await evidence(page, 'low-tide-wave');
  await press(page, 'p');
  await look(page, 'low-tide-paused');
  await press(page, 'p');
  await untilCalm(page);
  await page.setViewportSize(SIDEWAYS);
  await page.clock.runFor(1000);
  await look(page, 'low-tide-turned');
  await page.setViewportSize(PHONE);
  await page.clock.runFor(1000);
  await loseRound(page);
  await page.clock.runFor(450);
  await look(page, 'low-tide-over');
  expect(problems).toEqual([]);
});
