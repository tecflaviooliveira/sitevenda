import test from 'node:test'
import assert from 'node:assert/strict'
test('Controle de acesso por compra',async t=>{
 Object.assign(process.env,{MP_TOKEN:'mock',BASE_URL:'https://loja.example',DB_PATH:':memory:'})
 const request=global.fetch
 let payment
 t.mock.method(global,'fetch',async(url,opt)=>{
 if(opt.body){
 const p=JSON.parse(opt.body)
 payment={external_reference:p.external_reference,collector_id:123,live_mode:true,currency_id:'BRL',transaction_amount:p.items[0].unit_price,transaction_amount_refunded:0,status:'pending'}
 return Response.json({collector_id:123,init_point:'https://example.org'})
 }
 return Response.json({results:[payment]})
 })
 const {server}=await import('./server.mjs')
 server.listen(0,'127.0.0.1')
 await new Promise(resolve=>server.once('listening',resolve))
 t.after(()=>server.close())
 const get=(path,opts)=>request('http://127.0.0.1:'+server.address().port+path,opts)
 assert.equal((await get('/Assistencia-Tecnica-Sync.exe')).status,404)
 for(const plan of ['windows','completo']){
 const {key}=await (await get('/checkout?plan='+plan+'&price=1',{method:'POST',headers:{Origin:process.env.BASE_URL}})).json()
 assert.equal(payment.transaction_amount,plan==='windows'?80:120)
 const download=(file)=>get('/download?pedido='+key+'&status=approved&file='+file)
 assert.equal((await download('windows')).status,403)
 payment.status='approved'
 for(const [field,value] of Object.entries({collector_id:456,live_mode:false,transaction_amount:1,currency_id:'USD',transaction_amount_refunded:1,external_reference:'fake'})){
 const original=payment[field];payment[field]=value
 assert.equal((await download('windows')).status,403)
 payment[field]=original
 }
 const win=await download('windows')
 assert.equal(win.status,200)
 await win.body.cancel()
 const apk=await download('android')
 assert.equal(apk.status,plan==='windows'?403:200)
 await apk.body.cancel()
 }
})
