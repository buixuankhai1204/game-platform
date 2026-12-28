import { checkScenes } from './scenes.mjs';

const problems = checkScenes('src/scenes', 'src/main.ts', 'docs/scenes.md');
for (const problem of problems) console.error(`docs/scenes.md: ${problem}`);
if (problems.length > 0) process.exit(1);
console.log('scenes: the diagram matches the code');
