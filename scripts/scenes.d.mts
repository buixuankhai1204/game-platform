export function fromCode(sources: string[], main: string): Set<string>;
export function fromDiagram(markdown: string): Set<string>;
export function compare(code: Set<string>, diagram: Set<string>): string[];
export function checkScenes(sceneDir: string, mainFile: string, diagramFile: string): string[];
export function checkGames(gamesDir: string): string[];
