const items=require('../catalog')
module.exports=(req,res)=>{res.setHeader('Cache-Control','public, max-age=60');res.json(items)}
