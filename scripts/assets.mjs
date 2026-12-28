import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

const LICENSES = ['CC0-1.0', 'CC-BY-3.0', 'CC-BY-4.0', 'original'];
const GID = 0x0fffffff;
const REQUIRED_LAYERS = ['floor', 'walls'];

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

function flatten(layers, group = '') {
  return layers.flatMap((l) => {
    const name = group + l.name;
    return l.type === 'group' ? flatten(l.layers ?? [], `${name}/`) : [{ ...l, name }];
  });
}

function checkTilesets(map, imageExists) {
  return (map.tilesets ?? []).flatMap((set) => {
    if (set.source) return [`external tileset "${set.source}" (Phaser needs it embedded)`];
    if (set.image && !imageExists(set.image)) {
      return [`tileset image "${set.image}" does not exist`];
    }
    return [];
  });
}

function checkTiles(map, layer) {
  if (layer.compression) return [`layer "${layer.name}" is compressed (Phaser skips it)`];
  if (!Array.isArray(layer.data)) {
    return [`layer "${layer.name}" is not a plain tile array (save it as CSV, not infinite)`];
  }
  const problems = [];
  if (layer.data.length !== map.width * map.height) {
    problems.push(
      `layer "${layer.name}" has ${layer.data.length} tiles, not ${map.width * map.height}`,
    );
  }
  const known = (gid) =>
    map.tilesets.some((s) => gid >= s.firstgid && gid < s.firstgid + s.tilecount);
  const unknown = new Set(layer.data.map((raw) => raw & GID).filter((gid) => gid && !known(gid)));
  if (unknown.size > 0) {
    problems.push(`layer "${layer.name}" uses tiles in no tileset: ${[...unknown].join(', ')}`);
  }
  return problems;
}

function checkReachable(map, walls, objects) {
  const at = (o) => Math.floor(o.y / map.tileheight) * map.width + Math.floor(o.x / map.tilewidth);
  const spawns = objects.filter((o) => o.name === 'spawn');
  const coins = objects.filter((o) => o.name === 'coin');
  if (spawns.length !== 1) return [`has ${spawns.length} "spawn" objects, needs exactly 1`];
  if (coins.length === 0) return ['has no "coin" object, so it cannot be won'];

  const start = at(spawns[0]);
  if (walls[start]) return ['spawn is inside a wall'];
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length > 0) {
    const cell = queue.pop();
    const column = cell % map.width;
    const next = [cell - map.width, cell + map.width];
    if (column > 0) next.push(cell - 1);
    if (column < map.width - 1) next.push(cell + 1);
    for (const n of next) {
      if (n >= 0 && n < walls.length && !walls[n] && !seen.has(n)) {
        seen.add(n);
        queue.push(n);
      }
    }
  }
  return coins
    .filter((c) => !seen.has(at(c)))
    .map((c) => `coin ${c.id} at ${c.x},${c.y} cannot be reached from spawn`);
}

export function checkMap(name, map, imageExists) {
  const layers = flatten(map.layers ?? []);
  const problems = checkTilesets(map, imageExists);
  if (map.orientation !== 'orthogonal') problems.push(`is ${map.orientation}, not orthogonal`);
  for (const required of REQUIRED_LAYERS) {
    if (!layers.some((l) => l.name === required && l.type === 'tilelayer')) {
      problems.push(`has no tile layer "${required}"`);
    }
  }
  for (const layer of layers.filter((l) => l.type === 'tilelayer')) {
    problems.push(...checkTiles(map, layer));
  }
  if (problems.length === 0) {
    const walls = layers.find((l) => l.name === 'walls').data;
    const objects = layers.find((l) => l.name === 'objects')?.objects ?? [];
    problems.push(...checkReachable(map, walls, objects));
  }
  return problems.map((p) => `${name}: ${p}`);
}

export function checkAssets(root) {
  const files = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile() && !d.name.startsWith('.'))
    .map((d) => relative(root, join(d.parentPath, d.name)).split(sep).join('/'))
    .filter((f) => f !== 'credits.json');
  const entries = JSON.parse(readFileSync(join(root, 'credits.json'), 'utf8'));
  const problems = checkCredits(files, entries);
  for (const file of files.filter((f) => f.startsWith('maps/'))) {
    const map = JSON.parse(readFileSync(join(root, file), 'utf8'));
    const imageExists = (image) => existsSync(join(root, dirname(file), image));
    problems.push(...checkMap(file, map, imageExists));
  }
  return problems;
}
