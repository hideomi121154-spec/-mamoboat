import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../race-lab-v19c7.html',import.meta.url),'utf8');
if(/id="pv(?:Caption|Logo|Overlay)"/.test(html))throw Error('text overlay remains');
const core=html.slice(html.indexOf('const DT='),html.indexOf('const $='));
const run=`
const r=enableCareerBalance(enableCareerRivals(enableTurnSeries(initRace('GOOD',95729,true,'play',{start:35,turn:35,motor:45,judgment:50,stamina:100},1)),12));r.strategy='approach';
while(r.t<PV_TRIGGER-1e-7){const c=chance(r);if(c&&c.v>=.5)applyHit(r,c.kind,c.v);advance(r);}
const before=JSON.stringify(r),p=createPV();beginPV(r,p);
let min=Infinity,pass=null,particles=0,shots=new Set(),wakeSamples=0,maxRoll=0,flipAt=null,minY=Infinity;
for(let i=0;i<=PV_LENGTH*60;i++){
 p.elapsed=i/60;const f=pvFrame(p);shots.add(f.shot);maxRoll=Math.max(maxRoll,f.victim.roll);
 if(f.victim.roll>=3&&flipAt===null)flipAt=p.elapsed;
 if(p.elapsed>=1.25){minY=Math.min(minY,f.victim.y);if(f.victim.done||f.victim.roll<3)throw Error('wreck persistence');}
 if(!f.boats.every(b=>[b.x,b.y,b.z,b.roll,b.pitch,b.yaw].every(Number.isFinite)))throw Error('pose');
 for(let j=0;j<6;j++)for(let k=j+1;k<6;k++)min=Math.min(min,hullMargin(f.boats[j],f.boats[k]));
 if(pass===null&&f.own.s>f.victim.s)pass=p.elapsed;
 for(const e of p.splash)for(let k=0;k<24;k++)if(impactParticle(e,p.elapsed,k,24))particles++;
 if(i%6===0){for(const path of pvWakeHistory(p,r)){if(path.some((a,i)=>i&&a.t<path[i-1].t-1e-7)||path.some(a=>![a.x,a.z,a.t,a.v].every(Number.isFinite)))throw Error('wake');wakeSamples+=path.length;}}
}
if(before!==JSON.stringify(r)||min<0||pass===null||shots.size!==3||!pvFrame(p).ended||!particles||maxRoll<3||PV_LENGTH<15||flipAt>1||minY<.75||pvFrame(p).shot!=='side')throw Error('PV regression');
return{seconds:3+r.t+PV_LENGTH,frames:PV_LENGTH*60+1,minHullMargin:min,pass,particles,shots:[...shots],wakeSamples,maxRoll,flipAt,minY,unchanged:true};`;
console.log(JSON.stringify(new Function(core+run)(),null,2));
