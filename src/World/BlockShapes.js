export const partial=id=>id===8||id===9;
export function boxes(id){
 if(id===8)return [[0,0,0,1,.5,1]];
 if(id===9)return [[0,0,0,1,.5,1],[0,.5,.5,1,1,1]];
 return [[0,0,0,1,1,1]];
}
