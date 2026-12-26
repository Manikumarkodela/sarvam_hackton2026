import { useState } from 'react'
import { Button, Sheet } from './ui'
import { taskDate, dateLabel, money } from './data'
import { Check, X } from 'lucide-react'

export function EntryForm({ draft, lang, close, save }) {
  const t = (en, te) => lang ? te : en
  const task = draft.intent === 'add_task'
  const [date, setDate] = useState(draft.date || '')
  const [error, setError] = useState(false)
  const title = task ? t('Add task', 'పని జోడించండి') : t('Add expense', 'ఖర్చు జోడించండి')
  const [entry, setEntry] = useState(null)

  function submitEntry(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const name = fields.get('title').trim()
    const entry = { title: [name, name], date }
    if (task) entry.time = fields.get('time')
    else entry.cost = Number(fields.get('amount'))
    setEntry(entry)
  }

  function confirm() {
    if (save(entry)) close()
    else setError(true)
  }

  return <Sheet title={entry ? t('Review entry', 'వివరాలు తనిఖీ చేయండి') : title} close={close}>
    {entry && <>
      <dl className="review-details">
        <div><dt>{task ? t('Task', 'పని') : t('Expense', 'ఖర్చు')}</dt><dd dir="auto">{entry.title[lang]}</dd></div>
        <div><dt>{t('Date', 'తేదీ')}</dt><dd>{entry.date}</dd></div>
        {entry.time && <div><dt>{t('Time', 'సమయం')}</dt><dd>{entry.time}</dd></div>}
        {!task && <div><dt>{t('Amount', 'మొత్తం')}</dt><dd>{money(entry.cost)}</dd></div>}
      </dl>
      <div className="review-actions">
        <Button onClick={confirm}><Check size={20} />{t('Confirm', 'నిర్ధారించండి')}</Button>
        <Button variant="outline" onClick={close}><X size={20} />{t('Cancel', 'రద్దు')}</Button>
      </div>
      <Button variant="ghost" onClick={() => setEntry(null)}>{t('Edit', 'మార్చండి')}</Button>
      {error && <p role="alert">{t('Could not save. Check browser storage.', 'భద్రపరచలేకపోయాం. బ్రౌజర్ నిల్వను తనిఖీ చేయండి.')}</p>}
    </>}
    <form hidden={!!entry} onSubmit={submitEntry}>
      <label>{task ? t('Task', 'పని') : t('What did you pay for?', 'దేనికి ఖర్చు చేశారు?')}
        <input name="title" dir="auto" required pattern=".*\S.*" maxLength="100" defaultValue={draft.title || ''} />
      </label>
      {!task && <label>{t('Amount (₹)', 'మొత్తం (₹)')}
        <input name="amount" type="number" required min="0.01" max="100000000" step="0.01" defaultValue={draft.amount ?? ''} />
      </label>}
      <div className="mb-2 flex gap-2">
        {(task ? [0, 1] : [0]).map(offset => <Button type="button" key={offset}
          variant={date === taskDate(offset) ? 'default' : 'outline'} onClick={() => setDate(taskDate(offset))}>
          {dateLabel(taskDate(offset), lang)}
        </Button>)}
      </div>
      <label>{t('Date', 'తేదీ')}
        <input name="date" type="date" required value={date} onChange={event => setDate(event.target.value)}
          max={task ? undefined : taskDate()} />
      </label>
      {task && <label>{t('Time (optional)', 'సమయం (ఐచ్ఛికం)')}
        <input name="time" type="time" defaultValue={draft.time || ''} />
      </label>}
      <p className="mb-3 text-sm text-muted">{t('Saved on this browser for the selected crop.', 'ఎంచుకున్న పంటకు ఈ బ్రౌజర్‌లో భద్రపరుస్తాం.')}</p>
      <div className="review-actions">
        <Button>{t('Review', 'తనిఖీ చేయండి')}</Button>
        <Button variant="outline" type="button" onClick={close}>{t('Cancel', 'రద్దు')}</Button>
      </div>
    </form>
  </Sheet>
}
