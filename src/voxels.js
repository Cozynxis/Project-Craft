// Dependency-free WebGL cube renderer.
export function createVoxelRenderer(canvas) {
 const gl=canvas.getContext("webgl",{alpha:true,antialias:true});
 if(!gl)return {start(){},stop(){}};
 const shader=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 const p=gl.createProgram();
 gl.attachShader(p,shader(gl.VERTEX_SHADER,`attribute vec3 pos;attribute vec3 normal;attribute vec2 uv;uniform vec3 angles;uniform vec3 offset;uniform float size;uniform float aspect;varying vec2 tex;varying float light;varying float face;vec3 rot(vec3 v){float a=angles.x,b=angles.y,c=angles.z;v=vec3(v.x,v.y*cos(a)-v.z*sin(a),v.y*sin(a)+v.z*cos(a));v=vec3(v.x*cos(b)+v.z*sin(b),v.y,-v.x*sin(b)+v.z*cos(b));return vec3(v.x*cos(c)-v.y*sin(c),v.x*sin(c)+v.y*cos(c),v.z);}void main(){vec3 v=rot(pos)*size;float w=1.0-v.z*.32;gl_Position=vec4((v.x/aspect+offset.x)*w,v.y+offset.y,-v.z*.4,w);tex=uv;light=.45+.55*max(0.,dot(rot(normal),normalize(vec3(-.5,.9,.7))));face=normal.y;}`));
 gl.attachShader(p,shader(gl.FRAGMENT_SHADER,`precision mediump float;varying vec2 tex;varying float light;varying float face;uniform float kind;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}void main(){vec2 pixel=floor(tex*16.);float n=hash(pixel+kind*31.);vec3 col=vec3(.43,.29,.17);if(kind<.5){if(face>.5||(abs(face)<.5&&pixel.y>12.+floor(n*2.)))col=vec3(.32,.54,.18);}else if(kind<1.5){col=vec3(.52,.53,.54);}else{col=vec3(.58,.39,.20);if(abs(face)<.5)col*=.8+.2*mod(pixel.x,3.);else col*=.8+.2*mod(floor(length(pixel-7.5)),3.);}col*=.78+n*.40;gl_FragColor=vec4(col*light,1.);}`));
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);
 const faces=[[[0,0,1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],[[0,0,-1],[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]],[[1,0,0],[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]],[[-1,0,0],[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]],[[0,1,0],[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]],[[0,-1,0],[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]];
 const data=[];const uv=[[0,0],[1,0],[1,1],[0,1]];for(const [n,...v] of faces)for(const i of [0,1,2,0,2,3])data.push(...v[i].map(x=>x*.5),...n,...uv[i]);
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
 for(const [name,count,offset] of [["pos",3,0],["normal",3,12],["uv",2,24]]){const a=gl.getAttribLocation(p,name);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,count,gl.FLOAT,false,32,offset)}
 const u=Object.fromEntries(["angles","offset","size","aspect","kind"].map(n=>[n,gl.getUniformLocation(p,n)]));gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.clearColor(0,0,0,0);
 let raf=0,active=false,origin=0;
 function draw(now){if(!active)return;const dpr=Math.min(devicePixelRatio||1,2),w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform1f(u.aspect,w/h);
 const t=(now-origin)/1000;for(let i=0;i<4;i++){const f=(t-i*.92+.6)%4.8;if(f<0||f>3.1)continue;const q=f/3.1;gl.uniform3f(u.offset,-1.35+q*2.7,.45-i*.29,0);gl.uniform3f(u.angles,.45+t*.9+i,t*1.35+i*.7,t*.32);gl.uniform1f(u.size,.20+i%2*.055);gl.uniform1f(u.kind,i%3);gl.drawArrays(gl.TRIANGLES,0,36)}raf=requestAnimationFrame(draw)}
 return {start(){if(active)return;active=true;origin=performance.now();raf=requestAnimationFrame(draw)},stop(){active=false;cancelAnimationFrame(raf);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)}};
}
