const $=s=>document.querySelector(s),icon=name=>'<i data-lucide="'+name+'"></i>'
const features=[
['clipboard-list','Ordens de serviço','Registre a entrada, anexe fotos, defina a prioridade e acompanhe cada etapa até a retirada.'],
['users','Clientes e equipamentos','Vincule impressoras aos clientes e consulte histórico, contratos e garantias.'],
['package','Peças e estoque','Cadastre peças e insumos e registre os itens usados em cada serviço.'],
['file-text','Orçamentos e PDFs','Prepare o orçamento com peças e serviços. Gere o recibo de entrada e a ordem de serviço em PDF.'],
['calendar-days','Agenda técnica','Organize os compromissos da equipe, consulte a agenda e gerencie os usuários do sistema.'],
['wallet','Financeiro e relatórios','Registre pagamentos em Pix, dinheiro, cartão ou transferência e consulte resultados por período.']]
$('#features').innerHTML=features.map(([i,t,p])=>'<div>'+icon(i)+'<h3>'+t+'</h3><p>'+p+'</p></div>').join('')
$('#menu').innerHTML=[['layout-dashboard','Visão geral'],...features.slice(0,3),['calendar-days','Agenda'],['wallet','Financeiro'],['chart-column','Relatórios'],['settings','Configurações']].map(([i,t])=>'<div>'+icon(i)+t.split(' e ')[0]+'</div>').join('')
$('.stats').innerHTML=[['clipboard-list','OS abertas',24],['clock','Em andamento','08'],['circle-check','Concluídas',36]].map(([i,t,n])=>'<div>'+icon(i)+t+'<b>'+n+'</b></div>').join('')
document.querySelectorAll('.rows').forEach(r=>r.innerHTML=['Epson L3250','HP LaserJet Pro','Canon G3110'].map((n,i)=>'<div class="row"><b>#'+(1048-i)+'</b>'+n+'<span>'+['Em andamento','Em análise','Pronto para retirada'][i]+'</span></div>').join(''))
lucide.createIcons()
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
 show('<h2>'+(data.paid?'Pagamento aprovado':data.failed?'Pagamento não aprovado':'Aguardando pagamento')+'</h2>'+(data.paid?data.files.map(f=>'<a class="btn" href="/download?pedido='+k+'&file='+f+'">Baixar '+(f==='windows'?'Windows (.exe)':'Android (.apk)')+'</a>').join(''):data.failed?'<p>Confira o status no Mercado Pago.</p>':'<p>Vamos verificar novamente em alguns segundos. Você também pode voltar depois.</p>')+'<p>Guarde este link privado para acessar o pedido em outro aparelho. Quem tiver o link poderá acessar os arquivos após a aprovação.</p><button>Copiar link do pedido</button>')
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
api('/config').then(({prices,active})=>{
 $('.plans').innerHTML=['windows','completo'].map((plan,i)=>'<div><label>'+(i?'COMPLETA':'ESSENCIAL')+'</label><h3>'+(i?'Windows + Android':'Windows')+'</h3><b>'+prices[plan].toLocaleString('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:0})+'</b>Pagamento único<p>'+(i?'Todos os recursos no computador e o aplicativo Android com sincronização pelo Google Drive.':'Todos os recursos de gestão no computador. Inclui apenas o programa para Windows.')+'</p><button class="btn" data-plan="'+plan+'">Comprar '+(i?'versão completa':'para Windows')+'</button></div>').join('')
 $('#notice').textContent=active?'Pagamento pelo Mercado Pago • Download após aprovação':'Prévia da loja • Pagamentos ainda não habilitados'
 $('.plans').onclick=async e=>{
 const plan=e.target.dataset.plan
 if(!plan)return
 if(!active)return show('<h2>Loja em preparação</h2><p>O pagamento pelo Mercado Pago ainda não está disponível. Nenhuma cobrança foi feita.</p>')
 e.target.disabled=true
 try{const p=await api('/checkout?plan='+plan,'POST');save(p.key);location.assign(p.url)}catch{show('<h2>Não foi possível iniciar a compra</h2><p>Tente novamente em alguns instantes.</p>');e.target.disabled=false}
 }
}).catch(()=>$('#notice').textContent='Não foi possível carregar os preços. Atualize a página.')
