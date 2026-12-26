// Edited voxels only; regenerated terrain never consumes persistent storage.
const DB="project-craft-voxels-v2";
export function openChunkDB(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(DB,1);
  req.onupgradeneeded=()=>{const db=req.result;db.createObjectStore("chunks");db.createObjectStore("migrations");};
  req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>db.close();resolve(db);};
  req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error("Close other Project Craft tabs and retry."));
 });
}
const done=tx=>new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error||Error("Chunk transaction failed"));});
const request=req=>new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
export async function migrateChunks(db,id,changes){
 const tx=db.transaction(["chunks","migrations"],"readwrite"),end=done(tx),marker=tx.objectStore("migrations"),chunks=tx.objectStore("chunks");
 // Marker and all converted edits commit together; safe to retry after interruption.
 const read=marker.get(id);
 read.onsuccess=()=>{if(read.result)return;for(const [k,map] of changes)chunks.put([...map],[id,k]);marker.put(true,id);};
 await end;
}
export async function readChunk(db,id,k){
 const tx=db.transaction("chunks","readonly");
 return new Map(await request(tx.objectStore("chunks").get([id,k]))||[]);
}
export async function writeChunk(db,id,k,edits){
 const tx=db.transaction(["chunks","migrations"],"readwrite"),end=done(tx),store=tx.objectStore("chunks");
 const marker=tx.objectStore("migrations").get(id);marker.onsuccess=()=>{if(marker.result==="deleted")return;if(edits.size)store.put([...edits],[id,k]);else store.delete([id,k]);};
 return end;
}
export async function deleteWorldChunks(id){
 const db=await openChunkDB();
 try{
  const tx=db.transaction(["chunks","migrations"],"readwrite"),end=done(tx);
  tx.objectStore("chunks").delete(IDBKeyRange.bound([id],[id,[]],false,true));tx.objectStore("migrations").put("deleted",id);await end;
 }finally{db.close();}
}
