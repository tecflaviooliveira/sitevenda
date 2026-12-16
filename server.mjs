import {server} from './app.mjs'
const port=process.env.PORT || 3080
const host=process.env.HOST || (process.env.PORT || process.env.NODE_ENV==='production' ? '0.0.0.0' : '127.0.0.1')
server.listen(port,host,()=>console.log('Loja iniciada na porta',port))
