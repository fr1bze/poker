// Omniscient spectator display. The policy module only receives botView().
let equityMemo;
function revealedOdds(h){
 const alive=live(h),key=[h.id,h.board,...alive.map(p=>p.cards)].join('/');
 if(equityMemo?.key===key)return equityMemo;
 let remaining=shuffled(()=>.5).filter(c=>!h.board.includes(c)&&!alive.some(p=>p.cards.includes(c)));
 let missing=5-h.board.length,values=all().map(()=>0),n=0;
 function trial(board){
  let high=0,winners=[];
  for(let p of alive){
   let score=best7([...p.cards,...board]);
   if(score>high){winners=[p.i];high=score}else if(score===high)winners.push(p.i)
  }
  for(let i of winners)values[i]+=1/winners.length;n++
 }
 if(missing===0)trial(h.board);
 if(missing===1)for(let c of remaining)trial([...h.board,c]);
 if(missing===2)for(let i=1;i<remaining.length;i++)for(let j=0;j<i;j++)trial([...h.board,remaining[i],remaining[j]]);
 if(missing===5){
  const rank='23456789TJQKA',suits='cdhs';
  const pool=remaining.map(c=>4*rank.indexOf(c[0])+suits.indexOf(c[1]));
  const hands=alive.map(p=>p.cards.map(c=>4*rank.indexOf(c[0])+suits.indexOf(c[1])));
  let seed=986797;
  for(let j=0;j<8000;j++){
   for(let q=0;q<5;q++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    let k=q+Math.floor(seed/4294967296*(pool.length-q));
    [pool[k],pool[q]]=[pool[q],pool[k]]
   }
   let high=-1,win=[];
   for(let i=0;i<hands.length;i++){
    let score=scoreKnown(hands[i][0],hands[i][1],pool);
    if(score>high){high=score;win=[i]}else if(score===high)win.push(i)
   }
   for(let i of win)values[alive[i].i]+=1/win.length;n++
  }
 }
 return equityMemo={key,values:values.map(x=>x/n),n,exact:missing<3}
}
