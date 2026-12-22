export const VISUALIZER_KEY="1muslim:hudhud:visualizer-style";
export const VISUALIZER_CHANGE="1muslim:hudhud:visualizer-change";
export const VISUALIZERS=[
 {name:"Aurora",colors:["#28c9eb","#5068ed","#834ce5","#c771e7"]},
 {name:"Solar",colors:["#f6ca53","#f5e59a","#3da8ff","#245ff0"]},
 {name:"Jade",colors:["#47e1b3","#1eab87","#7de0ec","#9b79eb"]},
] as const;
export function visualizerIndex(value:unknown){
 const index=Number(value);
 return Number.isInteger(index)&&index>=0&&index<VISUALIZERS.length?index:0;
}
export function readVisualizer(){
 try{return visualizerIndex(window.localStorage.getItem(VISUALIZER_KEY))}catch{return 0}
}
export function saveVisualizer(index:number){
 const style=visualizerIndex(index);
 try{window.localStorage.setItem(VISUALIZER_KEY,String(style))}catch{}
 window.dispatchEvent(new CustomEvent(VISUALIZER_CHANGE,{detail:style}));
}
export function visualizerTransform(style:number,strand:number){
 if(style===1)return "translate(0 "+(60+(strand-3.5)*3.6)+") scale(1 .58) translate(0 -60)";
 if(style===2)return "translate(0 "+(60+(strand%2?3:-3))+") scale(1 1.25) translate(0 -60)";
 return undefined;
}
