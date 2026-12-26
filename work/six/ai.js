const startValues=(()=>{
 const deck=shuffled(()=>.5),values=[];
 function rank(a,b){
  const u='--23456789TJQKA'.indexOf(a[0]),v='--23456789TJQKA'.indexOf(b[0]),hi=Math.max(u,v),lo=Math.min(u,v),gap=hi-lo;
  if(!gap)return 13+hi*1.12;
  return hi+.51*lo+(a[1]===b[1]?2.1:0)+(gap===1?1.35:gap===2?.55:0)+(hi===14?1.35:0)
 }
 for(let i=0;i<52;i++)for(let j=i+1;j<52;j++)values.push(rank(deck[i],deck[j]));
 return cards=>values.filter(x=>x>rank(...cards)).length/1326
})();
function botView(T){
 const h=T.h,i=h.actor;
 return {i,legal:legal(h),cards:h.players[i].cards.slice(),stage:h.stage,board:h.board.slice(),position:after(i,-h.btn),
  active:live(h).length,canAct:live(h).filter(p=>p.chips).length,
  previous:T.stats.map(s=>({...s})),moves:h.events.map(e=>({...e})),profile:{...T.cfg.seats[i]}}
}
function decide(v,random=Math.random){
 const {cards,stage,board,profile,moves,i,position,active,canAct}=v,l=v.legal;
 const t=personalities[profile.style],skill=(profile.level-1)/5;
 const call={type:'call'},drop=l.due?{type:'fold'}:call;
 const raises=moves.filter(e=>e.stage===stage&&['raise','bet'].includes(e.key));
 const last=raises.at(-1),caller=last&&v.previous[last.i];
 const pos=[1,-.8,-.4,-1,-.28,.6][position];
 const bias=caller&&caller.hands>=6?clamp((caller.pfr+3)/(caller.hands+15)-.18,-.12,.15)*skill:0;
 const err=(random()+random()-1)*(.36-.32*skill);
 const risk=l.call/(l.pot+l.call);
 function raise(wanted){
  if(!l.canRaise)return call;
  let to=clamp(Math.round(wanted),l.min,l.cap);if(to>l.cap*.83)to=l.cap;
  return {type:'raise',to}
 }
 if(!stage){
  let top=startValues(cards);
  let perceived=clamp(top+err,0,1);
  let limit=.32+t.loose+skill*pos*.10+(1-skill)*.115;
  if(!raises.length){
   if(perceived>limit&&random()>t.bluff*.46)return drop;
   if(l.canRaise&&(perceived<.026||random()<t.agg*(1.07+skill*.26))&&!(profile.style===3&&perceived<.045&&random()<.58)){
    let limps=moves.filter(e=>e.key==='call').length;
    return raise(BB*(1.85+1.5*t.size+limps*.72+random()*.46))
   }
   return call
  }
  let defend=limit*.69+((position===2||position===0)?.07:0)+t.stick+bias-(risk-.24)*(.72+skill*.28)-.055*(raises.length-1)-.034*Math.log2(Math.max(1,l.price/(3*BB)));
  let premium=.012+(.045+t.loose*.07)/raises.length;
  if(perceived<Math.max(.013,premium)||random()<t.bluff*.15/raises.length&&perceived<.21){
   if(l.canRaise&&raises.length<4&&(perceived<.014||random()<.4+t.agg*.6))return raise(l.price*(2.15+t.size+.4*random()));
   return call
  }
  if(perceived>Math.max(.022,defend)&&random()>.08*(1-skill))return drop;
  return call
 }
 const samples=[72,145,260,470,820,1550][profile.level-1];
 let eq=equityEngine([...cards,...board],active-1,'',samples,true).eq;
 let checked=moves.some(e=>e.stage===stage&&e.i===i&&e.key==='check');
 let lead=1/active;
 let texture=board.some(a=>board.filter(b=>a[1]===b[1]).length>=3);
 let pressure=(.035+.035*stage+.046*(raises.length-1)+.09*(l.call/Math.max(1,l.pot))+(texture?.015:0))*skill;
 let adjusted=clamp(eq+err+(1-skill)*.055+pos*.02*skill+(l.due?bias-pressure:0),0,1);
 let size=t.size*(.8+random()*.45)+(skill>.5&&eq>.88?.11:0);
 let bet=()=>raise(l.price+(l.pot+l.call)*size);
 let canBluff=canAct===active&&raises.length<2;
 let bluff=canBluff?t.bluff*(1+pos*.33)/(active-1):0;
 if(!l.due){
  if(!l.canRaise)return call;
  if(profile.style===3&&eq>lead+.18&&stage<3&&random()<.7)return call;
  if(adjusted>lead+.09&&random()<t.agg*.84+adjusted*.29||adjusted<lead&&random()<bluff)return bet();
  return call
 }
 if(l.canRaise&&raises.length<3){
  let strong=Math.max(.56,lead+.23)+raises.length*.025;
  if(adjusted>strong&&random()<t.agg+.11+(checked&&profile.style===3?.43:0))return bet();
  if(adjusted<lead&&random()<bluff*.26)return bet()
 }
 let margin=.035+(active-2)*.012+(stage===3?0:.018)-t.stick;
 if(adjusted>=risk+margin||random()<(1-skill)*.08)return call;
 return drop
}
