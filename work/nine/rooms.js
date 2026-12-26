const rooms=[],names9=['Атлас','Нева','Вега','Полюс','Каскад','Орион','Лотос','Искра','Север'],tones=['#248b74','#216d85','#424f94','#397762','#246b7e','#5b548d','#217c6d','#37568b','#217c87'];
let lobby=true;
const personal=R=>R.h.actor===0&&!R.cfg.watch;
const isReady=R=>!R.h.done&&!personal(R)||R.h.done&&R.auto;
const describeSeat=(R,i)=>!i&&!R.cfg.watch?'Вы':personalities[i].name;
const seatsXY=()=>N===9?[[50,89],[23,83],[11,56],[17,24],[39,12],[61,12],[83,24],[89,56],[77,83]]:[[50,89],[15,72],[15,28],[50,11],[85,28],[85,72]];
function miniature(R){
 const h=R.h,idx=R.idx,now=personal(R),p=h.players[0],vio=h.paid;
 const winner=all().filter(i=>vio[i]).map(i=>describeSeat(R,i)).join(' + ');
 const action=h.done?winner+' · '+num(sum(vio))+(h.pots.length===1?' · '+combination(h.pots[0].score):''):now?'Ваш ход':describeSeat(R,h.actor)+' ходит';
 const seat=seatsXY().map(([x,y],i)=>{
  let w=h.players[i],text=w.fold?'Фолд':w.last&&w.last.key!=='back'&&!h.done?(['sb','bb'].includes(w.last.key)?w.last.key.toUpperCase():eventLabel(w.last))+(w.round?' '+num(w.round):''):num(w.chips);
  return '<span class="dotseat '+(w.fold?'out':h.actor===i?'active':vio[i]?'victor':'')+'" style="left:'+x+'%;top:'+y+'%">'+describeSeat(R,i)+'<em>'+text+'</em></span>'
 }).join('');
 let button=$('room'+idx);button.className='mini'+(now?' waiting':'');button.style.setProperty('--tone',tones[idx]);
 button.innerHTML='<span class="cap"><strong>'+String(idx+1).padStart(2,'0')+' · '+names9[idx]+'</strong><span class="sp"></span><small>№ '+h.id+'</small><small class="'+(!R.cfg.watch?'mint':'')+'">'+(R.cfg.watch?'Боты':suits(p.cards))+'</small></span><div class="tiny"><span class="oval"></span>'+seat+'<span class="center tinyPot"><i class="chip"></i>'+num(pot(h))+'</span><span class="center tinyCards">'+[0,1,2,3,4].map(i=>card(h.board[i])).join('')+'</span><span class="center tinyMark">'+(h.done?'Итог':streets[h.stage])+'</span></div><div class="foot"><b class="'+(now?'mint':h.done?'gold':'')+'">'+action+'</b><span class="sp"></span><small>Открыть ↗</small></div>'
 showCards(button,h,true)
}
function heading(){
 let waiting=rooms.filter(personal);
 $('back').hidden=$('modeBtn').hidden=$('openHands').hidden=lobby;
 $('heading').textContent=lobby?'Девять столов':(T.idx+1)+' · '+names9[T.idx];
 $('mode').textContent=lobby?N+' мест · '+(waiting.length?'Ждут хода · '+waiting.length:'Идёт игра'):T.cfg.watch?'Наблюдение':'Вы и '+(N-1)+' ботов';
 $('modeBtn').textContent=T.cfg.watch?'Играть самому':'Наблюдать';
 $('pause').textContent=paused?'▶ Продолжить':'Ⅱ Пауза';
 $('step').disabled=!lobby&&personal(T);
 $('configure').textContent=lobby?'Настройки':'Состав';
 $('other').hidden=lobby||!waiting.some(r=>r!==T);
 $('other').textContent='Ваш ход · '+(1+(waiting.find(r=>r!==T)?.idx??0))+' →'
}
function render(){
 heading();
 if(lobby){rooms.forEach(miniature);return}
 see=T.see;autoNext=T.auto;
 felt();analyze();dock();feed();stats();brain()
}
function selectRoom(R){
 if(!lobby)T.auto=autoNext;
 if(lobby&&R)rooms.forEach(r=>clearCards($('room'+r.idx)));
 if(!R)clearCards($('stage'));
 if(R)T=R;
 lobby=!R;$('detail').hidden=lobby;$('lobby').hidden=!lobby;
 tab='moves';render();schedule();window.scrollTo(0,0)
}
function delay(R){return R.h.done?Math.max(1450,Number($('speed').value)*2):Number($('speed').value)}
function resetClock(R){R.due=performance.now()+delay(R)}
function tickRoom(R){
 if(R.h.done){deal(R)}
 else if(!personal(R))apply(R,decide(observe(R)));
 resetClock(R)
}
function pulse(){
 const now=performance.now();
 if(paused||busy||document.querySelector('dialog[open]'))return;
 let draw=false;
 for(let R of rooms)if(isReady(R)&&R.due<=now){
  tickRoom(R);
  if(lobby)miniature(R);else if(R===T)draw=true
 }
 if(draw)render();else heading();
 schedule()
}
function schedule(){
 clearTimeout(timer);
 if(!lobby)T.auto=autoNext;
 if(paused||busy||document.querySelector('dialog[open]'))return;
 const times=rooms.filter(isReady).map(r=>r.due);
 if(times.length)timer=setTimeout(pulse,Math.max(1,Math.min(...times)-performance.now()))
}
function human(m){
 if(!personal(T)||busy)return;apply(T,m);resetClock(T);render();schedule()
}
function next(){if(!T.h.done)return;tickRoom(T);render();schedule()}
function skip(){
 clearTimeout(timer);
 while(!T.h.done&&!personal(T))tickRoom(T);
 render();schedule()
}
async function batch(){
 if(busy||!T.cfg.watch)return;
 clearTimeout(timer);paused=true;busy=true;
 const target=T.stats[0].hands+20;
 document.body.inert=true;
 try{
  while(T.stats[0].hands<target){
   if(T.h.done)deal(T);
   while(!T.h.done)tickRoom(T);
   $('series').textContent='Осталось '+(target-T.stats[0].hands);await new Promise(r=>setTimeout(r,5))
  }
 }finally{document.body.inert=false;busy=false;render()}
}
function newTable(idx,c){
 const R=tableState({...c,start:(N-3+idx)%N});R.idx=idx;R.auto=c.watch;R.see=false;
 deal(R);resetClock(R);return R
}
function resetRooms(c,mode){
 rooms.length=0;
 for(let j=0;j<9;j++){
  const seats=c.seats.map(s=>({...s}));
  rooms.push(newTable(j,{...c,watch:mode==='ai'||mode==='one'&&j>0,seats}))
 }
 T=rooms[0];$('rooms').innerHTML=rooms.map(r=>'<button id="room'+r.idx+'" data-room="'+r.idx+'" class="mini"></button>').join('');
 $('detail').classList.toggle('nine',N===9);
 paused=false;selectRoom(null)
}
function configure(switchMode=false){
 clearTimeout(timer);configDraft=structuredClone(T.cfg);
 $('control').innerHTML=lobby?'<option value="one">Играть за первым столом</option><option value="me">Играть за всеми</option><option value="ai">Только боты</option>':'<option value="me">Играть самому</option><option value="ai">Наблюдать</option>';
 let mode=lobby?(rooms.every(r=>r.cfg.watch)?'ai':rooms.every(r=>!r.cfg.watch)?'me':'one'):(T.cfg.watch!==switchMode?'ai':'me');
 $('control').value=mode;configDraft.watch=mode==='ai';
 $('seatsN').hidden=!lobby;$('seatsN').value=N;
 $('resetNotice').textContent=lobby?'Начнётся новая сессия на всех девяти столах.':'Сбросится только стол «'+names9[T.idx]+'».';
 $('settings').querySelector('h2').textContent=lobby?'Все девять столов':'Стол «'+names9[T.idx]+'»';
 $('buy').value=configDraft.buy;
 $('preset').value=Object.keys(presetLevels).find(k=>presetLevels[k].slice(0,N).join()===configDraft.seats.map(s=>s.level).join())||'custom';
 roster();$('settings').showModal()
}
$('seatsN').onchange=()=>{
 let n=+$('seatsN').value;
 configDraft.seats=Array.from({length:n},(_,i)=>configDraft.seats[i]||{style:i,level:presetLevels[$('preset').value]?.[i]||3});roster()
};
$('setup').onsubmit=e=>{
 e.preventDefault();configDraft.buy=+$('buy').value;$('settings').close();
 if(lobby){N=+$('seatsN').value;resetRooms(configDraft,$('control').value)}
 else{rooms[T.idx]=T=newTable(T.idx,configDraft);autoNext=T.auto;tab='moves';render();schedule()}
};
$('configure').onclick=()=>configure();$('modeBtn').onclick=()=>configure(true);
$('pause').onclick=()=>{paused=!paused;rooms.forEach(resetClock);render();schedule()};
$('step').onclick=()=>{paused=true;clearTimeout(timer);for(let R of lobby?rooms:[T])if(!personal(R))tickRoom(R);render()};
$('speed').onchange=()=>{rooms.forEach(resetClock);schedule()};
$('back').onclick=()=>selectRoom(null);
$('other').onclick=()=>selectRoom(rooms.find(r=>r!==T&&personal(r)));
$('rooms').onclick=e=>{let b=e.target.closest('[data-room]');if(b)selectRoom(rooms[+b.dataset.room])};
$('sessionSave').onclick=()=>{
 let a=document.createElement('a');a.download='river-nine-session.json';
 a.href=URL.createObjectURL(new Blob([JSON.stringify(rooms.map(r=>({name:names9[r.idx],config:r.cfg,statistics:r.stats,hands:r.archive})),null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
};
