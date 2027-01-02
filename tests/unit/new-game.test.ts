import { execFile, execFileSync } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { ESLint } from 'eslint';
import { check } from 'prettier';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createGame, whyRefused } from '../../scripts/new-game.mjs';
import { checkGames } from '../../scripts/scenes.mjs';
import { gamesFrom } from '../../src/logic/list/list';

const run = promisify(execFile);
const STARTER_HOMES = [
  'starter.html',
  'src/games/starter',
  'src/logic/starter',
  'tests/unit/starter',
  'tests/e2e/starter',
];
const CONFIG = ['.gitignore', '.prettierrc', '.prettierignore', 'eslint.config.js', 'package.json'];
const SHARED = ['tsconfig.json', 'tests/e2e/support.ts'];

let root: string;
const everything = () => readdirSync(root, { recursive: true }).map(String).sort();
const read = (path: string) => readFileSync(join(root, path), 'utf8');

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'new-game-')));
  for (const path of [...STARTER_HOMES, ...CONFIG, ...SHARED]) {
    cpSync(path, join(root, path), { recursive: true });
  }
  execFileSync('git', ['init', '--quiet'], { cwd: root });
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('a refused game', () => {
  it.each([
    ['', 'not a slug'],
    ['Block-Drop', 'not a slug'],
    ['2-blocks', 'not a slug'],
    ['block--drop', 'not a slug'],
    ['block-', 'not a slug'],
    ['../block', 'not a slug'],
    ['block\n', 'not a slug'],
    ['starter', 'already used'],
    ['dist', 'git would ignore "dist": src/games/dist/'],
    ['dist-e2e', 'git would ignore'],
    ['test-results', 'git would ignore'],
    ['playwright-report', 'git would ignore'],
  ])('%j writes nothing and says why', async (slug, why) => {
    const before = everything();
    expect((await createGame(root, slug, 'Block Drop')).reason).toContain(why);
    expect(everything()).toEqual(before);
  });

  it.each(STARTER_HOMES.map((home) => home.replace('starter', 'taken')))(
    'is one whose %s exists, whatever is in it',
    async (home) => {
      mkdirSync(join(root, home), { recursive: true });
      const before = everything();
      expect((await createGame(root, 'taken', 'Taken')).reason).toContain(home);
      expect(everything()).toEqual(before);
    },
  );

  it.each(['farm', 'hens', 'index', 'coin-room'])('is %s in this repository', (slug) => {
    expect(whyRefused('.', slug, 'Taken')).toContain('already used');
  });

  it('is one git cannot be asked about', async () => {
    rmSync(join(root, '.git'), { recursive: true });
    const before = everything();
    expect((await createGame(root, 'block-drop', 'Block Drop')).reason).toContain('git cannot say');
    expect(everything()).toEqual(before);
  });

  it('is one without a title', async () => {
    expect((await createGame(root, 'block-drop', ' ')).reason).toContain('title');
  });
});

describe('the command', () => {
  const command = (...args: string[]) =>
    run(process.execPath, [resolve('scripts/new-game.mjs'), ...args], { cwd: root });

  it('prints the paths it wrote', async () => {
    const before = everything();
    const { stdout } = await command('block-drop', 'Block Drop');
    const printed = stdout.trim().split('\n');
    expect(printed).toContain('block-drop.html');
    expect(everything()).toEqual(expect.arrayContaining([...before, ...printed]));
  });

  it('exits with an error when it refuses, also a title without its quotes', async () => {
    const before = everything();
    await expect(command('Block', 'Block Drop')).rejects.toMatchObject({ code: 1 });
    await expect(command('block-drop', 'Block', 'Drop')).rejects.toMatchObject({ code: 1 });
    expect(everything()).toEqual(before);
  });
});

describe('a copy', () => {
  it('has every file of the starter, under its own name only', async () => {
    const originals = everything().filter((path) => path.includes('starter'));
    const { files } = await createGame(root, 'block-drop', 'Block Drop');
    const copies = everything().filter((path) => path.includes('block-drop'));
    expect(copies).toEqual(originals.map((path) => path.replace('starter', 'block-drop')).sort());
    for (const file of files!) expect(read(file)).not.toMatch(/starter/i);
  });

  it('is in the list of games, under its title as it was typed', async () => {
    await createGame(root, 'block-drop', `"Tom's" <b> & &lt;`);
    expect(gamesFrom({ '/block-drop.html': read('block-drop.html') })).toEqual([
      {
        address: 'block-drop.html',
        name: `"Tom's" <b> & &lt;`,
        category: expect.stringMatching(/./),
        sentence: expect.stringMatching(/./),
      },
    ]);
  });

  it('shows a title with special characters as it was typed', async () => {
    await createGame(root, 'block-drop', `"Tom's" <b> & $& &lt; </title>`);
    expect(read('block-drop.html')).toContain(
      `<title>"Tom's" &lt;b&gt; &amp; $&amp; &amp;lt; &lt;/title&gt;</title>`,
    );
  });

  it('compiles, lints, is formatted and matches its diagram, however long its names', async () => {
    symlinkSync(resolve('node_modules'), join(root, 'node_modules'));
    const slug = 'the-very-long-name-of-a-small-game';
    const { files } = await createGame(root, slug, `"Tom's" <b> & ${'very '.repeat(20)}long`);
    const compiled = run(process.execPath, [resolve('node_modules/typescript/bin/tsc')], {
      cwd: root,
    });
    const linted = new ESLint({ cwd: root }).lintFiles(files!.filter((f) => f.endsWith('.ts')));
    const [, results] = await Promise.all([compiled, linted]);
    expect(results.flatMap((result) => result.messages)).toEqual([]);
    expect(checkGames(join(root, 'src/games'))).toEqual([]);
    for (const file of files!.filter((f) => !f.endsWith('.md'))) {
      const options = { singleQuote: true, printWidth: 100, filepath: file };
      expect(await check(read(file), options), file).toBe(true);
    }
  }, 30_000);
});
