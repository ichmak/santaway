{
  const film = document.getElementById('journey')
  const team = film.querySelector('.team')
  const play = document.getElementById('play')
  const chapters = [...film.querySelectorAll('.chapters button:not(#play)')]
  const captions = [
    'Над Атлантикой Рудольф держит курс по звёздам.',
    'Московская таможня. «Ваши паспорта, пожалуйста! И на оленей тоже».',
    'Впереди огни Петербурга! Ещё один вираж над Невой…'
  ]
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  let scene = 0, visible = false, paused = false, finished = false
  function sync(){
    film.classList.toggle('paused', !visible || document.hidden || paused || finished || still.matches)
    play.textContent = finished ? '↻' : paused ? '▶' : 'Ⅱ'
    play.setAttribute('aria-label', finished ? 'Повторить маршрут' : paused ? 'Продолжить' : 'Пауза')
  }
  function show(index){
    scene = index
    finished = paused = false
    film.dataset.place = index
    film.querySelector('figcaption').textContent = captions[index]
    chapters.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)))
    sync()
  }
  team.addEventListener('animationend',event=>{
    if(event.target!==team) return
    if(scene<2) show(scene+1)
    else { finished=true; sync() }
  })
  chapters.forEach((button,i)=>button.onclick=()=>{
    if(scene===i) {
      for(const animation of film.getAnimations({subtree:true})) animation.currentTime=0
    }
    show(i)
  })
  play.onclick=()=>{
    if(finished) return show(0)
    paused=!paused
    sync()
  }
  new IntersectionObserver(([entry])=>{
    visible=entry.intersectionRatio>=0.5
    sync()
  },{threshold:[0,0.5]}).observe(film.querySelector('.panorama'))
  document.addEventListener('visibilitychange',sync)
  still.addEventListener('change',sync)
  show(0)
}
