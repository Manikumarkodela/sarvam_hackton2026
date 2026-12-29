import { languages, translate } from './languages'
import { useEffect, useRef, useState } from 'react'
import { Send, AudioLines, EllipsisVertical, Sprout, Package, CalendarDays, CheckCircle2, CircleAlert, Keyboard, LoaderCircle, Mic, Square, Volume2, X, Check } from 'lucide-react'
import { Button, Sheet } from './ui'
import { money, taskDate } from './data'
import { VoiceOrb } from './VoiceOrb'
import { OpeningStock } from './OpeningStock'


const prompts = [
  ['How much did I spend?', 'నా ఖర్చు ఎంత?'],
  ['What stock is left?', 'ఎంత నిల్వ ఉంది?'],
  ['What is my next task?', 'తర్వాత పని ఏంటి?'],
  ['Log fertilizer use', 'ఎరువు వాడకం నమోదు'],
]

async function remote(endpoint, body, signal, type = 'application/json') {
  const response = await fetch('/api/assistant/' + endpoint, {
    method: 'POST', headers: { 'Content-Type': type }, signal,
    body: type === 'application/json' ? JSON.stringify(body) : body,
  })
  if (!response.ok) throw new Error(response.status === 429 ? 'rate' : 'Sarvam unavailable')
  return response.json()
}

export function Assistant({ lang, farm, total, url, save, open, setOpen, reviewEntry, extraSpend, crop, area }) {
  const [listening, setListening] = useState(false)
  const [text, setText] = useState('')
  const [reply, setReply] = useState('')
  const [outcome, setOutcome] = useState('')
  const [quantity, setQuantity] = useState('')
  const [date, setDate] = useState('')
  const [item, setItem] = useState('')
  const [missingStock, setMissingStock] = useState(null)
  const [addingStock, setAddingStock] = useState(false)
  const fertilizers = farm.inventory.filter(row => row.category === 'fertilizer')
  const product = fertilizers.find(row => row.item === item)
  const [proposal, setProposal] = useState(null)
  const [busy, setBusy] = useState(false)
  const mic = useRef(null)
  const [manual, setManual] = useState(false)
  const [voiceState, setVoiceState] = useState('')
  const [conversation, setConversation] = useState([])
  const turns = useRef([])
  const log = useRef(null)
  const voice = useRef(null)
  const request = useRef(null)
  const deciding = useRef(false)
  const t = (en, te, fields) => translate(lang, en, te, fields)
  const rateMessage = t('Too many requests. Wait a few minutes and try again.', 'చాలా అభ్యర్థనలు వచ్చాయి. కొన్ని నిమిషాల తర్వాత మళ్లీ ప్రయత్నించండి.')
  const playback = useRef(null)
  const recording = useRef(null)
  const [loadingAudio, setLoadingAudio] = useState(false)
  const generation = useRef(0)
  const language = languages[lang].code + '-IN'
  const [warning, setWarning] = useState('')
  const next = farm.tasks.find(task => !task.done)
  const question = t('What would you like to know?', 'ఏం తెలుసుకోవాలి?')

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [open, conversation, text, reply, voiceState, busy, listening, warning])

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
    setWarning('')
    try {
      if (recording.current?.message !== message) {
        const pending = remote('speak', { text: message, language })
          .then(({ audio }) => new Audio('data:audio/wav;base64,' + audio))
        recording.current = { message, pending }
      }
      const current = recording.current
      setLoadingAudio(true)
      const audio = await current.pending.catch(error => {
        if (recording.current === current) recording.current = null
        throw error
      })
      if (version !== generation.current) return
      playback.current = audio
      audio.currentTime = 0
      await audio.play()
    } catch (error) {
      if (version === generation.current) setWarning(error.message === 'rate' ? rateMessage :
        t('Audio unavailable. Read the reply or tap Repeat.', 'ధ్వని అందుబాటులో లేదు. సమాధానం చదవండి.'))
    } finally {
      if (version === generation.current) setLoadingAudio(false)
    }
  }

  function answer(message, result = '') {
    setOutcome(result)
    setReply(message)
    speak(message)
  }

  async function close() {
    if (deciding.current) return
    recording.current = null
    setLoadingAudio(false)
    voice.current?.()
    mic.current?.abort()
    generation.current++
    playback.current?.pause()
    setListening(false)
    setConversation([])
    turns.current = []
    if (proposal) {
      deciding.current = true
      setBusy(true)
      try {
        const r = await fetch(url + '/proposals/' + proposal.id + '/cancel', { method: 'POST' })
        if (!r.ok) throw new Error()
      } catch {
        setOutcome('error')
        setReply(t('Could not cancel. Please retry.', 'రద్దు కాలేదు. మళ్లీ ప్రయత్నించండి.'))
        return
      } finally {
        deciding.current = false
        setBusy(false)
      }
    }
    request.current?.abort()
    setBusy(false)
    setWarning('')
    setOpen(false)
    setText('')
    setReply('')
    setOutcome('')
    setItem('')
    setMissingStock(null)
    setAddingStock(false)
    setQuantity('')
    setDate('')
    setProposal(null)
  }

  async function preview(value, selected, entryDate) {
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setOutcome('')
    try {
      const response = await fetch(url + '/preview', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item: selected.item, quantity: Number(value), entry_date: entryDate }),
      })
      if (response.status === 409) {
        const { detail } = await response.json()
        answer(t('Only {amount} available. Enter less.', `${detail.available} మాత్రమే ఉన్నాయి. తక్కువ పరిమాణం చెప్పండి.`, { amount: detail.available + " " + selected.unit }), 'error')
      } else if (response.ok) {
        const data = await response.json()
        setProposal({ ...data, quantity: value })
        answer(t('Save {amount} of {item} on {day} for {cost}? {balance} left. Tap the mic and say yes or no.', `${data.date} · ${data.item} ${value} ${data.unit}. ఖర్చు ${data.cost} రూపాయలు. మిగిలింది ${data.remaining} ${data.unit}. నమోదు చేయనా? మైక్ నొక్కి అవును లేదా కాదు చెప్పండి.`, { amount: value + " " + data.unit, item: data.item, day: data.date, cost: money(data.cost), balance: data.remaining + " " + data.unit }))
      } else throw new Error()
    } catch {
      if (controller.signal.aborted) return
      answer(t('Could not review the entry. Try again.', 'వివరాలు చూడలేకపోయాం. మళ్లీ ప్రయత్నించండి.'), 'error')
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  async function confirm() {
    if (!proposal || deciding.current) return
    deciding.current = true
    generation.current++
    setLoadingAudio(false)
    playback.current?.pause()
    setBusy(true)
    try {
      const r = await fetch(url + '/proposals/' + proposal.id + '/confirm', { method: 'POST' })
      if (r.status === 409) {
        const { detail } = await r.json()
        setProposal(null)
        answer(detail.reason === 'stock'
          ? t('Only {amount} available. Review again.', `${detail.available} మాత్రమే ఉన్నాయి. మళ్లీ చూడండి.`, { amount: detail.available + " " + proposal.unit })
          : t('The proposal changed. Review again.', 'వివరాలు మారాయి. మళ్లీ చూడండి.'), 'error')
        return
      }
      if (!r.ok) throw new Error()
      save(await r.json())
      setProposal(null)
      setItem('')
      setQuantity('')
      setDate('')
      answer(t('Saved to your farm.', 'మీ పొలంలో నమోదు చేశాను.'), 'success')
    } catch {
      setOutcome('error')
      setReply(t('Could not verify the save. Retry Confirm.', 'నమోదు తనిఖీ కాలేదు. మళ్లీ నిర్ధారించండి.'))
    } finally {
      deciding.current = false
      setBusy(false)
    }
  }

  function stockName(item) {
    const name = item?.trim().toLowerCase()
    if (farm.inventory.some(row => row.item === name)) return name
    return new Map([['यूरिया', 'urea'], ['डीएपी', 'dap'], ['डीएपी खाद', 'dap']]).get(name) ?? name
  }

  async function ask(input) {
    if (proposal) {
      // Only an unambiguous, complete answer can resolve this proposal.
      const decision = input.trim().toLowerCase().replace(/[.!।]+$/, '').trim()
      if (['yes', 'అవును', 'ಹೌದು', 'ஆம்', 'ஆமாம்', 'हो', 'होय', 'হ্যাঁ', 'हाँ', 'हां'].includes(decision)) return confirm()
      if (['no', 'కాదు', 'వద్దు', 'ಇಲ್ಲ', 'இல்லை', 'नाही', 'না', 'नहीं', 'नही'].includes(decision)) return close()
      setBusy(false)
      answer(t('Say only yes or no, or tap Confirm or Cancel.', 'అవును లేదా కాదు మాత్రమే చెప్పండి. లేదా నిర్ధారించండి లేదా రద్దు నొక్కండి.'))
      return
    }
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    if (text && reply && !quantity) {
      setConversation(previous => [...previous, { mine: true, text }, { mine: false, text: reply }])
    }
    setReply('')
    setText(input)
    setOutcome('')
    setOpen(true)
    setBusy(true)
    setWarning('')
    try {
      const action = await remote('intent', {
        text: input, language, pending: !!proposal, awaiting_quantity: !!quantity, history: turns.current,
      }, controller.signal)
      if (['add_task', 'add_expense', 'log_labor', 'invite_worker'].includes(action.intent)) {
        await close()
        reviewEntry(action)
      } else if (action.intent === 'log') {
        const name = stockName(action.item)
        const selected = name ? fertilizers.find(row => row.item === name) : product
        const missing = name && !farm.inventory.some(row => row.item === name)
        setMissingStock(missing ? { item: name, unit: action.unit } : null)
        setItem(selected?.item || '')
        const valid = (missing ? action.unit : selected && action.unit === selected.unit) && action.quantity
        const entryDate = action.date || ''
        setDate(entryDate)
        setQuantity(String(valid || 0))
        if (missing || !fertilizers.length) {
          answer(t('How much fertilizer did you have before use, and what was the price per unit?', 'వాడకానికి ముందు ఎంత ఎరువు ఉంది? యూనిట్ ధర ఎంత?'))
        } else if (valid && entryDate) await preview(valid, selected, entryDate)
        else if (!selected) answer(t('Which fertilizer did you use?', 'ఏ ఎరువు వేశారు?'))
        else if (!valid) answer(t('How many {unit} of {item} did you use?', `${selected.item} ఎన్ని ${selected.unit} వేశారు?`, { unit: selected.unit, item: selected.item }))
        else answer(t('When did you apply the fertilizer?', 'ఎరువు ఎప్పుడు వేశారు?'))
      } else {
        const replies = {
          spend: t('Total expenses are {cost}.', `మొత్తం ఖర్చు ${total} రూపాయలు.`, { cost: money(total) }),
          stock: farm.inventory.filter(row => !action.item || row.item === stockName(action.item))
            .map(row => `${row.item}: ${row.quantity} ${row.unit}`).join('. ') || t('No matching stock.', 'ఈ నిల్వ లేదు.'),
          task: (next && t(...next.title)) ?? t('No pending tasks.', 'పనులు లేవు.'),
          history: farm.records.slice(0, 2).map(r => t(...r.title) + ' ' + t(...r.detail)).join('. ') ||
            t('No entries yet.', 'ఇంకా వివరాలు లేవు.'),
          advice: t('Please ask an agriculture officer.', 'వ్యవసాయ అధికారిని అడగండి.'),
        }
        const message = action.reply || replies[action.intent] || t('Could you say that another way?', 'మరో విధంగా చెప్పగలరా?')
        turns.current = [...turns.current, { role: 'user', content: input }, { role: 'assistant', content: message }].slice(-8)
        answer(message)
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setOutcome('error')
        setReply(error.message === 'rate' ? rateMessage :
          t('Could not reach the assistant. Please retry.', 'సహాయకుడు అందుబాటులో లేరు. మళ్లీ ప్రయత్నించండి.'))
      }
    } finally {
      if (request.current === controller && !controller.signal.aborted) setBusy(false)
    }
  }

  async function conversationMode() {
    if (voiceState) return voice.current?.()
    if (busy || listening || proposal || quantity) return
    generation.current++
    setLoadingAudio(false)
    playback.current?.pause()
    setOpen(true)
    setText('')
    setReply('')
    setOutcome('')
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
      url, language, nextTask: next ? [t(...next.title), next.date, next.time].filter(Boolean).join(' ') : '',
      extraSpend, status: setVoiceState, transcript: setConversation,
      error: code => setWarning(errors[code]),
      review: entry => {
        const selected = fertilizers.find(row => row.item === entry.item && row.unit === entry.unit)
        if (!selected && !farm.inventory.some(row => row.item === entry.item)) {
          setMissingStock({ item: entry.item, unit: entry.unit })
          setQuantity(String(entry.quantity))
          setDate(entry.date || '')
          answer(t('How much fertilizer did you have before use, and what was the price per unit?', 'వాడకానికి ముందు ఎంత ఎరువు ఉంది? యూనిట్ ధర ఎంత?'))
        } else if (selected) {
          setItem(selected.item)
          setQuantity(String(entry.quantity))
          setDate(entry.date || '')
          if (entry.date) preview(entry.quantity, selected, entry.date)
          else answer(t('When did you apply the fertilizer?', 'ఎరువు ఎప్పుడు వేశారు?'))
        }
      },
      reviewEntry: async draft => { await close(); reviewEntry(draft) },
    })
  }

  async function listen() {
    if (voiceState) return
    if (listening) return mic.current?.stop()
    if (busy) return
    playback.current?.pause()
    const version = ++generation.current
    setLoadingAudio(false)
    setOpen(true)
    setBusy(true)
    setOutcome('')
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
      setOutcome('error')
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
      if (text && reply && !proposal && !quantity) {
        setConversation(previous => [...previous, { mine: true, text }, { mine: false, text: reply }])
      }
      setReply('')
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
      const longRecording = manual && !proposal
      socket = new WebSocket(protocol + '//' + location.host + '/api/assistant/stream?language=' + language + '&manual=' + longRecording)
      socket.onclose = () => fail('failed')
      socket.onmessage = event => {
        if (finished || version !== generation.current) return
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
        if (result.done || (result.final && !longRecording)) {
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

  const label = proposal ? t('Say yes or no', 'అవును లేదా కాదు చెప్పండి') : t('Ask once', 'ఒక ప్రశ్న అడగండి')
  const states = {
    connecting: t('Connecting…', 'కనెక్ట్ అవుతోంది…'),
    listening: t('Listening…', 'వింటున్నాను…'),
    thinking: t('Thinking…', 'ఆలోచిస్తున్నాను…'),
    speaking: t('Speaking…', 'మాట్లాడుతున్నాను…'),
  }
  const voiceLabel = t('Voice mode', 'వాయిస్ మోడ్')
  const status = states[voiceState] || (listening ? states.listening : busy ? t('Processing…', 'ప్రాసెస్ చేస్తున్నాం…') : reply)
  const StatusIcon = outcome === 'success' ? CheckCircle2 : outcome === 'error' ? CircleAlert :
    listening || voiceState === 'listening' ? Mic : busy || voiceState === 'thinking' || voiceState === 'connecting' ? LoaderCircle : null
  return (
    <section className="landscape" aria-label={t('Voice assistant', 'వాయిస్ సహాయకుడు')}>
      <div className="wrap voice">
        <h2 id="speak-label">{t('Tap to speak', 'మాట్లాడటానికి నొక్కండి')}</h2>
        <button className="voice-control" aria-labelledby="speak-label" onClick={conversationMode}>
          <VoiceOrb />
        </button>
      </div>
      {open && addingStock && <OpeningStock t={t} url={url} fertilizer={missingStock}
        close={() => setAddingStock(false)} save={data => {
          save(data)
          const stock = data.inventory.find(row => row.item === missingStock?.item)
          if (stock) {
            setItem(stock.item)
            if (stock.unit !== missingStock.unit) setQuantity('0')
          }
          setMissingStock(null)
          setReply(date ? t('Check the quantity used.', 'వాడిన పరిమాణం చూడండి.') :
            t('When did you apply the fertilizer?', 'ఎరువు ఎప్పుడు వేశారు?'))
        }} />}
      {open && !addingStock && <Sheet assistant
        title={proposal ? t('Review fertilizer use', 'ఎరువు వాడకం తనిఖీ') : t('Farm assistant', 'రైతు సహాయకుడు')}
        close={close} options={!voiceState && !proposal && <details className="assistant-options">
          <summary aria-label={t('Recording options', 'రికార్డింగ్ ఎంపికలు')}><EllipsisVertical /></summary>
          <label>
            <input type="checkbox" checked={manual} disabled={busy || listening} onChange={event => setManual(event.target.checked)} />
            {t('Long recording · tap Stop when finished', 'దీర్ఘ రికార్డింగ్ · పూర్తయ్యాక ఆపండి')}
          </label>
        </details>}>
        <div className="assistant-context"><Sprout size={18} />{crop} · {area}</div>
        <div className="assistant-log" ref={log} role="log">
          {conversation.map(({ mine, text }, index) => <div key={index} className={mine ? 'user-turn' : 'agent-turn'}>
            <bdi>{text}</bdi>
          </div>)}
          {text && <div className="user-turn"><bdi>{text}</bdi></div>}
          {voiceState ? <div className="voice-status" role="status">
            <div className="voice-indicator"><Mic size={40} /></div>
            <h2>{status}</h2>
            <span>{voiceLabel} · {languages[lang].name}</span>
          </div> : (!proposal || busy || listening || outcome || reply) &&
            <div className={'agent-turn ' + outcome} role="status">
              <div className={'response ' + outcome}>
                {StatusIcon && <StatusIcon aria-hidden="true" size={23} />}
                <p dir="auto">{status || question}</p>
              </div>
              {reply && !listening && !busy && <Button variant="ghost" disabled={loadingAudio}
                aria-label={loadingAudio ? t('Preparing audio', 'ధ్వని సిద్ధం చేస్తున్నాం') : t('Repeat', 'మళ్లీ వినండి')}
                onClick={() => speak(reply)}>
                {loadingAudio ? <><LoaderCircle size={19} />{t('Preparing audio…', 'ధ్వని సిద్ధం చేస్తున్నాం…')}</> :
                  <><Volume2 size={19} />{t('Listen', 'వినండి')}</>}
              </Button>}
            </div>}
          {warning && <p className="response error" role="alert"><CircleAlert size={22} aria-hidden="true" />{warning}</p>}
        </div>
        {voiceState ? <div className="assistant-controls">
          <Button className="end-session" onClick={conversationMode}><Square size={18} />{t('End voice session', 'వాయిస్ ముగించండి')}</Button>
          <Button variant="ghost" onClick={conversationMode}><Keyboard size={20} />{t('Type a question', 'ప్రశ్న టైప్ చేయండి')}</Button>
        </div> : <div className="assistant-controls">
        {proposal ? <>
          <dl className="review-details">
            <div><dt>{t('Date', 'తేదీ')}</dt><dd>{proposal.date}</dd></div>
            <div><dt>{proposal.item}</dt><dd>{proposal.quantity} {proposal.unit}</dd></div>
            <div><dt>{t('Price', 'ధర')}/{proposal.unit}</dt><dd>{money(proposal.price)}</dd></div>
            <div><dt>{t('Expense', 'ఖర్చు')}</dt><dd>{money(proposal.cost)}</dd></div>
            <div><dt>{t('Stock after use', 'మిగిలే నిల్వ')}</dt><dd>{proposal.remaining} {proposal.unit}</dd></div>
          </dl>
          <div className="review-actions">
            <Button disabled={busy || listening} onClick={confirm}><Check size={20} />{t('Confirm', 'నిర్ధారించండి')}</Button>
            <Button disabled={busy} variant="outline" onClick={close}><X size={20} />{t('Cancel', 'రద్దు')}</Button>
          </div>
        </> : missingStock || (quantity && !fertilizers.length) ? <Button onClick={() => {
          playback.current?.pause()
          setAddingStock(true)
        }}>{t('Add starting stock', 'ప్రారంభ నిల్వ జోడించండి')}</Button> :
        quantity ? <form onSubmit={event => { event.preventDefault(); preview(quantity, product, date) }}>
          <label>{t('Fertilizer', 'ఎరువు')}<select required value={item} onChange={event => {
            setItem(event.target.value)
            setQuantity('0')
          }}>
            <option value="" disabled>{t('Choose fertilizer', 'ఎరువు ఎంచుకోండి')}</option>
            {fertilizers.map(row => <option key={row.item} value={row.item}>{row.item} · {row.quantity} {row.unit}</option>)}
          </select></label>
          <label>{t('Application date', 'ఎరువు వేసిన తేదీ')}
            <input type="date" required max={taskDate()} value={date} disabled={busy || listening}
              onChange={event => setDate(event.target.value)} />
          </label>
          {product && <label>{t('Quantity used', 'వాడిన పరిమాణం')} ({product.unit}) · {money(product.price)}/{product.unit}
            <input type="number" min="1" step="1" required disabled={busy || listening} value={quantity === '0' ? '' : quantity} onChange={e => setQuantity(e.target.value || '0')} />
          </label>}
          <Button disabled={!product || busy || listening}>{t('Review', 'చూడండి')}</Button>
        </form> : <>
          <div className="assistant-shortcuts">
            <Button disabled={busy || listening} onClick={() => ask(t(...prompts[1]))}><Package size={18} />{t('Check stock', 'నిల్వ చూడండి')}</Button>
            <Button disabled={busy || listening} onClick={() => ask(t(...prompts[2]))}><CalendarDays size={18} />{t('Next task', 'తర్వాత పని')}</Button>
          </div>
          <form className="question-form" onSubmit={event => {
            event.preventDefault()
            const input = event.currentTarget.elements.query
            if (input.value.trim()) ask(input.value)
            input.value = ''
          }}>
            <textarea rows="1" dir="auto" disabled={busy || listening} name="query" required maxLength={1500} aria-label={question} placeholder={t('Ask agrivo…', 'agrivoని అడగండి…')}
              onKeyDown={event => {
                if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
                event.preventDefault()
                event.currentTarget.form.requestSubmit()
              }} />
            <Button className="shrink-0" aria-label={t('Ask', 'అడగండి')} disabled={busy || listening}><Send size={20} /></Button>
          </form>
          <details className="assistant-examples">
            <summary className="cursor-pointer">{t('Example questions', 'ఉదాహరణ ప్రశ్నలు')}</summary>
            <div className="mt-3 grid gap-2">
            {[prompts[0], prompts[3]].map(prompt => <Button disabled={busy || listening} key={prompt[0]} variant="outline" onClick={() => ask(t(...prompt))}>{t(...prompt)}</Button>)}
            </div>
          </details>
        </>}
        <div className="assistant-buttons">
          <Button disabled={busy} onClick={listen}>{listening ? <Square size={18} /> : <Mic size={18} />}{listening ? t('Stop', 'ఆపండి') : label}</Button>
          {!proposal && !quantity && <Button disabled={busy || listening} onClick={conversationMode}>
            <AudioLines size={19} />{voiceLabel}
          </Button>}
        </div>
        </div>}
      </Sheet>}
    </section>
  )
}
