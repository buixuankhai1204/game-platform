import { checkGames, checkScenes } from './scenes.mjs';

const coinRoom = checkScenes('src/scenes', 'src/main.ts', 'docs/scenes.md');
const problems = [
  ...coinRoom.map((problem) => `docs/scenes.md: ${problem}`),
  ...checkGames('src/games'),
];
for (const problem of problems) console.error(problem);
if (problems.length > 0) process.exit(1);
console.log('scenes: every diagram matches its code');
