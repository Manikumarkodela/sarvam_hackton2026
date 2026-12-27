import { useEffect, useState } from 'react'
import { ledgerUrl, viewOf } from './ledger'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight, BookOpen, CalendarDays, Check, ChevronDown, Clock3, Mic,
  Leaf, Menu, Plus, Sprout, Wallet, CheckCircle2, Users,
} from 'lucide-react'
import { Button, Sheet } from './ui'
import { Assistant } from './Assistant'
import { crops, dateLabel, money, loadSchedule, taskOrder, taskDate } from './data'
import { Invitation, replies } from './Invitation'
import { EntryForm } from './EntryForm'
import { Landing } from './Landing'
import { OpeningStock } from './OpeningStock'
import './style.css'
import './header.css'

const pages = [
  ['home', Sprout, 'My farm', 'నా పొలం'],
  ['memory', BookOpen, 'History', 'చరిత్ర'],
  ['expenses', Wallet, 'Expenses', 'ఖర్చులు'],
  ['tasks', CalendarDays, 'Tasks', 'పనులు'],
]

function App() {
  const [lang, setLang] = useState(() => Number(localStorage.getItem('agrivo.language') === 'te'))
  const [page, setPage] = useState(() => {
    if (location.hash === '#landing' || !localStorage.getItem('agrivo.crop')) return 'landing'
    return pages.find(([id]) => location.hash === '#' + id)?.[0] || 'home'
  })
  const [crop, setCrop] = useState(() => Math.max(0, crops.findIndex(([name]) => name === localStorage.getItem('agrivo.crop'))))
  const [dialog, setDialog] = useState('')
  const [filter, setFilter] = useState(false)
  const [voice, setVoice] = useState(false)
  const url = page === 'landing' ? null : ledgerUrl(crops[crop][0])
  const scheduleKey = 'kisanmitra.entries:' + url
  const [schedules, setSchedules] = useState({})
  const schedule = url ? schedules[url] || loadSchedule(scheduleKey) : { tasks: [], expenses: [] }
  const [storageError, setStorageError] = useState(false)
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    if (!saved) return
    const timeout = setTimeout(() => setSaved(false), 3500)
    return () => clearTimeout(timeout)
  }, [saved])
  const [loaded, setLoaded] = useState(null)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (!url) return
    const controller = new AbortController()
    fetch(url, { signal: controller.signal, cache: 'no-store' })
      .then(async r => {
        if (!r.ok) throw new Error()
        const data = viewOf(await r.json())
        setLoaded({ url, data, temporary: r.headers.get('X-Farm-Storage') === 'temporary' })
      })
      .catch(() => { if (!controller.signal.aborted) setLoaded({ url, error: true }) })
    return () => controller.abort()
  }, [url, attempt])
  const farm = { ...loaded?.data, tasks: schedule.tasks }
  const extraSpend = schedule.expenses.reduce((sum, entry) => sum + Math.round(entry.cost * 100), 0) / 100
  farm.records = [...schedule.expenses, ...(farm.records || [])].sort((a, b) => b.date.localeCompare(a.date))
  const t = (en, te) => lang ? te : en
  const home = page === 'home'
  const configured = !!localStorage.getItem('agrivo.crop')
  const total = Math.round((farm.total + extraSpend) * 100) / 100
  const pending = farm.tasks.filter(task => !task.done)
  const records = filter ? farm.records?.filter(entry => entry.type === 'fertilizer') : farm.records
  const saveLedger = data => setLoaded({ ...loaded, data: viewOf(data) })
  const close = () => setDialog('')
  function selectLanguage(value) {
    setLang(value)
    localStorage.setItem('agrivo.language', value ? 'te' : 'en')
  }
  function selectCrop(value) {
    setCrop(value)
    localStorage.setItem('agrivo.crop', crops[value][0])
  }
  function saveSchedule(change) {
    const updated = { ...schedule, ...change }
    try {
      localStorage.setItem(scheduleKey, JSON.stringify(updated))
      setSchedules({ ...schedules, [url]: updated })
      setStorageError(false)
      setSaved(true)
      return true
    } catch {
      setStorageError(true)
      return false
    }
  }
  function saveEntry(entry) {
    if (dialog.intent === 'add_task') {
      return saveSchedule({ tasks: [...schedule.tasks, entry].sort(taskOrder) })
    }
    return saveSchedule({ expenses: [{ ...entry, type: 'expense', detail: ['', ''] }, ...schedule.expenses] })
  }
  function saveInvitation(entry) {
    const normalize = value => value.trim().replace(/\s+/g, ' ').toLowerCase()
    const matches = schedule.tasks.filter(task => !task.done && task.date === entry.date &&
      normalize(task.title[lang]) === normalize(entry.title) && (!task.time || task.time === entry.time))
    if (!dialog.task && matches.length > 1) {
      return t('Choose the specific task from Tasks.', 'పనుల జాబితాలో సరైన పనిని ఎంచుకోండి.')
    }
    const existing = dialog.task || matches[0]
    const task = existing || { title: [entry.title, entry.title], date: entry.date }
    const invitations = task.invitations || []
    if (invitations.some(item => normalize(item.worker) === normalize(entry.worker))) {
      return t('This worker already has an invitation for this task.', 'ఈ పనికి ఇప్పటికే ఈ కూలీని ఆహ్వానించారు.')
    }
    const updated = { ...task, time: entry.time, invitations: [...invitations, entry] }
    const tasks = existing ? schedule.tasks.map(item => item === existing ? updated : item) : [...schedule.tasks, updated]
    if (!saveSchedule({ tasks: tasks.sort(taskOrder) })) return t('Could not save. Try again.', 'భద్రపరచలేకపోయాం. మళ్లీ ప్రయత్నించండి.')
    navigate('tasks')
  }
  function simulateReply(task, invitation, status) {
    const invitations = task.invitations.map(item => item === invitation ? { ...item, status } : item)
    saveSchedule({ tasks: schedule.tasks.map(item => item === task ? { ...task, invitations } : item) })
  }
  function navigate(id, fertilizer = false) {
    setVoice(false)
    setFilter(fertilizer)
    setPage(id)
    history.replaceState(null, '', '#' + id)
    window.scrollTo(0, 0)
  }

  if (url && (loaded?.url !== url || loaded.error)) return <main className="wrap content">
    {loaded?.error ? <Button onClick={() => retry(attempt + 1)}>{t('Reload farm records', 'మళ్లీ ప్రయత్నించండి')}</Button> : '…'}
  </main>

  function summary(Icon, label, value, destination, color, fertilizer = false) {
    return <button className="summary" onClick={() => navigate(destination, fertilizer)}>
      <span className={'symbol ' + color}><Icon /></span>
      <span><span className="block text-muted">{label}</span><strong>{value}</strong></span>
      <ArrowRight className="ml-auto text-muted" size={19} />
    </button>
  }

  function heading(label, id) {
    return <div className="flex items-center justify-between gap-2">
      <h2>{label}</h2>
      {home && <button className="link" onClick={() => navigate(id)}>{t('View all', 'అన్నీ చూడండి')} <ArrowRight size={16} /></button>}
    </div>
  }

  const taskList = home ? pending.slice(0, 3) : farm.tasks
  const links = [
    ['features', t('What we do', 'మేము చేసేది')],
    ['about', t('About', 'గురించి')],
  ]
  function follow(id) {
    close()
    navigate('landing')
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView())
  }
  const headerLinks = links.map(([id, label]) => <button key={id} onClick={() => follow(id)}>{label}</button>)
  const setupLabel = t('Setup now', 'ఇప్పుడే ప్రారంభించండి')
  const cropButton = <Button variant="outline" onClick={() => setDialog('crop')}>
    <Leaf size={19} aria-hidden="true" />{crops[crop][lang]}<ChevronDown size={16} aria-hidden="true" />
  </Button>
  return <div lang={lang ? 'te' : 'en'}>
    <header className="floating-header">
        <a href="#landing" className="brand" onClick={() => navigate('landing')}>
          <img src="/agrivo.png" width="44" height="44" alt="" />agrivo
        </a>
        <nav className="header-links" aria-label={t('About agrivo', 'agrivo గురించి')}>{headerLinks}</nav>
        {!home && (configured ? <Button className="setup-button" onClick={() => navigate('home')}>{t('My farm', 'నా పొలం')}</Button> :
          <Button className="setup-button" onClick={() => setDialog('setup')}>{setupLabel}</Button>)}
        <button className="header-menu" aria-label={t('Menu', 'మెనూ')} aria-expanded={dialog === 'menu'}
          onClick={() => setDialog('menu')}><Menu size={22} /></button>
    </header>
    <main>
      {saved && !dialog && <p role="status" className="saved-notice"><CheckCircle2 size={22} />{t('Saved', 'భద్రపరిచాం')}</p>}
      {storageError && <p role="alert">{t('Could not save to this browser.', 'ఈ బ్రౌజర్‌లో భద్రపరచలేకపోయాం.')}</p>}
      {!url ? <Landing configured={configured} t={t} setup={() => configured ? navigate('home') : setDialog('setup')} /> : <>
      <div className="wrap farm-heading">
        <h1>{pages.find(item => item[0] === page)?.[lang + 2]}</h1>
        {cropButton}
        <Button variant="outline" onClick={() => setDialog('setup')}>{t('Settings', 'సెట్టింగులు')}</Button>
      </div>
      {home && <Assistant {...{ lang, farm, total, url, extraSpend }} save={saveLedger}
        open={voice} setOpen={setVoice} reviewEntry={draft => { setVoice(false); setDialog(draft) }} />}
      <div className="wrap content">
        {home && <div className="summaries">
          {summary(Wallet, t('Expenses', 'ఖర్చులు'), money(total), 'expenses', 'gold')}
          {summary(Sprout, t('Urea stock', 'యూరియా నిల్వ'), farm.stock + ' kg', 'memory', 'green', true)}
          {summary(CalendarDays, t('Tasks', 'పనులు'), pending.length, 'tasks', 'clay')}
        </div>}
        {(home || page === 'tasks' || page === 'expenses') && <div className="quick-add">
          {home && farm.price == null && <Button variant="outline" onClick={() => setDialog('stock')}>
            <Plus size={18} />{t('Add starting stock', 'ప్రారంభ నిల్వ జోడించండి')}
          </Button>}
          {page !== 'expenses' && <Button variant="outline" onClick={() => setDialog({ intent: 'add_task' })}>
            <Plus size={18} />{t('Add task', 'పని జోడించండి')}
          </Button>}
          {page === 'tasks' && <Button variant="outline" onClick={() => setDialog({ intent: 'invite_worker' })}>
            <Users size={18} />{t('Invite worker', 'కూలీని ఆహ్వానించండి')}
          </Button>}
          {page !== 'tasks' && <Button variant="outline" onClick={() => setDialog({ intent: 'add_expense' })}>
            <Plus size={18} />{t('Add expense', 'ఖర్చు జోడించండి')}
          </Button>}
          {page !== 'tasks' && <Button variant="outline" onClick={() => setDialog({ intent: 'log_labor' })}>
            <Users size={18} />{t('Labour wages', 'కూలీల వేతనాలు')}
          </Button>}
        </div>}
        {!home && <Button className="my-4" onClick={() => { navigate('home'); setVoice(true) }}>
          <Mic size={18} />{t('Ask assistant', 'సహాయకుడిని అడగండి')}
        </Button>}
        <div className={home ? 'columns' : ''}>
            {(home || page === 'memory' || page === 'expenses') && <section>
            {home && heading(t('Farm memory', 'పొలం చరిత్ర'), 'memory')}
            {page === 'expenses' && <h2 className="mb-4">{t('Season total', 'మొత్తం ఖర్చు')} · {money(total)}</h2>}
            {!home && <div className="mb-3 flex flex-wrap gap-2">
              <Button variant={filter ? 'outline' : 'default'} onClick={() => setFilter(false)}>{t('All', 'అన్నీ')}</Button>
              <Button variant={filter ? 'default' : 'outline'} onClick={() => setFilter(true)}>{t('Fertilizer history', 'ఎరువుల చరిత్ర')}</Button>
            </div>}
            {!records.length && <p className="text-muted">{t('No entries yet.', 'ఇంకా వివరాలు లేవు.')}</p>}
            {(home ? records.slice(0, 3) : records).map((entry, i) => <div className="row" key={i}>
              <span className={'symbol ' + (entry.type === 'labor' ? 'gold' : 'green')}>
                {entry.type === 'expense' ? <Wallet /> : entry.type === 'labor' ? <Users /> : <Sprout />}
              </span>
              <div className="grow"><strong dir="auto">{entry.title[lang]}</strong>
                <p>{entry.date}{entry.detail[lang] && ' · ' + entry.detail[lang]}</p>
              </div>
              <strong>{money(entry.cost)}</strong>
            </div>)}
          </section>}
            {(home || page === 'tasks') && <section>
            {home && heading(t('Upcoming tasks', 'రాబోయే పనులు'), 'tasks')}
            {taskList.map((task, i) => <div key={i}>
              <label className="row cursor-pointer">
              <input type="checkbox" checked={!!task.done} onChange={e => saveSchedule({
                tasks: farm.tasks.map(item => item === task ? { ...item, done: e.target.checked } : item),
              })} />
              <div><strong dir="auto" className={task.done ? 'line-through' : ''}>{task.title[lang]}</strong>
                <p><Clock3 size={15} />{dateLabel(task.date, lang)}{task.time && ' · ' + task.time}</p>
              </div>
              </label>
              {task.invitations?.map(invitation => <div className="mb-3" key={invitation.worker}>
                <p className="font-semibold">Simulated · {invitation.worker}</p>
                <details className="my-2">
                  <summary className="cursor-pointer py-2">{t('View invitation', 'ఆహ్వానం చూడండి')}</summary>
                  <p lang={invitation.language ? 'te' : 'en'}>{invitation.message}</p>
                </details>
                <label className="flex flex-wrap items-center gap-2">
                  {t('Worker reply', 'కూలీ సమాధానం')}
                  <select className="min-h-12 rounded-lg border border-line px-3" value={invitation.status}
                    onChange={event => simulateReply(task, invitation, event.target.value)}>
                    {replies.map(([id, en, te]) => <option key={id} value={id}>{t(en, te)}</option>)}
                  </select>
                </label>
              </div>)}
              {!task.done && task.date >= taskDate() && <Button variant="outline" className="mb-4"
                onClick={() => setDialog({ intent: 'invite_worker', task })}>
                <Users size={18} />{t('Invite worker', 'కూలీని ఆహ్వానించండి')}
              </Button>}
            </div>)}
            {!taskList.length && <p className="mt-4">{farm.tasks.length ? t('All tasks complete.', 'అన్ని పనులు పూర్తయ్యాయి.') : t('No tasks yet.', 'ఇంకా పనులు లేవు.')}</p>}
          </section>}
        </div>
        {loaded.temporary && <p className="mt-5 text-sm" role="status">
          {t('Farm records may reset between requests.', 'రికార్డులు మళ్లీ మొదటికి రావచ్చు.')}
        </p>}
      </div>
      </>}
    </main>

    {dialog === 'crop' && <Sheet title={t('Choose crop', 'పంట ఎంచుకోండి')} close={close}>
      {crops.map((item, i) => <button className="row w-full" key={item[0]} onClick={() => { selectCrop(i); close() }}>
        <Leaf size={20} />{item[lang]}{crop === i && <Check className="ml-auto" />}
      </button>)}
    </Sheet>}
    {dialog === 'menu' && <Sheet title={t('Menu', 'మెనూ')} close={close}>
      <div className="menu-links">{headerLinks}</div>
    </Sheet>}
    {dialog === 'setup' && <Sheet title={url ? t('Farm settings', 'పొలం సెట్టింగులు') : setupLabel} close={close}>
      <form onSubmit={event => {
        event.preventDefault()
        const fields = new FormData(event.currentTarget)
        selectLanguage(Number(fields.get('language')))
        selectCrop(Number(fields.get('crop')))
        close()
        navigate('home')
      }}>
        <label>{t('Language', 'భాష')}<select name="language" required defaultValue={url ? lang : ""}>
          <option value="" disabled>{t("Choose a language", "భాష ఎంచుకోండి")}</option>
          <option value="0">English</option><option value="1">తెలుగు</option>
        </select></label>
        <label>{t('Crop', 'పంట')}<select name="crop" required defaultValue={url ? crop : ""}>
          <option value="" disabled>{t("Choose a crop", "పంట ఎంచుకోండి")}</option>
          {crops.map(([en, te], i) => <option key={en} value={i}>{t(en, te)}</option>)}
        </select></label>
        <Button>{t('Continue', 'కొనసాగించండి')}</Button>
      </form>
    </Sheet>}
    {dialog?.intent === 'invite_worker'
      ? <Invitation draft={dialog} crop={crops[crop]} lang={lang} close={close} save={saveInvitation} />
      : dialog?.intent && <EntryForm draft={dialog} lang={lang} close={close} save={saveEntry} url={url} saveLedger={saveLedger} />}
    {dialog === 'stock' && <OpeningStock t={t} url={url} close={close} save={saveLedger} />}
  </div>
}

createRoot(document.getElementById('root')).render(<App />)
