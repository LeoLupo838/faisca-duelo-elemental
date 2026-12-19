const game = {
 names:['Água','Fogo','Planta','Terra'],
 code:s=>typeof s==='string'&&/^[A-HJ-NP-Z2-9]{8}$/.test(s),
 // Cada linha é [minha carta, carta rival, meu poder, poder rival].
 result:(a,b,p=false,q=false)=>[0,1,0,-1][(b-a+4)%4] || Number(p)-Number(q),
 score:rows=>rows.reduce((points,row)=>{
   const result=game.result(...row)
   if(result)points[result===1?0:1]++
   return points
 },[0,0]),
 spent:(rows,side)=>rows.some(row=>row[2+side]===true),
 extra(rows){
  const [a,b]=game.score(rows)
  return rows.length===3&&a===b
 },
 ended:rows=>rows.length>=3&&!game.extra(rows),
 append(rows,row){
  if(game.ended(rows)||row.length!==4||![0,1].every(i=>
   Number.isInteger(row[i])&&row[i]>=0&&row[i]<4&&
   typeof row[i+2]==='boolean'&&!(row[i+2]&&game.spent(rows,i))
  ))throw Error('Histórico de partida inválido.')
  rows.push(row)
 },
 random:()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('')
}
if(typeof module!=='undefined')module.exports=game
