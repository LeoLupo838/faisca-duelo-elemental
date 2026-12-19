// Modelo parcial em JS para os GET e PUT do jogo. Não é o motor do Firebase.
// Avalia apenas expressões locais do projeto. Não use com arquivos não confiáveis.
const vm=require('node:vm')
const rules=require('../database.rules.json').rules
const authURL='https://identitytoolkit.googleapis.com'
const databaseURL='https://demo-faisca-default-rtdb.firebaseio.com'
const config={apiKey:'simulacao',databaseURL}

function snap(value,parent){
 return {
  val:()=>value??null,
  exists:()=>value!=null,
  isString:()=>typeof value==='string',
  isNumber:()=>typeof value==='number',
  getPriority:()=>value?.['.priority']??null,
  parent:()=>parent,
  child(path){
   return path.split('/').reduce((node,key)=>snap(node.val()?.[key],node),this)
  },
  hasChildren(keys){return keys.every(key=>this.child(key).exists())}
 }
}
function evaluate(expr,scope){
 if(typeof expr!=='string')return expr===true
 // Adaptação da única chamada de expressão regular usada nas regras.
 const js=expr.replace(/\$code\.matches\((\/.*?\/)\)/g,'$1.test($code)')
 return vm.runInNewContext(js,scope,{timeout:200})===true
}
function permitted(before,after,path,auth,now,action){
 const root=snap(before), next=snap(after)
 let rule=rules,allowed=false
 const parts=path.split('/'), $code=parts[1]
 const scope={auth,now,root,$code}
 function matches(node,key,location){
  const data=location?root.child(location):root
  const newData=location?next.child(location):next
  return evaluate(node[key],{...scope,data,newData})
 }
 function valid(node,location){
  return node['.validate']===undefined||!next.child(location).exists()||matches(node,'.validate',location)
 }
 function childrenValid(node,location){
  const value=next.child(location).val()
  if(!value||typeof value!=='object')return true
  return Object.keys(value).every(k=>{
   const child=node[k]??node.$other??{}, sub=location+'/'+k
   return valid(child,sub)&&childrenValid(child,sub)
  })
 }
 for(let i=0;i<=parts.length;i++){
  const location=parts.slice(0,i).join('/')
  allowed ||= matches(rule,action,location)
  if(action==='.read'&&allowed)return true
  if(action==='.write'&&i&&!valid(rule,location))return false
  if(i<parts.length)rule=rule[parts[i]]??(i===1?rule.$code:rule.$other)??{}
 }
 return allowed&&childrenValid(rule,path)
}
function simulation(initial={}){
 let tree=structuredClone(initial),id=0,now=1700000000000
 const ids=new Set()
 const events=[]
 function access(uid,path,body,provider='anonymous'){
  const auth=uid?{uid,token:{firebase:{sign_in_provider:provider}}}:null
  const write=body!==undefined
  const after=structuredClone(tree)
  if(write){
   const keys=path.split('/'),last=keys.pop()
   const target=keys.reduce((obj,k)=>obj[k]??={},after)
   target[last]=JSON.parse(JSON.stringify(body),(_,v)=>v?.['.sv']==='timestamp'?now:v)
  }
  const granted=permitted(tree,after,path,auth,now,write?'.write':'.read')
  events.push({uid,path,write,granted})
  if(!granted)return {status:401,data:{error:'Permission denied'}}
  if(write)tree=after
  return {status:200,data:snap(tree).child(path).val()}
 }
 function rest(url,method,body){
  const u=new URL(url)
  if(u.origin===authURL&&u.pathname==='/v1/accounts:signUp'&&method==='POST'&&body.returnSecureToken){
   const uid='user'+(++id)
   ids.add(uid)
   return {status:200,data:{localId:uid,idToken:uid}}
  }
  if(u.origin!==databaseURL||!u.pathname.endsWith('.json')||!['GET','PUT'].includes(method))throw Error('Requisição fora da simulação')
  const token=u.searchParams.get('auth')
  return access(ids.has(token)?token:null,u.pathname.slice(1,-5),method==='PUT'?body:undefined)
 }
 async function fetch(url,opts){
  if(opts.signal.aborted)throw opts.signal.reason
  const {status,data}=rest(url,opts.method,opts.body&&JSON.parse(opts.body))
  return Response.json(data,{status})
 }
 return {access,fetch,rest,events,advance:ms=>now+=ms}
}
module.exports={simulation,config}
