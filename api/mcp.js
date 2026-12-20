const fs = require('node:fs')
const items = require('../catalog')
const oldIds = require('../legacy-paths.json')
const card = require('../sticker-card')
const versions = ['2025-11-25','2025-06-18','2025-03-26']
const tools = [
  ['list_stickers','列出每张表情的具体含义和唯一编号。按语境逐张匹配，不按情绪分组。无需传入聊天内容。'],
  ['show_sticker','按编号获取表情包原图链接。'],
  ['send_sticker','在当前对话中用内嵌卡片展示一张表情包。按 list_stickers 的语境标签选择 id，只传编号。无需重复贴图，保留简短的原图链接供不显示卡片的客户端使用。不会向其他人发消息。']
].map(([name,description],i)=>({
  name,description,annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
  ...(name==='send_sticker' ? {
    title:'展示小猫表情卡片',
    _meta:{
      ui:{resourceUri:card.uri},
      'openai/outputTemplate':card.uri,
      'openai/toolInvocation/invoking':'正在挑表情…',
      'openai/toolInvocation/invoked':'小猫表情包'
    }
  } : {}),
  inputSchema:{type:'object',additionalProperties:false,properties:i?{id:{type:'string',description:'从 list_stickers 返回的清单中选取完整 id，例如 stickers/8。'}}:{},required:i?['id']:[]}
}))
const text = text=>({type:'text',text})
function call({name,arguments:args={}}) {
  if (!args || typeof args!=='object' || Array.isArray(args)) return
  if (name==='list_stickers' && !Object.keys(args).length)
    return {content:[text(JSON.stringify(items))]}
  if (!['show_sticker','send_sticker'].includes(name) || Object.keys(args).length!==1) return
  const oldIndex=oldIds.indexOf(args.id)
  const id=oldIndex<0?args.id:'stickers/'+(oldIndex+1)
  const item=items.find(x=>x.id===id)
  if (!item) return {isError:true,content:[text('没有这个编号，请重新查看列表。')]}
  const file=item.id+'.png'
  const url='https://raw.githubusercontent.com/milkyway1911/my-stickers/main/'+file
  const content=[text(item.label+' '+url)]
  if (name==='send_sticker') {
    const data=fs.readFileSync(file)
    if (data.length<=2000000)
      content.unshift({type:'image',mimeType:'image/png',data:data.toString('base64')})
    return {content,structuredContent:{id:item.id,label:item.label,url}}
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
    case 'initialize':return ok({
      protocolVersion:versions.includes(p.protocolVersion)?p.protocolVersion:versions[0],
      capabilities:{tools:{},resources:{}},serverInfo:{name:'milkyway-stickers',version:'2.1.0'},
      instructions:'需要表情包时，按 list_stickers 的含义选择编号，用 send_sticker 展示单张卡片。只传编号。show_sticker 仅用于索取链接。'
    })
    case 'ping':return ok({})
    case 'resources/list':return ok({resources:[card.descriptor]})
    case 'resources/templates/list':return ok({resourceTemplates:[]})
    case 'resources/read':return p.uri===card.uri?ok({contents:[card.resource]}):error(-32002,'Resource not found')
    case 'tools/list':return ok({tools})
    case 'tools/call':{
      try{const result=call(p);return result?ok(result):error(-32602,'Unknown tool or invalid arguments')}
      catch{return error(-32603,'Image unavailable')}
    }
    default:return error(-32601,'Method not found')
  }
}
