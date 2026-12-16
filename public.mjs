import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {gzipSync} from 'node:zlib'
const lucide=createRequire(import.meta.url)('lucide')
function icon(name){
 const key=name.replace(/(^|-)([a-z])/g,(_,dash,c)=>c.toUpperCase())
 const shapes=lucide[key].map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')
 return '<svg aria-hidden="true" class="lucide lucide-'+name+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+shapes+'</svg>'
}
const features=[
['clipboard-list','Ordens de serviço','Registre a entrada, anexe fotos, defina a prioridade e acompanhe cada etapa até a retirada.'],
['users','Clientes e equipamentos','Vincule impressoras aos clientes e consulte histórico, contratos e garantias.'],
['package','Peças e estoque','Cadastre peças e insumos e registre os itens usados em cada serviço.'],
['file-text','Orçamentos e PDFs','Prepare o orçamento com peças e serviços. Gere o recibo de entrada e a ordem de serviço em PDF.'],
['calendar-days','Agenda técnica','Organize os compromissos da equipe, consulte a agenda e gerencie os usuários do sistema.'],
['wallet','Financeiro e relatórios','Registre pagamentos em Pix, dinheiro, cartão ou transferência e consulte resultados por período.']]
const cards=features.map(([i,t,p])=>'<div>'+icon(i)+'<h3>'+t+'</h3><p>'+p+'</p></div>').join('')
const menu=[['layout-dashboard','Visão geral'],...features.slice(0,3),['calendar-days','Agenda'],['wallet','Financeiro'],['chart-column','Relatórios'],['settings','Configurações']].map(([i,t])=>'<div>'+icon(i)+t.split(' e ')[0]+'</div>').join('')
const stats=[['clipboard-list','OS abertas',24],['clock','Em andamento','08'],['circle-check','Concluídas',36]].map(([i,t,n])=>'<div>'+icon(i)+t+'<b>'+n+'</b></div>').join('')
const rows=['Epson L3250','HP LaserJet Pro','Canon G3110'].map((n,i)=>'<div class="row"><b>#'+(1048-i)+'</b>'+n+'<span>'+['Em andamento','Em análise','Pronto para retirada'][i]+'</span></div>').join('')
const description='Assistência Técnica é um software para empresas de manutenção de impressoras. Gerencie ordens de serviço, clientes, estoque e finanças no Windows, com Android na versão completa.'
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8')
export function publicPages(base,prices,active){
 const origin=/^https:\/\/[a-z0-9.-]+(:[0-9]+)?$/i.test(base)?new URL(base).origin:''
 const plans=['windows','completo'].map((plan,i)=>'<div><label>'+(i?'COMPLETA':'ESSENCIAL')+'</label><h3>'+(i?'Windows + Android':'Windows')+'</h3><b>'+prices[plan].toLocaleString('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:0})+'</b>Pagamento único<p>'+(i?'Todos os recursos no computador e o aplicativo Android com sincronização pelo Google Drive.':'Todos os recursos de gestão no computador. Inclui apenas o programa para Windows.')+'</p><button class="btn" data-plan="'+plan+'">Comprar '+(i?'versão completa':'para Windows')+'</button></div>').join('')
 const notice=active?'Pagamento pelo PagBank • Download após aprovação':'Pagamento pelo PagBank • Prévia com vendas desativadas'
 const schema={'@context':'https://schema.org','@type':'SoftwareApplication',name:'Assistência Técnica',description,inLanguage:'pt-BR',applicationCategory:'BusinessApplication',operatingSystem:['Windows','Android'],url:origin?origin+'/':undefined,
 offers:active?Object.values(prices).map((price,i)=>({'@type':'Offer',name:i?'Completa (Windows + Android)':'Essencial (Windows)',price,priceCurrency:'BRL',url:origin+'/#versoes'})):undefined}
 const metadata='<meta name="description" content="'+description+'">'+(origin?'<link rel="canonical" href="'+origin+'/">':'')+'<script type="application/ld+json">'+JSON.stringify(schema)+'</script>'
 const parts={cards,menu,stats,rows,plans,notice,active}
 const html=read('index.html').replace('<!--metadata-->',metadata).replace(/{{(\w+)}}/g,(_,k)=>parts[k]).replace(/<i data-lucide="([^"]+)"><\/i>/g,(_,name)=>icon(name))
 const pages=new Map()
 function add(path,body,type='text/plain'){
  pages.set(path,{type:type+'; charset=utf-8',body:Buffer.from(body),gzip:gzipSync(body)})
 }
 add('/',html,'text/html')
 add('/shop.js',read('shop.js'),'text/javascript')
 add('/style.css',read('style.css'),'text/css')
 add('/robots.txt','User-agent: *\nAllow: /\nDisallow: /*?*pedido=\nDisallow: /status\nDisallow: /download\nDisallow: /checkout\nDisallow: /pagbank\nDisallow: /config\n'+(origin?'Sitemap: '+origin+'/sitemap.xml\n':''))
 if(origin)add('/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+origin+'/</loc></url></urlset>','application/xml')
 add('/llms.txt','# Assistência Técnica\n\n> '+description+'\n\nPagamento único, sem mensalidade. A sincronização pelo Google Drive exige internet.\n\n## Loja\n- [Recursos]('+origin+'/#recursos)\n- [Versões e preços]('+origin+'/#versoes)\n- [Dúvidas frequentes]('+origin+'/#duvidas)\n')
 return pages
}
