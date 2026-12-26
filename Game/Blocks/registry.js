export const blocks={grass:{top:new URL("./Grass/top.svg",import.meta.url),side:new URL("./Grass/side.svg",import.meta.url),bottom:new URL("./Dirt/texture.svg",import.meta.url)},dirt:{all:new URL("./Dirt/texture.svg",import.meta.url)},stone:{all:new URL("./Stone/texture.svg",import.meta.url)},wood:{top:new URL("./Wood/top.svg",import.meta.url),side:new URL("./Wood/side.svg",import.meta.url)}};
export async function blockCanvas(url){const img=new Image();img.src=url.href;await img.decode();const canvas=document.createElement("canvas");canvas.width=canvas.height=16;canvas.getContext("2d").drawImage(img,0,0,16,16);return canvas;}
export const blockRegistry=Object.freeze(Object.fromEntries(Object.entries(blocks).map(([id,textures])=>[id,Object.freeze({id,name:({grass:"Grass Block",dirt:"Dirt",stone:"Stone",wood:"Wood Log"})[id],solid:true,textures:Object.freeze(textures)})])));
export const getBlock=id=>blockRegistry[id]??null;
export const listBlocks=()=>Object.values(blockRegistry);
