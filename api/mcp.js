const fs = require('node:fs')
const items = require('../catalog')
const versions = ['2025-11-25','2025-06-18','2025-03-26']
const tools = [
  ['list_stickers','列出可用的表情编号和中文含义。无需传入聊天内容。'],
  ['show_sticker','按编号获取表情包原图链接。'],
  ['send_sticker','按编号返回一张 PNG 图片及可直接打开的链接。不会给第三方发送消息。']
].map(([name,description],i)=>({
  name,description,annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
  inputSchema:{type:'object',additionalProperties:false,properties:i?{id:{type:'string',enum:items.map(x=>x.id)}}:{},required:i?['id']:[]}
}))
const text = text=>({type:'text',text})
function call({name,arguments:args={}}) {
  if (!args || typeof args!=='object' || Array.isArray(args)) return
  if (name==='list_stickers' && !Object.keys(args).length)
    return {content:[text(JSON.stringify(items))]}
  if (!['show_sticker','send_sticker'].includes(name) || Object.keys(args).length!==1) return
  const item=items.find(x=>x.id===args.id)
  if (!item) return {isError:true,content:[text('没有这个编号，请重新查看列表。')]}
  const file=item.id+'.png'
  const url='https://raw.githubusercontent.com/milkyway1911/my-stickers/main/'+file
  const content=[text(item.label+' '+url)]
  if (name==='send_sticker') {
    const data=fs.readFileSync(file)
    if (data.length>2000000) return {content}
    content.unshift({type:'image',mimeType:'image/png',data:data.toString('base64')})
  }
  return {content}
}
module.exports=async(req,res)=>{
  const reply=(status,value)=>{
    res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
    res.end(JSON.stringify(value))
  }
  if(req.headers.origin && !['https://chatgpt.com','https://chat.openai.com','https://'+req.headers.host].includes(req.headers.origin)) return reply(403,{})
  if(req.method!=='POST'){res.setHeader('Allow','POST');return reply(405,{})}
  if(!/^application\/json\b/i.test(req.headers['content-type']||''))return reply(415,{})
  let id=null
  const error=(code,message,status=200)=>reply(status,{jsonrpc:'2.0',id,error:{code,message}})
  let msg
  try{
    msg=req.body
    if(msg===undefined){
      let raw=''
      req.setEncoding('utf8')
      for await(const chunk of req){raw+=chunk;if(raw.length>65536)return reply(413,{})}
      msg=raw
    }
    if(typeof msg==='string')msg=JSON.parse(msg)
  }catch{return error(-32700,'Parse error',400)}
  if(msg?.jsonrpc!=='2.0'||typeof msg.method!=='string')return error(-32600,'Invalid request',400)
  if(msg.id===undefined){res.writeHead(202);return res.end()}
  id=msg.id
  const ok=result=>reply(200,{jsonrpc:'2.0',id,result})
  const p=msg.params||{}
  switch(msg.method){
    case 'initialize':return ok({protocolVersion:versions.includes(p.protocolVersion)?p.protocolVersion:versions[0],capabilities:{tools:{}},serverInfo:{name:'milkyway-stickers',version:'1.0.0'}})
    case 'ping':return ok({})
    case 'tools/list':return ok({tools})
    case 'tools/call':{
      try{const result=call(p);return result?ok(result):error(-32602,'Unknown tool or invalid arguments')}
      catch{return error(-32603,'Image unavailable')}
    }
    default:return error(-32601,'Method not found')
  }
}
