// One catalog for the Home profile settings pane and global settings sheet.
export type ProfileSettingsPanel="home"|"hudhud"|"profile"|"avatar"|"header"|"live"|"shahada"|"analytics"|"app";
export const profileSettingsTiles:ReadonlyArray<{id:ProfileSettingsPanel;title:string;subtitle:string;icon:string}>=[
 {id:"profile",title:"Identity",subtitle:"Name, Muslim ID & bio",icon:"✎"},
 {id:"avatar",title:"Avatars",subtitle:"Choose or upload",icon:"◉"},
 {id:"header",title:"Appearance",subtitle:"Cover & colors",icon:"◇"},
 {id:"live",title:"Connections",subtitle:"Connected accounts",icon:"◎"},
 {id:"shahada",title:"Verification",subtitle:"Private Shahada vault",icon:"✓"},
 {id:"analytics",title:"Analytics",subtitle:"Your insights & progress",icon:"▤"},
 {id:"hudhud",title:"HudHud AI",subtitle:"Memory, conversations & voice",icon:"✧"},
 {id:"app",title:"App preferences",subtitle:"Prayer, theme, location, alerts & privacy",icon:"⌘"}
];
