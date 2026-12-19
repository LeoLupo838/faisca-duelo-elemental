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

async function connect(config,code,hosting,signal){
 const {apiKey,databaseURL}=config
 const base=new URL(databaseURL)
 if(base.protocol!=='https:' || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)?\.(?:firebaseio\.com|firebasedatabase\.app)$/.test(base.hostname)
   || base.pathname!=='/' || base.port || base.search || base.hash || base.username || base.password){
  throw Error('Confira a URL HTTPS do Realtime Database.')
 }
 const {localId,idToken}=await fetchJSON(
  'https://identitytoolkit.googleapis.com/v1/accounts:signUp?key='+encodeURIComponent(apiKey),
  {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({returnSecureToken:true})},
  signal,'Falha no acesso anônimo. Confira a configuração.')
 if(!localId||!idToken)throw Error('Resposta de autenticação incompleta.')
 const side=hosting?'a':'b',other=hosting?'b':'a'
 function request(path,value,detached=false){
  const url=base.origin+'/rooms/'+code+'/'+path+'.json?auth='+encodeURIComponent(idToken)
  const options=value===undefined?{method:'GET'}:{
   method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)
  }
  return fetchJSON(url,options,
   detached?undefined:signal,'Sala indisponível, cheia ou encerrada. Confira o código ou criem outra sala.')
 }
 if(hosting)await request('players',{a:localId,start:{'.sv':'timestamp'}})
 else await request('players/b',{uid:localId,at:{'.sv':'timestamp'}})
 return {
  paired:async()=>Number.isFinite(await request('players/b/at')),
  close:()=>request('players/closed',true,true),
  // A hora de confirmação e a escolha são inseparáveis.
  async move(i,pick){
   const path='moves/'+i+'/'+side
   try{
    await request(path,{pick,at:{'.sv':'timestamp'}})
   }catch(e){
    // Uma resposta perdida não significa que o PUT falhou.
    // Nunca reenvie a escolha. Confira o recibo e depois valide o par.
    if(signal?.aborted||!(e instanceof UncertainResponse))throw e
    if(!Number.isFinite(await request(path+'/at')))throw e
   }
  },
  ready:async i=>Number.isFinite(await request('moves/'+i+'/'+other+'/at')),
  opponent:async(i,pick)=>{
   const row=await request('moves/'+i)
   const rival=row?.[other]?.pick
   if(row?.[side]?.pick!==pick||!Number.isInteger(rival)||rival<0||rival>3){
    throw Error('Rodada inconsistente. Criem outra sala.')
   }
   return rival
  }
 }
}
if(typeof module!=='undefined')module.exports=connect
