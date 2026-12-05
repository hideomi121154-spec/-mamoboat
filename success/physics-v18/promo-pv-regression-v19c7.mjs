import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../race-lab-v19c7.html',import.meta.url),'utf8');
const core=html.slice(html.indexOf('const DT='),html.indexOf('const $='));
const run=`
const r=enableCareerBalance(enableCareerRivals(enableTurnSeries(initRace('GOOD',701+12*7919,true,'play',{start:35,turn:35,motor:45,judgment:50,stamina:100},1)),12));r.strategy='approach';
while(r.t<PV_TRIGGER-1e-7){const c=chance(r);if(c&&c.v>=.5)applyHit(r,c.kind,c.v);advance(r);}
const before=JSON.stringify(r),pv=createPV();beginPV(r,pv);
const p=r.boats[1],b=r.boats[0],dx=b.x-p.x,dz=b.z-p.z,forward=dx*Math.cos(p.yaw)+dz*Math.sin(p.yaw),side=-dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw);
let frames=0,particles=0,maxRoll=0,minDist=Infinity;
for(let i=0;i<=336;i++){pv.elapsed=i/60;const f=pvFrame(pv);if(!f.boats.every(b=>[b.x,b.y,b.z,b.roll,b.pitch,b.yaw].every(Number.isFinite)))throw Error('nonfinite');maxRoll=Math.max(maxRoll,f.victim.roll);minDist=Math.min(minDist,Math.hypot(f.victim.x-f.own.x,f.victim.z-f.own.z));for(const e of pv.splash)for(let k=0;k<24;k++)if(impactParticle(e,pv.elapsed,k,24))particles++;frames++;}
if(before!==JSON.stringify(r)||forward<7||forward>20||corner(b.s).c<.45||maxRoll<3||!particles||!pvFrame(pv).logo||!pvFrame(pv).ended)throw Error('PV regression');
return{trigger:r.t,forward,side,corner:corner(b.s).c,frames,particles,maxRoll,minDist,unchanged:true};`;
console.log(JSON.stringify(new Function(core+run)(),null,2));
