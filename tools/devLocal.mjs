import {createServer} from 'vite'
const port=Number(process.argv[2]||5450)
const app=await createServer({cacheDir:'node_modules/.vite'+port,server:{port,host:'127.0.0.1',strictPort:true,hmr:false,watch:null}})
await app.listen(); app.printUrls()
