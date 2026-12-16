import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {createReadStream,statSync} from 'node:fs'
const {MP_TOKEN,BASE_URL,PORT=3080,WINDOWS=80,COMPLETO=120}=process.env
const files={windows:'Assistencia-Tecnica-Sync.exe',android:'Assistencia-Tecnica-Google-2.1.apk'}
const prices={windows:Number(WINDOWS)||80,completo:Number(COMPLETO)||120}
const active=!!(MP_TOKEN && !MP_TOKEN.startsWith("TEST-") && /^https:\/\/[^/]+$/.test(BASE_URL) && [WINDOWS,COMPLETO].every(v=>/^\d{1,6}(\.\d{1,2})?$/.test(v)&&+v>0))
const db=new DatabaseSync(process.env.DB_PATH||'pedidos.sqlite')
db.exec('CREATE TABLE IF NOT EXISTS orders(key TEXT PRIMARY KEY, ref TEXT UNIQUE, plan TEXT, cents INTEGER, collector TEXT, live INTEGER)')
const assets=new Map([['/',['index.html','text/html']],['/style.css',['style.css','text/css']],['/shop.js',['shop.js','text/javascript']],['/icons.js',['node_modules/lucide/dist/umd/lucide.min.js','text/javascript']],...['manrope','inter'].map(f=>['/'+f,['node_modules/@fontsource-variable/'+f+'/files/'+f+'-latin-wght-normal.woff2','font/woff2']])])
async function mp(path,data){
 const r=await fetch('https://api.mercadopago.com'+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+MP_TOKEN,'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(12000)})
 if(!r.ok)throw Error('Mercado Pago '+r.status)
 return r.json()
}
export function approved(o,p){
 return p.external_reference===o.ref && String(p.collector_id)===o.collector && p.live_mode===!!o.live && p.status==='approved' && p.currency_id==='BRL' && Math.round(p.transaction_amount*100)===o.cents && p.transaction_amount_refunded===0
}
export const server=createServer(async(req,res)=>{
 const json=(v,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(v))}
 const send=(file,type='application/octet-stream')=>{
 const size=statSync(file).size
 if(type==='application/octet-stream')res.setHeader('Content-Disposition','attachment; filename="'+file+'"')
 res.writeHead(200,{'Content-Type':type,'Content-Length':size})
 createReadStream(file).on('error',()=>res.destroy()).pipe(res)
 }
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'")
 try{
 const url=new URL(req.url,'http://localhost'),path=url.pathname
 if(assets.has(path))return send(...assets.get(path))
 if(path==='/config')return json({prices,active})
 if(!active)return json({},403)
 if(path==='/checkout'&&req.method==='POST'&&req.headers.origin===BASE_URL){
 const plan=url.searchParams.get('plan')
 if(!Object.hasOwn(prices,plan))return json({},400)
 const key=randomUUID(),ref=randomUUID(),back=BASE_URL+'/?pedido='+key
 const p=await mp('/checkout/preferences',{external_reference:ref,items:[{id:plan,title:'Assistência Técnica • '+(plan==='windows'?'Windows':'Windows + Android'),quantity:1,currency_id:'BRL',unit_price:prices[plan]}],back_urls:{success:back,pending:back,failure:back},auto_return:'approved'})
 if(!p.collector_id||!p.init_point)throw Error('Preferência inválida')
 db.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?)').run(key,ref,plan,Math.round(prices[plan]*100),String(p.collector_id),MP_TOKEN.startsWith('TEST-')?0:1)
 return json({key,url:p.init_point})
 }
 const o=db.prepare('SELECT * FROM orders WHERE key=?').get(url.searchParams.get('pedido'))
 if(!o||!['/status','/download'].includes(path))return json({},404)
 const file=url.searchParams.get('file')
 const allowed=o.plan==='completo'?['windows','android']:['windows']
 if(path==='/download'&&!allowed.includes(file))return json({},403)
 const {results}=await mp('/v1/payments/search?external_reference='+o.ref+'&sort=date_created&criteria=desc')
 const paid=results.some(p=>approved(o,p))
 if(path==='/status')return json({paid,files:paid?allowed:[],failed:!paid&&['rejected','cancelled','refunded','charged_back'].includes(results[0]?.status)})
 if(!paid)return json({},403)
 return send(files[file])
 }catch(e){console.error(e.message);if(!res.headersSent)json({},502)}
})
if(import.meta.main)server.listen(PORT,process.env.HOST||'127.0.0.1',()=>console.log('http://localhost:'+PORT))





