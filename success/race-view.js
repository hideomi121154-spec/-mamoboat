/* MAMO BOAT — dependency-free perspective renderer, independent of race physics. */
(function(root){
'use strict';
const W=960,H=440, palette=['#edf5f9','#29323c','#e4464b','#368fe3','#f3cc35','#37ac76'];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
function camera(eye,at,focal){
 const dx=at[0]-eye[0],dy=at[1]-eye[1],dz=at[2]-eye[2],n=Math.hypot(dx,dy,dz),f=[dx/n,dy/n,dz/n],r=Math.hypot(f[0],f[2]),right=[-f[2]/r,0,f[0]/r],up=[-f[1]*right[2],f[0]*right[2]-f[2]*right[0],f[1]*right[0]];
 // Cross-product gives the camera up vector; screen y increases downward.
 return {eye,f,right,up,focal};
}
function project(c,x,y,z){
 const a=x-c.eye[0],b=y-c.eye[1],d=z-c.eye[2],depth=a*c.f[0]+b*c.f[1]+d*c.f[2];
 if(depth<12)return null;
 return [W/2+c.focal*(a*c.right[0]+b*c.right[1]+d*c.right[2])/depth,H/2-c.focal*(a*c.up[0]+b*c.up[1]+d*c.up[2])/depth,depth];
}
function render(canvas,p,model,own,geometry,mode){
 const g=canvas.getContext('2d'),time=model?model.time:0,loc=geometry(p[own],own);
 const chase=mode==='follow',broadcast=mode==='broadcast',a=loc.angle,fx=Math.cos(a),fz=Math.sin(a);
 const lead=geometry(Math.max(...p),p.indexOf(Math.max(...p)));
 // Low broadcast camera on the southern bank; pans with the racing pack.
 const focusX=clamp(loc.x*.58+lead.x*.42,170,790),focusZ=clamp(loc.y*.6+lead.y*.4,90,365);
 const eye=broadcast?[focusX-45,44,focusZ+290]:chase?[loc.x-fx*155,84,loc.y-fz*155]:[480,590,930];
 const at=broadcast?[focusX,9,focusZ]:chase?[loc.x+fx*130,0,loc.y+fz*130]:[480,0,208];
 const c=camera(eye,at,broadcast?680:chase?510:740),P=(x,y,z)=>project(c,x,y,z);
 const poly=(pts,fill,stroke)=>{const q=pts.map(v=>P(...v));if(q.some(v=>!v))return;g.beginPath();q.forEach((v,i)=>i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]));g.closePath();if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=1;g.stroke()}};
 const line=(pts,color,width)=>{g.strokeStyle=color;g.lineWidth=width;g.beginPath();let started=false;for(const v of pts){let q=P(...v);if(!q){started=false;continue}if(!started){g.moveTo(q[0],q[1]);started=true}else g.lineTo(q[0],q[1])}g.stroke()};
 const box=(x,y,z,w,h,d,top,side,front)=>{poly([[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]],side);poly([[x,y,z+d],[x+w,y,z+d],[x+w,y+h,z+d],[x,y+h,z+d]],front);poly([[x,y+h,z],[x+w,y+h,z],[x+w,y+h,z+d],[x,y+h,z+d]],top);poly([[x+w,y,z],[x+w,y,z+d],[x+w,y+h,z+d],[x+w,y+h,z]],side)};
 const sky=g.createLinearGradient(0,0,0,H);sky.addColorStop(0,broadcast?'#26344e':'#7ec9e7');sky.addColorStop(.42,broadcast?'#788b9e':'#c5e5ef');sky.addColorStop(1,'#a4b8c5');g.fillStyle=sky;g.fillRect(0,0,W,H);
 // Water surface and moving ripples in world coordinates.
 const sea=g.createLinearGradient(0,0,0,H);sea.addColorStop(0,'#328da5');sea.addColorStop(.5,'#207e9c');sea.addColorStop(1,'#0c567c');
 const horizon=clamp(H/2+c.focal*c.f[1]/Math.hypot(c.f[0],c.f[2]),0,H-1);
 if(broadcast){sea.addColorStop(0,'#718a9e');sea.addColorStop(1,'#213d59')}
 g.fillStyle=sea;g.fillRect(0,horizon,W,H-horizon);
 // Original city skyline, not a copied game asset. Mirrored light bands are drawn on the water.
 const city=Array.from({length:19},(_,i)=>({x:-550+i*108,w:63+(i*29)%35,h:70+(i*53)%175,z:-220-(i%3)*45}));
 if(broadcast||!chase){
  for(const b of city){const z=b.z+45;const shade=['#7d8d9c','#a0a8b3','#52677a','#ac9f97'][Math.floor((b.x+550)/108)%4];
   poly([[b.x,0,z],[b.x+b.w,0,z],[b.x+b.w,-b.h*.64,z],[b.x,-b.h*.64,z]],'#b4cfdf15');
   for(let j=0;j<5;j++){let x=b.x+8+j*(b.w-16)/4;line([[x,-5,z],[x+Math.sin(time*3+j)*5,-b.h*.55,z]],j%2?'#f8e5b329':'#c7efff32',2.4)}
   box(b.x,0,b.z,b.w,b.h,45,shade,'#44586d',shade);
   for(let y=14;y<b.h-5;y+=14){line([[b.x+5,y,z+.3],[b.x+b.w-5,y,z+.3]],'#e6d8b66a',1.15)}
   for(let x=b.x+10;x<b.x+b.w-4;x+=13)line([[x,5,z+.4],[x,b.h-4,z+.4]],'#283e524f',.8);
  }
 }
 if(broadcast){
  const glint=g.createLinearGradient(W*.38,0,W*.62,0);glint.addColorStop(0,'#eaf8ff00');glint.addColorStop(.5,'#eaf8ff24');glint.addColorStop(1,'#eaf8ff00');g.fillStyle=glint;g.fillRect(W*.38,H*.52,W*.24,H*.48);
 }
 for(let j=0;j<32;j++){const z=-200+j*28;const pts=[];for(let x=-500;x<=1450;x+=55)pts.push([x,.1,z+Math.sin(x*.022+j*1.8+time*1.9)*4]);line(pts,j%4===0?'#d4f5ff39':'#b1e5ee17',j%4===0?1.3:.7)}
 // Stadium shore and multi-tier grandstand with glazing and roof.
 poly([[-300,0,-64],[1260,0,-64],[1260,0,10],[-300,0,10]],'#a3b7b7');
 box(-100,0,-94,1160,12,78,'#a0b4bd','#55717e','#7f9ca6');
 box(45,12,-130,870,42,69,'#dae9ed','#395a70','#607e91');
 for(let i=0;i<22;i++){let x=54+i*39;box(x,20,-61,29,23,2,'#6c9daf','#234e63','#23516c')}
 box(20,54,-142,920,6,90,'#d7edf5','#7495a7','#b3d0dc');
 if(broadcast){for(let i=0;i<17;i++){const x=30+i*55;box(x,1,-24,3,12,3,'#718063','#4d5141','#6d6148');const q=P(x+1.5,19,-22);if(q){const k=c.focal/q[2];g.fillStyle=i%2?'#3d794d':'#518558';g.beginPath();g.arc(q[0],q[1],Math.max(2,10*k),0,7);g.fill()}}}
 line([[-100,13,-13],[1060,13,-13]],'#f5f9f9',2);
 // Start line and two fixed striped turn markers.
 line([[480,.5,60],[480,.5,151]],'#f2fcffbe',2);
 function marker(x,z){const base=P(x,0,z),tip=P(x,24,z);if(!base||!tip)return;const k=clamp(c.focal/base[2],.2,5);g.fillStyle='#002c3e55';g.beginPath();g.ellipse(base[0]+3*k,base[1]+2*k,13*k,5*k,0,0,7);g.fill();for(let j=0;j<3;j++){let y0=j*8,y1=y0+8,r0=12*(1-y0/27),r1=12*(1-y1/27);poly([[x-r0,y0,z],[x+r0,y0,z],[x+r1,y1,z],[x-r1,y1,z]],j%2?'#f8fcff':'#ed4444');} }
 marker(232,228);marker(728,228);
 // Tapered wake ribbons with side spray; all motion follows the simulation.
 for(let i=0;i<6;i++){const speed=model?model.boats[i].v:0;if(p[i]<=0||speed<=0)continue;
  const left=[],right=[],center=[];for(let j=0;j<=23;j++){const t=j/23,back=Math.min(p[i],t*speed*.65),q=geometry(p[i]-back,i),width=2+t*14;left.push([q.x-Math.sin(q.angle)*width,.4,q.y+Math.cos(q.angle)*width]);right.push([q.x+Math.sin(q.angle)*width,.4,q.y-Math.cos(q.angle)*width]);center.push([q.x,.5,q.y])}
  poly([...left,...right.reverse()],'#edfaff36');line(center,'#ecfcff98',1.8);
  const q=geometry(p[i],i);for(let j=0;j<12;j++){const phase=(time*2.8+j/12)%1,side=j%2?1:-1,back=12+phase*32,spread=4+phase*15,pt=P(q.x-Math.cos(q.angle)*back-Math.sin(q.angle)*spread*side,1+Math.sin(phase*Math.PI)*5,q.y-Math.sin(q.angle)*back+Math.cos(q.angle)*spread*side);if(!pt)continue;g.fillStyle='rgba(236,253,255,'+(.65*(1-phase)).toFixed(2)+')';g.beginPath();g.arc(pt[0],pt[1],clamp(1.6*c.focal/pt[2],.5,4),0,Math.PI*2);g.fill()}
 }
 const boats=p.map((v,i)=>({i,q:geometry(v,i)})).map(b=>({...b,depth:P(b.q.x,0,b.q.y)?.[2]??-1})).filter(b=>b.depth>0).sort((a,b)=>b.depth-a.depth);
 for(const {i,q,depth} of boats){
  const cs=Math.cos(q.angle),sn=Math.sin(q.angle),v=model?model.boats[i].v:0,bank=q.turn?1.7:0;
  const T=(x,y,z)=>[q.x+x*cs-z*sn,y+z*bank*.12+Math.sin(time*8+i)*Math.min(v*2,.3),q.y+x*sn+z*cs];
  const face=(pts,col,stroke)=>poly(pts.map(a=>T(...a)),col,stroke);
  // Hull: pointed bow, raised deck, two side faces and transom.
  face([[-16,0,-4],[8,0,-4],[19,1,0],[8,0,4],[-16,0,4]],'#0b31485b');
  face([[-17,1,-4.1],[8,1,-4.1],[19,3,0],[8,4,-4.1],[-17,4,-4.1]],'#a4b6c2');
  face([[-17,1,4.1],[8,1,4.1],[19,3,0],[8,4,4.1],[-17,4,4.1]],'#748c9b');
  face([[-17,4,-4.1],[8,4,-4.1],[19,3,0],[8,4,4.1],[-17,4,4.1]],'#f4f7f4','#9fb8c4');
  face([[-13,4.2,-3.2],[7,4.2,-3.2],[17,3.3,0],[7,4.2,3.2],[-13,4.2,3.2]],palette[i]);
  face([[-21,2,-2.5],[-16,2,-2.5],[-16,6,-2.5],[-21,6,-2.5]],'#1b2935');face([[-21,6,-2.5],[-16,6,-2.5],[-16,6,2.5],[-21,6,2.5]],'#55616c');
  const body=P(...T(-4,7,0)),head=P(...T(1,11,0));if(body&&head){const k=c.focal/depth;g.fillStyle='#ef9b35';g.beginPath();g.ellipse(body[0],body[1],4.3*k,3*k,0,0,7);g.fill();g.fillStyle=palette[i];g.strokeStyle='#d7e4eb';g.lineWidth=Math.max(.6,k*.5);g.beginPath();g.arc(head[0],head[1],3.4*k,0,7);g.fill();g.stroke();g.fillStyle='#b9e7f5';g.beginPath();g.ellipse(head[0]+1*k,head[1]-.4*k,2*k,1.1*k,0,0,7);g.fill()}
  const label=P(...T(0,18,0));if(label){const size=clamp(c.focal/depth*12,11,23);g.fillStyle=i===own?'#ffd66a':'#102d46df';g.beginPath();g.arc(label[0],label[1],size*.65,0,7);g.fill();g.font='bold '+size+'px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillStyle=i===own?'#112d43':'#fff';g.fillText(String(i+1),label[0],label[1]);g.textBaseline='alphabetic'}
 }
 g.textAlign='left';g.font='bold 11px system-ui';g.fillStyle='#e6f8ffb0';g.fillText(broadcast?'LIVE / TRACKSIDE':chase?'CHASE CAMERA':'STADIUM CAMERA',12,H-12);
}
root.MamoRaceView={render,project,camera};
})(typeof window!=='undefined'?window:globalThis);
