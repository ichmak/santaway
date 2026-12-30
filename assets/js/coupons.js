async function initCoupons({couponUrl, couponKey}){
  const cfg = await read('coupons')
  if(!cfg.items?.length) return
  const bot = couponUrl && couponKey
  const dialog = el('voucher')
  const note = el('note')
  const personal = el('personal')
  const send = el('sendCoupon')
  const receipt = el('receipt')
  const form = el('claim')
  let selected, states = {}, busy = false, checking = false

  async function api(path, body){
    const controller = new AbortController()
    const timer = setTimeout(()=>controller.abort(),15000)
    try{
      const response = await fetch(couponUrl+path,{
        method:'POST', redirect:'error', cache:'no-store', signal:controller.signal,
        headers:{Authorization:'Bearer '+couponKey,'Content-Type':'application/json'},
        body:JSON.stringify(body)
      })
      if(!response.ok) throw Error()
      return await response.json()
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
  send.textContent = bot ? cfg.confirm : navigator.share ? cfg.share : cfg.copy
  el('disclosure').textContent = bot ?
    'Муж получит название купона и комментарий в Telegram.' :
    navigator.share ? 'Выбери чат с мужем и подтверди отправку.' :
    'Скопируй текст и отправь его мужу в удобном мессенджере.'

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
    busy = send.disabled = true
    receipt.textContent = ''
    try{
      if(bot){
        receipt.textContent = 'Передаём сообщение…'
        states = await api('/claim',{id:selected.id,comment})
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
    if(!bot || busy || checking || document.hidden) return
    checking = true
    try{
      const next = await api('/status',{})
      if(!busy && JSON.stringify(next)!==JSON.stringify(states)){
        states = next
        render()
        if(dialog.open) showState()
      }
    }catch{ /* Keep the last confirmed stamps when offline. */ }
    finally{checking=false}
  }
  el('couponTitle').textContent = cfg.title
  el('couponIntro').textContent = cfg.intro
  render()
  el('coupons').hidden = false
  if(bot){
    sync()
    setInterval(sync,60000)
    document.addEventListener('visibilitychange',sync)
  }
}
