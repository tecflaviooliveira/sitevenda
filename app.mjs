import {deliveryQueue} from './delivery.mjs'
import {createServer} from 'node:http'
import {createRequire} from 'node:module'
import {resolve, basename} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('.',import.meta.url))
import {randomUUID} from 'node:crypto'
import {createReadStream,statSync} from 'node:fs'
const {PAGBANK_TOKEN,BASE_URL,WINDOWS=80,COMPLETO=120}=process.env
const files={windows:'Assistencia-Tecnica-Sync.exe',android:'Assistencia-Tecnica-Google-2.1.apk'}
for(const key of Object.keys(files)) files[key]=resolve(process.env.DOWNLOAD_DIR||root,files[key])
const prices={windows:Number(WINDOWS)||80,completo:Number(COMPLETO)||120}
const configured=!!(PAGBANK_TOKEN && BASE_URL?.length<=92 && /^https:\/\/[^/]+$/.test(BASE_URL) && [WINDOWS,COMPLETO].every(v=>/^\d{1,6}(\.\d{1,2})?$/.test(v)&&+v>0))
let db,deliver, active=false
if(configured){
try{
 for(const file of Object.values(files)){
  const info=statSync(file)
  if(!info.isFile()||!info.size)throw Error('Instalador indisponível')
 }
 const {DatabaseSync}=createRequire(import.meta.url)('node:sqlite')
 db=new DatabaseSync(process.env.DB_PATH||resolve(root,'pedidos.sqlite'))
db.exec('CREATE TABLE IF NOT EXISTS pagbank_orders(key TEXT PRIMARY KEY, ref TEXT UNIQUE, plan TEXT, cents INTEGER, checkout TEXT UNIQUE, order_id TEXT UNIQUE)')
 deliver=deliveryQueue(db,BASE_URL,verify)
 active=true
}catch(error){console.error('Checkout desativado:',error.code||error.message)}
}
import {publicPages} from './public.mjs'
const pages=publicPages(BASE_URL,prices,active)
const assets=new Map([...['manrope','inter'].map(f=>['/'+f,['node_modules/@fontsource-variable/'+f+'/files/'+f+'-latin-wght-normal.woff2','font/woff2']])])
async function pagbank(path,data){
 const r=await fetch('https://api.pagseguro.com'+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+PAGBANK_TOKEN,'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(12000)})
 if(!r.ok)throw Error('PagBank '+r.status)
 return r.json()
}
async function verify(o,id){
 const order=await pagbank('/orders/'+encodeURIComponent(id))
 if(order.id!==id || order.reference_id!==o.ref)throw Error('Pedido divergente')
 const charges=order.charges??[]
 const paid=charges.some(({status,amount:a})=>status==='PAID' &&
   a?.currency==='BRL' && a.value===o.cents &&
   a.summary?.paid===o.cents && a.summary.refunded===0)
 return {paid,email:order.customer?.email,failed:!paid && charges.length>0 && charges.every(c=>['DECLINED','CANCELED'].includes(c.status)||c.amount?.summary?.refunded>0)}
}
export const server=createServer(async(req,res)=>{
 const json=(v,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(v))}
 const send=(file,type='application/octet-stream')=>{
 file=resolve(root,file)
 const size=statSync(file).size
 if(type==='application/octet-stream')res.setHeader('Content-Disposition','attachment; filename="'+basename(file)+'"')
 res.writeHead(200,{'Content-Type':type,'Content-Length':size})
 createReadStream(file).on('error',()=>res.destroy()).pipe(res)
 }
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'")
 try{
 const url=new URL(req.url,'http://localhost'),path=url.pathname
 if(url.search || !pages.has(path))res.setHeader('X-Robots-Tag','noindex, nofollow')
 if(pages.has(path)){
  const page=pages.get(path)
  const gzip=req.headers['accept-encoding']?.split(',').some(v=>v.trim()==='gzip')
  const body=gzip?page.gzip:page.body
  if(!url.search && path!=='/')res.setHeader('Cache-Control','public, max-age=0, must-revalidate')
  if(gzip)res.setHeader('Content-Encoding','gzip')
  res.writeHead(200,{'Content-Type':page.type,'Content-Length':body.length,Vary:'Accept-Encoding'})
  return res.end(body)
 }
 if(assets.has(path)){
  res.setHeader('Cache-Control','public, max-age=604800')
  return send(...assets.get(path))
 }
 if(path==='/config')return json({prices,active})
 if(!active)return json({},403)
 if(path==='/pagbank'&&req.method==='POST'){
 let body=''
 req.setEncoding('utf8')
 for await(const chunk of req){
   body+=chunk
   if(body.length>131072)return json({},413)
 }
 let event
 try{event=JSON.parse(body)}catch{return json({},400)}
 if(!/^ORDE_[a-zA-Z0-9-]+$/.test(event?.id)||typeof event.reference_id!=='string')return json({},400)
 const o=db.prepare('SELECT * FROM pagbank_orders WHERE ref=?').get(event.reference_id)
 if(o){
   // A notificação só indica qual pedido consultar. Nunca confiar no status recebido.
   const result=await verify(o,event.id)
   if(result.paid||!o.order_id)db.prepare('UPDATE pagbank_orders SET order_id=? WHERE ref=? AND (order_id IS NULL OR ?=1)').run(event.id,o.ref,Number(result.paid))
   if(result.paid)deliver(o.ref)
 }
 return json({ok:true})
 }
 if(path==='/checkout'&&req.method==='POST'&&req.headers.origin===BASE_URL){
 const plan=url.searchParams.get('plan')
 if(!Object.hasOwn(prices,plan))return json({},400)
 const key=randomUUID(),ref=randomUUID(),back=BASE_URL+'/?pedido='+key
 const cents=Math.round(prices[plan]*100)
 const p=await pagbank('/checkouts',{
   reference_id:ref,
   items:[{reference_id:plan,name:'Assistência Técnica - '+(plan==='windows'?'Windows':'Windows + Android'),quantity:1,unit_amount:cents}],
   redirect_url:back,return_url:back,payment_notification_urls:[BASE_URL+'/pagbank']
 })
 const pay=p.links?.find(link=>link.rel==='PAY')?.href
 if(!p.id?.startsWith('CHEC_')||!pay?.startsWith('https://'))throw Error('Checkout inválido')
 db.prepare('INSERT INTO pagbank_orders VALUES(?,?,?,?,?,NULL)').run(key,ref,plan,cents,p.id)
 return json({key,url:pay})
 }
 const o=db.prepare('SELECT * FROM pagbank_orders WHERE key=?').get(url.searchParams.get('pedido'))
 if(!o||!['/status','/download'].includes(path))return json({},404)
 const file=url.searchParams.get('file')
 const allowed=o.plan==='completo'?['windows','android']:['windows']
 if(path==='/download'&&!allowed.includes(file))return json({},403)
 const {paid,failed}=o.order_id?await verify(o,o.order_id):{paid:false,failed:false}
 if(paid)deliver(o.ref)
 if(path==='/status')return json({paid,files:paid?allowed:[],failed})
 if(!paid)return json({},403)
 return send(files[file])
 }catch(e){console.error(e.message);if(!res.headersSent)json({},502)}
})
