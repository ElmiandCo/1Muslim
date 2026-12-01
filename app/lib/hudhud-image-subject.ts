/** A public, visual subject must be present in the user's question.
 * Do not forward private conversations, profile details or entire AI answers
 * to an external image search provider just to decorate a response.
 * A missing subject means NO stock/Nature fallback on the answer card.
 */
export function hudHudImageSubject(question:string,answer=""):string|null{
 const q=question.trim().slice(0,320);
 if(!q||/\b(?:my|mine|our|ours|private|password|account|profile|address|email|phone)\b/i.test(q))return null;
 const hero=q.match(/\b(spider[ -]?man|peter parker|batman|superman|wonder woman|iron man|captain america|black panther|deadpool|the avengers|hulk|thor|wolverine)\b/i);
 if(hero){
  let name=hero[1].replace(/spider[ -]?man/i,"Spider-Man");
  // Name the actual actor when the assistant explicitly names one.
  if(/spider[ -]?man|peter parker/i.test(name)){
   const actor=(q+" "+answer).match(/\b(?:Tom Holland|Tobey Maguire|Andrew Garfield)\b/i);
   if(actor)name+=" "+actor[0];
  }
  return name;
 }
 const pet=q.match(/\b(cats?|kittens?|dogs?|puppies?|moose|deer|horses?|birds?|eagles?|elephants?|lions?|tigers?|pandas?|rabbits?|wolves?|dolphins?|whales?|penguins?|giraffes?|bears?)\b/i);
 if(pet)return pet[1];
 const tech=q.match(/\b(iPhone(?:\s+\d{1,2})?|iPad|MacBook|Tesla|Cybertruck|Lamborghini|Ferrari|Porsche|Mercedes(?:-Benz)?|Toyota|BMW|Ford Mustang|Range Rover|PlayStation|Xbox|Nintendo Switch|robotics|satellites?|rocket launch|solar panels?)\b/i);
 if(tech)return tech[1];
 const publicSubjects=q.match(/\b(Eiffel Tower|Statue of Liberty|Grand Canyon|Mount Everest|Niagara Falls|Tokyo|Paris|London|New York City|Mecca|Makkah|Medina|Madinah|Kaaba|Burj Khalifa|Great Wall of China|pyramids of Giza|Mars|Jupiter|Saturn|Moon|Sun)\b/i);
 if(publicSubjects)return publicSubjects[1];
 // Exact titles in quotation marks are a user's explicit subject.
 const title=q.match(/[“"]([^”"]{3,55})[”"]/);
 if(title&&!/\b(?:my|our|password|secret|account)\b/i.test(title[1]))return title[1];
 return null;
}
