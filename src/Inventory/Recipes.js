export function matchRecipe(grid){
 const size=Math.sqrt(grid.length);
 const occupied=grid.map((s,i)=>s?{id:s.id,i}:null).filter(Boolean);
 if(occupied.length===1&&occupied[0].id===4)return {id:6,count:4,indices:[occupied[0].i]};
 if(occupied.length===4&&occupied.every(s=>s.id===6)){
  const x=Math.min(...occupied.map(s=>s.i%size)),y=Math.min(...occupied.map(s=>Math.floor(s.i/size)));
  const indices=[y*size+x,y*size+x+1,(y+1)*size+x,(y+1)*size+x+1];
  if(x+1<size&&y+1<size&&indices.every(i=>grid[i]?.id===6))return {id:7,count:1,indices};
 }
 if(size===3&&occupied.every(s=>s.id===6)){
 const ids=occupied.map(s=>s.i).join(",");
 if(["0,1,3,4,6,7","1,2,4,5,7,8"].includes(ids))return {id:28,count:3,indices:occupied.map(s=>s.i)};
 if(["0,1,2","3,4,5","6,7,8"].includes(ids))return {id:8,count:6,indices:occupied.map(s=>s.i)};
 if(["0,3,4,6,7,8","2,4,5,6,7,8"].includes(ids))return {id:9,count:4,indices:occupied.map(s=>s.i)};
 }
 return null;
}

