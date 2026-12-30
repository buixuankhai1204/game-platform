import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

async function refused(code: string, filePath: string) {
  const [result] = await new ESLint().lintText(code, { filePath });
  return result!.messages.some((m) => m.ruleId === 'no-restricted-imports');
}

describe('the lint of the logic folder', () => {
  it.each([
    'three',
    'three/addons/loaders/RGBELoader.js',
    '../../farm/view',
    'phaser',
    '../../scenes/GameScene',
    '../../games/example/main',
    '../../games/example/sound/tones',
  ])('refuses an import of %s', async (from) => {
    const code = `export * from '${from}';\n`;
    expect(await refused(code, 'src/logic/hens/example.ts')).toBe(true);
  });

  it('lets the farm import Three.js', async () => {
    expect(await refused("export * from 'three';\n", 'src/farm/example.ts')).toBe(false);
  });
});
