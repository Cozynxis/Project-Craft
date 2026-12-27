export const plant=id=>id===17||id===18;
export function decorateGrass({voxels,cx,cz,size,height,index,hash,noise}){
 for(let z=0;z<size;z++)for(let x=0;x<size;x++){
 const wx=cx*size+x,wz=cz*size+z,y=height(wx,wz);
 if(voxels[index(x,y-1,z)]!==1||voxels[index(x,y,z)]!==0)continue;
 const patch=noise(wx/7,wz/7,0x621);
 if(patch>.48&&hash(wx,wz,0x622)<.045+(patch-.48)*.35)voxels[index(x,y,z)]=hash(wx,wz,0x623)<.09?18:17;
 }
}
export function plantMesh(id,x,y,z,materialFor,groups){
 const mat=materialFor(id,0),g=groups.get(mat)||{p:[],n:[],uv:[],i:[]};
 for(const [a,b] of [[[.08,.08],[.92,.92]],[[.08,.92],[.92,.08]]]){
 const base=g.p.length/3;
 for(const [u,v,h] of [[...a,0],[...b,0],[...b,1],[...a,1]]){g.p.push(x+u,y+h*(id===18?1.45:.85),z+v);g.n.push(0,1,0);}
 g.uv.push(0,0,1,0,1,1,0,1);g.i.push(base,base+1,base+2,base,base+2,base+3);
 }groups.set(mat,g);
}
