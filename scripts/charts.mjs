import { parseArgs } from 'node:util';

const STORE = 'https://itunes.apple.com';
const CHART_GENRES = ['6014', '7003'];
const CASUAL_GENRES = ['7003', '7012'];
const IDS_PER_LOOKUP = 200;
const SUMMARY_LENGTH = 400;
const DAY_MS = 24 * 60 * 60 * 1000;

function listOf(name, value, pattern) {
  const items = value.split(',').filter(Boolean);
  const wrong = items.find((item) => !pattern.test(item));
  if (wrong !== undefined) throw new Error(`--${name}: "${wrong}" cannot be used`);
  return [...new Set(items)];
}

function wholeNumber(name, value) {
  if (!/^[1-9]\d*$/.test(value))
    throw new Error(`--${name}: "${value}" is not a whole number above 0`);
  return Number(value);
}

export function readOptions(args) {
  const { values } = parseArgs({
    args,
    options: {
      countries: { type: 'string', default: 'us,gb,br,jp,vn' },
      days: { type: 'string', default: '180' },
      limit: { type: 'string', default: '40' },
      known: { type: 'string', default: '' },
    },
  });
  const countries = listOf('countries', values.countries, /^[a-z]{2}$/);
  if (countries.length === 0) throw new Error('--countries: name at least one');
  return {
    countries,
    days: wholeNumber('days', values.days),
    limit: wholeNumber('limit', values.limit),
    known: listOf('known', values.known, /^\d+$/),
  };
}

function chartIds(data) {
  const ids = [data?.feed?.entry ?? []].flat().map((entry) => entry?.id?.attributes?.['im:id']);
  if (!ids.some(Boolean)) throw new Error('no games in the answer');
  return ids;
}

function lookupResults(data) {
  if (!data?.results?.length) throw new Error('no games in the answer');
  return data.results;
}

async function readCountry(country, read) {
  const failed = [];
  const attempt = async (name, url, parse) => {
    try {
      return parse(await read(url));
    } catch (error) {
      failed.push(`${name}: ${error.message}`);
      return [];
    }
  };

  const charts = await Promise.all(
    CHART_GENRES.map((genre) =>
      attempt(
        `chart ${country} ${genre}`,
        `${STORE}/${country}/rss/topfreeapplications/limit=100/genre=${genre}/json`,
        chartIds,
      ),
    ),
  );
  const ranks = new Map();
  for (const ids of charts) {
    ids.forEach((id, index) => {
      if (id) ranks.set(id, Math.min(ranks.get(id) ?? Infinity, index + 1));
    });
  }

  const ids = [...ranks.keys()];
  const batches = [];
  for (let start = 0; start < ids.length; start += IDS_PER_LOOKUP) {
    batches.push(ids.slice(start, start + IDS_PER_LOOKUP));
  }
  const apps = await Promise.all(
    batches.map((batch) =>
      attempt(
        `lookup ${country}`,
        `${STORE}/lookup?id=${batch.join(',')}&country=${country}`,
        lookupResults,
      ),
    ),
  );
  return { country, ranks, apps: apps.flat(), failed };
}

function daysBetween(released, today) {
  return Math.floor(today / DAY_MS) - Math.floor(released / DAY_MS);
}

function measure(id, readings, today) {
  const listed = readings.filter(({ ranks }) => ranks.has(id));
  const apps = listed.flatMap((reading) =>
    reading.apps.filter((app) => String(app.trackId) === id),
  );
  const [app] = apps;
  if (!app) return undefined;
  const released = Math.min(...apps.map(({ releaseDate }) => Date.parse(releaseDate)));
  if (Number.isNaN(released)) return undefined;
  const ageDays = daysBetween(released, today);
  const ratings = apps.reduce((sum, { userRatingCount }) => sum + (userRatingCount ?? 0), 0);
  return {
    id,
    name: app.trackName,
    url: app.trackViewUrl,
    released: new Date(released).toISOString().slice(0, 10),
    ageDays,
    countries: listed.map(({ country }) => country),
    bestRank: Math.min(...listed.map(({ ranks }) => ranks.get(id))),
    ratingsPerDay: ratings / Math.max(1, ageDays),
    genreIds: app.genreIds ?? [],
    summary: [...(app.description ?? '')].slice(0, SUMMARY_LENGTH).join(''),
  };
}

function byGrowth(a, b) {
  return (
    b.countries.length - a.countries.length ||
    b.ratingsPerDay - a.ratingsPerDay ||
    a.bestRank - b.bestRank
  );
}

export async function scan({ countries, days, limit, known }, today, read) {
  const readings = await Promise.all(countries.map((country) => readCountry(country, read)));
  const ids = new Set(readings.flatMap(({ ranks }) => [...ranks.keys()]));
  const games = [...ids]
    .filter((id) => !known.includes(id))
    .map((id) => measure(id, readings, today))
    .filter((game) => game && game.ageDays >= 0 && game.ageDays <= days)
    .filter(({ genreIds }) => genreIds.some((genre) => CASUAL_GENRES.includes(genre)))
    .sort(byGrowth)
    .slice(0, limit)
    .map((game) => ({ ...game, ratingsPerDay: Math.round(game.ratingsPerDay * 10) / 10 }));
  return {
    games,
    failed: readings.flatMap(({ failed }) => failed),
    measured: readings.some(({ apps }) => apps.length > 0),
  };
}
