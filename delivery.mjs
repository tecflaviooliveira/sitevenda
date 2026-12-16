import nodemailer from 'nodemailer'

export function deliveryQueue(db,base,verify){
 const {SMTP_HOST:host,SMTP_PORT='465',SMTP_USER:user,SMTP_PASS:pass,SMTP_FROM:from=user}=process.env
 const port=Number(SMTP_PORT)
 const smtp=host&&user&&pass&&from&&[465,587].includes(port)
  ?nodemailer.createTransport({host,port,secure:port===465,requireTLS:true,auth:{user,pass},
    connectionTimeout:10000,greetingTimeout:10000,socketTimeout:30000}):null
 if(!smtp)console.warn('Envio de downloads pendente de configuração SMTP.')
 db.exec('CREATE TABLE IF NOT EXISTS delivery(ref TEXT PRIMARY KEY, due INTEGER, attempts INTEGER DEFAULT 0, sent INTEGER)')
 const enqueue=db.prepare('INSERT OR IGNORE INTO delivery(ref,due) VALUES(?,0)')
 const next=db.prepare('SELECT o.*,d.attempts FROM delivery d JOIN pagbank_orders o USING(ref) WHERE sent IS NULL AND due<=? ORDER BY due LIMIT 1')
 const claim=db.prepare('UPDATE delivery SET due=?,attempts=attempts+1 WHERE ref=? AND sent IS NULL AND due<=?')
 let busy=false
 async function drain(){
  if(busy||!smtp)return
  busy=true
  try{
   for(let i=0;i<20;i++){
    const now=Date.now(),o=next.get(now)
    if(!o)break
    if(!claim.run(now+300000,o.ref,now).changes)continue
    try{
     const {paid,email}=await verify(o,o.order_id)
     if(!paid){
      db.prepare('DELETE FROM delivery WHERE ref=? AND sent IS NULL').run(o.ref)
      continue
     }
     if(typeof email!=='string'||email.length>254||!/^[a-z0-9_+.%'-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email))throw Error()
     const plan=o.plan==='windows'?'Windows':'Windows + Android'
     await smtp.sendMail({from,to:email,subject:'Pagamento aprovado • Assistência Técnica',
      text:['Seu pagamento foi aprovado!','Baixe o Assistência Técnica para '+plan+' pelo link privado abaixo.',
       base+'/?pedido='+o.key,'Guarde este e-mail e não compartilhe o link.','Suporte: suporte@producao.online'].join('\n\n')})
     db.prepare('UPDATE delivery SET sent=? WHERE ref=?').run(Date.now(),o.ref)
    }catch{
     console.warn('Falha ao entregar pedido. Nova tentativa agendada.',o.ref)
     db.prepare('UPDATE delivery SET due=? WHERE ref=?').run(Date.now()+60000*2**Math.min(o.attempts,6),o.ref)
    }
   }
  }catch{console.error('Falha ao processar fila de e-mails.')}
  finally{busy=false}
 }
 if(smtp)setInterval(drain,30000).unref()
 return ref=>{enqueue.run(ref);void drain()}
}
