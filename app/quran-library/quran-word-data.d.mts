export type QuranWordDetail={position:number;char_type_name:string;text_uthmani:string;translation?:{text?:string};transliteration?:{text?:string};audio_url?:string};
export function normalizeQuranWord(text:string):string;
export function splitQuranWords(text:string):{text:string;index:number|null}[];
export function alignQuranWords(text:string,rows:unknown):QuranWordDetail[]|null;
export function quranWordAudioUrl(value:unknown):string|null;
