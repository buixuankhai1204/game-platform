import { expect, test } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  expectAllOnScreen,
  movesIn,
  open,
  PAUSE_BUTTON,
  PHONE,
  picture,
  playUntil,
  press,
  state,
  tapAt,
  tapSiding,
  yardOf,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

test('every screen is drawn without a warning', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  await picture(page, 'night-shunting-ready');
  await press(page);
  await picture(page, 'night-shunting-playing');
  const { from } = movesIn(await state(page))[0]!;
  await tapSiding(page, from);
  await picture(page, 'night-shunting-chosen');
  await tapSiding(page, from);
  await tapAt(page, PAUSE_BUTTON.x, PAUSE_BUTTON.y);
  await picture(page, 'night-shunting-paused');
  await press(page);

  const before = yardOf(await state(page));
  await page.setViewportSize({ width: PHONE.height, height: PHONE.width });
  await page.clock.runFor(1000);
  await expectAllOnScreen(page);
  await picture(page, 'night-shunting-turned');
  expect(yardOf(await state(page))).toEqual(before);
  await page.setViewportSize(PHONE);
  await page.clock.runFor(1000);
  await playUntil(page, ({ phase }) => phase === 'over');
  await picture(page, 'night-shunting-over');
  expect(problems).toEqual([]);
});
