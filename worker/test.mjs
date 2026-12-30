import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import worker,{CouponBook} from './index.mjs'

test('claims, owner callbacks, failures and duplicate submissions',async t=>{
  const config = JSON.parse(readFileSync(new URL('../data/coupons.json',import.meta.url)))
  assert.equal(new Set(config.items.map(i=>i.id)).size, config.items.length)
  const db = new Map()
  const env = {TELEGRAM_CHAT_ID:'123',TELEGRAM_BOT_TOKEN:'test',COUPON_KEY:'test',WEBHOOK_KEY:'hook'}
  const book = new CouponBook({storage:{get:k=>structuredClone(db.get(k)),put:(k,v)=>db.set(k,structuredClone(v))}},env)
  env.BOOK = {get:()=>book,idFromName:()=>1}
  let sends=0, failed=false
  t.mock.method(globalThis,'fetch',async (url,args)=>{
    if(url.endsWith('coupons.json')) return Response.json(config)
    if(url.endsWith('sendMessage')){
      if(failed) return Response.json({ok:false},{status:400})
      sends++
      assert.equal(JSON.parse(args.body).chat_id,'123')
    }
    return Response.json({ok:true,result:{message_id:7}})
  })
  const post = (path,body,auth='test')=>worker.fetch(new Request('https://test/'+path,{
    method:'POST',headers:{Origin:'https://ichmak.github.io',Authorization:'Bearer '+auth,
      'X-Telegram-Bot-Api-Secret-Token':'hook'},body:JSON.stringify(body)
  }),env)
  const id = config.items[0].id
  const claim = ()=>post('claim',{id,comment:'private'})
  assert.equal((await post('status',{},'wrong')).status,403)
  failed=true
  assert.equal((await claim()).status,502)
  failed=false
  assert.deepEqual(await (await post('status',{})).json(),{})
  await Promise.all([claim(),claim()])
  assert.equal(sends,1)
  const update = (stage,user=123)=>post('telegram',{callback_query:{
    from:{id:user},message:{chat:{id:123},message_id:7},id:'cb',data:stage+':'+id}})
  const state = async()=> (await (await post('status',{})).json())[id]
  await update('done',42)
  assert.equal(await state(),'sent')
  await update('accepted')
  assert.equal(await state(),'accepted')
  await update('done')
  await update('accepted')
  assert.equal(await state(),'done')
  assert.ok(!JSON.stringify(db.get('records')).includes('private'))
})
