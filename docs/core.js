const game = {
 names:['Água','Fogo','Planta','Terra'],
 code:s=>/^[A-HJ-NP-Z2-9]{8}$/.test(s),
 result:(a,b)=>[0,1,0,-1][(b-a+4)%4],
 score:rows=>rows.reduce((p,[a,b])=>{
   const r=game.result(a,b)
   if(r)p[r===1?0:1]++
   return p
 },[0,0]),
 random:()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('')
}
if(typeof module!=='undefined')module.exports=game
