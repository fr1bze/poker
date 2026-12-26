const streets=['Префлоп','Флоп','Тёрн','Ривер'],BB=10,SB=5;
const personalities=[
 {name:'Феликс',type:'Блефующий',desc:'Атакует после чеков, любит забирать небольшие банки и иногда ставит с пустой рукой.',loose:.08,agg:.66,bluff:.32,stick:.01,size:.66},
 {name:'Ника',type:'Осторожная',desc:'Ждёт сильных карт. Не любит большие банки со средней рукой и редко блефует.',loose:-.13,agg:.37,bluff:.028,stick:-.05,size:.46},
 {name:'Борис',type:'Любит коллы',desc:'Часто смотрит флоп, охотно доходит до вскрытия. Повышает в основном с сильными руками.',loose:.19,agg:.16,bluff:.018,stick:.13,size:.41},
 {name:'Майя',type:'Ловушки',desc:'Скрывает силу руки за чеками. Даёт соперникам поставить первыми и отвечает чек-рейзом.',loose:-.025,agg:.53,bluff:.095,stick:.045,size:.78},
 {name:'Лев',type:'Напористый',desc:'Разыгрывает широкий диапазон, часто повышает префлоп и давит крупными ставками.',loose:.13,agg:.89,bluff:.23,stick:.025,size:.89},
 {name:'София',type:'Расчётливая',desc:'Выбирает сильные стартовые руки. Расширяет диапазон в позиции и активно ставит на вэлью.',loose:-.07,agg:.74,bluff:.09,stick:0,size:.58}
];
const levels=['Новичок','Любитель','Регуляр','Тактик','Эксперт','Мастер'];
const all=()=>[0,1,2,3,4,5],sum=xs=>xs.reduce((a,b)=>a+b,0),clamp=(n,a,b)=>Math.max(a,Math.min(n,b)),after=(i,k=1)=>(i+k+6)%6;
const words={sb:'Малый блайнд',bb:'Большой блайнд',call:'Колл',check:'Чек',fold:'Фолд',raise:'Рейз',bet:'Ставка',back:'Возврат'};
function freshStats(){return {hands:0,profit:0,vpip:0,pfr:0,win:0,bet:0,call:0,raise:0,check:0,fold:0,faced:0,vsFold:0,show:0}}
function tableState(config){
 return {cfg:structuredClone(config),stats:all().map(freshStats),stacks:all().map(()=>config.buy),id:0,button:config.start??2,archive:[]}
}
function shuffled(random){
 let deck=Array.from('23456789TJQKA',r=>Array.from('shdc',s=>r+s)).flat();
 for(let i=51;i>0;i--){let j=Math.floor(random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
 return deck
}
function deal(T,random=Math.random){
 if(T.h&&!T.h.done)throw Error('Раздача ещё идёт');
 if(T.id)T.button=after(T.button);
 const deck=shuffled(random);
 let rebuy=[];
 T.stacks.forEach((v,i)=>{if(v===0){T.stacks[i]=T.cfg.buy;rebuy.push(i)}});
 const h=T.h={id:++T.id,btn:T.button,stage:0,board:[],deck,events:[],pots:[],paid:all().map(()=>0),done:false,actor:-1,price:BB,increment:BB,rebuy,starting:T.stacks.slice(),pending:all(),players:all().map(i=>({i,chips:T.stacks[i],cards:deck.splice(0,2),fold:false,round:0,total:0,acted:null,last:null}))};
 for(let k=1;k<=2;k++){const p=h.players[after(h.btn,k)];pay(h,p,k===1?'sb':'bb',Math.min(p.chips,k===1?SB:BB))}
 route(T,after(h.btn,2));return h
}
const pot=h=>sum(h.players.map(p=>p.total)),live=h=>h.players.filter(p=>!p.fold);
function pay(h,p,key,add){
 let e={stage:h.stage,i:p.i,key,add,total:p.round+add,allin:add>0&&p.chips===add,price:h.price,pot:pot(h)};
 p.round+=add;p.total+=add;p.chips-=add;p.last=e;h.events.push(e);return e
}
function legal(h){
 if(h.done||h.actor<0)return null;
 let p=h.players[h.actor],cap=p.round+p.chips,due=Math.max(0,h.price-p.round),call=Math.min(p.chips,due);
 let reopened=p.acted===null||h.price-p.acted>=h.increment;
 let canRaise=cap>h.price&&reopened&&live(h).some(q=>q!==p&&q.chips+q.round>h.price);
 let min=h.price+h.increment;
 return {due,call,canRaise,min:Math.min(min,cap),full:min,cap,price:h.price,invested:p.round,pot:pot(h)}
}
function apply(T,m){
 const h=T.h,l=legal(h);if(!l)throw Error('Нет хода');
 const i=h.actor,p=h.players[i];
 if(m.type==='fold'){
  if(!l.due)throw Error('Можно сыграть чек');
  p.fold=true;pay(h,p,'fold',0)
 }else if(m.type==='call'){
  pay(h,p,l.call?'call':'check',l.call)
 }else if(m.type==='raise'&&l.canRaise&&Number.isInteger(m.to)&&m.to>=l.min&&m.to<=l.cap){
  let increase=m.to-h.price;
  pay(h,p,h.price?'raise':'bet',m.to-p.round);
  if(increase>=h.increment)h.increment=increase;
  h.price=m.to;h.pending=live(h).filter(q=>q.chips>0&&q.round<m.to).map(q=>q.i)
 }else throw Error('Недопустимый размер ставки');
 p.acted=h.price;h.pending=h.pending.filter(x=>x!==i);route(T,i)
}
function route(T,from){
 const h=T.h;
 for(;;){
  let alive=live(h),can=alive.filter(p=>p.chips);
  if(alive.length===1)return settle(T);
  let waiting=can.filter(p=>h.pending.includes(p.i)&&(can.length>1||p.round<Math.max(...alive.map(q=>q.round))));
  if(waiting.length){
   h.actor=all().map(i=>after(from,i+1)).find(i=>waiting.some(p=>p.i===i));return
  }
  if(h.stage===3)return settle(T);
  h.stage++;h.board.push(...h.deck.splice(0,h.stage===1?3:1));h.increment=BB;h.price=0;h.pending=all();
  for(let p of h.players){p.round=0;p.acted=null;if(!p.fold&&p.chips)p.last=null}
  from=h.btn
 }
}
function award(h){
 const alive=live(h),rank=alive.length===1?{}:Object.fromEntries(alive.map(p=>[p.i,best7(p.cards.concat(h.board))]));
 let prev=0;
 for(let limit of [...new Set(h.players.map(p=>p.total))].filter(Boolean).sort((a,b)=>a-b)){
  const group=h.players.filter(p=>p.total>=limit),amount=(limit-prev)*group.length;
  prev=limit;
  if(group.length===1){
   const q=group[0];q.total-=amount;q.chips+=amount;q.round=Math.max(0,q.round-amount);
   h.events.push({stage:h.stage,key:'back',i:q.i,add:amount,total:q.round});continue
  }
  let candidates=group.filter(p=>!p.fold);
  if(!candidates.length)throw Error('Некому присудить банк');
  let score=Math.max(...candidates.map(p=>rank[p.i]??0));
  let ids=candidates.filter(p=>(rank[p.i]??0)===score).map(p=>p.i).sort((a,b)=>after(a,-h.btn-1)-after(b,-h.btn-1));
  let last=h.pots.at(-1),eligible=candidates.map(p=>p.i).join(',');
  if(last&&last.eligible===eligible){last.amount+=amount;continue}
  h.pots.push({amount,ids,score,eligible})
 }
 for(let {amount,ids} of h.pots)ids.forEach((i,j)=>{h.paid[i]+=Math.floor(amount/ids.length)+Number(j<amount%ids.length)});
 if(sum(h.paid)!==pot(h))throw Error('Ошибка распределения банка')
}
function settle(T){
 const h=T.h;h.actor=-1;h.done=true;award(h);
 for(let p of h.players){
  let i=p.i,s=T.stats[i],moves=h.events.filter(e=>e.i===i&&!['sb','bb','back'].includes(e.key));
  s.hands++;s.win+=Number(h.paid[i]>0);s.profit+=h.paid[i]-p.total;
  s.show+=Number(live(h).length>1&&!p.fold);
  s.vpip+=Number(moves.some(e=>!e.stage&&e.add));s.pfr+=Number(moves.some(e=>!e.stage&&e.key==='raise'));
  for(let e of moves){s[e.key]++;if(e.price>e.total-e.add&&(e.stage||e.price>BB)){s.faced++;if(e.key==='fold')s.vsFold++}}
  p.chips+=h.paid[i];T.stacks[i]=p.chips
 }
 T.archive.push({id:h.id,button:h.btn,board:h.board,events:h.events,pots:h.pots,starting:h.starting,ending:T.stacks.slice(),paid:h.paid,shown:h.players.map(p=>p.i===0&&!T.cfg.watch||!p.fold&&live(h).length>1?p.cards:null)});
 if(T.archive.length>500)T.archive.shift()
}
