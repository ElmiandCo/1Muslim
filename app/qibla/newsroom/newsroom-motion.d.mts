export const newsTopics:readonly ["All topics","World","Technology","Health","Islam","Business","Science","Culture"];
export function matchesNewsTopic(story:{title:string;description:string},topic:typeof newsTopics[number]):boolean;
export function nextStoryIndex(index:number,step:number,count:number):number;
