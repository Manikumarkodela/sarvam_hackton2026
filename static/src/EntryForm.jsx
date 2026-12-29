import { translate } from './languages'
import { useState } from 'react'
import { Button, Sheet } from './ui'
import { taskDate, dateLabel, money } from './data'
import { Check, X } from 'lucide-react'

export function EntryForm({ draft, lang, close, save, url, saveLedger }) {
  const t = (en, te) => translate(lang, en, te)
  const task = draft.intent === 'add_task'
  const labor = draft.intent === 'log_labor'
  const [busy, setBusy] = useState(false)
  const [date, setDate] = useState(draft.date || '')
  const [error, setError] = useState(false)
  const title = labor ? t('Labour wages', 'కూలీల వేతనాలు') : task ? t('Add task', 'పని జోడించండి') : t('Add expense', 'ఖర్చు జోడించండి')
  const [entry, setEntry] = useState(null)

  async function submitEntry(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    if (labor) {
      setBusy(true)
      setError(false)
      try {
        const response = await fetch(url + '/labor/preview', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workers: Number(fields.get('workers')), wage: Number(fields.get('wage')), entry_date: date }),
        })
        if (!response.ok) throw new Error()
        setEntry(await response.json())
      } catch {
        setError(true)
      } finally {
        setBusy(false)
      }
      return
    }
    const name = fields.get('title').trim()
    const entry = { title: [name, name], date }
    if (task) entry.time = fields.get('time')
    else entry.cost = Number(fields.get('amount'))
    setEntry(entry)
  }

  async function decide(action) {
    if (busy) return
    setBusy(true)
    try {
      const response = await fetch(url + '/proposals/' + entry.id + '/' + action, { method: 'POST' })
      if (!response.ok) throw new Error()
      if (action === 'confirm') saveLedger(await response.json())
      close()
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  function confirm() {
    if (labor) return decide('confirm')
    if (save(entry)) close()
    else setError(true)
  }

  const cancel = () => {
    if (busy) return
    if (labor && entry) return decide('cancel')
    close()
  }
  return <Sheet title={entry ? t('Review entry', 'వివరాలు తనిఖీ చేయండి') : title} close={cancel}>
    {entry && <>
      <dl className="review-details">
        {labor ? <>
          <div><dt>{t('Workers', 'కూలీలు')}</dt><dd>{entry.quantity}</dd></div>
          <div><dt>{t('Wage per worker', 'ఒక్కరికి వేతనం')}</dt><dd>{money(entry.price)}</dd></div>
        </> : <div><dt>{task ? t('Task', 'పని') : t('Expense', 'ఖర్చు')}</dt><dd dir="auto">{t(...entry.title)}</dd></div>}
        <div><dt>{t('Date', 'తేదీ')}</dt><dd>{entry.date}</dd></div>
        {entry.time && <div><dt>{t('Time', 'సమయం')}</dt><dd>{entry.time}</dd></div>}
        {!task && <div><dt>{t('Amount', 'మొత్తం')}</dt><dd>{money(entry.cost)}</dd></div>}
      </dl>
      <div className="review-actions">
        <Button disabled={busy} onClick={confirm}><Check size={20} />{t('Confirm', 'నిర్ధారించండి')}</Button>
        <Button disabled={busy} variant="outline" onClick={cancel}><X size={20} />{t('Cancel', 'రద్దు')}</Button>
      </div>
      {!labor && <Button variant="ghost" onClick={() => setEntry(null)}>{t('Edit', 'మార్చండి')}</Button>}
    </>}
    <form hidden={!!entry} onSubmit={submitEntry}>
      {labor ? <>
        <label>{t('Workers', 'కూలీలు')}<input name="workers" type="number" required min="1" max="10000" defaultValue={draft.workers ?? ''} /></label>
        <label>{t('Wage per worker (₹)', 'ఒక్కరికి వేతనం (₹)')}<input name="wage" type="number" required min="1" max="1000000" defaultValue={draft.wage ?? ''} /></label>
      </> : <label>{task ? t('Task', 'పని') : t('What did you pay for?', 'దేనికి ఖర్చు చేశారు?')}
        <input name="title" dir="auto" required pattern=".*\S.*" maxLength="100" defaultValue={draft.title || ''} />
      </label>}
      {!task && !labor && <label>{t('Amount (₹)', 'మొత్తం (₹)')}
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
      {!labor && <p className="mb-3 text-sm text-muted">{t('Saved on this browser for the selected crop.', 'ఎంచుకున్న పంటకు ఈ బ్రౌజర్‌లో భద్రపరుస్తాం.')}</p>}
      <div className="review-actions">
        <Button disabled={busy}>{t('Review', 'తనిఖీ చేయండి')}</Button>
        <Button variant="outline" type="button" onClick={close}>{t('Cancel', 'రద్దు')}</Button>
      </div>
    </form>
    {error && <p role="alert">{t('Could not complete this entry. Try again.', 'నమోదు పూర్తి కాలేదు. మళ్లీ ప్రయత్నించండి.')}</p>}
  </Sheet>
}
