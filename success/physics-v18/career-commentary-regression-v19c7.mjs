import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../race-lab-v19c7.html',import.meta.url),'utf8');
const core=html.slice(html.indexOf('const DT='),html.indexOf('const $='));
const camera=html.slice(html.indexOf('function broadcastShot('),html.indexOf('const shotNames='));
const run=`
const z={n:0,valid:0,identical:0,final:0,climax:0,errors:0,kinds:{}};
for(let month of [1,6,12])for(let lane=0;lane<6;lane++){
 const make=()=>{const r=enableCareerBalance(enableCareerRivals(enableTurnSeries(initRace('GOOD',701+month*7919,true,'play',{start:70,turn:70,motor:65,judgment:50,stamina:90},lane)),month));r.strategy='approach';return r;};
 const a=make(),b=make(),c=createCommentary();
 while(!a.done){const ch=chance(a);if(ch&&ch.v>=.5)applyHit(a,ch.kind,ch.v);advance(a);observeCommentary(a,c);}
 while(!b.done){const ch=chance(b);if(ch&&ch.v>=.5)applyHit(b,ch.kind,ch.v);advance(b);}
 z.n++;z.identical+=JSON.stringify(a)===JSON.stringify(b);z.valid+=a.boats.every(x=>x.done);
 const expected=orderRace(a).filter(x=>x.done&&eligibleBoat(x));
 z.final+=c.result.rank===expected.indexOf(a.boats[lane])+1&&c.result.winner===expected[0].id&&c.result.reactions.length===5;
 z.climax+=c.seen.has('lastturn')&&c.seen.has('laststraight');z.errors+=a.boats.reduce((s,x)=>s+x.poseErrors+x.gateErrors+x.reverse+x.violations,0);
 for(const l of c.lines)z.kinds[l.kind]=(z.kinds[l.kind]||0)+1;
}
return z;`;
const z=new Function(core+run)();
const edges=`
const rows=[];
for(const status of ['F','L','不完','valid']){
 const r=enableCareerRivals(initRace('GOOD',701,true,'play',PROFILES.balanced,3),1),p=r.boats[3];
 for(const b of r.boats){b.st=.10;b.done=true;b.finish=60+b.id;}
 p.st=status==='F'?-.1:status==='L'?1.1:status==='不完'?null:.1;p.done=status!=='不完';r.done=true;
 const c=createCommentary();observeCommentary(r,c);observeCommentary(r,c);
 if(c.result.status!==(status==='valid'?null:status)||c.result.rank!==(status==='valid'?4:null)||c.lines.length!==1||c.result.reactions.length!==5)throw Error('result edge '+status);
 rows.push({status,result:c.result.rank,winner:c.result.winner,line:c.current});
}
const r=enableTurnSeries(initRace('GOOD',701,true,'play',PROFILES.balanced,3)),p=r.boats[3];
r.t=60;p.s=TURN_MARKS[5]-40;
if(broadcastShot(r,'pov').kind!=='pov'||broadcastShot(r,'auto').kind!=='chase')throw Error('input camera');
p.turnResults[5]={result:'GOOD'};
if(broadcastShot(r,'auto').kind!=='turn'||broadcastShot(r,'pov').kind!=='pov')throw Error('climax camera');
return rows;`;
const edgeResults=new Function(core+'let night=true,fireworksEnabled=true;'+camera+edges)();
console.log(JSON.stringify({z,edgeResults},null,2));
if(z.identical!==18||z.final!==18||z.climax!==18||z.valid!==18||z.errors)process.exitCode=1;
