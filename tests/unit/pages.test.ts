import { expect, it } from 'vitest';
import { pagesFor } from '../../scripts/pages.mjs';

const files = ['starter.html', 'src', 'new-game.html', 'README.md', 'first.html'];

it('builds every page in the folder, without the starter in production', () => {
  expect(pagesFor(files, 'production')).toEqual(['first.html', 'new-game.html']);
});

it('keeps the starter in every other build, so that tests can play it', () => {
  expect(pagesFor(files, 'e2e')).toEqual(['first.html', 'new-game.html', 'starter.html']);
});
