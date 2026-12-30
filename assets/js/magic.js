const hero = document.querySelector('.hero')
const main = document.querySelector('main')
const team = document.querySelector('.team')
const panorama = team.parentNode
let delivered = false
let dogLine = 0

function openMagic(letter){
  function showLetter(text,title){
    el('letterTitle').textContent=title
    el('letter').textContent=text
    document.querySelector('dialog').showModal()
  }
  el('mail').onclick=()=>showLetter(letter.message,'Только для тебя')
  el('lastLetter').onclick=()=>showLetter(letter.finalMessage || letter.message,'От мужа')
  const hour=Number(new Intl.DateTimeFormat('ru',{hour:'2-digit',hourCycle:'h23',timeZone:'Europe/Moscow'}).format(new Date()))
  if(hour>=23 || hour<6) say('Тс-с-с… Ева уснула на посту. Давай тихонько, на цыпочках.')
}

let evaTaps=0
el('eva').onclick=()=>{
  if(++evaTaps%3===0){
    offerEvaCall(delivered)
    return
  }
  const lines=delivered ? [
    'Я первая услышала сани! Теперь можно мне мою премию сыром?',
    'Подарок вручён. Коробку и шуршащую бумагу беру на себя.'
  ] : [
    'Я знаю, что внутри. Но меня подкупили сыром.',
    'Под ёлкой всё проверила. На всякий случай проверю ещё раз.',
    'Может, поищем сани на улице? Часа два, не больше.',
    'Я бы сама доставила подарок, но у меня нет водительских лап.'
  ]
  say('Ева: «'+lines[dogLine++%lines.length]+'»')
  if(!reduced.matches) el('eva').animate({rotate:['0deg','-10deg','6deg','0deg']},600)
}

let taps=0
el('moon').onclick=()=>{
  if(++taps%5===0){
    hero.classList.toggle('aurora')
    say(hero.classList.contains('aurora')?'Северное сияние! Дед Мороз приберёг его для тебя.':'Луна снова дежурит одна.')
  } else if(taps%5===1) say('Луна подмигнула. Постучи ещё четыре раза…')
}
el('star').onclick=()=>{
  say('Загадай желание. Можно даже такое, о котором никто не знает.')
  if(!reduced.matches) el('star').animate([
    {transform:'translate(0,0)',opacity:1},
    {transform:'translate(-12vw,18vw)',opacity:0,offset:.8},
    {opacity:0}
  ],1200)
}

let stormEnd, previous, motionEnabled=false
function blizzard(){
  clearTimeout(stormEnd)
  el('snow').classList.add('blizzard')
  stormEnd=setTimeout(()=>el('snow').classList.remove('blizzard'),5500)
}
function onMotion(event){
  const a=event.accelerationIncludingGravity
  if(!a || reduced.matches || document.hidden) return
  const sample=[a.x,a.y,a.z]
  if(previous && Math.hypot(...sample.map((v,i)=>v-previous[i]))>22) blizzard()
  previous=sample
}
el('storm').onclick=async()=>{
  if(reduced.matches) return say('Снежинка поймана! Она принесёт тебе удачу.')
  blizzard()
  if(motionEnabled || !window.DeviceMotionEvent) return
  try{
    if(DeviceMotionEvent.requestPermission && await DeviceMotionEvent.requestPermission()!=='granted') return
    window.addEventListener('devicemotion',onMotion)
    motionEnabled=true
    say('Теперь метель можно вызвать и лёгкой встряской телефона.')
  }catch{ /* A tap still works without sensor access. */ }
}

function fireworks(){
  if(reduced.matches) return
  for(let i=0;i<6;i++){
    const burst=document.createElement('div')
    burst.className='burst'
    burst.style.left=(12+Math.random()*76)+'%'
    burst.style.top=(10+Math.random()*26)+'%'
    el('home').append(burst)
    for(let j=0;j<20;j++){
      const spark=document.createElement('b')
      const a=j*Math.PI/10, r=(j%2?7:10)
      burst.append(spark)
      spark.style.color=['#ffdf89','#ff9b7d','#aceaff'][i%3]
      spark.animate([0,.25,.5,.75,1].map(t=>({
        transform:'translate('+r*Math.cos(a)*t+'vw,'+(r*Math.sin(a)*t+4*t*t)+'vw)',
        opacity:1-t*t
      })),{duration:1450,delay:3500+i*610,easing:'ease-out'})
    }
    setTimeout(()=>burst.remove(),9000)
  }
}

function showEnding(done){
  if(done===delivered) return
  delivered=done
  dogLine=0
  main.classList.toggle('delivered',done)
  el('ending').hidden=!done
  if(done){
    el('home').append(team)
    fireworks()
    if(window.scrollY>hero.offsetHeight/2) window.scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'})
  }else{
    panorama.prepend(team)
    el('home').replaceChildren()
  }
}
