import { describe, expect, it } from 'vitest';
import { checkCredits, checkMap } from '../../scripts/assets.mjs';

describe('checkCredits', () => {
  it('rejects an unlisted file and a non-commercial license', () => {
    const problems = checkCredits(
      ['a.ogg', 'b.ogg'],
      [
        {
          path: 'a.ogg',
          author: 'x',
          license: 'CC-BY-NC-4.0',
          source: 'https://freesound.org/s/1/',
        },
      ],
    );
    expect(problems).toHaveLength(2);
  });
});

describe('checkMap', () => {
  it('rejects what Phaser cannot load: external tilesets and compressed layers', () => {
    const map = {
      tilesets: [{ source: 'basic.tsx' }],
      layers: [{ type: 'group', layers: [{ name: 'walls', compression: 'zlib' }] }],
    };
    expect(checkMap('room.json', map, () => true)).toHaveLength(2);
  });
});
