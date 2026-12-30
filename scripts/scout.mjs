import { readOptions, scan } from './charts.mjs';

const LIMIT_SECONDS = 20;

async function read(url) {
  const signal = globalThis.AbortSignal.timeout(LIMIT_SECONDS * 1000);
  let status;
  let body;
  try {
    const response = await globalThis.fetch(url, { signal });
    status = response.status;
    body = await response.text();
  } catch (error) {
    const late = error.name === 'TimeoutError';
    throw new Error(late ? `no answer in ${LIMIT_SECONDS} seconds` : 'not reached', {
      cause: error,
    });
  }
  if (status !== 200) throw new Error(`HTTP ${status}`);
  try {
    return JSON.parse(body);
  } catch (error) {
    throw new Error('not JSON', { cause: error });
  }
}

let options;
try {
  options = readOptions(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exit(2);
}

const { games, failed, measured } = await scan(options, Date.now(), read);
console.log(JSON.stringify({ games, failed }, null, 2));
if (!measured) process.exitCode = 1;
