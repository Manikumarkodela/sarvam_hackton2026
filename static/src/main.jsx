import { useEffect, useState } from 'react'
import { ledgerUrl, viewOf } from './ledger'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight, BookOpen, CalendarDays, Check, ChevronDown, CircleHelp, Clock3, Mic,
  Home, Languages, Leaf, ListChecks, Plus, Sprout, Users, Wallet,
} from 'lucide-react'
import { Button, Sheet } from './ui'
import { Assistant } from './Assistant'
import { crops, dateLabel, money, sample, loadSchedule, taskOrder } from './data'
import { EntryForm } from './EntryForm'
import './style.css'

const pages = [
  ['home', Home, 'Home', 'హోమ్'],
  ['memory', BookOpen, 'Farm memory', 'పొలం చరిత్ర'],
  ['expenses', Wallet, 'Expenses', 'ఖర్చులు'],
  ['tasks', ListChecks, 'Tasks', 'పనులు'],
  ['workers', Users, 'Workers', 'కూలీలు'],
]

function App() {
  const [lang, setLang] = useState(0)
  const [page, setPage] = useState(pages.find(([id]) => location.hash === '#' + id)?.[0] || 'home')
  const [crop, setCrop] = useState(0)
  const [farms, setFarms] = useState({})
  const [dialog, setDialog] = useState('')
  const [filter, setFilter] = useState(false)
  const [voice, setVoice] = useState(false)
  const url = ledgerUrl(crops[crop][0])
  const scheduleKey = 'kisanmitra.entries:' + url
  const [schedules, setSchedules] = useState({})
  const schedule = schedules[url] || loadSchedule(scheduleKey)
  const [storageError, setStorageError] = useState(false)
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
  function saveSchedule(change) {
    const updated = { ...schedule, ...change }
    try {
      localStorage.setItem(scheduleKey, JSON.stringify(updated))
      setSchedules({ ...schedules, [url]: updated })
      setStorageError(false)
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
  return <div lang={lang ? 'te' : 'en'}>
    <header>
      <div className="wrap flex items-center justify-between gap-2">
        <a href="#home" className="brand" onClick={() => navigate('home')}>
          <img src="/agrivo.png" width="44" height="44" alt="" />agrivo
        </a>
        <nav aria-label={t('Main', 'ప్రధాన పేజీలు')}>
          {pages.map(([id, Icon, en, te]) => <button key={id} aria-current={page === id ? 'page' : undefined}
            onClick={() => navigate(id)}><Icon size={20} />{t(en, te)}</button>)}
        </nav>
        <div className="flex items-center gap-2">
          <Button variant="outline" className="language" onClick={() => setLang(1 - lang)}>
            <Languages size={18} />{t('తెలుగు', 'English')}
          </Button>
          <button className="grid size-11 place-items-center rounded-full hover:bg-leaf" aria-label={t('Help', 'సహాయం')} onClick={() => setDialog('help')}>
            <CircleHelp size={23} />
          </button>
        </div>
      </div>
    </header>
    <main>
      {loaded.temporary && <p className="wrap py-2 text-sm" role="status">
        {t('Sample farm only. Records may reset between requests.', 'నమూనా పొలం మాత్రమే. రికార్డులు మళ్లీ మొదటికి రావచ్చు.')}
      </p>}
      {storageError && <p role="alert">{t('Could not save to this browser.', 'ఈ బ్రౌజర్‌లో భద్రపరచలేకపోయాం.')}</p>}
      {home && <Assistant {...{ lang, farm, total, url, extraSpend }} save={data => setLoaded({ ...loaded, data: viewOf(data) })}
        open={voice} setOpen={setVoice} reviewEntry={draft => { setVoice(false); setDialog(draft) }} />}
      <div className="wrap content">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-3">
            <h2>{home ? t('My farm', 'నా పొలం') : pages.find(item => item[0] === page)?.[lang + 2]}</h2>
            <span className="text-sm text-muted">{t('Sample data', 'నమూనా వివరాలు')}</span>
          </div>
          <Button variant="outline" className="px-4" onClick={() => setDialog('crop')}>
            <Leaf size={18} />{crops[crop][lang]}<ChevronDown size={16} />
          </Button>
        </div>
        {home && <div className="summaries">
          {summary(Wallet, t('Season expenses', 'సీజన్ ఖర్చు'), money(total), 'expenses', 'gold')}
          {summary(Sprout, t('Urea stock', 'యూరియా నిల్వ'), farm.stock + ' kg', 'memory', 'green', true)}
          {summary(CalendarDays, t('Pending tasks', 'మిగిలిన పనులు'), pending.length, 'tasks', 'clay')}
        </div>}
        {(home || page === 'tasks' || page === 'expenses') && <div className="my-4 flex flex-wrap gap-2">
          {page !== 'expenses' && <Button onClick={() => setDialog({ intent: 'add_task' })}>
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
              <div className="grow"><strong>{entry.title[lang]}</strong>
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
              <div><strong className={task.done ? 'line-through' : ''}>{task.title[lang]}</strong>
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
      </div>
    </main>
    {dialog === 'crop' && <Sheet title={t('Choose crop', 'పంట ఎంచుకోండి')} close={close}>
      {crops.map((item, i) => <button className="row w-full" key={item[0]} onClick={() => { setCrop(i); close() }}>
        <Leaf size={20} />{item[lang]}{crop === i && <Check className="ml-auto" />}
      </button>)}
    </Sheet>}
    {dialog === 'help' && <Sheet title="agrivo" close={close}>
      <p>{t('Tap the microphone to ask about expenses, stock or tasks. Use the keyboard if your browser cannot hear you.',
        'ఖర్చులు, నిల్వ లేదా పనుల గురించి అడగడానికి మైక్ నొక్కండి. మైక్ పని చేయకపోతే టైప్ చేయండి.')}</p>
      <p className="mt-4">{t('Confirmed fertilizer entries are saved for this farm.', 'నమోదు చేసిన ఎరువుల వివరాలు ఈ పొలానికి భద్రపరుస్తాం.')}</p>
    </Sheet>}
    {dialog?.intent && <EntryForm draft={dialog} lang={lang} close={close} save={saveEntry} />}
    {dialog?.name && <Sheet title="Simulated" close={close}>
      <p>{dialog.name[lang]} · {dialog.work[lang]} · {dialog.count} {t('workers', 'మంది కూలీలు')}</p>
      <p className="my-4">{t('This is a simulation. No message will be sent.', 'ఇది నమూనా మాత్రమే. సందేశం పంపబడదు.')}</p>
      <Button onClick={() => {
        update({ workers: farm.workers.map(worker => worker === dialog ? { ...worker, sent: true } : worker) })
        close()
      }}>{t('Approve simulation', 'ఆమోదించండి')}</Button>
    </Sheet>}
  </div>
}

createRoot(document.getElementById('root')).render(<App />)
