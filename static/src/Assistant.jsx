import { useEffect, useRef, useState } from 'react'
import { Keyboard, Mic, Square, Volume2 } from 'lucide-react'
import { Button, Sheet } from './ui'
import { money } from './data'

const Speech = window.SpeechRecognition || window.webkitSpeechRecognition
const prompts = [
  ['How much did I spend?', 'నా ఖర్చు ఎంత?'],
  ['How much urea is left?', 'యూరియా ఎంత ఉంది?'],
  ['What is my next task?', 'తర్వాత పని ఏంటి?'],
  ['Log urea use', 'యూరియా వాడకం నమోదు'],
]

function speak(text, lang) {
  if (!window.speechSynthesis) return
  window.speechSynthesis.cancel()
  const message = new SpeechSynthesisUtterance(text)
  message.lang = lang ? 'te-IN' : 'en-IN'
  window.speechSynthesis.speak(message)
}

export function Assistant({ lang, farm, total, save, open, setOpen }) {
  const [listening, setListening] = useState(false)
  const [text, setText] = useState('')
  const [reply, setReply] = useState('')
  const [quantity, setQuantity] = useState('')
  const [proposal, setProposal] = useState(null)
  const [busy, setBusy] = useState(false)
  const mic = useRef(null)
  const timer = useRef(null)
  const request = useRef(null)
  const t = (en, te) => lang ? te : en
  const next = farm.tasks.find(task => !task.done)
  const question = t('What would you like to know?', 'ఏం తెలుసుకోవాలి?')

  useEffect(() => () => {
    mic.current?.abort()
    clearTimeout(timer.current)
    window.speechSynthesis?.cancel()
  }, [])

  function answer(message) {
    setReply(message)
    speak(message, lang)
  }

  function close() {
    request.current?.abort()
    setBusy(false)
    mic.current?.abort()
    clearTimeout(timer.current)
    setListening(false)
    window.speechSynthesis?.cancel()
    setOpen(false)
    setText('')
    setReply('')
    setQuantity('')
    setProposal(null)
  }

  async function preview(value) {
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    try {
      const response = await fetch('/api/preview', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity: Number(value), stock: farm.stock, price: 28 }),
      })
      if (response.status === 409) {
        answer(t(`Only ${farm.stock} kg available. Enter less.`, `${farm.stock} కిలోలే ఉన్నాయి. తక్కువ పరిమాణం చెప్పండి.`))
      } else if (response.ok) {
        const data = await response.json()
        setProposal({ ...data, quantity: value })
        answer(t(`Use ${value} kg of urea today for ${money(data.cost)}?`, `ఈ రోజు ${value} కిలోల యూరియా, ఖర్చు ${data.cost} రూపాయలు. నమోదు చేయనా?`))
      } else throw new Error()
    } catch {
      if (controller.signal.aborted) return
      answer(t('Start the FastAPI server and retry.', 'సర్వర్ ప్రారంభించి మళ్లీ ప్రయత్నించండి.'))
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  function confirm() {
    save(proposal)
    setProposal(null)
    setQuantity('')
    answer(t('Saved to sample farm.', 'నమూనా పొలంలో నమోదు చేశాను.'))
  }

  function ask(input) {
    const value = input.trim().toLowerCase().replace(/[౦-౯]/g, digit => '౦౧౨౩౪౫౬౭౮౯'.indexOf(digit))
    setText(input)
    setOpen(true)
    if (proposal) {
      if (/^(yes|confirm|అవును|సరే|చేయి)[.!।]?$/.test(value)) confirm()
      else if (/^(no|cancel|వద్దు|కాదు)[.!।]?$/.test(value)) close()
      else answer(t('Say yes or no.', 'అవును లేదా వద్దు అని చెప్పండి.'))
    } else if (/ఖర్చు|spend|spent|expense/.test(value)) {
      answer(t(`Total expenses are ${money(total)}.`, `మొత్తం ఖర్చు ${total} రూపాయలు.`))
    } else if (/తర్వాత|పని|task|next/.test(value)) {
      answer(next?.title[lang] ?? t('No pending tasks.', 'పనులు లేవు.'))
    } else if (/యూరియా|urea|stock|నిల్వ/.test(value)) {
      if (/వేశ|వాడ|నమోదు|applied|used|log/.test(value)) {
        const amount = value.match(/(?:^|\s)(\d+)\s*(?:kg|కిలో)/)?.[1]
        setQuantity(amount || '0')
        if (amount && /today|ఈ రోజు|ఈరోజు/.test(value)) preview(amount)
        else answer(t('How many kg of urea today?', 'ఈ రోజు ఎన్ని కిలోల యూరియా వేశారు?'))
      } else answer(t(`${farm.stock} kg of urea left.`, `${farm.stock} కిలోల యూరియా ఉంది.`))
    } else if (/చరిత్ర|history|గత|ఎరువు/.test(value)) {
      answer(farm.records.slice(0, 2).map(r => r.title[lang] + ' ' + r.detail[lang]).join('. '))
    } else {
      answer(t('Try one of the questions below.', 'కింద ఉన్న ప్రశ్నల్లో ఒకటి అడగండి.'))
    }
  }

  function listen() {
    if (listening) return mic.current.stop()
    window.speechSynthesis?.cancel()
    setOpen(true)
    if (!Speech) return setReply(t('Voice unavailable. Type a question.', 'మైక్ అందుబాటులో లేదు. ప్రశ్న టైప్ చేయండి.'))
    const recognition = new Speech()
    mic.current = recognition
    recognition.lang = lang ? 'te-IN' : 'en-IN'
    recognition.onresult = event => {
      if (mic.current === recognition) ask(event.results[0][0].transcript)
    }
    recognition.onerror = event => {
      if (event.error !== 'aborted') setReply(t('Check microphone access or type below.', 'మైక్ అనుమతి చూడండి లేదా టైప్ చేయండి.'))
    }
    recognition.onend = () => {
      if (mic.current !== recognition) return
      clearTimeout(timer.current)
      setListening(false)
    }
    try {
      recognition.start()
    } catch {
      setReply(t('Type a question instead.', 'ప్రశ్న టైప్ చేయండి.'))
      return
    }
    setListening(true)
    timer.current = setTimeout(() => recognition.stop(), 25000)
  }

  const label = t('Tap to speak', 'మాట్లాడటానికి నొక్కండి')
  return (
    <section className="landscape" aria-label={t('Voice assistant', 'వాయిస్ సహాయకుడు')}>
      <div className="voice">
        <h1>{t('Hello, farmer!', 'నమస్తే రైతన్న!')}</h1>
        <div className="flex items-center justify-center gap-6 sm:gap-9">
          {['left', 'right'].map(side => (
            <div key={side} aria-hidden="true" className={`wave ${side}`}>
              {[5, 10, 18, 8, 25, 38, 21, 12, 26, 46, 31, 14, 22, 8, 14, 6].map((height, index) =>
                <i key={index} style={{ height }} />)}
            </div>
          ))}
          <button className="mic" aria-label={label} onClick={listen}><Mic strokeWidth={1.8} /></button>
        </div>
        <div className="prompt flex items-center justify-center gap-1">
          <button className="min-h-11 font-semibold" onClick={listen}>{label}</button>
          <button aria-label={t('Type a question', 'ప్రశ్న టైప్ చేయండి')} className="grid size-11 place-items-center rounded-full hover:bg-white/50" onClick={() => setOpen(true)}>
            <Keyboard size={20} />
          </button>
        </div>
      </div>
      {open && <Sheet title={t('Farm assistant', 'రైతు సహాయకుడు')} close={close}>
        <p className="mb-3 text-sm text-muted">{t('Sample farm', 'నమూనా పొలం')}</p>
        <div role="status" className="mb-4">
          {text && <p className="mb-2 text-muted">{text}</p>}
          <p className="text-lg font-semibold">{listening ? t('Listening…', 'వింటున్నాను…') : busy ? '…' : reply || question}</p>
        </div>
        {proposal ? <>
          <p>{t('Stock after use', 'మిగిలే నిల్వ')} · {proposal.remaining} kg</p>
          <div className="my-4 flex gap-2">
            <Button onClick={confirm}>{t('Confirm', 'నమోదు చేయి')}</Button>
            <Button variant="outline" onClick={close}>{t('Cancel', 'వద్దు')}</Button>
          </div>
        </> : quantity ? <form onSubmit={event => { event.preventDefault(); preview(quantity) }}>
          <label>{t('Urea today (kg) · ₹28/kg', 'ఈ రోజు యూరియా (కిలోలు) · ₹28/కిలో')}
            <input type="number" min="1" step="1" required disabled={busy || listening} value={quantity === '0' ? '' : quantity} onChange={e => setQuantity(e.target.value || '0')} />
          </label>
          <Button disabled={busy || listening}>{t('Review', 'చూడండి')}</Button>
        </form> : <>
          <form className="flex items-center gap-2" onSubmit={event => {
            event.preventDefault()
            ask(event.currentTarget.elements.query.value)
          }}>
            <input name="query" required aria-label={question} placeholder={question} />
            <Button>{t('Ask', 'అడగండి')}</Button>
          </form>
          <div className="mt-3 grid gap-2">
            {prompts.map(prompt => <Button key={prompt[0]} variant="outline" onClick={() => ask(prompt[lang])}>{prompt[lang]}</Button>)}
          </div>
        </>}
        <div className="mt-5 flex items-center gap-2">
          <Button disabled={busy} onClick={listen}>{listening ? <Square size={18} /> : <Mic size={18} />}{listening ? t('Stop', 'ఆపండి') : label}</Button>
          {reply && <Button variant="ghost" aria-label={t('Repeat', 'మళ్లీ వినండి')} onClick={() => speak(reply, lang)}><Volume2 /></Button>}
        </div>
      </Sheet>}
    </section>
  )
}
