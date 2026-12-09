/** Restrict in-app playback to approved DeepWatch records, served through
 * their original provider. Search hits and assistant text confer no rights. */
export function approvedPlayback(item:{source:string;videoId:string;url:string}){
 return item.source==="Approved DeepWatch"&&/^[A-Za-z0-9_-]{11}$/.test(item.videoId)&&
  item.url==="https://www.youtube.com/watch?v="+item.videoId;
}
