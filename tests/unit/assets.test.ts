import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkCredits, checkMap } from '../../scripts/assets.mjs';

const room = () => JSON.parse(readFileSync('public/assets/maps/room.json', 'utf8'));
const problemsAfter = (change: (map: ReturnType<typeof room>) => void) => {
  const map = room();
  change(map);
  return checkMap('room', map, () => true).join('\n');
};

describe('checkCredits', () => {
  it('rejects an unlisted file and a non-commercial license', () => {
    const credit = { path: 'a.ogg', author: 'x', source: 'https://freesound.org/s/1/' };
    const problems = checkCredits(['a.ogg', 'b.ogg'], [{ ...credit, license: 'CC-BY-NC-4.0' }]);
    expect(problems.join('\n')).toMatch(/b\.ogg: not listed[\s\S]*CC-BY-NC-4\.0/);
  });
});

describe('checkMap', () => {
  it('accepts the shipped room, and tiles flipped in Tiled', () => {
    expect(problemsAfter(() => {})).toBe('');
    expect(problemsAfter((m) => (m.layers[0].data[0] = 0x80000001))).toBe('');
  });

  it('rejects what Phaser cannot load', () => {
    expect(problemsAfter((m) => (m.tilesets[0].source = 'basic.tsx'))).toContain('external');
    expect(problemsAfter((m) => (m.layers[1].compression = 'zlib'))).toContain('compressed');
    expect(problemsAfter((m) => m.layers[0].data.pop())).toContain('239 tiles, not 240');
    expect(problemsAfter((m) => (m.layers[0].data[5] = 99))).toContain('no tileset: 99');
  });

  it('rejects a required layer inside a group, which Phaser renames to "group/walls"', () => {
    const group = (m: ReturnType<typeof room>) => {
      m.layers[1] = { type: 'group', name: 'group', layers: [m.layers[1]] };
    };
    expect(problemsAfter(group)).toContain('no tile layer "walls"');
  });

  it('rejects a room that cannot be won', () => {
    const wallOff = (m: ReturnType<typeof room>) => {
      for (let y = 0; y < m.height; y++) m.layers[1].data[y * m.width + 10] = 2;
    };
    expect(problemsAfter(wallOff)).toContain('cannot be reached');
    expect(problemsAfter((m) => (m.layers[2].objects = []))).toContain('"spawn"');
  });
});
