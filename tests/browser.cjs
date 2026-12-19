// Teste opcional com Playwright e Chromium já instalados. Intercepta todas as URLs.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {simulation,config}=require('./simulation.cjs')
const db=simulation(),errors=[]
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
   const {status,data}=db.rest(req.url(),req.method(),req.postData()&&JSON.parse(req.postData()))
   return route.fulfill({headers,status,json:data})
  }catch(e){errors.push(e.message);await route.abort()}
 })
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
   for(let i=0;i<3;i++){
    await p.locator('.card').nth(i).click()
    await p.waitForSelector('#again')
    await fits(p)
    assert.equal(await p.locator('#log div').count(),i+1)
    await p.click('#again')
   }
   assert.equal(await p.innerText('#log'),'')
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
  await pair()
  await a.locator('.card').first().tap()
  await a.getByText(/Escolha confirmada/).waitFor()
  await b.click('#local')
  await a.getByText(/Sala indisponível/).waitFor()
  assert.equal(await b.innerText('#enemy'),'CPU')
  assert.deepEqual(errors,[])
  console.log('Saída no meio da partida OK')
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e,errors);process.exitCode=1})
