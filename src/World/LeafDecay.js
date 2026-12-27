export function createLeafDecay({blockAt,loaded,remove}){
 const pending=new Map();let next=0;
 const dirs=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
 function supported(x,y,z){
 const queue=[[x,y,z,0]],seen=new Set([x+","+y+","+z]);
 for(let i=0;i<queue.length;i++){
 const [a,b,c,d]=queue[i];if(d>=6)continue;
 for(const [dx,dy,dz] of dirs){const X=a+dx,Y=b+dy,Z=c+dz,k=X+","+Y+","+Z;if(seen.has(k))continue;seen.add(k);if(!loaded(X,Z))return true;const id=blockAt(X,Y,Z);if(id===4)return true;if(id===5)queue.push([X,Y,Z,d+1]);}
 }return false;
 }
 function changed(x,y,z){for(let a=-6;a<=6;a++)for(let b=-6;b<=6;b++)for(let c=-6;c<=6;c++){if(Math.abs(a)+Math.abs(b)+Math.abs(c)>6)continue;const X=x+a,Y=y+b,Z=z+c;if(blockAt(X,Y,Z)===5){const k=X+","+Y+","+Z;if(!pending.has(k))pending.set(k,{x:X,y:Y,z:Z,time:performance.now()+25000+Math.random()*155000});}}}
 function update(now){if(now<next)return;next=now+1200;for(const [k,p] of pending){if(p.time>now)continue;if(!loaded(p.x,p.z)){p.time=now+5000;continue;}pending.delete(k);if(blockAt(p.x,p.y,p.z)===5&&!supported(p.x,p.y,p.z)){remove(p.x,p.y,p.z);changed(p.x,p.y,p.z);break;}}}
 return {changed,update};
}
