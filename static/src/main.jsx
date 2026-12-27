import { useEffect, useState } from 'react'
import { ledgerUrl, viewOf } from './ledger'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight, BookOpen, CalendarDays, Check, ChevronDown, Clock3, Mic,
  Home, Leaf, ListChecks, Menu, Plus, Sprout, Users, Wallet, CheckCircle2, X,
} from 'lucide-react'
import { Button, Sheet } from './ui'
import { Assistant } from './Assistant'
import { crops, dateLabel, money, sample, loadSchedule, taskOrder } from './data'
import { EntryForm } from './EntryForm'
import './style.css'
import './header.css'

const pages = [
  ['home', Home, 'Home', 'హోమ్'],
  ['memory', BookOpen, 'History', 'చరిత్ర'],
  ['expenses', Wallet, 'Expenses', 'ఖర్చులు'],
  ['tasks', ListChecks, 'Tasks', 'పనులు'],
  ['workers', Users, 'Workers', 'కూలీలు'],
]

function App() {
  const [lang, setLang] = useState(() => Number(localStorage.getItem('agrivo.language') === 'te'))
  const [page, setPage] = useState(pages.find(([id]) => location.hash === '#' + id)?.[0] || 'home')
  const [crop, setCrop] = useState(() => Math.max(0, crops.findIndex(([name]) => name === localStorage.getItem('agrivo.crop'))))
  const [farms, setFarms] = useState({})
  const [dialog, setDialog] = useState('')
  const [filter, setFilter] = useState(false)
  const [voice, setVoice] = useState(false)
  const url = ledgerUrl(crops[crop][0])
  const scheduleKey = 'kisanmitra.entries:' + url
  const [schedules, setSchedules] = useState({})
  const schedule = schedules[url] || loadSchedule(scheduleKey)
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
  const farm = { ...sample, ...farms[crop], ...loaded?.data, tasks: schedule.tasks }
  const extraSpend = schedule.expenses.reduce((sum, entry) => sum + Math.round(entry.cost * 100), 0) / 100
  farm.records = [...schedule.expenses, ...(farm.records || [])].sort((a, b) => b.date.localeCompare(a.date))
  const t = (en, te) => lang ? te : en
  const home = page === 'home'
  const total = Math.round((farm.total + extraSpend) * 100) / 100
  const pending = farm.tasks.filter(task => !task.done)
  const records = filter ? farm.records?.filter(entry => entry.type === 'fertilizer') : farm.records
  const update = change => setFarms({ ...farms, [crop]: { ...farms[crop], ...change } })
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
  function navigate(id, fertilizer = false) {
    setFilter(fertilizer)
    setPage(id)
    history.replaceState(null, '', '#' + id)
    window.scrollTo(0, 0)
  }

  if (loaded?.url !== url || loaded.error) return <main className="wrap content">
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
    ['home', t('Home', '????')],
    ['how', t('About', '???????')],
    ['features', t('What We Do', '?? ?????')],
  ]
  function follow(id) {
    if (id === 'how') return setDialog(id)
    close()
    navigate('home')
    if (id === 'features') {
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView())
    }
  }
  const headerLinks = links.map(([id, label]) => <button key={id} onClick={() => follow(id)}
    aria-current={id === 'home' && home ? 'page' : undefined}>{label}</button>)
  const title = links.find(([id]) => id === dialog)?.[1]
  const setupLabel = t('Let?s set up now', '?????????????')
  const cropButton = <Button variant="outline" onClick={() => setDialog('crop')}>
    <Leaf size={19} aria-hidden="true" />{crops[crop][lang]}<ChevronDown size={16} aria-hidden="true" />
  </Button>
  return <div lang={lang ? 'te' : 'en'}>
    <header className="floating-header">
        <a href="#home" className="brand" onClick={() => navigate('home')}>
          <img src="/agrivo.png" width="44" height="44" alt="" />agrivo
        </a>
        <nav className="header-links" aria-label={t('About agrivo', 'agrivo గురించి')}>{headerLinks}</nav>
        <Button className="setup-button" onClick={() => setDialog('setup')}>{setupLabel}</Button>
        <button className="header-menu" aria-label={t('Menu', 'మెనూ')} aria-expanded={dialog === 'menu'}
          onClick={() => setDialog('menu')}><Menu size={22} /></button>
    </header>
    <main>
      {saved && !dialog && <p role="status" className="saved-notice"><CheckCircle2 size={22} />{t('Saved', 'భద్రపరిచాం')}</p>}
      {storageError && <p role="alert">{t('Could not save to this browser.', 'ఈ బ్రౌజర్‌లో భద్రపరచలేకపోయాం.')}</p>}
      {home && <Assistant {...{ lang, farm, total, url, extraSpend }} save={data => setLoaded({ ...loaded, data: viewOf(data) })}
        introduction={<div className="intro">
          <span className="eyebrow"><Sprout size={19} />{t('Voice farm records', '?????? ???? ??????????')}</span>
          <h1>{t('Speak once.', '???????? ????????.')}<br /><span>{t('Record it all.', '????? ????? ??????.')}</span></h1>
          <p>{t('?I used 5 kg of urea today.?', '?? ???? 5 ????? ?????? ??????.?')}</p>
          <p>{t('Confirm the entry and agrivo logs it in your season history, adds ?140 to expenses and updates your stock from 40 kg to 35 kg.',
            '???????????? agrivo ? ????? ???????? ????? ?????????. ??????? ?140 ?????????. ????? 40 ????? ????? 35 ??????? ??????????.')}</p>
          <Button onClick={() => setDialog('setup')}>{setupLabel}<ArrowRight size={20} /></Button>
        </div>}
        open={voice} setOpen={setVoice} reviewEntry={draft => { setVoice(false); setDialog(draft) }} />}
      <div className="wrap content">
        <nav className="farm-nav" aria-label={t('Farm pages', 'పొలం పేజీలు')}>
          {pages.map(([id, Icon, en, te]) => <button key={id} aria-current={page === id ? 'page' : undefined}
            onClick={() => navigate(id)}><Icon size={20} aria-hidden="true" />{t(en, te)}</button>)}
        </nav>
        {!home && <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-3">
            <h2>{pages.find(item => item[0] === page)?.[lang + 2]}</h2>
            <span className="text-sm text-muted">{t('Sample data', 'నమూనా వివరాలు')}</span>
          </div>
          {cropButton}
        </div>}
        {home && <section id="features">
          <h2>{links[2][1]}</h2>
          <div className="feature-grid">
            {[
              [BookOpen, t('Farm history', '???? ??????'), t('See when you applied fertilizer and how much you used.', '??????? ??? ????? ?????? ??????.'), 'memory'],
              [Wallet, t('Season expenses', '????? ???????'), t('Track fertilizer costs and wages for each crop.', '????? ????? ?????? ?????, ????? ??????? ??????.'), 'expenses'],
              [Sprout, t('Stock tracking', '????? ???????'), t('Check how much urea is left after each application.', '????? ????? ?????? ??????? ?????? ??????.'), 'memory'],
              [CalendarDays, t('Task planning', '???? ????????'), t('Schedule field work and check what?s due next.', '????? ?????????? ?????? ??? ??????.'), 'tasks'],
              [Users, t('Labour coordination', '????? ???????'), t('Review worker groups and simulate an invitation.', '????? ???????? ???? ????? ??????? ??????.'), 'workers'],
            ].map(([Icon, label, description, destination], index) => <button key={label}
              onClick={() => navigate(destination, index === 2)}>
              <span><Icon size={27} /></span>
              <strong>{label}</strong>
              <p>{description}</p>
            </button>)}
          </div>
          <h2>{t('Your farm', '?? ????')}</h2>
        </section>}
        {home && <div className="summaries">
          {summary(Wallet, t('Expenses', 'ఖర్చులు'), money(total), 'expenses', 'gold')}
          {summary(Sprout, t('Urea stock', 'యూరియా నిల్వ'), farm.stock + ' kg', 'memory', 'green', true)}
          {summary(CalendarDays, t('Tasks', 'పనులు'), pending.length, 'tasks', 'clay')}
        </div>}
        {(home || page === 'tasks' || page === 'expenses') && <div className="quick-add">
          {page !== 'expenses' && <Button variant="outline" onClick={() => setDialog({ intent: 'add_task' })}>
            <Plus size={18} />{t('Add task', 'పని జోడించండి')}
          </Button>}
          {page !== 'tasks' && <Button variant="outline" onClick={() => setDialog({ intent: 'add_expense' })}>
            <Plus size={18} />{t('Add expense', 'ఖర్చు జోడించండి')}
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
            {taskList.map((task, i) => <label className="row cursor-pointer" key={i}>
              <input type="checkbox" checked={!!task.done} onChange={e => saveSchedule({
                tasks: farm.tasks.map(item => item === task ? { ...item, done: e.target.checked } : item),
              })} />
              <div><strong dir="auto" className={task.done ? 'line-through' : ''}>{task.title[lang]}</strong>
                <p><Clock3 size={15} />{dateLabel(task.date, lang)}{task.time && ' · ' + task.time}</p>
              </div>
            </label>)}
            {!taskList.length && <p className="mt-4">{t('All tasks complete.', 'అన్ని పనులు పూర్తయ్యాయి.')}</p>}
          </section>}
        </div>
        {page === 'workers' && <section>
          <h2>{t('Labour coordination', 'కూలీల ఏర్పాటు')}</h2>
          {farm.workers.map(worker => <div className="row" key={worker.name[0]}>
            <span className="symbol gold"><Users /></span>
            <div className="grow"><strong>{worker.name[lang]}</strong>
              <p>{worker.work[lang]} · {worker.count} {t('workers', 'మంది కూలీలు')}</p>
            </div>
            <Button variant="outline" disabled={worker.sent} onClick={() => setDialog(worker)}>
              {worker.sent ? t('Simulated', 'Simulated') : t('Invite', 'ఆహ్వానం')}
            </Button>
          </div>)}
        </section>}
        {loaded.temporary && <p className="mt-5 text-sm" role="status">
          {t('Sample farm. Records may reset between requests.', 'నమూనా పొలం. రికార్డులు మళ్లీ మొదటికి రావచ్చు.')}
        </p>}
      </div>
    </main>
    <footer><div className="wrap"><strong>agrivo</strong>{headerLinks}</div></footer>
    {dialog === 'crop' && <Sheet title={t('Choose crop', 'పంట ఎంచుకోండి')} close={close}>
      {crops.map((item, i) => <button className="row w-full" key={item[0]} onClick={() => { selectCrop(i); close() }}>
        <Leaf size={20} />{item[lang]}{crop === i && <Check className="ml-auto" />}
      </button>)}
    </Sheet>}
    {dialog === 'menu' && <Sheet title={t('Menu', 'మెనూ')} close={close}>
      <div className="menu-links">{headerLinks}</div>
    </Sheet>}
    {dialog === 'how' && <Sheet title={title} close={close}>
      <ol className="list-decimal space-y-3 pl-5">
        <li>{t('Choose your crop. Tap the microphone or type a question.', 'పంటను ఎంచుకుని మైక్ నొక్కండి లేదా ప్రశ్న టైప్ చేయండి.')}</li>
        <li>{t('Try “I used 5 kg of urea today.” Check the quantity, cost and remaining stock.', '“ఈ రోజు 5 కిలోల యూరియా వేశాను” అని చెప్పండి. పరిమాణం, ఖర్చు, మిగిలిన నిల్వను చూడండి.')}</li>
        <li>{t('Confirm to update your farm history, expenses and stock together.', 'నిర్ధారిస్తే పొలం చరిత్ర, ఖర్చులు, నిల్వ ఒకేసారి మారతాయి.')}</li>
      </ol>
    </Sheet>}
    {dialog === 'setup' && <Sheet title={setupLabel} close={close}>
      <form onSubmit={event => {
        event.preventDefault()
        const fields = new FormData(event.currentTarget)
        selectLanguage(Number(fields.get('language')))
        selectCrop(Number(fields.get('crop')))
        close()
        navigate('home')
        setVoice(true)
      }}>
        <label>{t('Language', 'భాష')}<select name="language" defaultValue={lang}>
          <option value="0">English</option><option value="1">తెలుగు</option>
        </select></label>
        <label>{t('Crop', 'పంట')}<select name="crop" defaultValue={crop}>
          {crops.map(([en, te], i) => <option key={en} value={i}>{t(en, te)}</option>)}
        </select></label>
        <Button>{t('Continue', 'సహాయకుడిని తెరవండి')}</Button>
      </form>
    </Sheet>}
    {dialog?.intent && <EntryForm draft={dialog} lang={lang} close={close} save={saveEntry} />}
    {dialog?.name && <Sheet title="Simulated" close={close}>
      <p>{dialog.name[lang]} · {dialog.work[lang]} · {dialog.count} {t('workers', 'మంది కూలీలు')}</p>
      <p className="my-4">{t('This is a simulation. No message will be sent.', 'ఇది నమూనా మాత్రమే. సందేశం పంపబడదు.')}</p>
      <div className="review-actions"><Button onClick={() => {
        update({ workers: farm.workers.map(worker => worker === dialog ? { ...worker, sent: true } : worker) })
        close()
      }}><Check size={20} />{t('Confirm', 'నిర్ధారించండి')}</Button>
      <Button variant="outline" onClick={close}><X size={20} />{t('Cancel', 'రద్దు')}</Button></div>
    </Sheet>}
  </div>
}

createRoot(document.getElementById('root')).render(<App />)
