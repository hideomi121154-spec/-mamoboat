import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../race-lab-v19c7.html',import.meta.url),'utf8');
const core=html.slice(html.indexOf('const DT='),html.indexOf('const $='));
const run=`
const rows=[];
for(const [m,lane,profile] of [...[1,4,8,12].flatMap(m=>Array.from({length:6},(_,i)=>[m,i,{start:65,turn:65,motor:60,judgment:50,stamina:80}])),[2,0,{start:35,turn:35,motor:45,judgment:50,stamina:100}]]){
 const make=()=>{const r=enableCareerBalance(enableCareerRivals(enableTurnSeries(initRace('GOOD',701+m*7919,true,'play',profile,lane)),m));r.strategy='approach';return r;};
 const a=make(),b=make(),f=createImpactFX();let particles=0,ownActive=0,ownTime=null;
 while(!a.done){const c=chance(a);if(c&&c.v>=.5)applyHit(a,c.kind,c.v);advance(a);observeImpact(a,f);
  if(f.recent?.kind==='impact'&&f.recent.own&&a.t-f.recent.t<.35){ownTime=f.recent.t;if(!chance(a))ownActive++;}
  for(const e of f.bursts)for(let k=0;k<24;k++){const p=impactParticle(e,a.t,k,24);if(p){if(!Object.values(p).every(Number.isFinite))throw Error('particle');particles++;}}
 }
 while(!b.done){const c=chance(b);if(c&&c.v>=.5)applyHit(b,c.kind,c.v);advance(b);}
 const errors=a.boats.reduce((s,p)=>s+p.poseErrors+p.gateErrors+p.reverse+p.violations,0);
 if(JSON.stringify(a)!==JSON.stringify(b)||a.contacts!==f.contacts||f.ownContacts!==careerResultDetails(a).contacts||errors||!a.boats.every(p=>p.done))throw Error('regression '+m+' '+lane);
 rows.push({m,lane:lane+1,contacts:f.contacts,own:f.ownContacts,near:f.near,particles,ownActive,ownTime,errors});
}
return rows;`;
const rows=new Function(core+run)();const demo=rows.at(-1);
if(demo.own!==1||!demo.ownActive||!demo.particles||Math.abs(demo.ownTime-15.85)>.02)throw Error('demo missing');
console.log(JSON.stringify({rows,demo},null,2));
