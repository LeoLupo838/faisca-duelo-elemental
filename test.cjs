const test=require('node:test'), assert=require('node:assert/strict')
const g=require('./docs/core'),connect=require('./docs/online')
test('16 confrontos e placares',()=>{
 const matrix=[[0,1,0,-1],[-1,0,1,0],[0,-1,0,1],[1,0,-1,0]]
 matrix.forEach((row,a)=>row.forEach((v,b)=>assert.equal(g.result(a,b),v)))
 assert.deepEqual(g.score([[0,1],[1,0],[2,0]]),[1,1])
 assert.deepEqual(g.score([[3,0],[2,3],[1,1]]),[2,0])
 assert.deepEqual(g.score([[0,3],[0,3],[0,3]]),[0,3])
})
test('códigos',()=>{
 for(let i=0;i<100;i++)assert.ok(g.code(g.random()))
 for(const c of ['','../abcde','12345678','ABCDEFGHJ'])assert.ok(!g.code(c))
})
const {simulation,config}=require('./tests/simulation.cjs')
const code='ABCDEFGH'
const room='rooms/'+code+'/'
const stamp={'.sv':'timestamp'}
const create={a:'a',start:stamp},join={uid:'b',at:stamp}
const choice=pick=>({pick,at:stamp})
function client(t){
 const db=simulation()
 t.mock.method(global,'fetch',db.fetch)
 return {...db,open:()=>connect(config,code,true),join:()=>connect(config,code,false)}
}
test('REST simulado • criação, colisão, entrada concorrente e sala cheia',async t=>{
 const db=client(t)
 await assert.rejects(db.join())
 const a=await db.open()
 assert.equal(await a.paired(),false)
 await assert.rejects(db.open())
 await assert.rejects(a.move(0,0))
 const entrants=await Promise.allSettled([db.join(),db.join()])
 assert.equal(entrants.filter(x=>x.status==='fulfilled').length,1)
 assert.equal(await a.paired(),true)
 await assert.rejects(db.join())
})
test('três rodadas, uma gravação por escolha, sigilo, simetria e imutabilidade',async t=>{
 const db=client(t),a=await db.open(),b=await db.join()
 await assert.rejects(b.move(1,0))
 for(let i=0;i<3;i++){
  const [first,last]=i%2?[b,a]:[a,b]
  const start=db.events.length
  await first.move(i,0)
  assert.equal(db.events.length-start,1)
  assert.equal(await last.ready(i),true)
  assert.equal(await first.ready(i),false)
  await assert.rejects(first.move(i,1))
  await assert.rejects(last.opponent(i,3),/indisponível/)
  await assert.rejects(first.opponent(i,0),/indisponível/)
  await last.move(i,3)
  assert.equal(await first.ready(i),true)
  assert.equal(await last.opponent(i,3),0)
  assert.equal(await first.opponent(i,0),3)
  await assert.rejects(first.opponent(i,2),/inconsistente/)
 }
 await assert.rejects(b.move(3,1))
 db.advance(1800000)
 await assert.rejects(a.paired())
 await assert.rejects(a.opponent(0,0))
})
test('sala abandonada e janela de entrada de 2 minutos',async t=>{
 const db=client(t),a=await db.open()
 db.advance(120000)
 await assert.rejects(db.join())
 const other='ABCDEFGJ'
 const host=await connect(config,other,true)
 await host.close()
 await assert.rejects(connect(config,other,false))
 await assert.rejects(a.move(0,1))
})
test('limite de resposta, saída e leitura de rodada já completa',async t=>{
 const db=client(t),a=await db.open(),b=await db.join()
 await b.move(0,1)
 db.advance(119999)
 await a.move(0,2)
 await a.move(1,2)
 db.advance(120000)
 await assert.rejects(b.move(1,1))
 await b.close()
 await assert.rejects(a.ready(1))
 assert.equal(await a.opponent(0,2),1)
 await assert.rejects(a.opponent(1,2))
})
test('simulação das expressões • identidades, formato, ordem, isolamento e leituras',()=>{
 const db=simulation()
 function check(status,uid,path,body,provider){
  assert.equal(db.access(uid,room+path,body,provider).status,status,uid+' '+path+' '+JSON.stringify(body))
 }
 const deny=(...args)=>check(401,...args),ok=(...args)=>check(200,...args)
 for(const bad of ['ABC','ABCD1234','abcdefgh','ABCDEFGH2']){
  assert.equal(db.access('a','rooms/'+bad+'/players',create).status,401)
 }
 deny(null,'players',create)
 deny('a','players',create,'password')
 deny('b','players',create)
 deny('a','players',{...create,b:join})
 deny('a','players',{...create,chat:'texto'})
 deny('a','players',{...create,start:1})
 ok('a','players',create)
 deny('a','players/b',{...join,uid:'a'})
 deny('c','players/b',join)
 deny('b','players/b',{...join,extra:1})
 ok('b','players/b',join)
 deny('a','players/b/uid')
 deny('b','players/a')
 deny('a','players',null)
 deny('b','players/closed',false)
 deny('c','players/closed',true)
 deny('a','moves/0/b',choice(0))
 deny('b','moves/0/a',choice(1))
 deny('a','moves/0/a/pick',0)
 for(const x of [-1,4,1.2,'1',null,true,{}])deny('a','moves/0/a',choice(x))
 for(const x of [null,{},0,{pick:1},{at:stamp},{pick:0,at:1},{...choice(1),extra:0}]){
  deny('a','moves/0/a',x)
 }
 ok('a','moves/0/a',choice(0))
 ok('b','moves/0/a/at')
 deny('a','moves/0/a',null)
 deny('a','moves/0/a/pick',2)
 deny('b','moves/1/b',choice(1))
 for(const path of ['players','moves','moves/0','moves/0/a','moves/0/a/pick'])deny('b',path)
 ok('b','moves/0/b',choice(2))
 ok('b','moves/0')
 for(const user of [null,'c']){
  for(const path of ['players/b/at','moves/0','moves/0/a/at','moves/0/b/pick'])deny(user,path)
  deny(user,'moves/1/a',choice(2))
 }
 deny('a','moves/0',undefined,'password')
 db.advance(1800000)
 deny('b','moves/1/b',choice(0))
})
test('estrutura fechada das regras',()=>{
 const rules=require('./database.rules.json').rules
 assert.equal(rules['.read'],false);assert.equal(rules['.write'],false)
 const r=rules.rooms.$code
 for(const node of [rules.rooms,r,r.moves,r.players,r.players.b])assert.equal(node['.read'],undefined)
 assert.deepEqual(Object.keys(r.moves),['0','1','2'])
 for(const row of Object.values(r.moves)){
  assert.match(row['.read'],/data.hasChildren/)
  for(const side of ['a','b']){
   assert.match(row[side]['.write'],/!data.exists/)
   assert.equal(row[side].pick['.read'],undefined)
  }
 }
})
test('resposta perdida • consulta o recibo sem reenviar nem inventar confirmação',async t=>{
 const db=simulation()
 let drop='depois',puts=0
 t.mock.method(global,'fetch',async(url,opts)=>{
  if(opts.method==='PUT'&&url.includes('/moves/')){
   puts++
   if(drop==='antes')throw new TypeError('offline')
   if(drop==='depois'){
    await db.fetch(url,opts)
    throw new TypeError('conexão perdida')
   }
  }
  return db.fetch(url,opts)
 })
 const a=await connect(config,code,true),b=await connect(config,code,false)
 await a.move(0,0)
 assert.equal(puts,1)
 assert.equal(await b.ready(0),true)
 await assert.rejects(b.opponent(0,2),/indisponível/)
 drop='antes'
 await assert.rejects(b.move(0,2),/interrompida/)
 assert.equal(puts,2)
 assert.equal(await a.ready(0),false)
 drop=null
 await b.move(0,2)
 assert.equal(await a.opponent(0,0),2)
})
test('cancelamento de conexão e URL de banco inválida',async t=>{
 const c=new AbortController()
 c.abort()
 const fn=t.mock.method(global,'fetch',()=>{throw Error('não deveria conectar')})
 await assert.rejects(connect(config,code,true,c.signal),{name:'AbortError'})
 await assert.rejects(connect({...config,databaseURL:'https://invalid.example'},code,true),/URL HTTPS/)
 assert.equal(fn.mock.callCount(),0)
})
