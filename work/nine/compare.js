let seed=77318752;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
N=6;
let gain=0,hands=0,by=[],win=0,pre=0,post=0;
for(let block=0;block<+process.argv[2];block++){
 let delta=0;
 let t=tableState({seats:all().map(i=>({style:(i+block)%9,level:3})),buy:1000,watch:true});
 for(let j=0;j<100;j++){
  const h=deal(t,rnd);
  while(!h.done){
   const v=observe(t);let m;
   if((v.i+block)%2===0){m=decide(v,rnd);if(v.stage)post++;else pre++}
   else{m=legacy({...v,previous:t.stats,active:live(h).length,canAct:live(h).filter(p=>p.chips).length,position:after(v.i,-h.btn),profile:{style:(v.i+Math.floor(block/2))%6,level:6}},rnd)}
   apply(t,m)
  }
  hands++
 }
 delta=sum(t.stats.map((s,i)=>(i+block)%2===0?s.profit:0));by.push(delta);gain+=delta;win+=Number(delta>0)
}
let avg=gain/by.length,sd=Math.sqrt(sum(by.map(x=>(x-avg)**2))/(by.length-1));
console.log(JSON.stringify({hands,blocks:by.length,win,gain,bb100:gain*100/(BB*3*hands),pre,post,stderr:sd/Math.sqrt(by.length)/BB/3,by}))
