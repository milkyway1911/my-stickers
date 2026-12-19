const fs = require('node:fs')
const path = require('node:path')
const tags = {
  happy:['捧脸开心','星星眼，好期待','闪亮登场，惊喜'],
  kiss:['亲亲，喜欢你'],
  pat:['摸摸头，被宠爱','拍拍肩，陪你','轻轻摸头，安慰'],
  sad:['委屈巴巴','挨敲了，疼','哭着打电话，想你'],
  ask:['小熊疑惑','推眼镜，仔细看'],
  peek:['探头好奇','趴着等你'],
  mad:['眯眼生气','气得咬一口'],
  shock:['呆住石化','冒汗，尴尬'],
  play:['得意吐舌','调皮装傻']
}
const root = process.cwd()
const items = []
for (const dir of fs.readdirSync(root,{withFileTypes:true})) {
  if (!dir.isDirectory() || !/^[a-z][a-z0-9_-]*$/.test(dir.name)) continue
  for (const file of fs.readdirSync(path.join(root,dir.name),{withFileTypes:true})) {
    if (!file.isFile() || !/^[1-9]\d*\.png$/.test(file.name)) continue
    const n = parseInt(file.name)
    items.push({id:dir.name+'/'+n,label:tags[dir.name]?.[n-1] || dir.name+' '+n})
  }
}
items.sort((a,b)=>a.id.localeCompare(b.id,'en',{numeric:true}))
module.exports = items
