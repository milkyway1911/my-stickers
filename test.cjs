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
 assert.ok(init.capabilities.resources)
 assert.equal(init.serverInfo.version,'2.1.0')
 const {tools}=await rpc('tools/list')
 assert.equal(tools.length,3)
 const card=tools.find(t=>t.name==='send_sticker')._meta
 const uri=card.ui.resourceUri
 assert.equal(uri,card['openai/outputTemplate'])
 assert.equal((await rpc('resources/list')).resources[0].uri,uri)
 const [resource]=(await rpc('resources/read',{uri})).contents
 assert.equal(resource.mimeType,'text/html;profile=mcp-app')
 assert.equal(resource.text.replaceAll('\r',''),require('./sticker-card').resource.text.replaceAll('\r',''))
 assert.ok(resource.text.includes('ui/notifications/tool-result'))
 assert.equal(tools.filter(t=>t._meta?.ui).length,1)
 assert.deepEqual((await rpc('resources/templates/list')).resourceTemplates,[])
 const call=(name,args={})=>rpc('tools/call',{name,arguments:args})
 const items=JSON.parse((await call('list_stickers')).content[0].text)
 assert.deepEqual(items,require('./catalog'))
 assert.equal(new Set(items.map(x=>x.id)).size,items.length)
 for(const {id,label} of items){
  assert.match(id,/^stickers\/[1-9]\d*$/)
  const a=await call('show_sticker',{id})
  assert.ok(a.content[0].text.endsWith('/'+id+'.png'))
  const b=await call('send_sticker',{id})
  assert.equal(b.structuredContent.id,id)
  assert.equal(b.structuredContent.label,label)
  assert.ok(a.content[0].text.endsWith(b.structuredContent.url))
  assert.equal(b.content[0].mimeType,'image/png')
  assert.deepEqual(Buffer.from(b.content[0].data,'base64'),fs.readFileSync(id+'.png'))
 }
 const oldIds=require('./legacy-paths.json')
 for(const [i,oldId] of oldIds.entries()){
  const file='stickers/'+(i+1)+'.png'
  assert.deepEqual(fs.readFileSync(file),fs.readFileSync(oldId+'.png'))
  if(!process.argv[2]||i===7)assert.ok((await call('show_sticker',{id:oldId})).content[0].text.endsWith('/'+file))
 }
 for(const id of ['happy/9999','../catalog','https://example.com'])assert.ok((await call('send_sticker',{id})).isError)
 console.log('PASS',url,init.serverInfo.version,uri,items.length,'images, links, invalid ids, MCP handshake')
}
if(process.argv[2])run(process.argv[2])
else server.listen(0,'127.0.0.1',()=>run('http://127.0.0.1:'+server.address().port+'/mcp').finally(()=>server.close()))
