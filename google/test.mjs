import {randomUUID,createHash} from 'node:crypto'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

test('Google coupons: authorisation, no duplicate, callback owner, no stored comment',()=>{
  const config=JSON.parse(readFileSync(new URL('../data/coupons.json',import.meta.url)))
  const ids=config.items.map(i=>i.id)
  assert.ok(ids.length && ids.every(id=>/^[a-z][a-z0-9_-]{0,31}$/.test(id)))
  assert.equal(new Set(ids).size,ids.length)
  const props={OWNER:'42',SHEET:'ss',READY:'yes',HOOK:'hook',TELEGRAM_BOT_TOKEN:'test'}
  const data=[['id','status','message','date']]
  const sheet={
    getDataRange:()=>({getValues:()=>structuredClone(data)}),
    appendRow:r=>data.push(r),
    getRange:i=>({setValues:([r])=>data[i-1].splice(1,3,...r)})
  }
  let sends=0, fail=false, locked=false
  const sessions=new Map()
  const digest=val=>createHash('sha256').update(val).digest()
  const context={
    PIN_SALT:'fixture', PIN_HASH:digest('fixture1234').toString('base64'),
    Utilities:{getUuid:randomUUID,DigestAlgorithm:{},computeDigest:(_,val)=>digest(val),base64Encode:v=>v.toString('base64')},
    CacheService:{getScriptCache:()=>({get:k=>sessions.get(k),put:(k,v)=>sessions.set(k,v)})},
    SpreadsheetApp:{openById:()=>({getSheetByName:()=>sheet}),flush(){}},
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k],setProperty:(k,v)=>props[k]=v,deleteProperty:k=>delete props[k]})},
    ContentService:{MimeType:{JSON:'json'},createTextOutput:t=>({setMimeType:()=>JSON.parse(t)})},
    HtmlService:{createHtmlOutput:s=>s},
    LockService:{getScriptLock:()=>({waitLock(){assert.ok(!locked);locked=true},releaseLock(){locked=false}})},
    UrlFetchApp:{fetch(url,options){
      if(url.endsWith('coupons.json'))return {getContentText:()=>JSON.stringify(config)}
      if(url.endsWith('sendMessage')){
        if(fail) throw Error()
        assert.equal(JSON.parse(options.payload).chat_id,'42')
        sends++
      }
      return {getContentText:()=>JSON.stringify({ok:true,result:{message_id:7}})}
    }}
  }
  runInNewContext(readFileSync(new URL('./Code.gs',import.meta.url),'utf8'),context)
  const pairing = {}
  context.PAIR_CODE='abc'
  const fake={getProperty:k=>pairing[k],setProperty:(k,v)=>pairing[k]=v}
  const msg={chat:{id:42,type:'private'},from:{id:42},text:'/start abc'}
  assert.equal(context.pair_(fake,{...msg,text:'/start incorrect'}),false)
  assert.equal(context.pair_(fake,msg),true)
  assert.equal(context.pair_(fake,msg),false)
  const post=(body,pathInfo='')=>context.doPost({parameter:{callback:pathInfo.split('/')[1]},postData:{contents:JSON.stringify(body)}})
  const login=pin=>post({action:'login',pin})
  for(let i=0;i<5;i++) assert.equal(login('0000').ok,false)
  assert.equal(login('1234').ok,false)
  props.LOGIN_LIMIT=null
  const {token}=login('1234')
  assert.equal(token.length,72)
  const status=()=>post({token,action:'status'}).states[ids[0]]
  const claim=()=>post({token,action:'claim',id:ids[0],comment:'private'})
  const callback=(stage,user=42,hook='hook')=>post({callback_query:{
    from:{id:user},message:{chat:{id:42},message_id:7},data:stage+':'+ids[0],id:'cb'
  }},'callback/'+hook)
  assert.equal(post({action:'status',key:'wrong'}).ok,false)
  fail=true
  assert.throws(claim)
  assert.equal(status(),undefined)
  fail=false
  claim();claim()
  assert.equal(sends,1)
  assert.equal(status(),'sent')
  callback('done',101)
  callback('done',42,'bad')
  assert.equal(status(),'sent')
  callback('accepted')
  assert.equal(status(),'accepted')
  callback('done')
  callback('accepted')
  assert.equal(status(),'done')
  sessions.clear()
  assert.equal(claim().ok,false)
  assert.ok(!JSON.stringify(data).includes('private'))
})
