// Owner-authorized launch feature. Keep attribution and verification caveats visible.
export const launchStory = {
 id: "ai-reconstructs-epstein-documents",
 title: "AI reconstructs shredded Epstein records in hours, Stanford student says",
 description: "A student used ChatGPT to piece together publicly released FBI scans, raising new questions about digital forensics, accuracy and privacy.",
 date: "2026-12-18T12:00:00-06:00",
 category: "Technology & investigations",
 sections: [
  {heading:"",text:"A Stanford computer science student says artificial intelligence helped him reconstruct shredded records collected during the FBI’s 2019 investigation of Jeffrey Epstein. The experiment offers a striking example of how AI may assist digital investigations — but the results still require careful verification."},
  {heading:"From paper fragments to digital evidence",text:"Federal investigators recovered shredded paper from Epstein’s private island in the U.S. Virgin Islands in 2019. Photographs of the fragments later became publicly available. On December 17, 2026, Thijs Simonian announced that his AI-assisted project had produced 182 reconstructed panels using 109 pages of those photographs."},
  {heading:"The student’s reported results",text:"The New York Post reported that Simonian claimed an 86 percent match rate in under six hours, compared with a reported 22 percent match rate over roughly 100 hours for the FBI’s earlier effort. Those figures are the reported results, not an independent forensic benchmark. The original investigation also involved physical evidence collection, preparation and scanning; the student's work used images that were already available."},
  {heading:"What the reconstructed material shows",text:"Reporting describes records related to household operations, receipts, staffing and correspondence. The available coverage has not established that the reconstruction uncovered major new evidence of criminal wrongdoing. A name appearing in a record is not evidence that the person committed a crime."},
  {heading:"Why this matters beyond the Epstein case",text:"AI-assisted visual matching could help archivists, journalists and forensic specialists analyze damaged material. It also presents privacy risks: information thought to be destroyed may become recoverable from surviving fragments or scans. Responsible use requires independent checks, protection of survivors’ identities and careful handling of sensitive material."},
  {heading:"The 1News perspective",text:"Technology can help surface information, but a reconstructed image is not automatically authentic or complete. Public accountability depends on verifiable evidence, careful reporting and respect for people affected by abuse. We will distinguish documented facts from claims and avoid treating speculation as proof."}
 ],
 sources:[
  {name:"New York Post",date:"Dec. 17, 2026",url:"https://nypost.com/2026/12/17/business/stanford-student-reassembles-shredded-documents-seized-from-jeffrey-epsteins-island-with-chatgpt-beating-the-fbi/"},
  {name:"Anadolu Agency",date:"Dec. 18, 2026",url:"https://f.aa.com.tr/en/life/stanford-student-says-chatgpt-helped-reconstruct-shredded-epstein-documents/4163820"},
  {name:"CBS News",date:"Dec. 17, 2026",url:"https://www.cbsnews.com/news/ai-chatgpt-reconstructs-shredded-epstein-files/"}
 ]
} as const;
