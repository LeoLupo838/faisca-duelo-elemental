// Gera o HTML avulso sempre com o modo online desativado.
const fs=require('node:fs'),path=require('node:path')
const read=file=>fs.readFileSync(path.join(__dirname,'docs',file),'utf8')
const html=read('index.html')
 .replace('<link rel="stylesheet" href="style.css?v=2">',()=>'<style>'+read('style.css')+'</style>')
 .replace(/<script src="([\w-]+\.js)(?:\?v=2)?"><\/script>/g,(_,file)=>{
  const script=file==='config.js'?'window.firebaseConfig={apiKey:"",databaseURL:""}':read(file)
  return '<script>'+script+'</script>'
 })
fs.writeFileSync(path.join(__dirname,'Faisca-local.html'),html)
