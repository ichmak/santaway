async function initCoupons(){
  const link = new URLSearchParams(location.hash.slice(1))
  const couponUrl = link.get('app')
  const couponKey = link.get('ticket')
  if(couponKey && couponUrl){
    history.replaceState(null,'',location.pathname+location.search)
    try { sessionStorage.setItem('coupons', JSON.stringify([couponUrl,couponKey])) } catch {}
  }
  let access = [couponUrl,couponKey]
  if(!couponKey){
    try { access = JSON.parse(sessionStorage.getItem('coupons')) || access } catch {}
  }
  return loadCoupons(...access)
}
async function loadCoupons(couponUrl,couponKey){
  const cfg = await read('coupons')
  if(!cfg.items?.length) return
  const configured = couponKey && /^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(couponUrl)
  let bot = false
  const dialog = el('voucher')
  const note = el('note')
  const personal = el('personal')
  const send = el('sendCoupon')
  const receipt = el('receipt')
  const form = el('claim')
  let selected, states = {}, busy = false, checking = false, revision = 0

  async function api(action, body){
    const controller = new AbortController()
    const timer = setTimeout(()=>controller.abort(),30000)
    try{
      // A simple POST avoids an OPTIONS preflight. ContentService redirects the result.
      const response = await fetch(couponUrl,{
        method:'POST', credentials:'omit', referrerPolicy:'no-referrer', signal:controller.signal,
        headers:{'Content-Type':'text/plain;charset=UTF-8'},
        body:JSON.stringify({action,key:couponKey,...body})
      })
      if(!response.ok) throw Error()
      const result = await response.json()
      if(!result.ok || !result.states) throw Error()
      return result.states
    }finally{clearTimeout(timer)}
  }

  function showState(){
    const status = cfg.statuses[states[selected.id]]
    form.hidden = !!status
    receipt.classList.toggle('stamp',!!status)
    receipt.textContent = status || ''
  }

  function open(item, index){
    if(busy) return
    selected = item
    form.reset()
    el('voucherNumber').textContent = 'Купон № '+String(index+1).padStart(2,'0')
    el('voucherName').textContent = item.title
    el('terms').textContent = item.text
    el('noteLabel').textContent = item.label || cfg.comment
    note.placeholder = item.placeholder || cfg.placeholder
    el('inPerson').hidden = !item.askPersonally
    el('inPerson').querySelector('span').textContent = cfg.personal
    personal.onchange()
    showState()
    dialog.showModal()
  }

  function render(){
    const tickets = cfg.items.map((item,index)=>{
      const ticket = document.createElement('button')
      const number = document.createElement('b')
      number.textContent = String(index+1).padStart(2,'0')
      const title = document.createElement('span')
      title.textContent = item.title
      if(states[item.id]){
        const stamp = document.createElement('em')
        stamp.textContent = cfg.statuses[states[item.id]]
        title.append(stamp)
      }
      ticket.append(number,title)
      ticket.onclick = ()=>open(item,index)
      return ticket
    })
    el('tickets').replaceChildren(...tickets)
  }

  personal.onchange = ()=>{
    note.disabled = personal.checked
    note.required = !!selected.askPersonally && !personal.checked
    note.setCustomValidity('')
  }
  note.oninput = ()=>note.setCustomValidity('')
  function setMode(connected){
    bot = connected
    send.textContent = bot ? cfg.confirm : navigator.share ? cfg.share : cfg.copy
    el('disclosure').textContent = bot ?
      'Муж получит название купона и комментарий в Telegram.' :
      navigator.share ? 'Выбери чат с мужем и подтверди отправку.' :
      'Скопируй текст и отправь его мужу в удобном мессенджере.'
  }
  setMode(false)

  form.onsubmit = async event=>{
    event.preventDefault()
    if(busy || states[selected.id]) return
    const comment = personal.checked ? cfg.personal : note.value.trim()
    if(note.required && !comment){
      note.setCustomValidity('Напиши желание или выбери «Расскажу лично».')
      note.reportValidity()
      return
    }
    const text = ['Santa Express · Хочу воспользоваться купоном «'+selected.title+'»',comment].filter(Boolean).join('\n')
    revision++
    busy = send.disabled = true
    receipt.textContent = ''
    try{
      if(bot){
        receipt.textContent = 'Передаём сообщение…'
        states = await api('claim',{id:selected.id,comment})
        render()
        showState()
      }else if(navigator.share){
        await navigator.share({text})
      }else{
        await navigator.clipboard.writeText(text)
        receipt.textContent = 'Текст скопирован. Осталось отправить его мужу.'
      }
    }catch(error){
      if(error.name!=='AbortError' || bot) receipt.textContent = bot ?
        'Не удалось подтвердить отправку. Проверь печать на купоне чуть позже.' : text
    }finally{busy = send.disabled = false}
  }

  async function sync(){
    if(!configured || busy || checking || document.hidden) return
    checking = true
    const pending = revision
    try{
      const next = await api('status',{})
      if(!bot && !dialog.open && !busy) setMode(true)
      if(pending===revision && !busy && JSON.stringify(next)!==JSON.stringify(states)){
        states = next
        render()
        if(dialog.open) showState()
      }
    }catch{ if(!dialog.open && !busy) setMode(false) }
    finally{checking=false}
  }
  el('couponTitle').textContent = cfg.title
  el('couponIntro').textContent = cfg.intro
  render()
  el('coupons').hidden = false
  if(configured){
    sync()
    setInterval(sync,60000)
    document.addEventListener('visibilitychange',sync)
    dialog.addEventListener('close',()=>{ if(!bot) sync() })
  }
}
