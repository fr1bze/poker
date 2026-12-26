const assert=require('node:assert/strict');
let seed=17350;function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
assert.equal(Object.keys(chart).length,169);
let totals={actions:0,post:0,hands:0,allins:0,side:0,show:0},elapsed=Date.now();
for(N of [9,6]){
 let t=tableState({seats:all().map(i=>({style:i,level:3})),buy:1000,watch:true});
 for(let j=0;j<+process.argv[2];j++){
  let h=deal(t,random),steps=0;
  while(!h.done){
   const v=observe(t);assert(!('deck' in v));assert(v.players.every(p=>!p.cards));assert(v.moves.every(p=>!p.read));
   const m=decide(v,random);if(h.stage){assert(m.read.done);assert(m.read.eq>=0&&m.read.eq<=1);assert(m.read.options.every(o=>Number.isFinite(o.score)));totals.post++}
   if(j%9===5&&legal(h).canRaise&&random()<.23)apply(t,{type:'raise',to:legal(h).cap});else apply(t,m);
   assert(++steps<200);
   assert.equal(sum(h.starting),sum(h.players.map(p=>p.chips))+(h.done?0:pot(h)));totals.actions++
  }
  totals.hands++;totals.allins+=Number(h.events.some(e=>e.allin));totals.side+=Number(h.pots.length>1);totals.show+=Number(live(h).length>1);
  assert.equal(sum(h.paid),pot(h));assert.equal(sum(t.stats.map(s=>s.profit)),0)
 }
 console.log(N,Date.now()-elapsed,t.stats.map(p=>[p.vpip,p.pfr,p.profit]))
}
console.log(totals)
