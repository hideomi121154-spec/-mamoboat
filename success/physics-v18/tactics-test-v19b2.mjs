import {readFileSync} from 'node:fs';
const h=readFileSync(new URL('../race-lab-v19b2.html',import.meta.url),'utf8');
const core=h.slice(h.indexOf('const DT='),h.indexOf('const $='));
const check=`let out={};for(let strategy of ['baseline','distance']){out[strategy]={};for(let g of ['PERFECT','GOOD','MISS']){let z={complete:0,finish:0,rank:0,wins:0,ticks:0,errors:0};for(let i=151;i<=180;i++){let r=initRace('GOOD',701*i,true,'play',PROFILES.balanced);r.strategy=strategy;while(!r.done){let c=chance(r);if(c&&c.v>=(g==='PERFECT'?.5:g==='GOOD'?.72:.93))applyHit(r,c.kind,c.v);advance(r);}let p=r.boats[3];z.complete+=!r.timeout;z.finish+=p.finish/30;z.rank+=(validOrder(r).indexOf(p)+1)/30;z.wins+=validOrder(r)[0]?.id===4;z.ticks+=r.contactTicks;z.errors+=r.boats.reduce((a,b)=>a+b.violations+b.reverse+b.gateErrors+b.poseErrors,0);}out[strategy][g]=z;}}return out;`;
console.log(JSON.stringify(new Function(core+check)(),null,2));
