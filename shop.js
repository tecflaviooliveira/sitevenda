const $=s=>document.querySelector(s)
const modal=$('dialog'),content=$('#content')
let timer
function show(html){clearTimeout(timer);content.innerHTML=html;modal.showModal()}
$('#close').onclick=()=>modal.close()
modal.onclose=()=>clearTimeout(timer)
function demo(i){
 const steps=[['Entrada','A cliente Ana traz uma Epson L3250 com falhas na impressão. Você localiza o cadastro, registra o defeito e gera o recibo de entrada.'],['Avaliação e orçamento','Após avaliar a impressora, você inclui a limpeza e as peças necessárias no orçamento em PDF. A ordem fica aguardando aprovação.'],['Execução','Com o orçamento aprovado, você registra as peças utilizadas e altera a etapa para “Serviço em andamento”.'],['Entrega','Você marca o equipamento como pronto, registra o pagamento por Pix e conclui a entrega. O atendimento fica no histórico.']]
 show('<label>EXEMPLO DE ATENDIMENTO • '+(i+1)+'/4</label><h2>'+steps[i][0]+'</h2><p>'+steps[i][1]+'</p><button class="btn">'+(i===3?'Ver versões':'Próxima etapa →')+'</button>')
 content.querySelector('button').onclick=()=>{if(i<3)demo(i+1);else{modal.close();location.hash='versoes'}}
}
$('#demo').onclick=()=>demo(0)
async function api(path,method='GET'){const r=await fetch(path,{method});if(!r.ok)throw Error();return r.json()}
const key=new URLSearchParams(location.search).get('pedido')
let orders=JSON.parse(localStorage.getItem('orders')||'[]')
function save(k){orders=[k,...orders.filter(x=>x!==k)];localStorage.setItem('orders',JSON.stringify(orders))}
async function check(k){
 show('<h2>Consultando pagamento…</h2>')
 try{
 const data=await api('/status?pedido='+k)
 if(!modal.open||!content.textContent.includes('Consultando'))return
 save(k)
 show('<h2>'+(data.paid?'Pagamento aprovado':data.failed?'Pagamento não aprovado':'Aguardando pagamento')+'</h2>'+(data.paid?data.files.map(f=>'<a class="btn" href="/download?pedido='+k+'&file='+f+'">Baixar '+(f==='windows'?'Windows (.exe)':'Android (.apk)')+'</a>').join(''):data.failed?'<p>Confira o status no PagBank.</p>':'<p>Vamos verificar novamente em alguns segundos. Você também pode voltar depois.</p>')+'<p>Guarde este link privado para acessar o pedido em outro aparelho. Quem tiver o link poderá acessar os arquivos após a aprovação.</p><button>Copiar link do pedido</button>')
 const btn=content.querySelector('button')
 btn.onclick=async()=>{const link=location.origin+'/?pedido='+k;try{await navigator.clipboard.writeText(link);btn.textContent='Link copiado!'}catch{prompt('Copie o link',link)}}
 if(!data.paid&&!data.failed)timer=setTimeout(()=>check(k),15000)
 }catch{if(modal.open)show('<h2>Consulta indisponível</h2><p>Verifique o link do pedido e tente novamente em Meus downloads.</p>')}
}
$('#mine').onclick=e=>{
 e.preventDefault()
 show('<h2>Meus downloads</h2>'+(orders.length?orders.map(k=>'<a class="btn" href="/?pedido='+encodeURIComponent(k)+'">Consultar pedido '+k.slice(0,8).replace(/[^a-f0-9]/g,'')+'</a>').join(''):'<p>Nenhum pedido neste navegador. Após a compra, volte aqui ou abra o link privado do seu pedido.</p>'))
}
if(key&&/^[a-f0-9-]{36}$/.test(key))check(key)
const active=$('.plans').dataset.active==='true'
$('.plans').onclick=async e=>{
 const plan=e.target.dataset.plan
 if(!plan)return
 if(!active)return show('<h2>Loja em preparação</h2><p>O pagamento pelo PagBank ainda não está disponível. Nenhuma cobrança foi feita.</p>')
 e.target.disabled=true
 try{const p=await api('/checkout?plan='+plan,'POST');save(p.key);location.assign(p.url)}catch{show('<h2>Não foi possível iniciar a compra</h2><p>Tente novamente em alguns instantes.</p>');e.target.disabled=false}
 }
