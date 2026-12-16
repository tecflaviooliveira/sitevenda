// Entrada CommonJS usada por carregadores de aplicações Node.js.
import('./server.mjs').catch(error=>{
  console.error('Falha ao iniciar a loja',error)
  process.exitCode=1
})
