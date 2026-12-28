import { expect, it } from 'vitest';
import { compare, fromCode, fromDiagram } from '../../scripts/scenes.mjs';

const menu = `class MenuScene extends Scene { constructor() { super('Menu'); }
  go() { this.scene.start('Level', { n: 1 }); } }`;
const level = `class LevelScene extends Scene { constructor() { super('Level'); }
  again() { this.scene.restart(); } }`;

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
