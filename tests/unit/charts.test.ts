import { expect, it } from 'vitest';
import { readOptions, scan, type ScanOptions } from '../../scripts/charts.mjs';
import saved from './fixtures/charts.json';

const today = Date.parse('2026-12-30T03:00:00Z');
const options: ScanOptions = { countries: ['us', 'gb'], days: 180, limit: 40, known: [] };
const charts: Record<string, unknown> = saved.charts;
const lookups: Record<string, { results: { trackId: number }[] }> = saved.lookups;

function store(broken: string[] = []) {
  return async (url: string) => {
    const chart = url.match(/com\/(\w+)\/rss\/topfreeapplications\/limit=100\/genre=(\d+)\/json$/);
    const lookup = url.match(/com\/lookup\?id=([\d,]+)&country=(\w+)$/);
    const key = chart ? `${chart[1]} ${chart[2]}` : `lookup ${lookup?.[2]}`;
    if (broken.includes(key)) throw new Error('HTTP 500');
    if (chart) return charts[key];
    const ids = lookup?.[1]?.split(',') ?? [];
    const results = lookups[lookup?.[2] ?? '']?.results ?? [];
    return { results: results.filter(({ trackId }) => ids.includes(String(trackId))) };
  };
}

async function names(changes: Partial<ScanOptions> = {}) {
  const { games } = await scan({ ...options, ...changes }, today, store());
  return games.map(({ name }) => name);
}

it('orders new casual games by countries, then ratings per day, unrated last', async () => {
  expect(await names()).toEqual(['Moss Parade', 'Kettle Tower', 'Paper Comet', 'Lantern Nap']);
});

it('ranks a game with very few ratings above an unrated one at a better place', async () => {
  const app = { releaseDate: '2026-09-21T08:00:00Z', genreIds: ['7003'] };
  const { games } = await scan({ ...options, countries: ['us'] }, today, async (url) =>
    url.includes('/rss/')
      ? { feed: { entry: ['1', '2'].map((id) => ({ id: { attributes: { 'im:id': id } } })) } }
      : {
          results: [
            { ...app, trackId: 1 },
            { ...app, trackId: 2, userRatingCount: 4 },
          ],
        },
  );
  expect(games.map(({ id, ratingsPerDay }) => [id, ratingsPerDay])).toEqual([
    ['2', 0],
    ['1', 0],
  ]);
});

it('makes one entry of a game in several charts and adds up its ratings by country', async () => {
  const { games, failed } = await scan(options, today, store());
  expect(failed).toEqual([]);
  expect(games[1]).toEqual({
    id: '1002',
    name: 'Kettle Tower',
    url: 'https://apps.apple.com/us/app/id1002',
    released: '2026-11-30',
    ageDays: 30,
    countries: ['us', 'gb'],
    bestRank: 1,
    ratingsPerDay: 40,
    genreIds: ['6014', '7012'],
    summary: 'An invented game.',
  });
});

it('keeps a game on the last day of the age limit and drops it a day later', async () => {
  expect(await names({ days: 10 })).toContain('Moss Parade');
  expect(await names({ days: 9 })).toEqual(['Lantern Nap']);
});

it('leaves out known games before it applies the limit', async () => {
  const { games } = await scan({ ...options, known: ['1001'], limit: 2 }, today, store());
  expect(games.map(({ id }) => id)).toEqual(['1002', '1003']);
});

it('counts a game released today as one day old when it divides', async () => {
  const { games } = await scan(options, Date.parse('2026-12-20T01:00:00Z'), store());
  expect(games.find(({ id }) => id === '1001')).toMatchObject({ ageDays: 0, ratingsPerDay: 500 });
  expect(games.map(({ id }) => id)).not.toContain('1004');
});

it('names a chart or a lookup that failed and goes on with the rest', async () => {
  const chart = await scan(options, today, store(['us 7003']));
  expect(chart.failed).toEqual(['chart us 7003: HTTP 500']);
  expect(chart.games.map(({ id }) => id)).toEqual(['1001', '1002']);

  const lookup = await scan(options, today, store(['lookup gb']));
  expect(lookup.failed).toEqual(['lookup gb: HTTP 500']);
  expect(lookup.games).toHaveLength(4);
  expect(lookup.measured).toBe(true);
});

it('names a chart whose answer holds no games', async () => {
  const { failed } = await scan(options, today, async () => ({ feed: {} }));
  expect(failed).toHaveLength(4);
});

it('names a lookup that knows none of the games in the chart', async () => {
  const { failed, measured } = await scan(options, today, async (url) =>
    url.includes('/rss/') ? charts['us 7003'] : { results: [] },
  );
  expect(failed.map((reason) => reason.split(':')[0])).toEqual(['lookup us', 'lookup gb']);
  expect(measured).toBe(false);
});

it('says nothing was measured when every chart or every lookup fails', async () => {
  const noCharts = await scan(options, today, store(['us 6014', 'us 7003', 'gb 6014', 'gb 7003']));
  expect(noCharts).toMatchObject({ games: [], measured: false });
  expect(noCharts.failed).toHaveLength(4);
  const noLookups = await scan(options, today, store(['lookup us', 'lookup gb']));
  expect(noLookups).toMatchObject({ games: [], measured: false });
});

it('asks for at most 200 games in one lookup', async () => {
  const entry = (id: number) => ({ id: { attributes: { 'im:id': String(id) } } });
  const asked: string[] = [];
  await scan({ ...options, countries: ['us'] }, today, async (url) => {
    asked.push(url);
    const first = url.includes('7003') ? 1000 : 2000;
    return url.includes('/rss/')
      ? { feed: { entry: Array.from({ length: 101 }, (_, i) => entry(first + i)) } }
      : { results: [] };
  });
  const sizes = asked.slice(2).map((url) => url.match(/id=([\d,]+)/)?.[1]?.split(',').length);
  expect(sizes).toEqual([200, 2]);
});

it('reads its options and refuses what cannot go into an address', () => {
  expect(readOptions(['--countries', 'us,us,vn', '--known', '12,34', '--days', '30'])).toEqual({
    countries: ['us', 'vn'],
    days: 30,
    limit: 40,
    known: ['12', '34'],
  });
  expect(readOptions(['--known', '']).known).toEqual([]);
  expect(() => readOptions(['--countries', '../x'])).toThrow('--countries');
  expect(() => readOptions(['--countries', ''])).toThrow('--countries');
  expect(() => readOptions(['--days', '0'])).toThrow('--days');
});
