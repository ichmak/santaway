const el = id => document.getElementById(id)
const stages = {
  ordered:'Подарок внесён в секретный список',
  processing:'Эльфы готовят подарок',
  sent:'Эльфы отправили подарок на склад Деда Мороза',
  warehouse:'Подарок загружен в сани',
  airport:'Сани направляются к взлётной полосе',
  boarding:'Олени ждут разрешения на взлёт',
  ocean:'Сани пересекают океан',
  customs:'Олени проходят паспортный контроль',
  cleared:'Дед Мороз продолжает путешествие',
  local:'Сани уже совсем близко',
  delivered:'Хо-хо-хо! Подарок прибыл!',
  delay:'На маршруте обнаружена снежная буря'
}
const route = Object.keys(stages).slice(0,-1)
let target, config = {}, last
async function read(file){
  try {
    const response = await fetch('data/'+file+'.json',{cache:'no-store'})
    if(response.ok) return await response.json() || {}
  } catch {}
  return {}
}
function tick(){
  if(!target) return
  const t = Math.floor((target-Date.now())/1000)
  const clock = el('clock')
  if(t<=0){
    clock.textContent = t > -86400 ? 'Ждём сегодня!' : 'Эльфы уточняют время прибытия'
    return
  }
  const values = [t/86400,t/3600%24,t/60%60,t%60]
  if(clock.children.length!==4) clock.innerHTML = ['дней','часов','минут','секунд'].map(unit=>'<span><b></b>'+unit+'</span>').join('')
  values.forEach((v,i)=>clock.children[i].firstChild.textContent=String(Math.floor(v)).padStart(2,'0'))
}
async function refresh(){
  const data = await read('tracking')
  if(last && !Array.isArray(data.history)) return
  last = data
  const history = Array.isArray(data.history)?data.history.filter(s=>Object.hasOwn(stages,s)):[]
  const current = history.at(-1)
  updateJourney(current)
  const step = route.indexOf(history.filter(s=>s!=='delay').at(-1))
  el('state').textContent = stages[current] || 'Ждём весточку от эльфов'
  el('log').innerHTML = history.map(s=>'<li>'+stages[s]+'</li>').join('')
  document.querySelector('details').hidden = !history.length
  const bar = el('route')
  const percent = Math.max(0,step)/(route.length-1)*100
  bar.style.setProperty('--done',percent+'%')
  bar.setAttribute('aria-valuenow',Math.round(percent))
  bar.innerHTML = route.map((_,i)=>'<b class="'+(i===step?'past here':i<step?'past':'')+'"></b>').join('')
  const done = current==='delivered'
  showEnding(done)
  for(const id of ['arrival','lead','story']) el(id).style.display=done?'none':''
  target = Date.parse((data.eta || config.eta || '2027-01-13')+'T00:00:00+03:00')
  el('date').textContent = target?new Date(target).toLocaleDateString('ru',{dateStyle:'long',timeZone:'Europe/Moscow'}):'Дата уточняется'
  el('clock').textContent=''
  tick()
}
el('gate').onsubmit=async event=>{
  event.preventDefault()
  const pin=el('pin')
  const button=event.target.querySelector('button')
  button.disabled=true
  el('error').textContent='Эльфы сверяют код…'
  try {
    config=await read('config')
    if(!config.box || !crypto.subtle) throw Error()
    const bytes=Uint8Array.from(atob(config.box),c=>c.charCodeAt(0))
    const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin.value),'PBKDF2',false,['deriveKey'])
    const key=await crypto.subtle.deriveKey({
      name:'PBKDF2',salt:bytes.slice(0,16),iterations:600000,hash:'SHA-256'
    },material,{name:'AES-GCM',length:256},false,['decrypt'])
    const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(16,28)},key,bytes.slice(28))
    const letter=JSON.parse(new TextDecoder().decode(clear))
    el('name').textContent=letter.name+'!'
    openMagic(letter)
    initCoupons(pin.value).catch(()=>{})
    pin.value=''
    el('gate').remove()
    document.querySelector('main').hidden=false
    window.scrollTo(0,0)
    refresh()
    setInterval(tick,1000)
    setInterval(refresh,300000)
  } catch(error) {
    el('error').textContent=error.name==='OperationError'?'Ева качает головой. Попробуй ещё раз!':'Не удалось открыть письмо. Обнови страницу.'
    pin.value=''
    pin.focus()
    button.disabled=false
  }
}

const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let timeout
function say(text){
  el('reply').textContent=text
  clearTimeout(timeout)
  timeout=setTimeout(()=>el('reply').textContent='',4500)
}
let rushes=0
function reactions(id,lines){
  let prev=-1
  el(id).onclick=()=>{
    let n
    do n=Math.floor(Math.random()*lines.length); while(n===prev)
    prev=n
    const reply=el('reply')
    if(id==='fast' && ++rushes%10===0){
      say('Забастовка! Олени требуют три минуты тишины и тазик морковки.')
      document.body.classList.add('strike')
      setTimeout(()=>document.body.classList.remove('strike'),6000)
      return
    }
    say(lines[n])
    if(reduced.matches) return
    const movement=['translateY(-12px)','translateX(12px)','rotate(9deg)','scale(1.09)','rotate(-8deg)'][n]
    el(id).animate([{transform:'none'},{transform:movement},{transform:'none'}],{duration:380,iterations:2})
    reply.animate([{opacity:0,translate:'0 16px'},{opacity:1,translate:'0 0'}],300)
    if(id==='fast') document.querySelector('.flight').animate([{transform:'none'},{transform:'translate(1%,-1%)'},{transform:'none'}],700+n*170)
  }
}
reactions('fast',['Оленям выдана дополнительная морковка!','Турборежим саней активирован!','Рудольф обещал прибавить скорость.','Дед Мороз отменил очередную остановку на чай.','Олени требуют оплату сверхурочных. Морковкой.'])
reactions('gift',['Хо-хо-хо! Это секрет.','Доступ запрещён. Уровень секретности — новогодний.','Даже олени подписали NDA.','Твой муж очень старался, но больше я ничего не скажу.'])
for(let i=0;i<55;i++){
  const flake=document.createElement('b')
  const size=1+Math.random()*3
  flake.style.cssText='left:'+Math.random()*100+'%;width:'+size+'px;height:'+size+'px;opacity:'+Math.random()*.8+';animation-duration:'+(24-size*4)+'s;animation-delay:-'+Math.random()*25+'s'
  el('snow').append(flake)
}
