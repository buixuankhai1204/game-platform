import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkGames, compare, fromCode, fromDiagram } from '../../scripts/scenes.mjs';

const menu = `class MenuScene extends Scene { constructor() { super('Menu'); }
  go() { this.scene.start('Level', { n: 1 }); } }`;
const level = `class LevelScene extends Scene { constructor() { super('Level'); }
  again() { this.scene.restart(); } }`;

it('refuses a scene key it cannot read, rather than missing the arrow', () => {
  const code = fromCode([menu.replace("'Level'", 'NEXT')], 'scene: [MenuScene]');
  expect(compare(code, new Set(['[*] --> Menu']))).toHaveLength(1);
});

it('reports a scene change that is missing from the diagram, and one that no longer exists', () => {
  const code = fromCode([menu, level], 'scene: [MenuScene, LevelScene]');
  const drawn = fromDiagram(
    '```mermaid\nstateDiagram-v2\n  [*] --> Menu\n  Menu --> Level: play\n  Level --> Menu\n```',
  );
  expect(compare(code, drawn)).toEqual([
    'in the code, not drawn: Level --> Level',
    'drawn, not in the code: Level --> Menu',
  ]);
});

describe('the games folder', () => {
  let games: string;

  beforeEach(() => {
    games = mkdtempSync(join(tmpdir(), 'games-'));
  });

  afterEach(() => rmSync(games, { recursive: true }));

  function writeGame(slug: string, arrows: string) {
    const files = {
      'scenes/MenuScene.ts': menu,
      'scenes/LevelScene.ts': level,
      'main.ts': 'scene: [MenuScene, LevelScene]',
      'scenes.md': `\`\`\`mermaid\nstateDiagram-v2\n${arrows}\n\`\`\``,
    };
    for (const [name, text] of Object.entries(files)) {
      const path = join(games, slug, name);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, text);
    }
  }

  const drawn = '[*] --> Menu\nMenu --> Level\nLevel --> Level';

  it('may be absent', () => {
    expect(checkGames(join(games, 'none'))).toEqual([]);
  });

  it('is compared game by game, and the message names the game that is wrong', () => {
    writeGame('right', drawn);
    writeGame('wrong', drawn.replace('Menu --> Level\n', ''));
    expect(checkGames(games)).toEqual([
      `${games}/wrong/scenes.md: in the code, not drawn: Menu --> Level`,
    ]);
  });

  it.each(['scenes.md', 'main.ts', 'scenes'])('names a missing %s as the file to write', (name) => {
    writeGame('unfinished', drawn);
    rmSync(join(games, 'unfinished', name), { recursive: true });
    expect(checkGames(games)).toEqual([`${games}/unfinished/${name}: missing, write it`]);
  });
});
