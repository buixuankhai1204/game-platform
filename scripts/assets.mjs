import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

const LICENSES = ['CC0-1.0', 'CC-BY-3.0', 'CC-BY-4.0', 'original'];

export function checkCredits(files, entries) {
  const problems = [];
  const listed = new Set(entries.map((e) => e.path));
  for (const file of files) {
    if (!listed.has(file)) problems.push(`${file}: not listed in credits.json`);
  }
  for (const e of entries) {
    if (!files.includes(e.path)) problems.push(`${e.path}: listed in credits.json but missing`);
    if (!LICENSES.includes(e.license)) {
      problems.push(`${e.path}: license "${e.license}" is not one of ${LICENSES.join(', ')}`);
    }
    if (!e.author) problems.push(`${e.path}: no author`);
    if (e.license !== 'original' && !/^https:\/\//.test(e.source ?? '')) {
      problems.push(`${e.path}: no https source URL`);
    }
  }
  return problems;
}

function flatten(layers) {
  return layers.flatMap((l) => (l.type === 'group' ? flatten(l.layers ?? []) : [l]));
}

export function checkMap(name, map, imageExists) {
  const problems = [];
  for (const set of map.tilesets ?? []) {
    if (set.source) {
      problems.push(`${name}: external tileset "${set.source}" (Phaser needs it embedded)`);
    } else if (set.image && !imageExists(set.image)) {
      problems.push(`${name}: tileset image "${set.image}" does not exist`);
    }
  }
  for (const layer of flatten(map.layers ?? [])) {
    if (layer.compression) {
      problems.push(`${name}: layer "${layer.name}" is compressed (Phaser skips it)`);
    }
  }
  return problems;
}

export function checkAssets(root) {
  const files = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile() && !d.name.startsWith('.'))
    .map((d) => relative(root, join(d.parentPath, d.name)).split(sep).join('/'))
    .filter((f) => f !== 'credits.json');
  const entries = JSON.parse(readFileSync(join(root, 'credits.json'), 'utf8'));
  const problems = checkCredits(files, entries);
  for (const file of files.filter((f) => f.startsWith('maps/') && /\.(json|tmj)$/.test(f))) {
    const map = JSON.parse(readFileSync(join(root, file), 'utf8'));
    const imageExists = (image) => existsSync(join(root, dirname(file), image));
    problems.push(...checkMap(file, map, imageExists));
  }
  return problems;
}
