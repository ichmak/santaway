function setup() {
  const props = PropertiesService.getScriptProperties()
  if (!props.getProperty('TELEGRAM_BOT_TOKEN')) throw Error('Добавь TELEGRAM_BOT_TOKEN в свойства скрипта.')
  const base = APP_URL
  if (!base || !base.endsWith('/exec')) throw Error('Нужно опубликовать веб-приложение.')
  if (!props.getProperty('OWNER') && !props.getProperty('HOOK')) {
    const updates = telegram_('getUpdates',{timeout:0,allowed_updates:['message','callback_query']})
    for (const update of updates) if (pair_(props,update.message)) break
  }
  if (!props.getProperty('SHEET')) {
    const book = SpreadsheetApp.create('Santa Express — Купоны')
    const sheet = book.getSheets()[0]
    sheet.setName('Купоны')
    sheet.appendRow(['Купон', 'Статус', 'Номер сообщения', 'Обновлено'])
    sheet.setFrozenRows(1)
    sheet.getRange('A1:D1').setBackground('#102343').setFontColor('#ffda90').setFontWeight('bold')
    sheet.setColumnWidths(1,4,180)
    book.setSpreadsheetTimeZone('Europe/Moscow')
    props.setProperty('SHEET',book.getId())
  }
  const hook = props.getProperty('HOOK') || Utilities.getUuid()+Utilities.getUuid()
  props.setProperty('HOOK',hook)
  const paired = !!props.getProperty('OWNER')
  telegram_('setWebhook',{url:base+'?callback='+hook,allowed_updates:paired?['callback_query']:['message','callback_query']})
  if (paired) props.setProperty('READY','yes')
  console.log('Готово. Таблица https://docs.google.com/spreadsheets/d/'+props.getProperty('SHEET')+'/edit')
}

function pair_(props,msg) {
  if (props.getProperty('OWNER') || msg?.chat?.type!=='private' || msg.from?.id!==msg.chat.id) return false
  const parts=(msg.text || '').trim().split(/\s+/)
  if (parts.length!==2 || !/^\/start(?:@\w+)?$/.test(parts[0]) || parts[1]!==PAIR_CODE) return false
  props.setProperty('OWNER', String(msg.chat.id))
  return true
}

function telegram_(method, body) {
  const token = PropertiesService.getScriptProperties().getProperty('TELEGRAM_BOT_TOKEN')
  try {
    const res = UrlFetchApp.fetch('https://api.telegram.org/bot'+token+'/'+method,{
      method:'post',contentType:'application/json',payload:JSON.stringify(body),muteHttpExceptions:true
    })
    const parsed = JSON.parse(res.getContentText())
    if (parsed.ok) return parsed.result
  } catch (_) {}
  throw Error('Telegram '+method+' не ответил. Проверь токен и настройки бота.')
}

function output_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON)
}

function doGet() {
  return output_({ready:PropertiesService.getScriptProperties().getProperty('READY')==='yes'})
}

// Called under the script lock. No PIN or session is written to the sheet.
function login_(pin,props) {
  const now=Date.now()
  const limit=JSON.parse(props.getProperty('LOGIN_LIMIT') || 'null')
  const window=limit && limit.until>now ? limit : {until:now+600000,attempts:0}
  if (window.attempts>=5) return null
  if (typeof pin!=='string' || !/^\d{4}$/.test(pin)) return null
  const hash=Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,PIN_SALT+pin))
  if (hash!==PIN_HASH) {
    window.attempts++
    props.setProperty('LOGIN_LIMIT',JSON.stringify(window))
    return null
  }
  props.deleteProperty('LOGIN_LIMIT')
  const token=Utilities.getUuid()+Utilities.getUuid()
  CacheService.getScriptCache().put('session:'+token,'active',7200)
  return token
}

function doPost(e) {
  const props = PropertiesService.getScriptProperties()
  const hook = props.getProperty('HOOK')
  const callback = hook && e.parameter?.callback===hook
  if ((!callback && props.getProperty('READY')!=='yes') || !e.postData || e.postData.length>16384) return output_({ok:false})
  let input
  try { input=JSON.parse(e.postData.contents) } catch (_) { return output_({ok:false}) }
  const login=!callback && input?.action==='login'
  if (!callback && !login) {
    if (!['status','claim'].includes(input?.action) || typeof input.token!=='string' ||
      input.token.length!==72 || CacheService.getScriptCache().get('session:'+input.token)!=='active')
      return output_({ok:false})
  }
  const lock=LockService.getScriptLock()
  lock.waitLock(12000)
  try {
    const token=login ? login_(input.pin,props) : undefined
    if (login && !token) return output_({ok:false})
    if (callback && !input.callback_query) {
      if (pair_(props,input.message)) {
        props.setProperty('READY','yes')
        telegram_('setWebhook',{url:APP_URL+'?callback='+hook,allowed_updates:['callback_query']})
      }
      return HtmlService.createHtmlOutput('OK')
    }
    const sheet=SpreadsheetApp.openById(props.getProperty('SHEET')).getSheetByName('Купоны')
    const rows=sheet.getDataRange().getValues().slice(1)
    const owner=props.getProperty('OWNER')
    if (callback) {
      callback_(input.callback_query,owner,rows,sheet)
      return HtmlService.createHtmlOutput('OK')
    }
    if (input.action==='claim') claim_(input,owner,rows,sheet)
    return output_({ok:true,token,states:Object.fromEntries(rows.map(row=>[row[0],row[1]]))})
  } finally {
    try { SpreadsheetApp.flush() } finally { lock.releaseLock() }
  }
}

function buttons_(id,stage) {
  const accept={text:'Принято',callback_data:'accepted:'+id}
  const done={text:'Исполнено',callback_data:'done:'+id}
  return {inline_keyboard:stage==='done'?[]:[stage==='accepted'?[done]:[accept,done]]}
}

function claim_(input,owner,rows,sheet) {
  const {id,comment}=input
  if (typeof id!=='string' || !/^[a-z][a-z0-9_-]{0,31}$/.test(id) || typeof comment!=='string' || comment.length>400) throw Error('Invalid request')
  if (rows.some(row=>row[0]===id)) return
  const src=UrlFetchApp.fetch('https://ichmak.github.io/santaway/data/coupons.json')
  const item=JSON.parse(src.getContentText()).items.find(entry=>entry.id===id)
  if (!item || (item.askPersonally && !comment.trim())) throw Error('Unknown coupon or empty wish')
  const message=telegram_('sendMessage',{
    chat_id:owner,text:['Santa Express · Новый купон',item.title,comment.trim()].filter(Boolean).join('\n'),
    link_preview_options:{is_disabled:true},reply_markup:buttons_(id,'sent')
  })
  const record=[id,'sent',message.message_id,new Date()]
  sheet.appendRow(record)
  rows.push(record)
}

function callback_(cb,owner,rows,sheet) {
  if (!cb || String(cb.from?.id)!==owner || String(cb.message?.chat?.id)!==owner) return
  const [stage,id]=String(cb.data).split(':')
  const i=rows.findIndex(row=>row[0]===id && row[2]===cb.message.message_id)
  if (i<0 || !['accepted','done'].includes(stage)) return
  const row=rows[i]
  if (row[1]!=='done' && row[1]!==stage) {
    row[1]=stage
    sheet.getRange(i+2,2,1,3).setValues([[stage,row[2],new Date()]])
    SpreadsheetApp.flush()
  }
  try {
    telegram_('answerCallbackQuery',{callback_query_id:cb.id,text:row[1]==='done'?'Исполнено':'Принято'})
  } catch (_) {}
  try {
    telegram_('editMessageReplyMarkup',{chat_id:owner,message_id:row[2],reply_markup:buttons_(id,row[1])})
  } catch (_) {}
}
