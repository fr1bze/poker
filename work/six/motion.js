// One persistent layer per visible table. A redraw replaces targets, never the cards in flight.
const cardViews=new WeakMap(),dealtHands=new WeakSet();
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
function clearCards(root){
 const view=cardViews.get(root);
 if(!view)return;
 for(const job of view.jobs.values())job.stop();
 view.layer.remove();
 view.panel.classList.remove('opening','settling');
 cardViews.delete(root);
}
function showCards(root,h,mini=false){
 let view=cardViews.get(root);
 const fresh=view?.hand!==h;
 if(fresh){
  clearCards(root);
  const layer=document.createElement('div');
  layer.className='dealingLayer';layer.setAttribute('aria-hidden','true');
  view={hand:h,layer,panel:mini?root:root.closest('.shell'),slots:new Map(),jobs:new Map()};
  cardViews.set(root,view)
 }
 const {jobs,layer,panel}=view;
 if(!layer.isConnected)root.append(layer);
 const dealing=fresh&&!mini&&!dealtHands.has(h)&&h.events.length===2&&!h.done;
 if(!mini)dealtHands.add(h);
 const slots=new Map();
 root.querySelectorAll(mini?'.tinyCards>.card':'.board>.card').forEach((el,j)=>{
  if(h.board[j])slots.set('board'+j,{el,value:h.board[j],j,board:true})
 });
 if(!mini)for(const seat of root.querySelectorAll('.seat')){
  const i=+seat.querySelector('[data-person]').dataset.person;
  seat.querySelectorAll('.pair>.card').forEach((el,j)=>{
   slots.set(i+'-'+j,{el,value:el.classList.contains('back')?'back':h.players[i].cards[j],i,j})
  })
 }
 const previous=view.slots;view.slots=slots;
 const speed=Number($('speed').value),scale=Math.min(1,speed/2000)*(mini?.68:1);
 const enabled=!reduceMotion.matches&&!!Element.prototype.animate;
 const sync=()=>{
  panel.classList.toggle('opening',jobs.size>0);
  panel.classList.toggle('settling',h.done&&jobs.size>0)
 };
 for(const [key,job] of jobs){
  const next=slots.get(key);
  if(!enabled||next?.value!==previous.get(key)?.value)job.stop();
  else{job.target=next.el;next.el.style.visibility='hidden';next.el.classList.toggle('waitingSlot',job.waiting)}
 }
 if(!enabled){sync();return}
 const plans=[];
 let boardEnd=0;
 for(const [key,slot] of slots){
  const before=previous.get(key)?.value;
  if(before===slot.value)continue;
  const {j,i,board}=slot;
  if(board){
   if(fresh)continue;
   // The flop lands as a row. A forced runout still deals the turn and river separately.
   const start=j<3?j*106:boardEnd,travel=340;
   const turn=j<3?565+j*148:start+travel+40;
   boardEnd=turn+435+100;
   plans.push({key,slot,start,travel,turn,from:'back'})
  }else if(dealing){
   const n=h.players.length,order=(i-h.btn+n-1)%n+j*n;
   const start=order*(n===9?64:82),travel=365;
   const turn=(2*n-1)*(n===9?64:82)+travel+40+j*128;
   plans.push({key,slot,start,travel,turn,from:'back'})
  }else if(before){
   const turn=boardEnd+((i-h.btn+h.players.length-1)%h.players.length)*41+j*105;
   plans.push({key,slot,start:0,travel:0,turn,from:before})
  }
 }
 if(!plans.length){sync();return}
 const rect=layer.getBoundingClientRect();
 const sourceX=rect.width*.5,sourceY=rect.height*(mini?.23:.265);
 if(dealing){
  const deck=document.createElement('div');
  deck.className='card back pack';deck.textContent='✦';layer.append(deck);
  const duration=(Math.max(...plans.map(p=>p.start))+230)*scale;
  const fade=deck.animate([{opacity:0},{opacity:1,offset:.12},{opacity:1,offset:.8},{opacity:0}],{duration,fill:'both'});
  fade.onfinish=()=>deck.remove()
 }
 // Read the final geometry together before drawing the moving copies.
 for(const plan of plans){
  const el=plan.slot.el,r=el.getBoundingClientRect(),s=getComputedStyle(el);
  Object.assign(plan,{x:r.left+r.width/2-rect.left,y:r.top+r.height/2-rect.top,
   width:s.width,height:s.height,font:s.fontSize,radius:s.borderRadius,tilt:s.transform==='none'?'rotate(0deg)':s.transform})
 }
 for(const plan of plans){
  const {slot,key,start,travel,turn,from,width,height,font,radius,tilt,x,y}=plan;
  const flip=from!==slot.value;
  const piece=document.createElement('div');
  piece.className='movingCard';
  Object.assign(piece.style,{width,height,fontSize:font,borderRadius:radius,left:x+'px',top:y+'px'});
  piece.innerHTML='<div class="hinge">'+card(from)+(flip?card(slot.value):'')+'</div>';
  layer.append(piece);slot.el.style.visibility='hidden';
  const hinge=piece.firstElementChild,animations=[];
  piece.style.transform='translate(-50%,-50%) '+tilt;
  if(travel){
   const dx=sourceX-x,dy=sourceY-y,sign=dx>0?1:-1;
   const pose=(u,v,a,z)=>'translate(-50%,-50%) translate('+u+'px,'+v+'px) rotate('+a+'deg) scale('+z+') '+tilt;
   animations.push(piece.animate([
    {transform:pose(dx,dy,sign*22,.68),opacity:0,offset:0},
    {opacity:1,offset:.12},
    {transform:pose(dx*.36,dy*.36-(mini?5:19),sign*9,1.04),offset:.5},
    {transform:pose(0,0,0,1),opacity:1,offset:1}
   ],{delay:start*scale,duration:travel*scale,easing:'cubic-bezier(.27,.57,.36,1)',fill:'both'}))
  }
  if(flip){
   animations.push(hinge.animate([
    {transform:'translateY(0) rotateY(0deg) scale(1)'},
    {transform:'translateY(-9%) rotateY(90deg) scale(1.11)',offset:.5},
    {transform:'translateY(0) rotateY(180deg) scale(1)'}
   ],{delay:turn*scale,duration:435*scale,easing:'cubic-bezier(.35,.03,.24,1)',fill:'both'}))
  }
  const job={target:slot.el,waiting:!!slot.board,stop(){
   if(jobs.get(key)!==job)return;
   jobs.delete(key);job.target.style.visibility='';job.target.classList.remove('waitingSlot');piece.remove();
   for(const a of animations)a.cancel();
   sync()
  }};
  if(slot.board){
   slot.el.classList.add('waitingSlot');
   animations[0].onfinish=()=>{job.waiting=false;job.target.classList.remove('waitingSlot')}
  }
  jobs.set(key,job);
  animations.at(-1).onfinish=job.stop
 }
 sync()
}
