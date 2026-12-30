import { expect, it } from 'vitest';
import { build, type Rolldown } from 'vite';

it('ships the licence texts of three.js and Phaser with the build', async () => {
  const built = (await build({
    logLevel: 'error',
    build: { write: false },
  })) as Rolldown.RolldownOutput;
  const file = built.output.find(({ fileName }) => fileName === 'licenses.md');
  const text = file?.type === 'asset' ? String(file.source) : '';
  for (const [name, owner] of [
    ['three', 'three.js authors'],
    ['phaser', 'Phaser Studio'],
  ]) {
    const part = text.split(/^## /m).find((library) => library.toLowerCase().startsWith(name!));
    expect(part, name).toMatch(new RegExp(`Copyright.*${owner}`, 'i'));
    expect(part, name).toContain('Permission is hereby granted, free of charge');
  }
});
