export type StoriesHomeCommand={kind:"return"}|{kind:"show"|"present";name:string};
export function parseStoriesHomeCharacter(raw:unknown):StoriesHomeCommand|null;
