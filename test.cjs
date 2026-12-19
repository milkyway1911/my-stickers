const http=require('node:http'),assert=require('node:assert/strict'),fs=require('node:fs')
const server=http.createServer(require('./api/mcp'))
async function run(url){
 let id=0
 async function rpc(method,params){
  const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},body:JSON.stringify({jsonrpc:'2.0',id:method.startsWith('notifications/')?undefined:++id,method,params})})
  if(method.startsWith('notifications/'))return assert.equal(r.status,202)
  assert.equal(r.status,200)
  const data=await r.json();assert.equal(data.id,id);assert.ok(data.result);return data.result
 }
 const init=await rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'test',version:'1'}})
 assert.equal(init.protocolVersion,'2025-06-18')
 await rpc('notifications/initialized',{})
 assert.equal((await rpc('tools/list')).tools.length,3)
 const call=(name,args={})=>rpc('tools/call',{name,arguments:args})
 const items=JSON.parse((await call('list_stickers')).content[0].text)
 assert.equal(items.length,require('./catalog').length)
 for(const {id} of items){
  const a=await call('show_sticker',{id})
  assert.ok(a.content[0].text.endsWith('/'+id+'.png'))
  const b=await call('send_sticker',{id})
  assert.deepEqual(Buffer.from(b.content[0].data,'base64'),fs.readFileSync(id+'.png'))
 }
 for(const id of ['happy/9999','../catalog','https://example.com'])assert.ok((await call('send_sticker',{id})).isError)
 console.log('PASS',url,items.length,'images, links, invalid ids, MCP handshake')
}
if(process.argv[2])run(process.argv[2])
else server.listen(0,'127.0.0.1',()=>run('http://127.0.0.1:'+server.address().port+'/mcp').finally(()=>server.close()))
