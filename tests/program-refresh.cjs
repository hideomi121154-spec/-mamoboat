const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const core = require('../dev/core.js');
const source = fs.readFileSync(__dirname + '/../dev/app.js', 'utf8');
const today = require('../dev/data/today.json');
const names = require('../dev/racer-names.json');
const date = today.date;
const codes = ['12','15','24'].filter(c => today.venues.find(v => v.code === c).active);
if (!codes.length) codes.push(today.venues.find(v => v.active).code);
const partial = structuredClone(today);
for (const v of partial.venues) if (codes.includes(v.code)) Object.assign(v, {active:false, schedulePending:true, races:[]});
const context = {
  C: {...core, jstDate:()=>date}, liveLoaded:false, fetchLiveRaceFacts:async()=>null,
  applyLiveRaceFacts:()=>{}, console, fetch:async path => ({
    ok:true, json:async()=>structuredClone(path.startsWith('racer-names') ? names :
      path.startsWith('data/today') ? partial : context.backup)
  })
};
vm.runInNewContext(source.slice(source.indexOf('  function awaitingProgram'),source.indexOf('  async function loadOfficialData')),context);
(async()=>{
  context.backup = today;
  const restored = await context.fetchDataset(date);
  assert(core.validateDataset(restored));
  for (const code of codes) assert.equal(restored.venues.find(v=>v.code===code).races.length,12);
  context.backup = {...today,date:'1999-12-31'};
  const pending = await context.fetchDataset(date);
  assert(pending.venues.find(v=>v.code===codes[0]).schedulePending);
  context.liveLoaded = true;
  context.DATA = restored;
  assert((await context.fetchDataset(date)).venues.find(v=>v.code===codes[0]).active);
  const entries = [{name:'濱野谷憲',racerNumber:3590},{name:'別人太郎',racerNumber:3590}];
  await context.expandProgramNames({venues:[{races:[{entries}]}]});
  assert.deepEqual(entries.map(e=>e.name),['濱野谷憲吾','別人太郎']);
  console.log('program refresh OK');
})().catch(e=>{console.error(e);process.exitCode=1});
