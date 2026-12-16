import test from 'node:test'
import assert from 'node:assert/strict'
test('Controle de acesso por compra',async t=>{
 Object.assign(process.env,{PAGBANK_TOKEN:'mock',BASE_URL:'https://loja.example',DB_PATH:':memory:'})
 const messages=[]
 Object.assign(process.env,{SMTP_HOST:'smtp.example',SMTP_USER:'loja@example.org',SMTP_PASS:'mock',SMTP_PORT:'465'})
 const {default:mailer}=await import('nodemailer')
 t.mock.method(mailer,'createTransport',()=>({sendMail:async m=>messages.push(m)}))
 const fs=await import('node:fs')
 const {tmpdir}=await import('node:os')
 const {join}=await import('node:path')
 const dir=fs.mkdtempSync(join(tmpdir(),'sitevenda-test-'))
 process.env.DOWNLOAD_DIR=dir
 for(const name of ['Assistencia-Tecnica-Sync.exe','Assistencia-Tecnica-Google-2.1.apk']){
  fs.writeFileSync(join(dir,name),'fixture')
 }
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
 const request=global.fetch
 let payment,order
 t.mock.method(global,'fetch',async(url,opt)=>{
 if(opt.body){
 const p=JSON.parse(opt.body)
 assert.equal(url,'https://api.pagseguro.com/checkouts')
 assert.deepEqual(p.payment_notification_urls,['https://loja.example/pagbank'])
 const value=p.items[0].unit_amount
 payment={status:'WAITING',amount:{value,currency:'BRL',summary:{paid:value,refunded:0}}}
 order={customer:{email:'cliente@example.org'},id:'ORDE_'+value,reference_id:p.reference_id,charges:[payment]}
 return Response.json({id:'CHEC_'+value,links:[{rel:'PAY',href:'https://pagamento.pagbank.com.br/'}]})
 }
 assert.equal(url,'https://api.pagseguro.com/orders/'+order.id)
 return Response.json(order)
 })
 const {server}=await import('./app.mjs')
 server.listen(0,'127.0.0.1')
 await new Promise(resolve=>server.once('listening',resolve))
 t.after(()=>server.close())
 const get=(path,opts)=>request('http://127.0.0.1:'+server.address().port+path,opts)
 assert.equal((await get('/Assistencia-Tecnica-Sync.exe')).status,404)
 for(const plan of ['windows','completo']){
 const {key}=await (await get('/checkout?plan='+plan+'&price=1',{method:'POST',headers:{Origin:process.env.BASE_URL}})).json()
 assert.equal(payment.amount.value,plan==='windows'?8000:12000)
 const download=(file)=>get('/download?pedido='+key+'&status=approved&file='+file)
 assert.equal((await download('windows')).status,403)
 const notify=()=>get('/pagbank',{method:'POST',body:JSON.stringify({...order,charges:[{status:'PAID'}]})})
 assert.equal((await notify()).status,200)
 assert.equal((await download('windows')).status,403)
 const count=messages.length
 assert.equal(count,plan==='windows'?0:1)
 payment.status='PAID'
 assert.equal((await notify()).status,200)
 await Promise.all([notify(),notify(),get('/status?pedido='+key)])
 assert.equal(messages.length,count+1)
 assert.equal(messages.at(-1).to,'cliente@example.org')
 assert.ok(messages.at(-1).text.includes('https://loja.example/?pedido='+key))
 for(const [obj,field,value] of [[payment.amount,'currency','USD'],[payment.amount,'value',1],[payment.amount.summary,'paid',1],[payment.amount.summary,'refunded',1],[payment,'status','CANCELED']]){
 const original=obj[field];obj[field]=value
 assert.equal((await download('windows')).status,403)
 obj[field]=original
 }
 const win=await download('windows')
 assert.equal(win.status,200)
 await win.body.cancel()
 const apk=await download('android')
 assert.equal(apk.status,plan==='windows'?403:200)
 await apk.body.cancel()
 }
})

