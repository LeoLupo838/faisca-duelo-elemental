// REST sem SDK. Cada chamada tem prazo, inclusive para ler o corpo.
class UncertainResponse extends Error {}
async function fetchJSON(url,options,signal,denied){
 const timer=new AbortController()
 const cancel=()=>timer.abort()
 if(signal?.aborted)throw signal.reason
 signal?.addEventListener('abort',cancel,{once:true})
 const timeout=setTimeout(cancel,12000)
 try{
  const res=await fetch(url,{...options,cache:'no-store',signal:timer.signal})
  if(!res.ok){
   if([400,401,403].includes(res.status))throw Error(denied)
   throw new UncertainResponse('Serviço indisponível. Tente novamente.')
  }
  return await res.json()
 }catch(e){
  if(timer.signal.aborted||e instanceof TypeError||e instanceof SyntaxError){
   throw new UncertainResponse('Conexão interrompida. Tente outra sala.')
  }
  throw e
 }finally{
  clearTimeout(timeout)
  signal?.removeEventListener('abort',cancel)
 }
}

async function connect(config,code,hosting,signal,ticket){
 if(!/^[A-HJ-NP-Z2-9]{8}$/.test(code)||typeof hosting!=='boolean')throw Error('Código inválido.')
 const {apiKey,databaseURL}=config
 const base=new URL(databaseURL)
 if(base.protocol!=='https:' || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)?\.(?:firebaseio\.com|firebasedatabase\.app)$/.test(base.hostname)
   || base.pathname!=='/' || base.port || base.search || base.hash || base.username || base.password){
  throw Error('Confira a URL HTTPS do Realtime Database.')
 }
 if(ticket&&(ticket.origin!==base.origin||ticket.code!==code||ticket.hosting!==hosting||
   ticket.version!==2||!Number.isFinite(ticket.until)||ticket.until<=Date.now())){
  throw Error('Sessão incompatível ou expirada.')
 }
 const {localId,idToken}=ticket||await fetchJSON(
  'https://identitytoolkit.googleapis.com/v1/accounts:signUp?key='+encodeURIComponent(apiKey),
  {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({returnSecureToken:true})},
  signal,'Falha no acesso anônimo. Confira a configuração.')
 if(!localId||!idToken)throw Error('Resposta de autenticação incompleta.')
 const side=hosting?'a':'b',other=hosting?'b':'a'
 function request(path,value,detached=false){
  const url=base.origin+'/roomsV2/'+code+'/'+path+'.json?auth='+encodeURIComponent(idToken)
  const options=value===undefined?{method:'GET'}:{
   method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)
  }
  return fetchJSON(url,options,
   detached?undefined:signal,'Sala indisponível, cheia ou encerrada. Confira o código ou criem outra sala.')
 }
 const identity={version:2,origin:base.origin,localId,idToken,code,hosting,until:ticket?.until??Date.now()+1800000}
 const paired=async()=>Number.isFinite(await request('players/b/at'))
 if(!ticket){
  try{
   if(hosting)await request('players',{a:localId,start:{'.sv':'timestamp'}})
   else await request('players/b',{uid:localId,at:{'.sv':'timestamp'}})
  }catch(e){
   // A leitura só é permitida se a criação/entrada realmente ocorreu.
   if(!(e instanceof UncertainResponse)||signal?.aborted)throw e
   await paired()
  }
 }
 const receipt=async(i,slot)=>Number.isFinite(await request('moves/'+i+'/'+slot+'/at'))
 return {
  identity,paired,
  close:()=>request('players/closed',true,true),
  async move(i,pick,power=false){
   if(!Number.isInteger(i)||i<0||i>3||!Number.isInteger(pick)||pick<0||pick>3||typeof power!=='boolean'){
    throw Error('Jogada inválida.')
   }
   try{
    await request('moves/'+i+'/'+side,{pick,power,at:{'.sv':'timestamp'}})
   }catch(e){
    if(signal?.aborted||!(e instanceof UncertainResponse))throw e
    if(!await receipt(i,side))throw e
   }
  },
  mine:i=>receipt(i,side),
  ready:i=>receipt(i,other),
  async round(i,expected){
   const row=await request('moves/'+i)
   const a=row?.[side],b=row?.[other]
   if(![a,b].every(m=>m&&Number.isInteger(m.pick)&&m.pick>=0&&m.pick<4&&
       typeof m.power==='boolean'&&Number.isFinite(m.at))||
      (expected&&(a.pick!==expected.pick||a.power!==expected.power))){
    throw Error('Rodada inconsistente. Criem outra sala.')
   }
   return [a.pick,b.pick,a.power,b.power]
  }
 }
}
if(typeof module!=='undefined')module.exports=connect
