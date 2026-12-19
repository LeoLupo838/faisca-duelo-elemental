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
const room='roomsV2/'+code+'/'
const stamp={'.sv':'timestamp'}
const create={a:'a',start:stamp},join={uid:'b',at:stamp}
const choice=(pick,power=false)=>({pick,power,at:stamp})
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
  await assert.rejects(last.round(i,{pick:3,power:false}),/indisponível/)
  await assert.rejects(first.round(i,{pick:0,power:false}),/indisponível/)
  await last.move(i,3)
  assert.equal(await first.ready(i),true)
  assert.equal((await last.round(i,{pick:3,power:false}))[1],0)
  assert.equal((await first.round(i,{pick:0,power:false}))[1],3)
  await assert.rejects(first.round(i,{pick:2,power:false}),/inconsistente/)
 }
 await assert.rejects(b.move(3,1))
 db.advance(1800000)
 await assert.rejects(a.paired())
 await assert.rejects(a.round(0,{pick:0,power:false}))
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
 assert.equal((await a.round(0,{pick:2,power:false}))[1],1)
 await assert.rejects(a.round(1,{pick:2,power:false}))
})
test('simulação das expressões • identidades, formato, ordem, isolamento e leituras',()=>{
 const db=simulation()
 function check(status,uid,path,body,provider){
  assert.equal(db.access(uid,room+path,body,provider).status,status,uid+' '+path+' '+JSON.stringify(body))
 }
 const deny=(...args)=>check(401,...args),ok=(...args)=>check(200,...args)
 for(const bad of ['ABC','ABCD1234','abcdefgh','ABCDEFGH2']){
  assert.equal(db.access('a','roomsV2/'+bad+'/players',create).status,401)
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
 deny('a','moves/0/a',{pick:0,at:stamp})
 for(const bad of [0,1,null,{},'false'])deny('a','moves/0/a',choice(0,bad))
 for(const x of [-1,4,1.2,'1',null,true,{}])deny('a','moves/0/a',choice(x))
 for(const x of [null,{},0,{pick:1},{at:stamp},{pick:0,at:1},{...choice(1),extra:0}]){
  deny('a','moves/0/a',x)
 }
 ok('a','moves/0/a',choice(0))
 ok('b','moves/0/a/at')
 deny('a','moves/0/a',null)
 deny('a','moves/0/a/pick',2)
 deny('b','moves/1/b',choice(1))
 for(const path of ['players','moves','moves/0','moves/0/a','moves/0/a/pick','moves/0/a/power'])deny('b',path)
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
 const r=rules.roomsV2.$code
 for(const node of [rules.roomsV2,r,r.moves,r.players,r.players.b])assert.equal(node['.read'],undefined)
 assert.deepEqual(Object.keys(r.moves),['0','1','2','3'])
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
 await assert.rejects(b.round(0,{pick:2,power:false}),/indisponível/)
 drop='antes'
 await assert.rejects(b.move(0,2),/interrompida/)
 assert.equal(puts,2)
 assert.equal(await a.ready(0),false)
 drop=null
 await b.move(0,2)
 assert.equal((await a.round(0,{pick:0,power:false}))[1],2)
})
test('cancelamento de conexão e URL de banco inválida',async t=>{
 const c=new AbortController()
 c.abort()
 const fn=t.mock.method(global,'fetch',()=>{throw Error('não deveria conectar')})
 await assert.rejects(connect(config,code,true,c.signal),{name:'AbortError'})
 await assert.rejects(connect({...config,databaseURL:'https://invalid.example'},code,true),/URL HTTPS/)
 assert.equal(fn.mock.callCount(),0)
})
test('64 combinações de cartas e poderes, nas duas perspectivas',()=>{
 for(let a=0;a<4;a++)for(let b=0;b<4;b++){
  const base=g.result(a,b)
  for(const p of [false,true])for(const q of [false,true]){
   const expected=base||(p===q?0:p?1:-1)
   assert.equal(g.result(a,b,p,q),expected)
   assert.equal(g.result(b,a,q,p),expected===0?0:-expected)
  }
 }
})
test('históricos válidos • 65536 partidas regulares, com e sem extra',()=>{
 let count=0,extra=0
 for(let n=0;n<4096;n++)for(let p=0;p<4;p++)for(let q=0;q<4;q++){
  const rows=[]
  let diff=0
  for(let i=0;i<3;i++){
   const a=(n>>(4*i))&3,b=(n>>(4*i+2))&3
   const line=[a,b,i===p,i===q]
   g.append(rows,line)
   diff+=g.result(...line)
  }
  count++
  assert.equal(g.extra(rows),diff===0)
  assert.equal(g.ended(rows),diff!==0)
  if(diff===0){
   extra++
   for(const d of [[0,0,false,false],[1,2,false,false]]){
    const seq=rows.slice()
    g.append(seq,d)
    assert.equal(g.ended(seq),true)
    assert.equal(g.extra(seq),false)
   }
  }
 }
 assert.equal(count,65536)
 assert.ok(extra>0)
})
test('gasto sem empate, proibição de repetir e limites de rodadas',()=>{
 const rows=[]
 g.append(rows,[0,1,true,false])
 assert.equal(g.spent(rows,0),true)
 assert.throws(()=>g.append(rows,[1,1,true,false]))
 g.append(rows,[0,3,false,false])
 g.append(rows,[2,2,false,false])
 assert.throws(()=>g.append(rows,[2,2,true,false]))
 g.append(rows,[3,1,false,true])
 assert.deepEqual(g.score(rows),[1,2])
 assert.throws(()=>g.append(rows,[1,2,false,false]))
 assert.throws(()=>g.append([[0,1],[0,1],[1,0]],[0,0,false,false]))
})
test('expressões simuladas • extra depende do saldo real, ambos os lados e todos os poderes',()=>{
 const cases=[
  [[0,1],[0,1],[0,1]], [[0,3],[0,3],[0,3]], [[3,0],[0,3],[1,3]],
  [[0,0],[2,0],[3,1]], [[0,2],[1,2],[3,0]], [[3,2],[1,1],[2,0]],
  [[1,0],[0,3],[0,1]]
 ]
 for(const picks of cases)for(let p=0;p<4;p++)for(let q=0;q<4;q++){
  const db=simulation()
  function put(uid,path,data){
   return db.access(uid,room+path,data).status
  }
  assert.equal(put('a','players',create),200)
  assert.equal(put('b','players/b',join),200)
  assert.equal(put('a','moves/3/a',choice(2)),401)
  const rows=picks.map(([x,y],i)=>[x,y,p===i,q===i])
  for(const [i,[a,b,u,v]] of rows.entries()){
   assert.equal(put('a','moves/'+i+'/a',choice(a,u)),200)
   assert.equal(put('b','moves/'+i+'/b',choice(b,v)),200)
  }
  for(const s of ['a','b']){
   const used=s==='a'?p<3:q<3
   if(used)assert.equal(put(s,'moves/3/'+s,choice(2,true)),401)
   assert.equal(put(s,'moves/3/'+s,choice(0,!used)),g.extra(rows)?200:401)
   assert.equal(put(s,'moves/4/'+s,choice(1)),401)
  }
 }
})
test('sigilo, retomada da mesma identidade e repetição de PUT',async t=>{
 const db=client(t),a=await db.open(),b=await db.join()
 await a.move(0,0,true)
 await assert.rejects(a.move(0,0,true))
 await assert.rejects(a.move(0,0,false))
 for(const path of ['moves/0/a/power','moves/0/a/pick','moves/0/a','moves/0']){
  assert.equal(db.access(b.identity.localId,room+path).status,401)
 }
 const copy=await connect(config,code,true,undefined,a.identity)
 assert.equal(await copy.mine(0),true)
 await b.move(0,1,true)
 assert.deepEqual(await copy.round(0),[0,1,true,true])
 assert.deepEqual(await b.round(0),[1,0,true,true])
 await assert.rejects(copy.round(0,{pick:0,power:false}))
 await assert.rejects(copy.move(1,1,true))
 await assert.rejects(b.move(1,1,true))
 await copy.move(1,2,false)
 await b.move(1,1,false)
 await b.move(2,3)
 await copy.move(2,1)
 await b.move(3,1)
 await copy.move(3,3)
 assert.deepEqual(await copy.round(3),[3,1,false,false])
 await assert.rejects(connect(config,code,false,undefined,a.identity))
 await assert.rejects(connect(config,code,true,undefined,{...a.identity,version:1}))
 await assert.rejects(connect(config,code,true,undefined,{...a.identity,until:Date.now()-1}))
})
test('salas legadas não se misturam com a v2',()=>{
 const db=simulation()
 const old='rooms/'+code+'/'
 assert.equal(db.access('a',old+'players',create).status,401)
 assert.equal(db.access('a',room+'players',create).status,200)
 assert.equal(db.access('b',old+'players/b',join).status,401)
 assert.equal(db.access('b',room+'players/b',join).status,200)
 assert.equal(db.access('a',room+'moves/0/a',{pick:0,at:stamp}).status,401)
})
test('sala v1 em andamento termina sem misturar campos v2 ou aceitar extra',()=>{
 const old='rooms/'+code+'/'
 const db=simulation({rooms:{[code]:{players:{a:'a',start:1700000000000}}}})
 assert.equal(db.access('b',old+'players/b',join).status,200)
 assert.equal(db.access('a',old+'moves/0/a',choice(0,true)).status,401)
 for(let i=0;i<3;i++){
  const path=old+'moves/'+i
  assert.equal(db.access('a',path+'/a',{pick:0,at:stamp}).status,200)
  assert.equal(db.access('b',path).status,401)
  assert.equal(db.access('b',path+'/b',{pick:2,at:stamp}).status,200)
  assert.equal(db.access('a',path).status,200)
  assert.equal(db.access('c',path).status,401)
 }
 assert.equal(db.access('a',old+'moves/3/a',{pick:0,at:stamp}).status,401)
 assert.equal(db.access('b',room+'players/b',join).status,401)
})
