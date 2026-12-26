export function createBlockCracks(ctx,crackTex){
 // Original 16px branching crack artwork, revealed in ten damage stages.
 const crackPaths=[
 [[7,8],[8,9]],
 [[8,9],[8,11],[7,12]],
 [[7,8],[6,7],[6,5]],
 [[8,9],[9,8],[11,8]],
 [[6,5],[7,4],[7,2]],
 [[6,7],[4,7],[3,8],[2,8]],
 [[9,8],[10,6],[10,4],[12,3]],
 [[8,11],[10,12],[12,12],[13,14]],
 [[4,7],[4,5],[2,4],[0,4]],
 [[7,12],[5,12],[4,14],[2,15]],
 [[10,6],[12,6],[13,5],[15,5]],
 [[7,4],[9,3],[10,1],[10,0]],
 [[10,12],[10,10],[12,9],[14,9],[15,10]],
 [[3,8],[3,10],[1,11],[0,13]],
 [[12,12],[14,11],[15,12]]
 ];
 let crackStage=-1;
 function drawCrack(t){
  const stage=Math.max(1,Math.min(10,Math.ceil(t*10)));if(stage===crackStage)return;crackStage=stage;
  ctx.clearRect(0,0,16,16);
  const pixels=new Set();
  for(const path of crackPaths.slice(0,Math.ceil(stage*crackPaths.length/10))){
   for(let i=1;i<path.length;i++){const [x,y]=path[i-1],[a,b]=path[i],steps=Math.max(Math.abs(a-x),Math.abs(b-y));for(let n=0;n<=steps;n++)pixels.add(Math.round(x+(a-x)*n/steps)+","+Math.round(y+(b-y)*n/steps));}
  }
  ctx.fillStyle="rgba(65,65,65,.65)";
  for(const p of pixels){const [x,y]=p.split(",").map(Number);if(y<15)ctx.fillRect(x,y+1,1,1);}
  ctx.fillStyle="rgba(0,0,0,1)";
  for(const p of pixels){const [x,y]=p.split(",").map(Number);ctx.fillRect(x,y,1,1);}
  crackTex.needsUpdate=true;
 }

 return drawCrack;
}
