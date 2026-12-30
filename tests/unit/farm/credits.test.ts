import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { CREDITS } from '../../../src/farm/menu/credits';

interface Credit {
  author: string;
  license: string;
}

const line = ({ author, license }: Credit) => `${author}, ${license}`;

it('names everyone else whose work the game uses, and the license', () => {
  const used: Credit[] = JSON.parse(readFileSync('public/assets/credits.json', 'utf8'));
  const others = used.filter(({ author }) => author !== 'game-platform').map(line);
  expect(others).not.toEqual([]);
  expect(CREDITS.map(line)).toEqual(expect.arrayContaining(others));
});
