const assert=require('node:assert/strict');
let seed=305412;function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
let config={seats:all().map(i=>({style:i,level:i+1})),buy:1000,watch:true};
function testPots(totals,fold,values,board){
 let h={players:totals.map((total,i)=>({i,fold:fold.includes(i),total,round:total,chips:0,cards:values[i].split(' ')})),events:[],pots:[],paid:totals.map(()=>0),btn:0,board:board.split(' ')};
 award(h);return h
}
let h=testPots([100,250,300,250],[3],['Ac As','Kd Kc','7h 7c','9s 9h'],'2d 3h 8h Tc Js');
assert.deepEqual(h.paid,[400,450,0,0]);assert.equal(h.players[2].chips,50);
assert.deepEqual(testPots([5,5,5],[2],['2d 3h','9s 7d','Kh 3s'],'Ts Js Qs Ks As').paid,[7,8,0]);
let T=tableState(config), count=0,allins=0,side=0,shows=0;
T.stacks[0]=15;deal(T,random);assert.equal(T.h.actor,5);apply(T,{type:'call'});apply(T,{type:'raise',to:15});
for(let i=0;i<4;i++)apply(T,{type:'call'});assert.equal(T.h.actor,5);assert(!legal(T.h).canRaise);
T=tableState(config);
for(let n=0;n<Number(process.argv[2]||300);n++){
 let h=deal(T,random);assert.equal(new Set(h.players.flatMap(p=>p.cards).concat(h.deck)).size,52);
 let turns=0;
 while(!h.done){
  const l=legal(h);assert(l&&l.call>=0);assert(h.players[h.actor].chips&&!h.players[h.actor].fold);assert(++turns<150);
  let v=botView(T);assert(!('deck' in v));assert(!('players' in v));assert.equal(v.cards.length,2);
  let d=decide(v,random);
  if(n%7===0&&l.canRaise&&random()<.2)d={type:'raise',to:l.cap};
  apply(T,d);count++;
  assert.equal(sum(h.starting),sum(h.players.map(p=>p.chips))+(h.done?0:pot(h)));
  assert(h.players.every(p=>p.chips>=0&&p.total>=0));
 }
 assert.equal(sum(T.stats.map(s=>s.profit)),0);assert.equal(sum(h.paid),pot(h));
 allins+=Number(h.events.some(e=>e.allin));side+=Number(h.pots.length>1);shows+=Number(live(h).length>1)
}
console.log(T.id,{count,allins,side,shows});console.table(T.stats.map((s,i)=>({style:personalities[i].name,hands:s.hands,vpip:s.vpip,pfr:s.pfr,raise:s.raise,bet:s.bet,call:s.call,profit:s.profit})))
