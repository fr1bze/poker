let s=872;const rng=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
let t=tableState({seats:all().map(i=>({style:i,level:3})),buy:1000,watch:true});
function show(){
for(let j=0;j<180;j++){
 const h=deal(t,rng);
 while(!h.done){
  const v=observe(t),m=decide(v,rng);
  if(h.stage===1&&v.legal.due&&h.id>18&&m.type==='raise'&&m.read.eq>.57&&m.read.options.length>4&&!m.read.mixed){
   console.log(JSON.stringify({id:h.id,player:v.i,position:v.position,board:h.board,hand:v.cards,pot:pot(h),moves:v.moves,m}));return
  }
  apply(t,m)
 }
}
}
show()
