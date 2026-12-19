const $=id=>document.getElementById(id)
const pets=['Pingo','Fagulha','Brotim','Cascalho']
const colors=['aefaff 45c1ff 2273cb 218cea','ffdc91 ff805d cd4146 ff4c2e','e5ff95 80e690 26966d 31bd68','ffe2a7 dfa575 a66047 a8654b']
const shapes=[
'M94 28 Q88 12 106 5 Q106 28 135 46 Q180 85 146 127 Q116 151 62 134 Q23 119 39 78 Q47 57 73 45 L58 22 Q81 22 94 28Z',
'M48 127 Q19 101 50 45 L60 70 Q91 43 77 6 Q121 19 125 61 L147 36 Q179 100 143 128 Q100 153 48 127Z',
'M95 54 Q34 60 37 13 Q85 8 95 54 Q105 1 159 14 Q152 58 105 55 Q157 48 158 100 Q157 142 100 140 Q42 142 42 100 Q43 53 95 54Z',
'M38 119 L27 79 L52 70 L63 38 L100 23 L135 33 L150 70 L172 81 L162 118 L138 136 L63 136Z']
function art(i,c){
return `<svg viewBox="0 0 200 160" aria-hidden="true">
<ellipse cx="100" cy="143" rx="67" ry="9" fill="#241638" opacity=".15"/>
<path fill="white" d="M20 33l4 10 10 4-10 4-4 10-4-10-10-4 10-4M175 49l3 7 7 3-7 3-3 7-3-7-7-3 7-3M165 16l2 6 6 2-6 2-2 6-2-6-6-2 6-2"/>
<g stroke="#231935" stroke-width="5" stroke-linejoin="round" fill="#${c}">
<ellipse cx="67" cy="133" rx="18" ry="11"/><ellipse cx="132" cy="133" rx="18" ry="11"/>
<path d="${shapes[i]}"/>
<path fill="white" opacity=".45" stroke="none" d="${['M56 79Q60 55 86 51Q69 75 56 79','M76 69Q99 49 98 30Q118 58 99 69','M48 21L83 42L60 37M144 20L109 45L137 37','M52 71L69 43L102 29L128 38L82 55L68 77'][i]}"/>
<ellipse cx="100" cy="102" rx="48" ry="33" fill="#fff6d9" stroke="none"/>
<g fill="#241936" stroke="none"><ellipse cx="77" cy="94" rx="8" ry="12"/><ellipse cx="123" cy="94" rx="8" ry="12"/></g>
<path stroke="none" fill="white" d="M72 89h6v6h-6M118 89h6v6h-6"/>
<path d="M90 106 Q100 120 110 106" fill="none" stroke-linecap="round" stroke-width="4"/>
<path d="M63 109h9M128 109h9" stroke="#ff978e" stroke-linecap="round"/>
</g></svg>`
}
const names=game.names
$('cards').innerHTML=pets.map((name,i)=>{
 const [l,b,d,c]=colors[i].split(' ')
 return `<button class="card" onclick="play(${i})" style="--light:#${l};--base:#${b};--dark:#${d}"><small>${names[i]}</small>${art(i,c)}${name}<span>Vence ${names[(i+1)%4]}</span></button>`
}).join('')
let rows,session,controller,busy,cpu,stats=[0,0,0,0]
try{const s=JSON.parse(localStorage.faisca);if(Array.isArray(s)&&s.length===4&&s.every(Number.isSafeInteger))stats=s}catch{}
function ranking(){
 $('list').innerHTML=[0,1,2,3].sort((a,b)=>stats[b]-stats[a]).map(i=>'<div>'+pets[i]+' · '+stats[i]+'</div>').join('')
 $('rank').showModal()
}
const config=window.firebaseConfig||{}
const configured=!!(config.apiKey&&config.databaseURL)
const storageKey='faisca.v2.'+location.pathname
let armed=false,saved=null
try{saved=JSON.parse(sessionStorage.getItem(storageKey))}catch{}
function save(value){
 saved=value
 try{
  if(value)sessionStorage.setItem(storageKey,JSON.stringify(value))
  else sessionStorage.removeItem(storageKey)
 }catch{} // Sem armazenamento, só a aba aberta consegue retomar.
}
function resumable(){
 const id=saved?.identity
 return configured&&id?.version===2&&game.code(id.code)&&id.until>Date.now()
}
function showPower(){
 const spent=game.spent(rows,0)
 const btn=$('power')
 btn.disabled=busy||spent
 btn.classList.toggle('spent',spent)
 btn.setAttribute('aria-pressed',String(armed))
 btn.textContent='⚡ Desempate · '+(spent?'Gasto':armed?(busy?'Ativado':'Ativo ✓'):'Disponível')
 $('rivalPower').textContent=$('enemy').textContent+' · ⚡ '+(game.spent(rows,1)?'Gasto':'Disponível')
}
$('power').onclick=()=>{
 if(busy||game.spent(rows,0))return
 armed=!armed
 showPower()
 $('hint').textContent=armed?'Poder ativo! Toque na carta para gastar ou no poder para cancelar.':'Toque em uma carta para jogar sem poder.'
}
function lock(state,pick){
 busy=state
 Array.from($('cards').children).forEach((el,i)=>{el.disabled=state;el.classList.toggle('chosen',i===pick)})
 showPower()
}
function say(t,h){$('title').textContent=t;$('hint').textContent=h}
function step(i){
 $('step').classList.toggle('extra',i===3)
 $('step').textContent=i===3?'★ Rodada extra · última chance':'Rodada '+(i+1)+' de 3'
}
function turn(){
 armed=false
 if(!session)cpu={pick:Math.floor(Math.random()*4),power:!game.spent(rows,1)&&Math.random()<1/(4-rows.length)}
 step(rows.length)
 say('Escolha sua criatura',game.spent(rows,0)?'Toque em uma carta para jogar.':'Quer usar o desempate? Ative antes de tocar na carta.')
 lock(false)
}
function reset(online=false){
 const abandoned=session&&!game.ended(rows)
 controller?.abort()
 if(abandoned){
  save(null)
  session.close().catch(()=>{})
 }
 controller=new AbortController()
 rows=[];session=null;armed=false
 $('net').classList.toggle('on',online)
 $('net').textContent=resumable()?'◎ Retomar':'◎ Online'
 $('local').classList.toggle('on',!online)
 $('enemy').textContent=online?'Rival':'CPU'
 $('arena').hidden=online;$('hall').hidden=!online
 $('left').textContent=$('right').textContent='0'
 $('log').innerHTML=$('room').textContent=''
 $('again').hidden=true
 if(online)lock(true)
 else turn()
}
function lobby(msg=''){
 reset(true)
 const resume=resumable()
 $('recovery').hidden=!resume
 $('newRoom').hidden=resume
 $('resume').disabled=$('forget').disabled=false
 $('create').disabled=$('join').disabled=!configured
 $('notice').textContent=configured?(msg||(resume?'Sala '+saved.identity.code+' • Retome nesta aba ou esqueça a sessão.':'')):'O online precisa da configuração do Firebase. Você já pode jogar contra o computador.'
}
$('net').onclick=()=>lobby()
$('create').onclick=()=>enter(true)
$('join').onclick=()=>enter(false)
$('resume').onclick=()=>enter(saved.identity.hosting,true)
$('forget').onclick=()=>{save(null);lobby('Sessão esquecida nesta aba. A sala expira automaticamente.')}
async function waitFor(check,signal){
 const until=Date.now()+120000
 while(!signal.aborted){
  if(await check())return
  const remaining=until-Date.now()
  if(remaining<=0)break
  await new Promise(r=>setTimeout(r,Math.min(1300,remaining)))
 }
 throw Error('Tempo de espera esgotado. Criem outra sala.')
}
function fail(e,signal){
 if(signal.aborted)return
 // Uma perda de conexão não deve fechar a sala do outro jogador.
 session=null
 if(!(e instanceof UncertainResponse))save(null)
 lobby(e instanceof UncertainResponse&&resumable()?'Conexão interrompida. Retome a partida nesta aba.':e.message)
}
async function enter(h,resume=false){
 const code=resume?saved.identity.code:h?game.random():$('code').value.trim().toUpperCase()
 if(!game.code(code))return lobby('Use os 8 caracteres do código.')
 const {signal}=controller
 $('create').disabled=$('join').disabled=$('resume').disabled=$('forget').disabled=true
 $('notice').textContent='Conectando…'
 try{
  const api=await connect(config,code,h,signal,resume?saved.identity:null)
  if(signal.aborted)return
  session=api
  if(!resume)save({identity:api.identity,pending:null,counted:0})
  $('net').textContent='Sair da sala'
  $('room').textContent='Sala '+code
  $('hall').hidden=true;$('arena').hidden=false
  lock(true)
  $('step').textContent='Preparando o duelo'
  say(resume?'Retomando…':h?'Compartilhe o código':'Entrando na sala…','Aguardando o outro jogador por até 2 minutos…')
  await waitFor(api.paired,signal)
  if(signal.aborted)return
  if(resume)await restore(api,signal)
  else turn()
 }catch(e){fail(e,signal)}
}
async function restore(api,signal){
 // Recalcular tudo pelos pares imutáveis. Nunca restaurar um placar do navegador.
 while(!signal.aborted&&!game.ended(rows)){
  const i=rows.length
  const mine=await api.mine(i)
  if(signal.aborted)return
  const pending=saved.pending?.i===i?saved.pending:null
  if(!mine&&!pending){
   if(i===0)turn()
   else summary()
   return
  }
  step(i)
  armed=!!pending?.power
  lock(true,pending?.pick)
  // Só repetir a mesma escolha se ainda não houver recibo.
  if(!mine)await api.move(i,pending.pick,pending.power)
  if(signal.aborted)return
  say('Retomando…','Escolha confirmada. Aguardando o rival…')
  await waitFor(()=>api.ready(i),signal)
  const row=await api.round(i,pending)
  if(signal.aborted)return
  record(row)
 }
 if(!signal.aborted)summary()
}
function describe(row){
 const [a,b,p,q]=row
 const label=['Derrota','Empate','Vitória'][game.result(...row)+1]
 return 'Você: '+names[a]+(p?' ⚡':'')+' × '+$('enemy').textContent+': '+names[b]+(q?' ⚡':'')+' · '+label
}
function record(row){
 game.append(rows,row)
 const i=rows.length-1
 const [x,y]=game.score(rows)
 $('left').textContent=x;$('right').textContent=y
 if(game.result(...row)===1&&(!session||saved.counted<=i)){
  stats[row[0]]++
  try{localStorage.faisca=JSON.stringify(stats)}catch{}
 }
 if(session)save({...saved,counted:Math.max(saved.counted,i+1),pending:saved.pending?.i===i?null:saved.pending})
 const item=document.createElement('div')
 item.textContent=(i===3?'Extra':(i+1)+'ª')+' · '+describe(row)
 $('log').prepend(item)
 armed=false
 lock(true,row[0])
}
function summary(){
 const row=rows.at(-1),[x,y]=game.score(rows)
 const end=game.ended(rows),extra=game.extra(rows)
 const verdict=['Derrota','Empate','Vitória'][game.result(...row)+1]
 step(rows.length-1)
 const title=end?(x===y?'Partida empatada!':x>y?'Você venceu!':'Você perdeu!'):extra?'Placar igual! Rodada extra':verdict+' na rodada!'
 say(title,describe(row)+(row[2]||row[3]?' • ⚡ Poder usado':''))
 if(end&&session){save(null);$('net').textContent='◎ Online'}
 const btn=$('again')
 btn.hidden=false
 btn.textContent=end?(session?'Voltar às salas':'Jogar de novo'):extra?'Jogar rodada extra →':'Próxima rodada →'
 btn.onclick=()=>{btn.hidden=true;end?(session?lobby():reset()):turn()}
}
async function play(a){
 if(busy||game.ended(rows)||$('arena').hidden)return
 const {signal}=controller,i=rows.length,api=session,power=armed
 lock(true,a)
 say(pets[a]+' em ação!',api?'Enviando sua escolha…':'Revelando as escolhas…')
 try{
  let row
  if(api){
   const pending={i,pick:a,power}
   save({...saved,pending})
   await api.move(i,a,power)
   if(signal.aborted)return
   say(pets[a]+' em ação!','Escolha confirmada. Aguardando o rival por até 2 minutos…')
   await waitFor(()=>api.ready(i),signal)
   row=await api.round(i,pending)
  }else{
   row=[a,cpu.pick,power,cpu.power]
   await new Promise(r=>setTimeout(r,450))
  }
  if(signal.aborted)return
  record(row)
  summary()
 }catch(e){fail(e,signal)}
}
reset()
