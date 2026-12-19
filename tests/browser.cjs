// Teste opcional com Playwright e Chromium já instalados. Intercepta todas as URLs.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {simulation,config}=require('./simulation.cjs')
const db=simulation(),errors=[]
let dropNext=false
const root=path.join(__dirname,'..')
const site='http://127.0.0.1:8327'
async function page(browser,width,online){
 const p=await browser.newPage({viewport:{width,height:800},hasTouch:width<700,serviceWorkers:'block'})
 p.setDefaultTimeout(6000)
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url())
  try{
   if(u.origin===site){
    if(online&&u.pathname==='/config.js')return route.fulfill({contentType:'application/javascript',body:'window.firebaseConfig='+JSON.stringify(config)})
    const file=u.pathname==='/Faisca-local.html'?u.pathname:'docs/'+path.basename(u.pathname)
    return route.fulfill({path:path.join(root,file)})
   }
   if(!online||![new URL(config.databaseURL).origin,'https://identitytoolkit.googleapis.com'].includes(u.origin))throw Error('URL imprevista')
   const headers={'Access-Control-Allow-Origin':site,'Access-Control-Allow-Methods':'GET, POST, PUT','Access-Control-Allow-Headers':'content-type,cache-control,pragma'}
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers})
   if(dropNext&&req.method()==='PUT'&&u.pathname.includes('/moves/')){
    dropNext=false
    return route.abort('failed')
   }
   const {status,data}=db.rest(req.url(),req.method(),req.postData()&&JSON.parse(req.postData()))
   return route.fulfill({headers,status,json:data})
  }catch(e){errors.push(e.message);await route.abort()}
 })
 if(!online)await p.addInitScript(()=>{Math.random=()=>0.99})
 await p.goto(site+(online?'/index.html':'/Faisca-local.html'))
 return p
}
async function fits(p){
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
}
async function main(){
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})
 try{
  for(const width of [320,390,1280]){
   const p=await page(browser,width,false)
   for(let i=0;i<4;i++){
    if(i===3){
     assert.match(await p.innerText('#step'),/extra/i)
     if(width!==390)await p.click('#power')
    }
    await p.locator('.card').nth(3).click()
    await p.waitForSelector('#again')
    await fits(p)
    assert.equal(await p.locator('#log div').count(),i+1)
    if(i===2)assert.match(await p.innerText('#again'),/extra/)
    if(i===3){
     assert.equal(await p.innerText('#title'),width===390?'Você perdeu!':'Partida empatada!')
     assert.match(await p.innerText('#rivalPower'),/Gasto/)
    }
    await p.click('#again')
   }
   assert.equal(await p.innerText('#log'),'')
   await p.click('#power')
   await p.locator('.card').nth(2).click()
   await p.waitForSelector('#again')
   assert.equal(await p.innerText('#left'),'1')
   await p.click('#again')
   assert(await p.isDisabled('#power'))
   assert.match(await p.innerText('#power'),/Gasto/)
   await p.click('#net');assert(await p.isDisabled('#join'))
   await p.click('#local');await p.click('nav button');await p.waitForSelector('dialog[open]')
   await p.close()
   console.log('HTML avulso OK',width)
  }
  const a=await page(browser,320,true),b=await page(browser,390,true)
  for(const p of [a,b])await p.click('#net')
  async function pair(){
   await a.click('#create')
   await a.waitForSelector('#room')
   const code=(await a.innerText('#room')).slice(5)
   assert.equal(code.length,8)
   await b.fill('#code',code.toLowerCase())
   await b.click('#join')
   for(const p of [a,b]){
    await p.waitForSelector('.card:enabled')
    await fits(p)
   }
  }
  await pair()
  for(const [i,[x,y]] of [[0,1],[2,0],[3,0]].entries()){
   const first=i===1?b:a,other=i===1?a:b
   await first.locator('.card').nth(first===a?x:y).tap()
   await first.getByText(/Escolha confirmada/).waitFor()
   assert.equal(await first.locator('.card:enabled').count(),0)
   assert.equal(await other.locator('#log div').count(),i)
   assert.equal(await first.isVisible('#again'),false)
   await other.locator('.card').nth(other===a?x:y).tap()
   for(const p of [a,b]){
    await p.waitForSelector('#again')
    await fits(p)
    assert.equal(await p.locator('#log div').count(),i+1)
   }
   assert.equal(await a.innerText('#left'),await b.innerText('#right'))
   assert.equal(await b.innerText('#left'),await a.innerText('#right'))
   if(i===2){
    assert.equal(await a.innerText('#title'),'Você venceu!')
    assert.equal(await b.innerText('#title'),'Você perdeu!')
    assert.equal(await b.innerText('#right'),'2')
   }
   await a.click('#again');await b.click('#again')
  }
  assert.equal(db.events.filter(e=>e.write&&e.path.includes('/moves/')).length,6)
  console.log('Partida com REST simulado OK • 2 × 0')
  async function reveal(x,y,powerA,powerB,reload){
   if(powerA)await a.tap('#power')
   assert.equal(await a.getAttribute('#power','aria-pressed'),String(powerA))
   const prior=await b.innerText('#rivalPower')
   await a.locator('.card').nth(x).tap()
   await a.getByText(/Escolha confirmada/).waitFor()
   assert.equal(await b.innerText('#rivalPower'),prior)
   assert.equal(await a.isDisabled('#power'),true)
   if(reload){
    const before=db.events.filter(e=>e.write).length
    await a.reload()
    await a.click('#net')
    await a.click('#resume')
    await a.getByText(/Escolha confirmada/).waitFor()
    assert.equal(db.events.filter(e=>e.write).length,before)
    assert.equal(await a.getAttribute('#power','aria-pressed'),String(powerA))
   }
   if(powerB)await b.tap('#power')
   await b.locator('.card').nth(y).tap()
   for(const page of [a,b]){
    await page.waitForSelector('#again')
    await fits(page)
   }
   assert.equal(await a.innerText('#left'),await b.innerText('#right'))
   assert.equal(await b.innerText('#left'),await a.innerText('#right'))
  }
  async function advance(){
   await a.click('#again')
   await b.click('#again')
  }
  await pair()
  await reveal(0,2,true,false,true)
  assert.equal(await a.innerText('#left'),'1')
  assert.match(await b.innerText('#rivalPower'),/Gasto/)
  await advance()
  assert(await a.isDisabled('#power'))
  await reveal(2,1,false,false,false)
  await advance()
  await reveal(0,0,false,false,false)
  await advance()
  assert.match(await a.innerText('#step'),/extra/i)
  await reveal(1,3,false,true,true)
  assert.equal(await a.innerText('#title'),'Você perdeu!')
  assert.equal(await b.innerText('#title'),'Você venceu!')
  assert.equal(await a.innerText('#right'),'2')
  await advance()
  await pair()
  await reveal(0,0,true,true,false)
  assert.equal(await b.innerText('#right'),'0')
  await advance()
  for(const page of [a,b])assert(await page.isDisabled('#power'))
  await reveal(3,1,false,false,false)
  await advance()
  await reveal(0,2,false,false,false)
  await advance()
  await reveal(1,1,false,false,false)
  for(const page of [a,b]){
   assert.equal(await page.innerText('#title'),'Partida empatada!')
   assert.equal(await page.locator('#log div').count(),4)
   assert.equal(await page.innerText('#again'),'Voltar às salas')
  }
  await advance()
  console.log('Duas sessões • poder individual e duplo, retomada, extra decidida e empatada OK')
  await pair()
  dropNext=true
  await a.tap('#power')
  await a.locator('.card').first().tap()
  await a.waitForSelector('#resume')
  assert.equal(dropNext,false)
  await a.click('#resume')
  await a.getByText(/Escolha confirmada/).waitFor()
  assert.equal(await a.getAttribute('#power','aria-pressed'),'true')
  await b.locator('.card').first().tap()
  await a.waitForSelector('#again')
  await b.waitForSelector('#again')
  assert.equal(await b.innerText('#right'),'1')
  await advance()
  await a.locator('.card').first().tap()
  await a.getByText(/Escolha confirmada/).waitFor()
  await b.click('#local')
  await a.getByText(/Sala indisponível/).waitFor()
  assert.equal(await b.innerText('#enemy'),'CPU')
  assert.deepEqual(errors,[])
  console.log('Interrupção antes do PUT, retomada sem troca de escolha e saída OK')
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e,errors);process.exitCode=1})
