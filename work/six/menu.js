function modal(title,content){
 clearTimeout(timer);
 $('modalTitle').textContent=title;$('content').innerHTML=content;
 if(!$('details').open)$('details').showModal()
}
function help(){
 modal('Как играть','<p>За столом шесть мест. Ваши карты внизу, ход подсвечен зелёным. Блайнды — 5 и 10 фишек. После каждой руки жетон D переходит к следующему игроку.</p><h3>Ход</h3><p>«Колл» показывает доплату. «Рейз до» задаёт общую сумму за улицу. Выберите значение ползунком, введите число или нажмите один из шаблонов. «Олл-ин» выставляет максимум, действие подтверждает зелёная кнопка. Если повышать нельзя, доступны только допустимые действия.</p><h3>Тренировка</h3><p>Кнопка «6 ботов» открывает настройку наблюдения. Можно открыть карты всех участников, сравнить их эквити, пройти раздачу по шагам и сравнить статистику после 20 игр. «Пауза» останавливает автоматические ходы. Боты видят только свои карты, общую доску, публичные ставки и статистику.</p><h3>Эквити</h3><p>Средняя доля банка на вскрытии против случайных допустимых рук с учётом делёжки. Для одного соперника с флопа перебираются все исходы, в остальных случаях используются 40 000 симуляций. Фолды, возможные будущие ставки и размер побочных банков в оценку не входят.</p><h3>Сессия</h3><p>Вылетевшим игрокам перед следующей раздачей автоматически выдаётся новый стартовый стек. Пополнение не добавляется к результату. В истории доступны последние 500 раздач. Скачать их можно вместе со статистикой за всю сессию. Обновление страницы начинает новую игру.</p>')
}
function person(i){
 const p=profile(i),s=T.stats[i],lev=T.cfg.seats[i].level;
 modal(nameOf(i)+' · '+pos(i),'<div class="row mt">'+face(i)+'<h3>'+(me(i)?'Ваше место':p.type+' · '+levels[lev-1]+' ('+lev+'/6)')+'</h3></div><p>'+(me(i)?'Вы принимаете решения самостоятельно.':p.desc)+'</p><div class="scroll">'+table(['Раздач','Вскрытий','Побед','Фолд на ставку','Итог'],[[s.hands,s.show,s.win,s.faced?pct(s.vsFold/s.faced):'—',plus(s.profit)]])+'</div><p>Фолд на ставку учитывает решения, где требовалась доплата после ставки или рейза. Обязательные блайнды в показатель не входят.</p>')
}
function historyView(){
 let items=T.archive.slice().reverse();
 modal('История раздач',items.length?'<div class="scroll mt">'+table(['№','Доска','Банк','Победители',''],items.map(h=>[h.id,suits(h.board)||'Префлоп',num(sum(h.paid)),all().filter(i=>h.paid[i]).map(nameOf).join(', '),'<button class="quiet mint" data-hand="'+h.id+'">Разбор →</button>']))+'</div>':'<p>История появится после завершения первой раздачи.</p>')
}
function review(h){
 const shown=h.shown.map((cs,i)=>cs?[nameOf(i),suits(cs),cs&&h.board.length===5?combination(best7(cs.concat(h.board)),true):'—',plus(h.ending[i]-h.starting[i])]:null).filter(Boolean);
 let left=6,fold=false,rows=[];
 if(h.shown[0])for(let s=0;s<4;s++){
  let b=h.board.slice(0,[0,3,4,5][s]);if(fold||left<2||b.length!==[0,3,4,5][s])break;
  let eq=equityEngine([...h.shown[0],...b],left-1);
  rows.push([streets[s],suits(b)||'—',left-1,pct(eq.eq)]);
  for(let e of h.events.filter(e=>e.stage===s&&e.key==='fold')){left--;if(!e.i)fold=true}
 }
 modal('Раздача № '+h.id,'<p>Банк '+num(sum(h.paid))+' · '+all().filter(i=>h.paid[i]).map(i=>nameOf(i)+' +'+num(h.paid[i])+' · '+combination(h.pots.find(q=>q.ids.includes(i)).score)).join(', ')+'</p>'+
 (shown.length?'<div class="scroll">'+table(['Место','Карты','Комбинация','Итог'],shown)+'</div>':'')+
 (rows.length?'<h3 class="mt">Эквити при выходе на улицу · '+nameOf(0)+'</h3><div class="scroll">'+table(['Улица','Доска','Соперников','Эквити'],rows)+'</div>':'')+
 '<h3 class="mt">Действия</h3>'+moves(h.events)+'<button class="mt" id="backList">← Все раздачи</button>');
 $('backList').onclick=historyView
}
function roster(){
 const c=configDraft;
 $('roster').innerHTML=c.seats.map((s,i)=>{
  let human=!i&&!c.watch;
  return '<div class="slot">'+avatarSet[human?0:i+1]+'<div><strong>'+(human?'Вы':personalities[i].name)+'</strong><small>Место '+(i+1)+'</small></div>'+(human?'<small>Ручное управление</small>':'<select aria-label="Характер '+(i+1)+'" data-style="'+i+'">'+personalities.map((p,j)=>'<option value="'+j+'" '+(j===s.style?'selected':'')+'>'+p.type+'</option>').join('')+'</select><select aria-label="Уровень '+(i+1)+'" data-level="'+i+'">'+levels.map((x,j)=>'<option value="'+(j+1)+'" '+(j+1===s.level?'selected':'')+'>'+(j+1)+' · '+x+'</option>').join('')+'</select>')+'</div>'
 }).join('')
}
function configure(switchMode=false){
 clearTimeout(timer);configDraft=structuredClone(T.cfg);if(switchMode)configDraft.watch=!T.cfg.watch;
 $('control').value=configDraft.watch?'ai':'me';$('buy').value=configDraft.buy;
 $('preset').value=Object.keys(presetLevels).find(k=>presetLevels[k].join()===configDraft.seats.map(s=>s.level).join())||'custom';
 roster();$('settings').showModal()
}
$('control').onchange=()=>{configDraft.watch=$('control').value==='ai';roster()};
$('preset').onchange=()=>{let arr=presetLevels[$('preset').value];if(arr){configDraft.seats.forEach((s,i)=>s.level=arr[i]);roster()}};
$('roster').onchange=e=>{
 let d=e.target.dataset;
 if(d.style!==undefined)configDraft.seats[+d.style].style=+e.target.value;
 if(d.level!==undefined){configDraft.seats[+d.level].level=+e.target.value;$('preset').value='custom'}
};
$('setup').onsubmit=e=>{e.preventDefault();configDraft.buy=+$('buy').value;$('settings').close();start(configDraft)};
$('configure').onclick=()=>configure();$('modeBtn').onclick=()=>configure(true);
$('help').onclick=$('info').onclick=help;
$('openHands').onclick=historyView;
$('pause').onclick=()=>{paused=!paused;render();schedule()};
$('step').onclick=()=>{paused=true;clearTimeout(timer);if(T.h.done)next();else botTick()};
$('speed').onchange=schedule;
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('close',schedule));
document.addEventListener('click',e=>{
 let target=e.target.closest('[data-close],[data-person],[data-hand],[data-tab],#reveal');if(!target)return;
 let d=target.dataset;
 if(d.close!==undefined)target.closest('dialog').close();
 if(d.person!==undefined)person(+d.person);
 if(d.hand!==undefined)review(T.archive.find(h=>h.id===+d.hand));
 if(d.tab){tab=d.tab;$('feed').scrollTop=0;feed()}
 if(target.id==='reveal'){see=!see;felt();analyze();schedule()}
});
$('export').onclick=()=>{
 let a=document.createElement('a');a.download='river-six.json';
 a.href=URL.createObjectURL(new Blob([JSON.stringify({units:'chips',smallBlind:SB,bigBlind:BB,profiles:all().map(i=>({seat:i,name:nameOf(i),style:me(i)?null:profile(i).type,level:me(i)?null:T.cfg.seats[i].level})),statistics:T.stats,hands:T.archive},null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
};
start(def);
