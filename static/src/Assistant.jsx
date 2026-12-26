import { useEffect, useRef, useState } from 'react'
import { Keyboard, Mic, Square, Volume2 } from 'lucide-react'
import { Button, Sheet } from './ui'
import { money } from './data'


const prompts = [
  ['How much did I spend?', 'నా ఖర్చు ఎంత?'],
  ['How much urea is left?', 'యూరియా ఎంత ఉంది?'],
  ['What is my next task?', 'తర్వాత పని ఏంటి?'],
  ['Log urea use', 'యూరియా వాడకం నమోదు'],
]

async function remote(endpoint, body, signal, type = 'application/json') {
  const response = await fetch('/api/assistant/' + endpoint, {
    method: 'POST', headers: { 'Content-Type': type }, signal,
    body: type === 'application/json' ? JSON.stringify(body) : body,
  })
  if (!response.ok) throw new Error(response.status === 429 ? 'rate' : 'Sarvam unavailable')
  return response.json()
}

export function Assistant({ lang, farm, total, url, save, open, setOpen, reviewEntry, extraSpend }) {
  const [listening, setListening] = useState(false)
  const [text, setText] = useState('')
  const [reply, setReply] = useState('')
  const [quantity, setQuantity] = useState('')
  const [proposal, setProposal] = useState(null)
  const [busy, setBusy] = useState(false)
  const mic = useRef(null)
  const [manual, setManual] = useState(false)
  const [voiceState, setVoiceState] = useState('')
  const [conversation, setConversation] = useState([])
  const turns = useRef([])
  const voice = useRef(null)
  const request = useRef(null)
  const t = (en, te) => lang ? te : en
  const rateMessage = t('Too many requests. Wait a few minutes and try again.', 'చాలా అభ్యర్థనలు వచ్చాయి. కొన్ని నిమిషాల తర్వాత మళ్లీ ప్రయత్నించండి.')
  const playback = useRef(null)
  const generation = useRef(0)
  const language = lang ? 'te-IN' : 'en-IN'
  const [warning, setWarning] = useState('')
  const next = farm.tasks.find(task => !task.done)
  const question = t('What would you like to know?', 'ఏం తెలుసుకోవాలి?')

  useEffect(() => () => {
    voice.current?.()
    mic.current?.abort()
    request.current?.abort()
    generation.current++
    playback.current?.pause()
  }, [])

  async function speak(message) {
    const version = ++generation.current
    playback.current?.pause()
    try {
      const { audio } = await remote('speak', { text: message, language })
      if (version !== generation.current) return
      playback.current = new Audio('data:audio/wav;base64,' + audio)
      await playback.current.play()
    } catch (error) {
      if (version === generation.current) setWarning(error.message === 'rate' ? rateMessage :
        t('Audio unavailable. Read the reply or tap Repeat.', 'ధ్వని అందుబాటులో లేదు. సమాధానం చదవండి.'))
    }
  }

  function answer(message) {
    setReply(message)
    speak(message)
  }

  async function close() {
    voice.current?.()
    setConversation([])
    turns.current = []
    if (proposal) {
      try {
        const r = await fetch(url + '/proposals/' + proposal.id + '/cancel', { method: 'POST' })
        if (!r.ok) throw new Error()
      } catch {
        setReply(t('Could not cancel. Please retry.', 'రద్దు కాలేదు. మళ్లీ ప్రయత్నించండి.'))
        return
      }
    }
    request.current?.abort()
    setBusy(false)
    mic.current?.abort()
    setListening(false)
    generation.current++
    playback.current?.pause()
    setWarning('')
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
      const response = await fetch(url + '/preview', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item: 'urea', quantity: Number(value), entry_date: 'today' }),
      })
      if (response.status === 409) {
        const { detail } = await response.json()
        answer(t(`Only ${detail.available} kg available. Enter less.`, `${detail.available} కిలోలే ఉన్నాయి. తక్కువ పరిమాణం చెప్పండి.`))
      } else if (response.ok) {
        const data = await response.json()
        setProposal({ ...data, quantity: value })
        answer(t(`Use ${value} kg of urea on ${data.date} at ${money(data.price)}/kg for ${money(data.cost)}?`, `${data.date} · ${value} కిలోల యూరియా, కిలోకు ${data.price} రూపాయలు. ఖర్చు ${data.cost} రూపాయలు. నమోదు చేయనా?`))
      } else throw new Error()
    } catch {
      if (controller.signal.aborted) return
      answer(t('Start the FastAPI server and retry.', 'సర్వర్ ప్రారంభించి మళ్లీ ప్రయత్నించండి.'))
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  async function confirm() {
    setBusy(true)
    try {
      const r = await fetch(url + '/proposals/' + proposal.id + '/confirm', { method: 'POST' })
      if (r.status === 409) {
        const { detail } = await r.json()
        setProposal(null)
        answer(detail.reason === 'stock'
          ? t(`Only ${detail.available} kg available. Review again.`, `${detail.available} కిలోలే ఉన్నాయి. మళ్లీ చూడండి.`)
          : t('The proposal changed. Review again.', 'వివరాలు మారాయి. మళ్లీ చూడండి.'))
        return
      }
      if (!r.ok) throw new Error()
      save(await r.json())
      setProposal(null)
      setQuantity('')
      answer(t('Saved to sample farm.', 'నమూనా పొలంలో నమోదు చేశాను.'))
    } catch {
      setReply(t('Could not verify the save. Retry Confirm.', 'నమోదు తనిఖీ కాలేదు. మళ్లీ నిర్ధారించండి.'))
    } finally {
      setBusy(false)
    }
  }

  async function ask(input) {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setText(input)
    setOpen(true)
    setBusy(true)
    setWarning('')
    try {
      const action = await remote('intent', {
        text: input, language, pending: !!proposal, awaiting_quantity: !!quantity, history: turns.current,
      }, controller.signal)
      if (proposal) {
        if (action.intent === 'confirm') await confirm()
        else if (action.intent === 'cancel') await close()
        else answer(t('Say yes or no.', 'అవును లేదా వద్దు అని చెప్పండి.'))
      } else if (action.intent === 'add_task' || action.intent === 'add_expense') {
        await close()
        reviewEntry(action)
      } else if (action.intent === 'log') {
        setQuantity(String(action.kg_today || 0))
        if (action.kg_today) await preview(action.kg_today)
        else answer(t('How many kg of urea today?', 'ఈ రోజు ఎన్ని కిలోల యూరియా వేశారు?'))
      } else {
        const replies = {
          spend: t(`Total expenses are ${money(total)}.`, `మొత్తం ఖర్చు ${total} రూపాయలు.`),
          stock: t(`${farm.stock} kg of urea left.`, `${farm.stock} కిలోల యూరియా ఉంది.`),
          task: next?.title[lang] ?? t('No pending tasks.', 'పనులు లేవు.'),
          history: farm.records.slice(0, 2).map(r => r.title[lang] + ' ' + r.detail[lang]).join('. '),
          advice: t('Please ask an agriculture officer.', 'వ్యవసాయ అధికారిని అడగండి.'),
        }
        const message = action.reply || replies[action.intent] || t('Could you say that another way?', 'మరో విధంగా చెప్పగలరా?')
        turns.current = [...turns.current, { role: 'user', content: input }, { role: 'assistant', content: message }].slice(-8)
        answer(message)
      }
    } catch (error) {
      if (!controller.signal.aborted) setReply(error.message === 'rate' ? rateMessage :
        t('Could not reach the assistant. Please retry.', 'సహాయకుడు అందుబాటులో లేరు. మళ్లీ ప్రయత్నించండి.'))
    } finally {
      if (request.current === controller && !controller.signal.aborted) setBusy(false)
    }
  }

  async function conversationMode() {
    if (voiceState) return voice.current?.()
    if (busy || listening || proposal || quantity) return
    generation.current++
    playback.current?.pause()
    setOpen(true)
    setText('')
    setReply('')
    setWarning('')
    setConversation([])
    setVoiceState('connecting')
    let cancelled = false
    voice.current = () => {
      cancelled = true
      setVoiceState('')
    }
    const errors = {
      rate: rateMessage,
      credentials: t('Set LiveKit credentials on the server.', 'సర్వర్‌లో LiveKit వివరాలు నమోదు చేయండి.'),
      limit: t('Voice session ended at the time limit.', 'సమయ పరిమితి ముగిసింది.'),
      microphone: t('Allow microphone access.', 'మైక్ అనుమతి ఇవ్వండి.'),
      playback: t('Allow audio playback and try again.', 'ఆడియో అనుమతి ఇచ్చి మళ్లీ ప్రయత్నించండి.'),
      disconnected: t('Voice connection ended.', 'వాయిస్ కనెక్షన్ ముగిసింది.'),
      unavailable: t('Voice agent unavailable. Check the worker and try again.', 'వాయిస్ సహాయకుడు అందుబాటులో లేడు. మళ్లీ ప్రయత్నించండి.'),
    }
    const module = await import('./voice').catch(() => null)
    if (cancelled) return
    if (!module) {
      setVoiceState('')
      setWarning(errors.unavailable)
      return
    }
    voice.current = module.startVoice({
      url, nextTask: next ? [next.title[lang], next.date, next.time].filter(Boolean).join(' ') : '',
      extraSpend, status: setVoiceState, transcript: setConversation,
      error: code => setWarning(errors[code]),
      review: kg => preview(kg),
      reviewEntry: async draft => { await close(); reviewEntry(draft) },
    })
  }

  async function listen() {
    if (voiceState) return
    if (listening) return mic.current?.stop()
    if (busy) return
    playback.current?.pause()
    const version = ++generation.current
    setOpen(true)
    setBusy(true)
    setWarning('')
    let stream, socket, context, node, timer, limitSeconds
    let stopping = false
    let finished = false
    let completed = ''
    const release = () => {
      clearTimeout(timer)
      stream?.getTracks().forEach(track => track.stop())
      context?.close()
      context = null
    }
    const abort = () => {
      finished = true
      release()
      socket?.close()
    }
    const fail = code => {
      if (finished || version !== generation.current) return
      abort()
      setListening(false)
      setBusy(false)
      const errors = {
        rate: rateMessage,
        format: t('Unsupported audio format. Try another browser.', 'ఆడియో ఫార్మాట్ సరిపోలలేదు. మరో బ్రౌజర్ వాడండి.'),
        key: t('Check the server SARVAM_API_KEY.', 'సర్వర్ SARVAM_API_KEY తనిఖీ చేయండి.'),
        timeout: t('Speech service timed out. Try again.', 'సమయం ముగిసింది. మళ్లీ ప్రయత్నించండి.'),
        empty: t('No speech detected. Try again.', 'మాటలు వినిపించలేదు. మళ్లీ ప్రయత్నించండి.'),
      }
      setReply(errors[code] || t('Speech connection lost. Retry or type below.', 'కనెక్షన్ పోయింది. మళ్లీ మాట్లాడండి లేదా టైప్ చేయండి.'))
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (version !== generation.current) return abort()
      setText('')
      mic.current = { abort, stop() {
        if (stopping || finished) return
        stopping = true
        setListening(false)
        setBusy(true)
        node.port.postMessage('stop')
      } }
      context = new AudioContext({ sampleRate: 16000 })
      if (context.sampleRate !== 16000 || !context.audioWorklet) return fail('format')
      const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
      socket = new WebSocket(protocol + '//' + location.host + '/api/assistant/stream?language=' + language + '&manual=' + manual)
      socket.onclose = () => fail('failed')
      socket.onmessage = event => {
        if (finished) return
        const result = JSON.parse(event.data)
        if (result.limitSeconds) {
          limitSeconds = result.limitSeconds
          if (node) timer = setTimeout(mic.current.stop, limitSeconds * 1000)
          return
        }
        if (result.error) return fail(result.error)
        if (result.text) {
          const transcript = (completed + ' ' + result.text).trim()
          setText(transcript)
          if (result.final) completed = transcript
        }
        if (result.done || (result.final && !manual)) {
          if (!completed) return fail('empty')
          abort()
          setListening(false)
          ask(completed)
        }
      }
      await context.audioWorklet.addModule('/pcm.js')
      if (finished) return
      node = new AudioWorkletNode(context, 'microphone')
      if (limitSeconds) timer = setTimeout(mic.current.stop, limitSeconds * 1000)
      const buffered = []
      socket.onopen = () => {
        for (const frame of buffered) socket.send(frame)
        buffered.length = 0
      }
      node.port.onmessage = event => {
        if (finished) return
        if (socket.readyState === WebSocket.CONNECTING) buffered.push(event.data)
        if (socket.readyState === WebSocket.OPEN) socket.send(event.data)
        if (event.data === 'stop') release()
      }
      context.createMediaStreamSource(stream).connect(node).connect(context.destination)
      await context.resume()
      if (finished || stopping) return
      setListening(true)
    } catch {
      fail(stream ? 'format' : 'failed')
      if (!stream && version === generation.current) setReply(t('Check microphone access or type below.', 'మైక్ అనుమతి చూడండి లేదా టైప్ చేయండి.'))
    } finally {
      if (!finished && !stopping && version === generation.current) setBusy(false)
    }
  }

  const label = t('Ask once', 'ఒక ప్రశ్న అడగండి')
  const states = {
    connecting: t('Connecting…', 'కనెక్ట్ అవుతోంది…'),
    listening: t('Listening…', 'వింటున్నాను…'),
    thinking: t('Thinking…', 'ఆలోచిస్తున్నాను…'),
    speaking: t('Speaking…', 'మాట్లాడుతున్నాను…'),
  }
  const voiceLabel = t('Voice mode', 'వాయిస్ మోడ్')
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
          <button className={`mic ${voiceState ? 'listening' : ''}`} aria-label={voiceLabel} onClick={conversationMode}><Mic strokeWidth={1.8} /></button>
        </div>
        <div className="prompt flex items-center justify-center gap-1">
          <button className="min-h-11 font-semibold" onClick={conversationMode}>{t('Start a conversation', 'సంభాషణ ప్రారంభించండి')}</button>
          <button aria-label={t('Type a question', 'ప్రశ్న టైప్ చేయండి')} className="grid size-11 place-items-center rounded-full hover:bg-white/50" onClick={() => setOpen(true)}>
            <Keyboard size={20} />
          </button>
        </div>
      </div>
      {open && <Sheet title={t('Farm assistant', 'రైతు సహాయకుడు')} close={close}>
        <p className="mb-3 text-sm text-muted">{t('Sample farm', 'నమూనా పొలం')}</p>
        {conversation.length > 0 && <div className="mb-4 max-h-64 overflow-y-auto" role="log">
          {conversation.map(({ mine, text }, index) => <p key={index} className="mb-2">
            <strong>{mine ? t('You', 'మీరు') : 'agrivo'}</strong> {text}
          </p>)}
        </div>}
        <div role="status" className="mb-4">
          {text && <p className="mb-2 text-muted">{text}</p>}
          <p className="text-lg font-semibold">{states[voiceState] || (listening ? t('Listening…', 'వింటున్నాను…') : busy ? '…' : reply || question)}</p>
        </div>
        {warning && <p role="status">{warning}</p>}
        {voiceState ? <Button onClick={conversationMode}><Square size={18} />{t('End voice session', 'వాయిస్ ముగించండి')}</Button> : <>
        {proposal ? <>
          <p>{t('Stock after use', 'మిగిలే నిల్వ')} · {proposal.remaining} kg</p>
          <div className="my-4 flex gap-2">
            <Button disabled={busy || listening} onClick={confirm}>{t('Confirm', 'నమోదు చేయి')}</Button>
            <Button disabled={busy} variant="outline" onClick={close}>{t('Cancel', 'వద్దు')}</Button>
          </div>
        </> : quantity ? <form onSubmit={event => { event.preventDefault(); preview(quantity) }}>
          <label>{t('Urea today (kg)', 'ఈ రోజు యూరియా (కిలోలు)')}{farm.price != null && ' · ' + money(farm.price) + '/kg'}
            <input type="number" min="1" step="1" required disabled={busy || listening} value={quantity === '0' ? '' : quantity} onChange={e => setQuantity(e.target.value || '0')} />
          </label>
          <Button disabled={busy || listening}>{t('Review', 'చూడండి')}</Button>
        </form> : <>
          <form className="flex items-center gap-2" onSubmit={event => {
            event.preventDefault()
            ask(event.currentTarget.elements.query.value)
          }}>
            <input disabled={busy || listening} name="query" required maxLength={1500} aria-label={question} placeholder={question} />
            <Button className="shrink-0 whitespace-nowrap" disabled={busy || listening}>{t('Ask', 'అడగండి')}</Button>
          </form>
          <details className="mt-3">
            <summary className="cursor-pointer">{t('Example questions', 'ఉదాహరణ ప్రశ్నలు')}</summary>
            <div className="mt-3 grid gap-2">
            {prompts.map(prompt => <Button disabled={busy || listening} key={prompt[0]} variant="outline" onClick={() => ask(prompt[lang])}>{prompt[lang]}</Button>)}
            </div>
          </details>
        </>}
        <label className="mt-4 flex items-center gap-2">
          <input type="checkbox" checked={manual} disabled={busy || listening} onChange={event => setManual(event.target.checked)} />
          {t('Long recording · tap Stop when finished', 'దీర్ఘ రికార్డింగ్ · పూర్తయ్యాక ఆపండి')}
        </label>
        <div className="mt-5 flex items-center gap-2">
          {!proposal && !quantity && <Button disabled={busy || listening} onClick={conversationMode}>{voiceLabel}</Button>}
          <Button disabled={busy} onClick={listen}>{listening ? <Square size={18} /> : <Mic size={18} />}{listening ? t('Stop', 'ఆపండి') : label}</Button>
          {reply && <Button variant="ghost" aria-label={t('Repeat', 'మళ్లీ వినండి')} onClick={() => speak(reply)}><Volume2 /></Button>}
        </div>
        </>}
      </Sheet>}
    </section>
  )
}
