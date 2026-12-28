import { expect, test } from '@playwright/test';

test('the room loads without errors and the player can move', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    const bad = m.type() === 'error' || m.type() === 'warning';
    if (bad && !m.text().includes('GL Driver Message')) errors.push(m.text());
  });

  await page.goto('/');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-player', /\d+,\d+/);
  const start = await body.getAttribute('data-player');

  await page.keyboard.down('ArrowRight');
  await expect(body).not.toHaveAttribute('data-player', start ?? '');
  await page.keyboard.up('ArrowRight');

  expect(errors).toEqual([]);
});
