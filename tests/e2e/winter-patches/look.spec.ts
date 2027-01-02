import { expect, test, type Page } from '@playwright/test';
import { watchForProblems } from '../support';
import {
  careful,
  careless,
  createFinger,
  dragTo,
  layByKeys,
  nextFrame,
  open,
  PHONE,
  picture,
  playUntil,
  press,
  sewnBy,
  sorting,
  state,
  tap,
  type State,
} from './playing';

test.use({ viewport: PHONE, hasTouch: true });

const knotsIn = ({ table }: State) => table.quilt.flat().filter((square) => square === 'knot');

async function settle(page: Page) {
  await page.clock.runFor(500);
  await nextFrame(page);
}

test('every screen is drawn without a warning', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page, 5);
  await nextFrame(page);
  await picture(page, 'winter-patches-ready');
  await tap(page);
  const finger = await createFinger(page);
  const wouldLoosen = (now: State) => sewnBy(now, sorting(now)).loosened.length > 0;
  await playUntil(page, finger, sorting, (now) => knotsIn(now).length === 2);
  await settle(page);
  await picture(page, 'winter-patches-knots');
  await playUntil(page, finger, sorting, wouldLoosen);
  await settle(page);
  await dragTo(page, finger, sorting(await state(page)));
  await nextFrame(page);
  await picture(page, 'winter-patches-dragging');
  await finger.lift();
  await page.clock.runFor(250);
  await picture(page, 'winter-patches-finished');
  await settle(page);
  await layByKeys(page, careful(await state(page)));
  await press(page, '1');
  await settle(page);
  await picture(page, 'winter-patches-keys');
  await press(page, 'p');
  await picture(page, 'winter-patches-paused');
  await press(page, 'p');

  await page.setViewportSize({ width: PHONE.height, height: PHONE.width });
  await page.clock.runFor(1000);
  await picture(page, 'winter-patches-turned');
  await page.setViewportSize(PHONE);
  await page.clock.runFor(1000);
  await playUntil(page, finger, careless, ({ phase }) => phase === 'over');
  await settle(page);
  await picture(page, 'winter-patches-over');
  expect(problems).toEqual([]);
});
