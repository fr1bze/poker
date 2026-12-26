const $=id=>document.getElementById(id);
let T,paused=false,timer=null,tab='moves',see=false,autoNext=false,busy=false,configDraft,initial=true,batchLeft=0;
const presetLevels={mixed:[3,1,2,4,5,6],easy:[2,1,1,2,1,2],mid:[3,3,4,3,4,3],pro:[6,5,5,6,6,5]};
const def={buy:1000,watch:false,start:3,seats:all().map(i=>({style:i,level:presetLevels.mixed[i]}))};
const pct=x=>(x*100).toFixed(1).replace('.',',')+'%',num=x=>x.toLocaleString('ru-RU'),plus=x=>(x>0?'+':'')+num(x);
const posNames=['BTN','SB','BB','UTG','HJ','CO'];
const pos=i=>posNames[after(i,-T.button)],me=i=>i===0&&!T.cfg.watch,profile=i=>personalities[T.cfg.seats[i].style],nameOf=i=>me(i)?'Вы':personalities[i].name;
const glyph={s:'♠',c:'♣',h:'♥',d:'♦'},pretty=c=>(c[0]==='T'?'10':c[0])+glyph[c[1]];
const suits=cs=>cs.map(pretty).join(' ');
const cache=new Map();
function avatar(i){
 if(i===-1)return '<svg class="portrait" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="#225d5b"/><path d="M32 10C27 20 12 27 12 37a11 11 0 0 0 18 8l-5 9h14l-5-9a11 11 0 0 0 18-8C52 27 37 20 32 10" fill="#82f7cd"/></svg>';
 const bg=['#417e93','#a26a97','#7372bc','#bb774f','#368579','#526798'][i],hair=['#213048','#47243c','#7e482c','#161f32','#182337','#a13f2d'][i],skin=['#dca27b','#f4be99','#edb78a','#b97857','#bc7953','#f7c4a4'][i];
 const cuts=['M12 30Q6 10 24 11L23 5L35 9L46 5Q60 18 50 32L43 19Q28 26 19 21L15 34Z','M11 45Q2 22 17 11Q29 1 43 9Q63 16 53 53L46 47L45 22Q27 14 18 29L15 51Z','M11 32Q8 23 14 16Q12 7 28 8Q46 1 52 18L51 31L46 24Q40 13 22 21L17 31Z','M10 41C2 45 4 31 7 27C0 16 16 11 17 13C15 3 35 1 38 7C48 0 56 13 54 18C65 21 55 42 51 39L46 25Q32 26 24 16Q22 25 15 26L14 44Z','M12 31Q6 7 31 8Q58 6 52 30L45 20Q30 24 17 19L16 32Z','M9 49Q0 24 16 10Q30 0 45 10Q61 20 54 50L45 44L45 25L33 17Q30 27 17 30L16 49Z'][i];
 return '<svg class="portrait" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="'+bg+'"/><path d="M3 70Q5 48 32 49Q58 49 61 70" fill="'+hair+'"/><path d="M25 42h14v11q-7 10-14 0Z" fill="'+skin+'"/><rect x="14" y="12" width="36" height="39" rx="17" fill="'+skin+'"/><path fill="'+hair+'" d="'+cuts+'"/><g fill="none" stroke="'+hair+'" stroke-width="2.4" stroke-linecap="round"><path d="M20 30l6 -1m12 0l6 1M24 34v2m16 -2v2"/>'+(i===2||i===5?'<path d="M32 34h-3m3 0h3"/><circle cx="23" cy="35" r="6"/><circle cx="41" cy="35" r="6"/>':'')+'</g>'+(i===4?'<path d="M14 31Q20 45 32 39Q44 45 50 31Q49 54 32 54Q14 53 14 31" fill="'+hair+'"/>':'')+'<path d="M27 43q5 '+[5,0,4,3,2,3][i]+' 10 -1" stroke="'+(i===4?'#ecaa8f':'#8c4544')+'" fill="none" stroke-linecap="round" stroke-width="2"/></svg>'
}
const avatarSet=[-1,...all()].map(avatar);
function face(i){return avatarSet[me(i)?0:i+1]}
function card(c){
 if(!c)return '<div class="card ghost">♠</div>';
 if(c==='back')return '<div class="card back">✦</div>';
 return '<div class="card '+('hd'.includes(c[1])?'red':'')+'">'+(c[0]==='T'?'10':c[0])+'<b>'+glyph[c[1]]+'</b></div>'
}
// Use the score that actually won each pot. Zero means the hand ended by folds.
function combination(score,full=false){
 if(!score)return 'Без вскрытия';
 const category=score>>20,high=(score>>16)&15;
 const name=category===8&&high===14?'Роял-флеш':suitNames[category];
 if(!full)return name;
 const faces=['','','2','3','4','5','6','7','8','9','10','J','Q','K','A'];
 const pattern=['11111','2111','221','311','','11111','32','41',''][category];
 const five=pattern?Array.from(pattern,(n,i)=>Array(+n).fill(faces[(score>>(16-4*i))&15])).flat()
  :Array.from({length:5},(_,i)=>faces[high-4+i]||'A');
 return name+' · '+five.join(' ');
}
function winLabel(h,i){
 const score=h.pots.find(q=>q.ids.includes(i))?.score;
 return (score?'<span>'+combination(score)+'</span>':'')+'<b>+'+num(h.paid[i])+'</b>';
}
function eventLabel(e){return e.allin?'Олл-ин':words[e.key]}
function eventSize(e){return e.key==='raise'||e.key==='bet'?e.total:e.add}
function table(headers,rows){return '<table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>'}
function felt(){
 const h=T.h,coords=[[50,89,89,50,65,50,65],[12,70,72,26,65,36,68],[12,32,28,26,35,36,29],[50,10,8,50,24,50,21],[88,32,28,74,35,64,29],[88,70,72,74,65,64,68]];
 const main=h.done&&h.pots[0].score;
 const street=main?'<span class="revealTitle">Вскрытие</span><span class="winningHand">'+combination(main,true)+'</span>':h.done?'Без вскрытия':streets[h.stage];
 let html='<div class="stageMark">Раздача № '+h.id+'</div><div class="stageMark right">6 игроков · 5 / 10</div>';
 html+='<div class="pot center"><i class="chip high"></i><span>Банк</span> <b>'+num(pot(h))+'</b></div><div class="board center">'+[0,1,2,3,4].map(i=>card(h.board[i])).join('')+'</div><div class="street center">'+street+'</div>';
 for(let p of h.players){
  let i=p.i,[x,y,m,a,b,ma,mb]=coords[i],win=h.paid[i]>0,turn=h.actor===i;
  const open=me(i)||T.cfg.watch&&see||h.done&&live(h).length>1&&!p.fold;
  let last=p.last,s=win?winLabel(h,i):p.fold?'Фолд':turn?me(i)?'Ваш ход':'Ходит':last?(['sb','bb'].includes(last.key)&&!last.allin?pos(i):eventLabel(last))+(eventSize(last)?' '+num(eventSize(last)):''):pos(i);
  if(!win&&h.done&&!p.fold)s=live(h).length>1?combination(best7([...p.cards,...h.board])):'';
  let pair=!p.fold||me(i)?'<div class="pair" style="opacity:'+(p.fold?.44:1)+'">'+p.cards.map(c=>card(open?c:'back')).join('')+'</div>':'';
  html+='<div class="seat '+(turn?'turn ':'')+(win?'won ':'')+(p.fold?'folded ':'')+(i===0?'hero ':i===3?'top ':'')+'" style="--x:'+x+'%;--y:'+y+'%;--mobile:'+m+'%">'+pair+
  '<button class="player" data-person="'+i+'" title="'+nameOf(i)+' · '+pos(i)+(me(i)?'':' · '+profile(i).type)+'">'+face(i)+'<div><strong>'+nameOf(i)+'</strong><span class="chips" data-before="'+num(p.chips-h.paid[i])+'">'+num(p.chips)+'</span></div><span class="lvl">'+(me(i)?pos(i):'Ур. '+T.cfg.seats[i].level)+'</span>'+(i===h.btn?'<span class="dealer">D</span>':'')+'</button><span class="label '+(turn?'act':win?'win':p.fold?'out':'')+'">'+s+'</span></div>';
  if(!h.done&&p.round)html+='<span class="wager" style="--a:'+a+'%;--b:'+b+'%;--ma:'+ma+'%;--mb:'+mb+'%"><i class="chip '+(p.round>=200?'high':p.round>=40?'mid':'')+'"></i>'+num(p.round)+'</span>'
 }
 $('field').innerHTML=html;showCards($('stage'),h)
}
function analyze(){
 const h=T.h,p=h.players[0],N=live(h).length-1,who=nameOf(0);
 let toggle=T.cfg.watch?'<button class="quiet" id="reveal">'+(see?'Скрыть карты':'Открыть карты')+'</button>':'<span class="pill">'+pos(0)+'</span>';
 let html='<div class="row"><h2>'+(h.done?'Результат':T.cfg.watch?(see?'Эквити игроков':'Шансы Феликса'):'Ваши шансы')+'</h2><div class="sp"></div>'+toggle+'</div>';
 if(h.done){
  let delta=h.paid[0]-p.total;
  html+='<div class="mt smallcaps">Итог · '+who+'</div><div class="amount '+(delta<0?'bad':'')+'">'+plus(delta)+'</div>'+
   h.pots.map((q,i)=>'<div class="sep"></div><div class="row"><small>'+(i?'Побочный '+i:q.ids.length>1?'Делёжка банка':'Основной банк')+'</small><div class="sp"></div><strong>'+q.ids.map(nameOf).join(', ')+' · '+num(q.amount)+'</strong></div><div class="potHand">'+combination(q.score,true)+'</div>').join('')

 }else if(T.cfg.watch&&see){
  const r=revealedOdds(h);
  html+='<div class="mt">'+live(h).sort((a,b)=>r.values[b.i]-r.values[a.i]).map(q=>'<div class="oddsrow"><b>'+nameOf(q.i)+'</b><span>'+suits(q.cards)+'</span><div><i style="width:'+100*r.values[q.i]+'%"></i></div><b>'+pct(r.values[q.i])+'</b></div>').join('')+'</div><div class="sep"></div><small>'+(r.exact?'Перебор':'Симуляции')+' · '+num(r.n)+' · По открытым рукам. Без учёта побочных банков и сброшенных карт.</small>'
 }else if(p.fold){
  html+='<div class="mt"><h3>Карты сброшены</h3><p class="note mt">'+suits(p.cards)+' · Вложено '+num(p.total)+' фишек. Осталось игроков — '+live(h).length+'.</p></div>'
 }else{
  let key=p.cards.concat(h.board).join()+'/'+N;
  if(!cache.has(key)){if(cache.size>240)cache.clear();cache.set(key,equityEngine(p.cards.concat(h.board),N))}
  const r=cache.get(key),colors=['#61e8b8','#ffce7e','#9295db'],rates=[r.win,r.tie,r.loss];
  html+='<div class="row mt"><div><div class="smallcaps">Эквити</div><div class="amount">'+pct(r.eq)+'</div></div><div class="sp"></div><div style="text-align:right"><small>Соперников — '+N+'</small><br><small>'+(r.exact?'Перебор':'Симуляции')+' · '+num(r.n)+'</small></div></div><div class="dist">'+rates.map((v,i)=>'<i style="width:'+v*100+'%;background:'+colors[i]+'"></i>').join('')+'</div><div class="three">'+rates.map((v,i)=>'<div><small><i class="dot" style="background:'+colors[i]+'"></i>'+['Победа','Делёжка','Поражение'][i]+'</small><b>'+pct(v)+'</b></div>').join('')+'</div><div class="sep"></div><small>Против случайных рук. Стили и закрытые карты соперников в расчёт не входят.</small>'
 }
 $('analysis').innerHTML=html
}
function moves(list){
 let current=-1,str='';
 for(let e of list){
  if(e.stage!==current){current=e.stage;str+='<div class="round">'+streets[e.stage]+'</div>'}
  let amount=eventSize(e);
  str+='<div class="event"><strong class="'+(me(e.i)?'mint':'')+'">'+nameOf(e.i)+'</strong><span>'+eventLabel(e)+'</span><b>'+(amount?(e.key==='raise'?'до ':'')+num(amount):'')+'</b></div>'
 }
 return str
}
function feed(){
 document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('on',x.dataset.tab===tab));
 let box=$('feed');
 if(tab==='bots'){
  let old=box.scrollTop;box.innerHTML=all().map(i=>'<div class="prof" data-person="'+i+'">'+face(i)+'<div><strong>'+nameOf(i)+'</strong><span>'+(me(i)?'Ваше место':profile(i).type+' · Ур. '+T.cfg.seats[i].level)+'</span></div><div class="sp"></div><small>'+pos(i)+'</small></div>').join('');box.scrollTop=old
 }else{
  box.innerHTML=moves(T.h.events);box.scrollTop=box.scrollHeight
 }
}
function stats(){
 $('num').textContent='Раздач — '+T.stats[0].hands;
 $('stats').innerHTML=table(['Участник','Стиль','Уровень','VPIP','PFR','Ставки','Рейзы','Коллы','Фолды','Победы','Результат'],T.stats.map((s,i)=>[
  '<button data-person="'+i+'"><strong>'+nameOf(i)+' ↗</strong></button>',me(i)?'—':profile(i).type,me(i)?'—':T.cfg.seats[i].level,s.hands?pct(s.vpip/s.hands):'—',s.hands?pct(s.pfr/s.hands):'—',s.bet,s.raise,s.call,s.fold,s.win,'<span class="'+(s.profit>0?'mint':s.profit<0?'bad':'')+'">'+plus(s.profit)+'</span>']))
}
function dock(){
 const h=T.h,b=$('dock');
 if(h.done){
  let q=h.pots[0],text=q.ids.map(nameOf).join(' и ')+' · '+num(q.amount)+' фишек';
  b.innerHTML='<div class="row"><div><div class="smallcaps gold">'+(h.pots.length>1?'Основной банк':q.ids.length>1?'Делёжка банка':'Банк выигран')+'</div><h2 class="mt" style="margin-top:5px">'+text+'</h2><div class="potHand">'+combination(q.score,true)+'</div></div><div class="sp"></div><button id="review">Разобрать</button><button class="primary" id="next">Следующая раздача →</button></div><div class="row mt"><small>'+nameOf(0)+' · '+plus(h.paid[0]-h.players[0].total)+' фишек</small><div class="sp"></div><label class="note"><input id="auto" type="checkbox" '+(autoNext?'checked':'')+'> Автораздача</label></div>';
  $('next').onclick=next;$('review').onclick=()=>review(T.archive.at(-1));$('auto').onchange=e=>{autoNext=e.target.checked;schedule()};return
 }
 let i=h.actor,l=legal(h);
 if(!me(i)){
  b.innerHTML='<div class="row"><div class="actionInfo">'+(paused?'Пауза · ':'Ходит ')+nameOf(i)+'</div><span class="pill">'+profile(i).type+' · Ур. '+T.cfg.seats[i].level+'</span><div class="sp"></div><button id="skip">'+(T.cfg.watch?'До конца раздачи':'Ускорить до моего хода')+'</button></div><div class="row mt"><span class="note">'+(paused?'Нажмите «Шаг» или «Продолжить».':profile(i).desc)+'</span><div class="sp"></div>'+(T.cfg.watch?'<button id="series" class="quiet">Сыграть 20 раздач →</button>':'')+'</div>';
  $('skip').onclick=skip;if($('series'))$('series').onclick=batch;return
 }
 let presets=l.price===BB&&!h.stage?[2.5,3,4]:[.5,.75,1];
 let heading='Ваш ход'+(l.due?' · доплатить '+num(l.call):' · можно сделать чек');
 b.innerHTML='<div class="row"><div class="actionInfo">'+heading+'</div><div class="sp"></div>'+(l.canRaise?'<div class="group">'+presets.map((x,j)=>'<button data-quick="'+j+'">'+(x>1?String(x).replace('.',',')+' ББ':x===1?'Банк':x===.5?'½ банка':'¾ банка')+'</button>').join('')+'<button data-quick="3">Олл-ин</button></div>':'')+'</div><div class="act betline">'+
 (l.due?'<button id="fold" class="fold">Фолд</button>':'')+'<button id="call" class="call">'+(l.call?(l.call===h.players[i].chips?'Олл-ин ':'Колл ')+num(l.call):'Чек')+'</button>'+
 (l.canRaise?'<input id="slider" aria-label="Сумма за улицу" class="slider" type="range" min="'+l.min+'" max="'+l.cap+'" value="'+l.min+'"><input id="raiseValue" aria-label="Ставка до" type="number" step="1" min="'+l.min+'" max="'+l.cap+'" value="'+l.min+'"><button id="raise" class="primary"></button>':'<small>Повышение недоступно</small>')+'</div>';
 if($('fold'))$('fold').onclick=()=>human({type:'fold'});
 $('call').onclick=()=>human({type:'call'});
 if(!l.canRaise)return;
 function amount(x,fromInput=false){
  let n=clamp(Math.round(Number(x)||0),l.min,l.cap);$('slider').value=n;if(!fromInput)$('raiseValue').value=n;
  $('raise').textContent=(n===l.cap?'Олл-ин до ':l.price?'Рейз до ':'Ставка ')+num(n);
  $('raise').disabled=fromInput&&Number(x)!==n
 }
 $('slider').oninput=e=>amount(e.target.value);$('raiseValue').oninput=e=>amount(e.target.value,true);
 $('raiseValue').onchange=e=>amount(e.target.value);
 document.querySelectorAll('[data-quick]').forEach(btn=>btn.onclick=()=>{let x=presets[+btn.dataset.quick];amount(x===undefined?l.cap:x>1?BB*x:l.price+(l.pot+l.call)*x)});
 $('raise').onclick=()=>human({type:'raise',to:+$('slider').value});amount(l.min)
}
function render(){
 $('modeBtn').textContent=T.cfg.watch?'Играть самому':'6 ботов';
 $('mode').textContent=T.cfg.watch?'Наблюдение':'Вы и 5 ботов';
 $('pause').textContent=paused?'▶ Продолжить':'Ⅱ Пауза';
 $('step').disabled=me(T.h.actor);
 felt();analyze();dock();feed();stats()
}
function schedule(){
 clearTimeout(timer);
 if(paused||busy||document.querySelector('dialog[open]'))return;
 if(T.h.done){if(autoNext)timer=setTimeout(next,Math.max(1450,Number($('speed').value)*2));return}
 if(!me(T.h.actor))timer=setTimeout(botTick,Number($('speed').value))
}
function runMove(){
 let view=botView(T);apply(T,decide(view))
}
function botTick(){
 if(!T.h.done&&!me(T.h.actor)){runMove();render()}schedule()
}
function human(m){
 if(!me(T.h.actor)||busy)return;
 apply(T,m);render();schedule()
}
function start(config){
 clearTimeout(timer);T=tableState(config);paused=false;autoNext=config.watch;see=false;cache.clear();tab='moves';
 deal(T);render();schedule()
}
function next(){if(!T.h.done)return;deal(T);render();schedule()}
function skip(){
 clearTimeout(timer);
 while(!T.h.done&&!me(T.h.actor))runMove();
 render();schedule()
}
async function batch(){
 if(busy||!T.cfg.watch)return;
 clearTimeout(timer);paused=true;busy=true;
 const target=T.stats[0].hands+20;
 $('series').disabled=true;
 document.body.inert=true;
 try{
  while(T.stats[0].hands<target){
   if(T.h.done)deal(T);
   while(!T.h.done)runMove();
   $('series').textContent='Осталось '+(target-T.stats[0].hands);await new Promise(r=>setTimeout(r,5))
  }
 }finally{document.body.inert=false;busy=false;render()}
}
