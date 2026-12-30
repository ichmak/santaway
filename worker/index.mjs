const site = 'https://ichmak.github.io'
const cors = {
  'Access-Control-Allow-Origin':site,
  'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Access-Control-Allow-Headers':'Content-Type, Authorization',
  'Cache-Control':'no-store'
}
const result = (body,status=200)=>Response.json(body,{status,headers:cors})
const idPattern = /^[a-z0-9_-]{1,32}$/

export default {
  async fetch(request,env){
    const path = new URL(request.url).pathname
    if(request.method==='OPTIONS') return new Response(null,{headers:cors})
    if(request.method!=='POST' || !env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return result({},403)
    if(path==='/telegram'){
      if(!env.WEBHOOK_KEY || request.headers.get('X-Telegram-Bot-Api-Secret-Token')!==env.WEBHOOK_KEY) return result({},403)
    }else{
      if(!['/status','/claim'].includes(path) || !env.COUPON_KEY ||
          request.headers.get('Authorization')!=='Bearer '+env.COUPON_KEY ||
          request.headers.get('Origin')!==site) return result({},403)
    }
    const book = env.BOOK.get(env.BOOK.idFromName('santa'))
    return book.fetch(request)
  }
}

export class CouponBook {
  constructor(ctx,env){
    this.storage = ctx.storage
    this.env = env
    this.queue = Promise.resolve()
  }

  // Serialise claims and callback updates, including the Telegram round trip.
  fetch(request){
    const operation = this.queue.then(()=>this.handle(request))
    this.queue = operation.catch(()=>{})
    return operation.catch(()=>result({},502))
  }

  async telegram(method,body){
    const response = await fetch('https://api.telegram.org/bot'+this.env.TELEGRAM_BOT_TOKEN+'/'+method,{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body),signal:AbortSignal.timeout(8000)
    })
    const payload = await response.json()
    if(!response.ok || !payload.ok) throw Error('Telegram unavailable')
    return payload.result
  }

  buttons(id,stage){
    const accept = {text:'Принято',callback_data:'accepted:'+id}
    const done = {text:'Исполнено',callback_data:'done:'+id}
    return {inline_keyboard:stage==='done'?[]:[stage==='accepted'?[done]:[accept,done]]}
  }

  async handle(request){
    const path = new URL(request.url).pathname
    const records = await this.storage.get('records') || {}
    const states = ()=>result(Object.fromEntries(Object.entries(records).map(([id,r])=>[id,r.stage])))
    if(path==='/status') return states()
    const body = await request.json()
    const chat = this.env.TELEGRAM_CHAT_ID
    if(path==='/telegram'){
      const cb = body.callback_query
      if(!cb || String(cb.from?.id)!==chat || String(cb.message?.chat?.id)!==chat) return result({})
      const [stage,id] = String(cb.data).split(':')
      const record = records[id]
      if(!['accepted','done'].includes(stage) || !record || record.message!==cb.message.message_id) return result({})
      if(record.stage!=='done' && stage!==record.stage){
        record.stage = stage
        await this.storage.put('records',records)
      }
      const text = record.stage==='done'?'Исполнено':'Принято'
      await this.telegram('answerCallbackQuery',{callback_query_id:cb.id,text}).catch(()=>{})
      await this.telegram('editMessageReplyMarkup',{
        chat_id:chat,message_id:record.message,reply_markup:this.buttons(id,record.stage)
      }).catch(()=>{})
      return result({})
    }

    const {id,comment} = body
    if(typeof id!=='string' || !idPattern.test(id) || typeof comment!=='string' || comment.length>400) return result({},400)
    if(Object.hasOwn(records,id)) return states()
    const config = await fetch(site+'/santaway/data/coupons.json',{signal:AbortSignal.timeout(4000)})
    const item = (await config.json()).items.find(entry=>entry.id===id)
    if(!item || (item.askPersonally && !comment.trim())) return result({},400)
    const message = await this.telegram('sendMessage',{
      chat_id:chat,text:['Santa Express · Новый купон',item.title,comment.trim()].filter(Boolean).join('\n'),
      link_preview_options:{is_disabled:true},reply_markup:this.buttons(id,'sent')
    })
    records[id] = {stage:'sent',message:message.message_id}
    await this.storage.put('records',records)
    return states()
  }
}
