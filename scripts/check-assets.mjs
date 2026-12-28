import { checkAssets } from './assets.mjs';

const problems = checkAssets('public/assets');
for (const problem of problems) console.error(problem);
if (problems.length > 0) process.exit(1);
console.log('assets: every file is credited and every map can be loaded and won');
