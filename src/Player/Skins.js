export const skins={boy:{shirt:0x397d83,trim:0x30666e,pants:0x39465d,hair:0x392b24},girl:{shirt:0x9270ad,trim:0x694e88,pants:0x344c65,hair:0x65402c}};
export function selectedSkin(){return localStorage.getItem("craft-skin")==="girl"?"girl":"boy";}
export function skinPalette(){return skins[selectedSkin()];}
export function selectSkin(id){localStorage.setItem("craft-skin",id==="girl"?"girl":"boy");}
