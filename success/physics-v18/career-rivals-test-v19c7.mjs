import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../race-lab-v19c7.html',import.meta.url),'utf8');
const core=html.slice(html.indexOf('const DT='),html.indexOf('const $='));
const run=`
const out=[];
for(const [label,profile,target] of [['mid',{start:65,turn:65,motor:50,judgment:50,stamina:50},.5],['trained',{start:90,turn:90,motor:90,judgment:50,stamina:100},.5],['trainedGood',{start:90,turn:90,motor:90,judgment:50,stamina:100},.72]])for(const tier of [1,9]){
 const z={label,tier,n:0,wins:0,rank:0,valid:0,errors:0,ownErrors:0,contacts:0,styles:{},winners:{},anomalies:[]};
 for(let m=tier;m<tier+4;m++)for(const lane of [0,3,5]){
  const r=enableCareerBalance(enableCareerRivals(enableTurnSeries(initRace('GOOD',701+m*7919,true,'play',profile,lane)),m));r.strategy='approach';
  if(new Set(r.boats.filter(b=>!b.isPlayer).map(b=>b.rivalId)).size!==5)throw Error('roster');
  while(!r.done){const c=chance(r);if(c&&c.v>=target)applyHit(r,c.kind,c.v);advance(r);}
  const p=r.boats[lane],err=b=>b.violations+b.reverse+b.gateErrors+b.poseErrors;
  z.n++;z.errors+=r.boats.reduce((s,b)=>s+err(b),0);z.ownErrors+=err(p);z.contacts+=r.contacts;
  for(const b of r.boats)if(err(b))z.anomalies.push({seed:r.seed,player:lane+1,boat:b.id,rival:b.rivalId,pose:b.poseErrors,gate:b.gateErrors,reverse:b.reverse,violations:b.violations});
  for(const e of r.events){const b=r.boats[e.id-1];if(b?.rivalStyle&&['outside','inside','cross','escape'].includes(e.kind)){let s=z.styles[b.rivalStyle]??={};s[e.kind]=(s[e.kind]||0)+1;}}
  if(p.done&&p.st>=0&&p.st<1){const o=orderRace(r).filter(b=>b.done&&b.st>=0&&b.st<1),rank=o.indexOf(p)+1;z.valid++;z.wins+=rank===1;z.rank+=rank;let winner=o[0].rivalId||'player';z.winners[winner]=(z.winners[winner]||0)+1;}
 }
 z.rank/=z.valid;out.push(z);
}
return out;`;
const out=new Function(core+run)();console.log(JSON.stringify(out,null,2));
if(out.some(x=>x.valid!==x.n||x.ownErrors))process.exitCode=1;
if(out.some(x=>x.errors))console.error('CPU anomalies unresolved; not release-ready');
