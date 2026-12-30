const updateJourney = (() => {
  const film = document.getElementById('journey')
  const play = document.getElementById('play')
  const captions = [
    'Над Атлантикой Рудольф держит курс по звёздам.',
    'Московская таможня. «Ваши паспорта, пожалуйста! И на оленей тоже».',
    'Впереди огни Петербурга! Ещё один вираж над Невой…'
  ]
  const scenes = new Map([
    ['ocean', 0],
    ['customs', 1],
    ['cleared', 2],
    ['local', 2]
  ])
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  let visible = false, paused = false
  function sync(){
    film.classList.toggle('paused', !visible || document.hidden || paused || still.matches)
    play.textContent = paused ? '▶' : 'Ⅱ'
    play.setAttribute('aria-label', paused ? 'Продолжить' : 'Пауза')
  }
  play.onclick = () => {
    paused = !paused
    sync()
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= 0.5
    sync()
  }, {threshold:[0,0.5]}).observe(film.querySelector('.panorama'))
  document.addEventListener('visibilitychange',sync)
  still.addEventListener('change',sync)

  return stage => {
    const scene = scenes.get(stage)
    film.hidden = scene === undefined
    if (film.hidden) return
    film.dataset.place = scene
    film.querySelector('figcaption').textContent = captions[scene]
    sync()
  }
})()
