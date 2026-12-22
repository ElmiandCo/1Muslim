"use client";
import {useRef,useState,type PointerEvent} from "react";

// Educational stock imagery only; no child is represented as a member, recipient or endorser.
const photos=[
 {src:"https://images.pexels.com/photos/8164736/pexels-photo-8164736.jpeg?auto=compress&dpr=1&h=750&w=1260",alt:"A child reading the Quran from a book stand",credit:"Alena Darmel",source:"https://www.pexels.com/photo/reading-the-koran-on-the-stand-8164736/",position:"center 43%"},
 {src:"https://images.pexels.com/photos/9127846/pexels-photo-9127846.jpeg?auto=compress&dpr=1&h=750&w=1260",alt:"A child seated on a carpet reading the Quran",credit:"Timur Weber",source:"https://www.pexels.com/photo/boy-reading-koran-on-a-carpet-9127846/",position:"center 44%"},
 {src:"https://images.pexels.com/photos/37350650/pexels-photo-37350650/free-photo-of-young-boy-reading-quran-in-a-classroom.jpeg?auto=compress&dpr=1&h=750&w=1260",alt:"A child studying the Quran at a classroom desk",credit:"Al Hoque",source:"https://www.pexels.com/photo/young-boy-reading-quran-in-a-classroom-37350650/",position:"center 45%"},
];
export default function SponsorLearningCarousel(){
 const [index,setIndex]=useState(0);
 const start=useRef<{id:number;x:number;y:number}|null>(null),suppress=useRef(false);
 const move=(delta:number)=>setIndex(n=>(n+delta+photos.length)%photos.length);
 const onDown=(e:PointerEvent<HTMLButtonElement>)=>{
  if(!e.isPrimary||e.button!==0)return;
  suppress.current=false;start.current={id:e.pointerId,x:e.clientX,y:e.clientY};
  e.currentTarget.setPointerCapture(e.pointerId);
 };
 const onUp=(e:PointerEvent<HTMLButtonElement>)=>{
  const p=start.current;start.current=null;
  if(!p||p.id!==e.pointerId)return;
  const dx=e.clientX-p.x,dy=e.clientY-p.y;
  if(Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)){suppress.current=true;move(dx<0?1:-1)}
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
 };
 return <section className="mp-learningGallery" aria-label="Illustrative Muslim learning photo gallery">
  <button type="button" className="mp-learningFrame" aria-label={"Learning photo "+(index+1)+" of "+photos.length+". Tap for next photo, or swipe."} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={()=>{start.current=null;suppress.current=false}} onClick={e=>{if(e.detail!==0&&suppress.current){suppress.current=false;return}move(1)}} onKeyDown={e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();move(e.key==="ArrowLeft"?-1:1)}}}>
   <span className="mp-learningTrack" style={{transform:"translateX(-"+index*100+"%)"}}>
    {photos.map((photo,i)=><span className="mp-learningSlide" key={photo.src} aria-hidden={i!==index}><img src={photo.src} alt={photo.alt} draggable={false} referrerPolicy="no-referrer" style={{objectPosition:photo.position}} onError={e=>{e.currentTarget.style.visibility="hidden"}}/></span>)}
   </span>
   <span className="mp-learningOverlay" aria-hidden="true"><small>1MUSLIM · LEARNING TOGETHER</small><strong>Make access possible.</strong><span>Tap or swipe to explore <b>→</b></span></span>
   <span className="mp-learningIndex" aria-hidden="true">{index+1} / {photos.length}</span>
  </button>
  <div className="mp-learningMeta"><p>Illustrative stock photos, not 1Muslim members or recipients. <a href={photos[index].source} target="_blank" rel="noreferrer">{photos[index].credit} / Pexels</a></p><div className="mp-learningDots" role="group" aria-label="Select learning photo">{photos.map((photo,i)=><button key={photo.src} type="button" aria-label={"Photo "+(i+1)} aria-pressed={index===i} onClick={()=>setIndex(i)}><span/></button>)}</div></div>
 </section>;
}
