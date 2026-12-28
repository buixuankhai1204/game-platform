import { expect, test, type Page } from '@playwright/test';
import { open, pointAt, state, watchForProblems } from './support';

const ROUTE = [
  { x: 104, y: 40 },
  { x: 200, y: 40 },
  { x: 248, y: 72 },
  { x: 280, y: 152 },
];

test('the arrow keys move the player and walls stop it', async ({ page }) => {
  const problems = watchForProblems(page);
  await open(page);
  const start = await state(page);

  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => (await state(page)).x).toBeLessThan(start.x - 8);
  await page.waitForTimeout(500);
  expect((await state(page)).x).toBeGreaterThanOrEqual(21);
  await page.keyboard.up('ArrowLeft');

  expect(problems).toEqual([]);
});

const replays = {
  tap: async (page: Page) => {
    await page.mouse.down();
    await page.mouse.up();
  },
  space: async (page: Page) => page.keyboard.press('Space'),
};

for (const [name, replay] of Object.entries(replays)) {
  test(`a player can win with a pointer and play again with ${name}`, async ({ page }) => {
    const problems = watchForProblems(page);
    await open(page);

    await pointAt(page, 40, 104);
    await page.mouse.down();
    for (const stop of ROUTE) {
      await pointAt(page, stop.x, stop.y);
      await expect
        .poll(async () => {
          const s = await state(page);
          return Math.hypot(s.x - stop.x, s.y - stop.y) < 12 || s.collected === s.total;
        })
        .toBe(true);
    }
    await expect.poll(async () => (await state(page)).collected).toBe(3);
    await page.mouse.up();

    await replay(page);
    await expect.poll(async () => (await state(page)).collected).toBe(0);

    expect(problems).toEqual([]);
  });
}
