export function isPortraitCharacterId(value:unknown):value is string;
export function isPortraitVersion(value:unknown):value is string;
export function parsePortraitSave(value:unknown):{character:string;expectedVersion:string|null;mime:"png"|"jpeg"|"webp";base64:string}|null;
export function readPortraitVersions(value:unknown):Record<string,string>;
