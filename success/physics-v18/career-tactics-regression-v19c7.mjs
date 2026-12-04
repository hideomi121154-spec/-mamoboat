import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../race-lab-v19c7.html',import.meta.url),'utf8');
const core=html.slice(html.indexOf('const DT='),html.indexOf('const $='));
const block=core.slice(core.indexOf('// Bounded style preference'),core.indexOf('function enableCareerBalance('));
if(!block.includes('function rivalLaneBias('))throw Error('bias anchor missing');
const run=`
const z={n:0,valid:0,errors:0,contacts:0,wins:0,moves:{},fails:[],finish:[]};
for(let m=1;m<=12;m++)for(let lane of [0,2,3,5]){
 const profile=m<=4?{start:35,turn:35,motor:45,judgment:50,stamina:100}:m<=8?{start:65,turn:65,motor:60,judgment:50,stamina:80}:{start:90,turn:90,motor:90,judgment:50,stamina:100};
 const r=enableCareerBalance(enableCareerRivals(enableTurnSeries(initRace('GOOD',701+m*7919,true,'play',profile,lane)),m));r.strategy='approach';
 while(!r.done){
  const c=chance(r);if(c&&c.v>=(m%3===0?.72:.5))applyHit(r,c.kind,c.v);
  const before=r.boats.map(b=>b.target);advance(r);
  for(const b of r.boats){
   if(!b.rivalStyle||b.target===before[b.id-1])continue;
   const a=z.moves[b.rivalStyle]??={in:0,out:0,firstOut:0,straightOut:0,entryIn:0},c=corner(b.s);
   if(b.target<before[b.id-1]){a.in++;if(c.d>=-65&&c.d<12)a.entryIn++;}
   else{a.out++;if(b.s>=0&&b.s<L+12)a.firstOut++;if(c.brake<.1)a.straightOut++;}
  }
 }
 const p=r.boats[lane];z.n++;z.valid+=r.boats.every(b=>b.done)&&p.st>=0&&p.st<1;z.wins+=orderRace(r)[0]===p;z.contacts+=r.contacts;z.finish.push(r.boats.map(b=>b.finish));
 for(const b of r.boats){const e=b.poseErrors+b.gateErrors+b.reverse+b.violations;z.errors+=e;if(e)z.fails.push({m,lane,boat:b.id,e});}
}
return z;`;
const controlled=`
const rows=[];
for(const [phase,s,oppLane,gap,top] of [['first',20,3,30,26],['straight',L+ARC+80,3,30,26],['entry',L-20,6,30,24],['blocked',20,3,5,26]]){
 const r=initRace('GOOD',701,true,'play',PROFILES.balanced,3),b=r.boats[3],o=r.boats[0];
 Object.assign(b,{s,lane:3,target:3,command:3,top,v:22,ability:{...PROFILES.balanced}});
 Object.assign(o,{s:s+gap,lane:oppLane,target:oppLane,command:oppLane,top:24,v:22});
 for(const style of [null,'start','motor','turn','tactics','champion']){b.rivalStyle=style;rows.push({phase,style,...decide(b,[b,o],new Map([[b.id,b.target],[o.id,o.target]]),'reserve')});}
}
return rows;`;
const b=new Function(core.replace(block,'function rivalLaneBias(){return 0;}\n')+run)(),n=new Function(core+run)(),decisions=new Function(core+controlled)();
const {finish:bf,...bs}=b,{finish:nf,...ns}=n;
const changedRaces=nf.filter((x,i)=>JSON.stringify(x)!==JSON.stringify(bf[i])).length;
console.log(JSON.stringify({baseline:bs,trial:ns,changedRaces,decisions},null,2));
const get=(phase,style)=>decisions.find(x=>x.phase===phase&&x.style===style)?.target;
if(n.errors||n.valid!==n.n||n.contacts>b.contacts+5||get('first','start')!==6||get('straight','motor')!==6||decisions.some(x=>x.phase==='blocked'&&x.target!==3))process.exitCode=1;
