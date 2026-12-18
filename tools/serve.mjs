import {createServer} from 'node:http'
import {createReadStream,existsSync,statSync} from 'node:fs'
import {resolve,extname,sep,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawn} from 'node:child_process'
const base=resolve(dirname(fileURLToPath(import.meta.url)),'../dist')
if(!existsSync(resolve(base,'index.html')))throw Error('Peli puuttuu dist-kansiosta')
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.txt':'text/plain; charset=utf-8','.md':'text/plain; charset=utf-8','.glb':'model/gltf-binary','.wasm':'application/wasm','.woff2':'font/woff2','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'}
const app=createServer((req,res)=>{
 res.setHeader('Cross-Origin-Opener-Policy','same-origin');res.setHeader('Cross-Origin-Embedder-Policy','require-corp')
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store')
 try{
  const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1/').pathname)
  const file=resolve(base,path==='/'?'index.html':'.'+path)
  if(!['GET','HEAD'].includes(req.method)||!file.startsWith(base+sep)||path.includes('\\')||path.includes(':'))throw Error()
  const stat=statSync(file);if(!stat.isFile())throw Error()
  res.writeHead(200,{'Content-Type':types[extname(file)]??'application/octet-stream','Content-Length':stat.size})
  if(req.method==='HEAD')res.end();else createReadStream(file).on('error',()=>res.destroy()).pipe(res)
 }catch{res.writeHead(404);res.end('Ei löytynyt')}
})
let port=Number(process.env.PORT||5376)
app.on('error',e=>{if(e.code==='EADDRINUSE'&&port<5396)app.listen(++port,'127.0.0.1');else throw e})
app.on('listening',()=>{
 const url='http://127.0.0.1:'+port+'/'
 console.log('Suomi-kesäolympialaiset: '+url+'   Lopeta: Ctrl+C')
 if(process.platform==='win32'&&process.argv.includes('--open'))spawn('explorer.exe',[url],{stdio:'ignore'}).unref()
})
app.listen(port,'127.0.0.1')
