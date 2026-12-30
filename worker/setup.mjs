import {writeFileSync,rmSync,mkdtempSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomBytes} from 'node:crypto'

const {TELEGRAM_BOT_TOKEN,TELEGRAM_CHAT_ID,COUPON_KEY}=process.env
async function api(method,body={}){
  try{
    const response=await fetch('https://api.telegram.org/bot'+TELEGRAM_BOT_TOKEN+'/'+method,{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
      signal:AbortSignal.timeout(15000)
    })
    const data=await response.json()
    if(data.ok) return data.result
  }catch{}
  throw Error('Telegram '+method+' failed. Verify bot settings.')
}

if(!TELEGRAM_BOT_TOKEN) throw Error('Missing TELEGRAM_BOT_TOKEN')
await api('getMe')
console.log('Bot token verified')
if(process.env.DEPLOY==='true'){
  for(const name of ['CLOUDFLARE_API_TOKEN','CLOUDFLARE_ACCOUNT_ID','COUPON_KEY','TELEGRAM_CHAT_ID']){
    if(!process.env[name]) throw Error('Missing '+name)
  }
  const owner=await api('getChat',{chat_id:TELEGRAM_CHAT_ID})
  if(owner.type!=='private'||String(owner.id)!==TELEGRAM_CHAT_ID) throw Error('Expected private chat')
  const tmp=mkdtempSync(join(tmpdir(),'santa-'))
  const WEBHOOK_KEY=randomBytes(32).toString('hex')
  try{
    const secrets=join(tmp,'worker.json')
    writeFileSync(secrets,JSON.stringify({TELEGRAM_BOT_TOKEN,TELEGRAM_CHAT_ID,COUPON_KEY,WEBHOOK_KEY}),{mode:0o600})
    const output=execFileSync('npx',['--yes','wrangler@4.177.0','deploy','--config','worker/wrangler.jsonc','--secrets-file',secrets],{
      encoding:'utf8',env:{...process.env,WRANGLER_SEND_METRICS:'false'}
    })
    const url=output.match(/https:\/\/santaway-coupons\.[a-z0-9-]+\.workers\.dev/i)?.[0]
    if(!url) throw Error('Missing workers.dev URL')
    await api('setWebhook',{url:url+'/telegram',secret_token:WEBHOOK_KEY,allowed_updates:['callback_query']})
    console.log('Worker URL: '+url)
  }finally{rmSync(tmp,{recursive:true,force:true})}
}
