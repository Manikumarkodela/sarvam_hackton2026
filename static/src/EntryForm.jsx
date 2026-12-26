import { useState } from 'react'
import { Button, Sheet } from './ui'
import { taskDate, dateLabel } from './data'

export function EntryForm({ draft, lang, close, save }) {
  const t = (en, te) => lang ? te : en
  const task = draft.intent === 'add_task'
  const [date, setDate] = useState(draft.date || '')
  const [error, setError] = useState(false)
  const title = task ? t('Add task', 'పని జోడించండి') : t('Add expense', 'ఖర్చు జోడించండి')
  const submit = task ? t('Save task', 'పని నమోదు చేయి') : t('Save expense', 'ఖర్చు నమోదు చేయి')

  function submitEntry(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const name = fields.get('title').trim()
    const entry = { title: [name, name], date }
    if (task) entry.time = fields.get('time')
    else entry.cost = Number(fields.get('amount'))
    if (save(entry)) close()
    else setError(true)
  }

  return <Sheet title={title} close={close}>
    <form onSubmit={submitEntry}>
      <label>{task ? t('Task', 'పని') : t('What did you pay for?', 'దేనికి ఖర్చు చేశారు?')}
        <input name="title" required pattern=".*\S.*" maxLength="100" defaultValue={draft.title || ''} />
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
      {error && <p role="alert">{t('Could not save. Check browser storage.', 'భద్రపరచలేకపోయాం. బ్రౌజర్ నిల్వను తనిఖీ చేయండి.')}</p>}
      <Button>{submit}</Button>
    </form>
  </Sheet>
}
