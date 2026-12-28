import { Room, RoomEvent, Track } from 'livekit-client'

export function startVoice({ url, language, nextTask, extraSpend, status, transcript, review, reviewEntry, error }) {
  const room = new Room()
  const controller = new AbortController()
  const audio = new Set()
  const segments = new Map()
  let timer, startup
  let ended = false

  function stop() {
    if (ended) return
    ended = true
    clearTimeout(timer)
    clearTimeout(startup)
    controller.abort()
    for (const track of audio) track.detach().forEach(element => element.remove())
    room.disconnect()
    status('')
  }

  function fail(message) {
    if (ended) return
    stop()
    error(message)
  }

  function updateState(participant) {
    const state = participant.attributes['lk.agent.state']
    if (ended || !state) return
    if (['listening', 'thinking', 'speaking'].includes(state)) {
      clearTimeout(startup)
      status(state)
    }
  }

  room.on(RoomEvent.ParticipantAttributesChanged, (_, participant) => updateState(participant))
  room.on(RoomEvent.ParticipantConnected, updateState)
  room.on(RoomEvent.Disconnected, () => fail('disconnected'))
  room.on(RoomEvent.TrackSubscribed, track => {
    if (ended || track.kind !== Track.Kind.Audio) return
    audio.add(track)
    const element = track.attach()
    document.body.append(element)
    element.play().catch(() => fail('playback'))
  })
  room.on(RoomEvent.TrackUnsubscribed, track => {
    audio.delete(track)
    track.detach().forEach(element => element.remove())
  })
  room.on(RoomEvent.DataReceived, (data, participant, _, topic) => {
    if (ended || !participant?.isAgent || topic !== 'farm.review') return
    const entry = JSON.parse(new TextDecoder().decode(data))
    if (['add_task', 'add_expense', 'log_labor', 'invite_worker'].includes(entry.intent)) {
      stop()
      reviewEntry(entry)
      return
    }
    const { quantity } = entry
    if (Number.isSafeInteger(quantity) && quantity > 0 && quantity <= 100000) {
      stop()
      review(entry)
    }
  })

  room.registerTextStreamHandler('lk.transcription', async (reader, participant) => {
    const id = reader.info.attributes?.['lk.segment_id'] || reader.info.id
    const mine = participant.identity === room.localParticipant.identity
    let text = ''
    for await (const chunk of reader) {
      if (ended) return
      text += chunk
      segments.set(id, { mine, text })
      transcript([...segments.values()])
    }
  })

  async function connect() {
    status('connecting')
    startup = setTimeout(() => fail('unavailable'), 30000)
    const [farm, crop, season] = url.split('/').slice(-3)
    const response = await fetch('/api/voice/token', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ farm, crop, season, language, next_task: nextTask, extra_spend: extraSpend }),
    })
    if (response.status === 429) return fail('rate')
    if (!response.ok) return fail(response.status === 503 ? 'credentials' : 'unavailable')
    const config = await response.json()
    if (ended) return
    timer = setTimeout(() => fail('limit'), config.limitSeconds * 1000)
    await room.connect(config.url, config.token)
    if (ended) return room.disconnect()
    room.remoteParticipants.forEach(updateState)
    await room.localParticipant.setMicrophoneEnabled(true, { echoCancellation: true, noiseSuppression: true })
    if (ended) await room.disconnect()
  }

  connect().catch(err => fail(err.name === 'NotAllowedError' ? 'microphone' : 'unavailable'))
  return stop
}
