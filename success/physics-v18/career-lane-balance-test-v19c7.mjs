import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../race-lab-v19c7.html',import.meta.url),'utf8');
const core=html.slice(html.indexOf('const DT='),html.indexOf('const $='));
const run=`
const profiles=[['rookie',{start:35,turn:35,motor:45,judgment:50,stamina:100},.72],['mid',{start:65,turn:65,motor:50,judgment:50,stamina:50},.5],['trained',{start:90,turn:90,motor:90,judgment:50,stamina:100},.5]];
const rows=[];
for(const balance of [false,true])for(const [label,profile,target] of profiles)for(let lane=0;lane<6;lane++){
 if(!balance&&(label!=='mid'||![0,5].includes(lane)))continue;
 const z={balance,label,boat:lane+1,n:8,wins:0,rank:0,valid:0,ownErrors:0,otherErrors:0,timeouts:0,contacts:0,finish:0,anomalies:[]};
 for(let m=5;m<=12;m++){
  const r=enableTurnSeries(initRace('GOOD',701+m*7919,true,'play',profile,lane));r.strategy='approach';if(balance)enableCareerBalance(r);
  while(!r.done){const c=chance(r);if(c&&c.v>=target)applyHit(r,c.kind,c.v);advance(r);}
  const p=r.boats[lane],err=b=>b.violations+b.reverse+b.gateErrors+b.poseErrors;
  z.ownErrors+=err(p);z.otherErrors+=r.boats.filter(b=>b!==p).reduce((s,b)=>s+err(b),0);z.timeouts+=r.timeout;z.contacts+=r.contacts;
  for(const b of r.boats)if(err(b))z.anomalies.push({seed:r.seed,boat:b.id,violations:b.violations,reverse:b.reverse,gate:b.gateErrors,pose:b.poseErrors});
  if(p.done&&p.st>=0&&p.st<1){const k=orderRace(r).filter(b=>b.done&&b.st>=0&&b.st<1).indexOf(p)+1;z.valid++;z.rank+=k;z.wins+=k===1;z.finish+=p.finish;}
 }
 z.rank/=z.valid;z.finish/=z.valid;rows.push(z);
}
return rows;`;
const rows=new Function(core+run)();console.log(JSON.stringify(rows,null,2));
if(rows.some(x=>x.valid!==x.n||x.ownErrors||x.timeouts))process.exitCode=1;
if(rows.some(x=>x.otherErrors))console.error('Unresolved CPU anomalies; not a release gate pass.');
