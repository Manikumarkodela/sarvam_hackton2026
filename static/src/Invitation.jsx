import { languages, translate } from './languages'
import { useState } from 'react'
import { Button, Sheet } from './ui'
import { money, taskDate } from './data'

export const replies = [
  ['pending', 'No reply', 'సమాధానం లేదు'],
  ['accepted', 'Accepted', 'అంగీకరించారు'],
  ['declined', 'Declined', 'తిరస్కరించారు'],
]

export function Invitation({ draft, crop, lang, close, save }) {
  const t = (en, te) => translate(lang, en, te)
  const [entry, setEntry] = useState(null)
  const [error, setError] = useState('')
  const task = draft.task
  function review(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const worker = fields.get('worker').trim()
    const title = fields.get('title').trim()
    const location = fields.get('location').trim()
    const date = fields.get('date')
    const time = fields.get('time')
    const wage = fields.get('wage')
    const language = Number(fields.get('language'))
    const field = translate(language, ...crop)
    const message = [
      `Hi ${worker}, can you help with ${title} for our ${field} crop on ${date} at ${time} in ${location}?`,
      `నమస్తే ${worker}, ${date} ${time}కి ${location}లో ${field} పంటకు ${title} పని చేయడానికి రాగలరా?`,
      `ನಮಸ್ಕಾರ ${worker}, ${date} ರಂದು ${time}ಕ್ಕೆ ${location}ಗೆ ಬಂದು ${field} ಬೆಳೆಯ ${title} ಕೆಲಸಕ್ಕೆ ಸಹಾಯ ಮಾಡುತ್ತೀರಾ?`,
      `வணக்கம் ${worker}, ${date} அன்று ${time} மணிக்கு ${location} இல் ${field} பயிருக்கான ${title} வேலைக்கு வர முடியுமா?`,
      `नमस्कार ${worker}, ${date} रोजी ${time} वाजता ${location} येथे ${field} पिकाच्या ${title} कामासाठी याल का?`,
      `নমস্কার ${worker}, ${date} তারিখে ${time} সময়ে ${location} এসে ${field} ফসলের ${title} কাজে সাহায্য করবেন?`,
      `नमस्ते ${worker}, क्या आप ${date} को ${time} बजे ${location} में ${field} की फसल के लिए ${title} का काम करने आ सकते हैं?`,
    ][language]
    const wageLabel = ['Wage', 'వేతనం', 'ಕೂಲಿ', 'கூலி', 'मजुरी', 'মজুরি', 'मजदूरी'][language]
    const pay = wage ? ` ${wageLabel}: ${money(Number(wage))}.` : ''
    setError('')
    setEntry({ worker, title, date, time, message: message + pay, language, status: 'pending' })
  }

  return <Sheet title={t('Invite worker', 'కూలీని ఆహ్వానించండి')} close={close}>
    <p className="mb-4 font-semibold">Simulated · WhatsApp</p>
    <p className="mb-4 text-muted">{t('No message or call will be sent.', 'సందేశం లేదా కాల్ పంపబడదు.')}</p>
    {entry && <blockquote className="rounded-xl bg-leaf p-4" lang={languages[entry.language].code} dir="auto">
      {entry.message}
    </blockquote>}
    <form hidden={!!entry} onSubmit={review}>
      <label>{t('Worker name', 'కూలీ పేరు')}
        <input name="worker" required pattern=".*\S.*" maxLength="80" defaultValue={draft.worker || ''} />
      </label>
      <p className="mb-4 text-sm text-muted">{t('For shared names, add a distinguishing detail.', 'ఒకే పేరు ఉంటే గుర్తింపు వివరాలు జోడించండి.')}</p>
      <label>{t('Work', 'పని')}
        <input name="title" required pattern=".*\S.*" maxLength="100" readOnly={!!task} defaultValue={(task && t(...task.title)) || draft.title || ''} />
      </label>
      <label>{t('Date', 'తేదీ')}
        <input name="date" type="date" required min={taskDate()} readOnly={!!task} defaultValue={task?.date || draft.date || ''} />
      </label>
      <label>{t('Time', 'సమయం')}
        <input name="time" type="time" required readOnly={!!task?.time} defaultValue={task?.time || draft.time || ''} />
      </label>
      <label>{t('Meeting place', 'కలిసే ప్రదేశం')}
        <input name="location" required pattern=".*\S.*" maxLength="120" defaultValue={draft.location || ''} />
      </label>
      <label>{t('Agreed wage (₹, optional)', 'ఒప్పుకున్న వేతనం (₹, ఐచ్ఛికం)')}
        <input name="wage" type="number" min="1" max="1000000" defaultValue={draft.wage ?? ''} />
      </label>
      <label>{t('Worker’s language', 'కూలీ భాష')}
        <select name="language" required defaultValue="">
          <option disabled value="">{t('Choose a language', 'భాష ఎంచుకోండి')}</option>
          {languages.map(({ code, name }, i) => <option key={code} value={i}>{name}</option>)}
        </select>
      </label>
      <div className="review-actions">
        <Button>{t('Review', 'తనిఖీ చేయండి')}</Button>
        <Button type="button" variant="outline" onClick={close}>{t('Cancel', 'రద్దు')}</Button>
      </div>
    </form>
    {entry && <>
      <div className="review-actions">
        <Button onClick={() => {
          const failure = save(entry)
          if (failure) setError(failure)
          else close()
        }}>{t('Confirm', 'నిర్ధారించండి')}</Button>
        <Button variant="outline" onClick={close}>{t('Cancel', 'రద్దు')}</Button>
      </div>
      <Button variant="ghost" onClick={() => { setEntry(null); setError('') }}>{t('Edit', 'మార్చండి')}</Button>
    </>}
    {error && <p role="alert">{error}</p>}
  </Sheet>
}
