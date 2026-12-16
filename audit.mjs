import {chromium} from 'playwright-core'
delete process.env.PAGBANK_TOKEN
process.env.BASE_URL='https://loja.example'
const {server}=await import('./app.mjs')
server.listen(0,'127.0.0.1')
await new Promise(r=>server.once('listening',r))
const url='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({channel:'chrome'})
try{
for(const width of [390,1366,390,1366,390,1366]){
 const mobile=width===390
 const p=await browser.newPage({viewport:{width,height:844},isMobile:mobile})
 const c=await p.context().newCDPSession(p)
 await c.send('Network.enable')
 await c.send('Network.emulateNetworkConditions',{offline:false,latency:mobile?100:30,downloadThroughput:mobile?200000:1250000,uploadThroughput:200000})
 await c.send('Emulation.setCPUThrottlingRate',{rate:mobile?4:1})
 p.on('pageerror',console.error)
 await p.addInitScript(()=>new PerformanceObserver(l=>window.lcp=l.getEntries().at(-1).startTime).observe({type:'largest-contentful-paint',buffered:true}))
 await p.goto(url)
 await p.waitForSelector('.plans button',{timeout:5000})
 await p.waitForTimeout(700)
 console.log(width,await p.evaluate(()=>({lcp,bytes:performance.getEntries().reduce((s,e)=>s+(e.transferSize||0),0),overflow:document.body.scrollWidth>innerWidth,icons:document.querySelectorAll('svg').length})))
 await p.click('#demo')
 await p.click('#close')
 await p.close()
}
for(const path of ['/','/robots.txt','/sitemap.xml','/llms.txt']){
 const r=await fetch(url+path),html=await r.text()
 console.log(path,r.status,...['description','application/ld+json','canonical','data-plan','Peças e estoque'].filter(k=>html.includes(k)))
}
}finally{await browser.close();server.close()}

