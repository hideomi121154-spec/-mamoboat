import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../race-lab-v19c7.html',import.meta.url),'utf8');
const core=html.slice(html.indexOf('const DT='),html.indexOf('const $='));
const term='-1200*b.roll*b.roll*b.roll';
if(core.split(term).length!==2)throw Error('Expected roll restoring term not found');
const run=`
const scenarios=[];
for(const mode of ['baseline','rivals'])for(let m=1;m<=12;m++)for(let lane=0;lane<6;lane++){
 const profile=m<=4?{start:35,turn:35,motor:45,judgment:50,stamina:100}:m<=8?{start:65,turn:65,motor:50,judgment:50,stamina:50}:{start:90,turn:90,motor:90,judgment:50,stamina:100};
 scenarios.push({mode,m,lane,seed:701+m*7919,profile,target:m%3===0?.72:.5});
}
scenarios.push(
 {mode:'known',m:6,lane:5,seed:48215,profile:{start:35,turn:35,motor:45,judgment:50,stamina:100},target:.72},
 {mode:'known',m:8,lane:2,seed:64053,profile:{start:90,turn:90,motor:90,judgment:50,stamina:100},target:.5},
 {mode:'knownRivals',m:10,lane:3,seed:79891,profile:{start:65,turn:65,motor:50,judgment:50,stamina:50},target:.5},
 {mode:'knownRivals',m:10,lane:0,seed:79891,profile:{start:90,turn:90,motor:90,judgment:50,stamina:100},target:.5}
);
return scenarios.map(({mode,m,lane,seed,profile,target})=>{
 const r=enableTurnSeries(initRace('GOOD',seed,true,'play',profile,lane));
 if(mode==='rivals'||mode==='knownRivals')enableCareerRivals(r,m);
 enableCareerBalance(r);r.strategy='approach';
 let peakRoll=0,peakPitch=0,peakHeave=0;
 while(!r.done){
  const c=chance(r);if(c&&c.v>=target)applyHit(r,c.kind,c.v);advance(r);
  for(const b of r.boats){peakRoll=Math.max(peakRoll,Math.abs(b.roll));peakPitch=Math.max(peakPitch,Math.abs(b.pitch));peakHeave=Math.max(peakHeave,Math.abs(b.y-b.waveHeight));}
 }
 const errors=key=>r.boats.reduce((s,b)=>s+b[key],0);
 return {mode,m,lane,seed,peakRoll,peakPitch,peakHeave,pose:errors('poseErrors'),gate:errors('gateErrors'),reverse:errors('reverse'),violations:errors('violations'),allComplete:r.boats.every(b=>b.done),valid:r.boats[lane].done&&r.boats[lane].st>=0&&r.boats[lane].st<1,contacts:r.contacts,finish:r.boats.map(b=>[b.finish,b.st,b.gate,b.x,b.z])};
});`;
const before=new Function(core.replace(term,'')+run)(),after=new Function(core+run)();
const same=after.every((x,i)=>JSON.stringify(x.finish)===JSON.stringify(before[i].finish)&&x.contacts===before[i].contacts);
const summarize=rows=>({n:rows.length,valid:rows.filter(x=>x.valid).length,allComplete:rows.filter(x=>x.allComplete).length,pose:rows.reduce((s,x)=>s+x.pose,0),poseRaces:rows.filter(x=>x.pose).length,peakRoll:Math.max(...rows.map(x=>x.peakRoll)),gate:rows.reduce((s,x)=>s+x.gate,0),reverse:rows.reduce((s,x)=>s+x.reverse,0),violations:rows.reduce((s,x)=>s+x.violations,0),contacts:rows.reduce((s,x)=>s+x.contacts,0)});
console.log(JSON.stringify({before:summarize(before),after:summarize(after),same},null,2));
if(!same||after.some(x=>!x.valid||!x.allComplete||x.pose||x.gate||x.reverse||x.violations))process.exitCode=1;
