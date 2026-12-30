const offerEvaCall = (() => {
  const box = el('call')
  const clip = el('evaVideo')
  const sub = el('callSub')
  const status = el('callStatus')
  const answer = el('answer')
  const sound = el('sound')
  const hangup = el('hangup')
  let arrived = false

  function finish(failed){
    if (!box.open) return
    box.dataset.mode = 'end'
    clip.pause()
    status.textContent = failed ? 'Слабый сигнал' : 'Связь прервана'
    sub.textContent = failed ? 'Северный полюс не отвечает. Попробуем ещё раз?' : 'Сотрудник отвлёкся на белку.'
    answer.textContent = failed ? 'Повторить' : 'Перезвонить'
    hangup.textContent = 'Закрыть'
    answer.focus()
  }
  function frame(){
    if (box.dataset.mode !== 'live') return
    const t = clip.currentTime
    status.textContent = '00:' + String(Math.floor(t)).padStart(2,'0')
    sub.textContent = t < 2 ? 'Катя, приём! Ты меня слышишь?' :
      t < 5 ? (arrived ? 'Подарок на месте. Я проверила!' : 'Я лично контролирую доставку подарка.') :
      'За подробностями — ко мне. С сыром.'
  }
  clip.ontimeupdate = frame
  clip.onended = () => finish(false)
  sound.onclick = () => {
    clip.muted = !clip.muted
    sound.textContent = clip.muted ? 'Включить звук' : 'Выключить звук'
  }
  answer.onclick = async () => {
    if (clip.error) clip.load()
    clip.currentTime = 0
    clip.muted = true
    box.dataset.mode = 'live'
    sound.textContent = 'Включить звук'
    hangup.textContent = 'Завершить'
    hangup.focus()
    frame()
    try { await clip.play() }
    catch (error) {
      if (error.name !== 'AbortError') finish(true)
    }
  }
  hangup.onclick = () => box.close()
  box.onclose = () => {
    box.dataset.mode = 'ring'
    clip.pause()
    clip.muted = true
  }
  return done => {
    arrived = done
    clearTimeout(timeout)
    el('reply').textContent = ''
    status.textContent = 'Входящий видеозвонок'
    sub.textContent = ''
    answer.textContent = 'Принять вызов'
    hangup.textContent = 'Отклонить'
    box.showModal()
  }
})()
