import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { format, getFileInfo, resolveConfig } from 'prettier';

const STARTER = 'starter';
const SLUG = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const USAGE = 'usage: node scripts/new-game.mjs <slug> "<title>"';
const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };

const homesOf = (slug) => [
  `${slug}.html`,
  `src/games/${slug}`,
  `src/logic/${slug}`,
  `tests/unit/${slug}`,
  `tests/e2e/${slug}`,
];

export function whyRefused(root, slug, title) {
  if (!SLUG.test(slug)) {
    return `"${slug}" is not a slug: use lower-case words joined by hyphens, starting with a letter`;
  }
  if (title.trim() === '') return 'the title is empty';
  const taken = homesOf(slug).filter((path) => existsSync(join(root, path)));
  if (taken.length > 0) return `"${slug}" is already used: ${taken.join(', ')}`;
  return whyGitRefuses(root, slug);
}

function whyGitRefuses(root, slug) {
  const folders = homesOf(slug).filter((home) => !home.endsWith('.html'));
  const { status, stdout, stderr, error } = spawnSync(
    'git',
    ['check-ignore', ...folders.map((folder) => `${folder}/`)],
    { cwd: root, encoding: 'utf8' },
  );
  if (status === 1) return null;
  if (status === 0) return `git would ignore "${slug}": ${stdout.trim().split('\n').join(', ')}`;
  return `git cannot say whether it would ignore "${slug}": ${(error?.message ?? stderr).trim()}`;
}

export async function createGame(root, slug, title) {
  const reason = whyRefused(root, slug, title);
  if (reason) return { reason };
  const copies = await Promise.all(
    homesOf(STARTER)
      .flatMap((home) => filesIn(root, home))
      .map((path) => copyOf(root, path, slug, title)),
  );
  for (const { path, content } of copies) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content, { flag: 'wx' });
  }
  return { files: copies.map(({ path }) => path) };
}

function filesIn(root, home) {
  if (statSync(join(root, home)).isFile()) return [home];
  return readdirSync(join(root, home), { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('.'))
    .flatMap((entry) => filesIn(root, `${home}/${entry.name}`));
}

async function copyOf(root, source, slug, title) {
  const rename = (text) => text.replace(/\bstarter\b/g, slug);
  const path = rename(source);
  const renamed = rename(readFileSync(join(root, source), 'utf8'));
  const content = source.endsWith('.html') ? withTitle(renamed, title) : renamed;
  return { path, content: await formatted(root, path, content) };
}

function withTitle(page, title) {
  const escaped = title.trim().replace(/[&<>]/g, (character) => ENTITIES[character]);
  return page.replace(/<title>[^<]*<\/title>/, () => `<title>${escaped}</title>`);
}

async function formatted(root, path, content) {
  const filepath = join(root, path);
  const { ignored } = await getFileInfo(filepath, { ignorePath: join(root, '.prettierignore') });
  return ignored ? content : format(content, { ...(await resolveConfig(filepath)), filepath });
}

if (process.argv[1] && import.meta.filename === realpathSync(process.argv[1])) {
  const [slug, title, ...extra] = process.argv.slice(2);
  const usable = slug !== undefined && title !== undefined && extra.length === 0;
  const result = usable ? await createGame(process.cwd(), slug, title) : { reason: USAGE };
  if (result.reason) {
    console.error(result.reason);
    process.exitCode = 1;
  } else {
    console.log(result.files.join('\n'));
  }
}
