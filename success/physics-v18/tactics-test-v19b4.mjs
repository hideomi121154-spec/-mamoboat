import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../race-lab-v19b4.html',import.meta.url),'utf8');
const core=html.slice(html.indexOf('const DT='),html.indexOf('const $='));
const run=`let out={};for(let g of ['PERFECT','GOOD','MISS']){let z={complete:0,finish:0,rank:0,wins:0,ticks:0,contacts:0,errors:0};for(let i=1;i<=100;i++){let r=initRace('GOOD',701*i,true,'play',PROFILES.balanced);r.strategy='approach';while(!r.done){let c=chance(r);if(c&&c.v>=(g==='PERFECT'?.5:g==='GOOD'?.72:.93))applyHit(r,c.kind,c.v);advance(r);}let p=r.boats[3];z.complete+=!r.timeout;z.finish+=(p.finish||0)/100;z.rank+=(validOrder(r).indexOf(p)+1)/100;z.wins+=validOrder(r)[0]?.id===4;z.ticks+=r.contactTicks;z.contacts+=r.contacts;z.errors+=r.boats.reduce((a,b)=>a+b.violations+b.reverse+b.gateErrors+b.poseErrors,0);}out[g]=z;}return out;`;
console.log(JSON.stringify(new Function(core+run)(),null,2));
