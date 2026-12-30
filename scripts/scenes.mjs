import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export function fromCode(sources, main) {
  const flows = new Set();
  const keys = new Map();
  for (const source of sources) {
    const key = source.match(/super\(\s*['"](\w+)['"]/)?.[1];
    const name = source.match(/class (\w+) extends/)?.[1];
    if (!key || !name) continue;
    keys.set(name, key);
    for (const m of source.matchAll(/\.scene\s*\.(?:start|launch|switch|run)\(\s*['"](\w+)['"]/g)) {
      flows.add(`${key} --> ${m[1]}`);
    }
    for (const m of source.matchAll(/\.scene\s*\.(start|launch|switch|run)\(\s*(?!['"\s])/g)) {
      flows.add(`${key} --> ? (scene.${m[1]} needs a literal scene key)`);
    }
    if (/\.scene\s*\.restart\(/.test(source)) flows.add(`${key} --> ${key}`);
  }
  const first = main.match(/scene:\s*\[\s*(\w+)/)?.[1];
  if (first) flows.add(`[*] --> ${keys.get(first) ?? first}`);
  return flows;
}

export function fromDiagram(markdown) {
  const block = markdown.match(/```mermaid\s+stateDiagram-v2([\s\S]*?)```/)?.[1] ?? '';
  const arrows = block.matchAll(/^\s*(\[\*\]|\w+)\s*-->\s*(\w+)/gm);
  return new Set([...arrows].map((m) => `${m[1]} --> ${m[2]}`));
}

export function compare(code, diagram) {
  return [
    ...[...code].filter((f) => !diagram.has(f)).map((f) => `in the code, not drawn: ${f}`),
    ...[...diagram].filter((f) => !code.has(f)).map((f) => `drawn, not in the code: ${f}`),
  ];
}

export function checkScenes(sceneDir, mainFile, diagramFile) {
  const sources = readdirSync(sceneDir, { recursive: true })
    .filter((f) => f.endsWith('.ts'))
    .map((f) => readFileSync(join(sceneDir, f), 'utf8'));
  const code = fromCode(sources, readFileSync(mainFile, 'utf8'));
  return compare(code, fromDiagram(readFileSync(diagramFile, 'utf8')));
}

export function checkGames(gamesDir) {
  if (!existsSync(gamesDir)) return [];
  return readdirSync(gamesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap(({ name }) => checkGame(`${gamesDir}/${name}`));
}

function checkGame(gameDir) {
  const [scenes, main, diagram] = ['scenes', 'main.ts', 'scenes.md'].map((f) => `${gameDir}/${f}`);
  const missing = [scenes, main, diagram].filter((path) => !existsSync(path));
  if (missing.length > 0) return missing.map((path) => `${path}: missing, write it`);
  return checkScenes(scenes, main, diagram).map((problem) => `${diagram}: ${problem}`);
}
