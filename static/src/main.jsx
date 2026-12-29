import { languages, translate } from './languages'
import { useEffect, useRef, useState } from 'react'
import { deleteFarm, ledgerUrl, viewOf } from './ledger'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight, ArrowUp, BookOpen, CalendarDays, Check, ChevronDown, Clock3, Mic, PlayCircle,
  Leaf, Menu, Plus, Sprout, Wallet, House, Settings, Package, ChevronRight, CheckCircle2, Users,
} from 'lucide-react'
import { Button, Sheet } from './ui'
import { Assistant } from './Assistant'
import { crops, dateLabel, money, loadSchedule, taskOrder, taskDate } from './data'
import { Invitation, replies } from './Invitation'
import { EntryForm } from './EntryForm'
import { Landing } from './Landing'
import { OpeningStock, categories, StockUpdate } from './OpeningStock'
import './style.css'
import './header.css'

const pages = [
  ['home', House, 'My farm', 'నా పొలం'],
  ['memory', BookOpen, 'History', 'చరిత్ర'],
  ['expenses', Wallet, 'Expenses', 'ఖర్చులు'],
  ['tasks', CalendarDays, 'Tasks', 'పనులు'],
]

function readProfile(index) {
  return JSON.parse(localStorage.getItem('agrivo.profile:' + crops[index][0]) || '{}')
}

function hasProfile(profile) {
  return !!(profile.name && profile.phone && profile.farm && profile.area && profile.areaUnit)
}

function LanguageMenu({ lang, select }) {
  const menu = useRef(null)
  useEffect(() => {
    const dismiss = event => {
      if (!menu.current.contains(event.target)) menu.current.open = false
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [])
  return <details ref={menu} className="language-menu"
    onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
    }}
    onKeyDown={event => {
      if (event.key === 'Escape' && menu.current.open) {
        event.stopPropagation()
        menu.current.open = false
        menu.current.querySelector('summary').focus()
      }
    }}>
    <summary>{translate(lang, 'Language', 'భాష')}<ChevronDown size={16} aria-hidden="true" /></summary>
    <div className="language-options">
      {languages.map(({ name, code }, index) => <button key={name} lang={code}
        aria-pressed={lang === index} onClick={() => {
          menu.current.open = false
          menu.current.querySelector('summary').focus()
          select(index)
        }}>
        {name}{lang === index && <Check size={18} aria-hidden="true" />}
      </button>)}
    </div>
  </details>
}

function App() {
  const [lang, setLang] = useState(() => Math.max(0, languages.findIndex(item => item.code === localStorage.getItem('agrivo.language'))))
  useEffect(() => {
    document.documentElement.lang = languages[lang].code
    document.title = 'agrivo | ' + translate(lang, 'Farm assistant', 'పొలం సహాయకుడు')
  }, [lang])
  const [crop, setCrop] = useState(() => Math.max(0, crops.findIndex(([name]) => name === localStorage.getItem('agrivo.crop'))))
  const profile = readProfile(crop)
  const configured = hasProfile(profile)
  const [page, setPage] = useState(() => {
    if (location.hash === '#landing' || !configured) return 'landing'
    return pages.find(([id]) => location.hash === '#' + id)?.[0] || 'home'
  })
  const [dialog, setDialog] = useState('')
  const [changing, setChanging] = useState(false)
  const [changeError, setChangeError] = useState(false)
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
  const t = (en, te) => translate(lang, en, te)
  const home = page === 'home'
  const total = Math.round((farm.total + extraSpend) * 100) / 100
  const pending = farm.tasks.filter(task => !task.done)
  const records = filter ? farm.records?.filter(entry => entry.type === 'fertilizer') : farm.records
  const saveLedger = data => setLoaded({ ...loaded, data: viewOf(data) })
  const close = () => {
    if (changing) return
    setChangeError(false)
    setDialog('')
  }
  async function changeLedger(path, body) {
    setChanging(true)
    setChangeError(false)
    try {
      const response = await fetch(url + path, body ? {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      } : { method: 'POST' })
      if (!response.ok) throw new Error()
      saveLedger(await response.json())
      close()
    } catch {
      setChangeError(true)
    } finally {
      setChanging(false)
    }
  }
  function reviewDeletion() {
    const matching = crops.filter((_, index) => readProfile(index).farm?.trim() === profile.farm.trim())
    setDialog({ deleteCrops: matching })
  }
  async function confirmDeletion() {
    if (changing) return
    setChanging(true)
    setChangeError(false)
    try {
      await deleteFarm(dialog.deleteCrops.map(([name]) => name))
      setLoaded(null)
      setSchedules({})
      setSaved(false)
      setDialog('')
      setChanging(false)
      navigate('landing')
    } catch {
      setChangeError(true)
      setChanging(false)
    }
  }
  const latest = loaded?.data?.records.reduce((last, row) => !last || row.id > last.id ? row : last, null)
  const changeWarning = changeError && <p role="alert">{t('Could not update. Reload the farm and try again.', 'మార్పు చేయలేకపోయాం. మళ్లీ ప్రయత్నించండి.')}</p>
  function selectLanguage(value) {
    setLang(value)
    localStorage.setItem('agrivo.language', languages[value].code)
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
      normalize(t(...task.title)) === normalize(entry.title) && (!task.time || task.time === entry.time))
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
    close()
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
      <span>{label}</span><strong>{value}</strong>
      <ChevronRight className="text-muted" size={18} />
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
  const navigation = <>
    {headerLinks}
    <button onClick={() => setDialog('video')}>{t('Video', 'వీడియో')}</button>
    <LanguageMenu lang={lang} select={value => {
      selectLanguage(value)
      close()
    }} />
  </>
  const setupLabel = t('Setup now', 'ఇప్పుడే ప్రారంభించండి')
  function openFarm() {
    if (configured) return navigate('home')
    setDialog('setup')
  }

  const cropButton = <Button variant="outline" onClick={() => setDialog('crop')}>
    <Leaf size={19} aria-hidden="true" />{t(...crops[crop])}<ChevronDown size={16} aria-hidden="true" />
  </Button>
  return <div id="top" lang={languages[lang].code}>
    <header className="floating-header">
        <a href="#landing" className="brand" onClick={() => navigate('landing')}>
          <img src="/agrivo.png" width="44" height="44" alt="" />agrivo
        </a>
        <nav className="header-links" aria-label={t('About agrivo', 'agrivo గురించి')}>{navigation}</nav>
        <Button className="setup-button" onClick={openFarm}>{configured ? t('My farm', 'నా పొలం') : setupLabel}</Button>
        <button className="header-menu" aria-label={t('Menu', 'మెనూ')} aria-expanded={dialog === 'menu'}
          onClick={() => setDialog('menu')}><Menu size={22} /></button>
    </header>
    <main>
      {saved && !dialog && <p role="status" className="saved-notice"><CheckCircle2 size={22} />{t('Saved', 'భద్రపరిచాం')}</p>}
      {storageError && <p role="alert">{t('Could not save to this browser.', 'ఈ బ్రౌజర్‌లో భద్రపరచలేకపోయాం.')}</p>}
      {!url ? <Landing configured={configured} t={t} setup={openFarm} /> : <>
      <div className="wrap farm-heading">
        <h1 aria-label={home ? t('My farm', 'నా పొలం') : undefined}>{home ? <><bdi>{profile.farm}</bdi>
          <small>{profile.area} {profile.areaUnit}</small></> : t(...(pages.find(item => item[0] === page)?.slice(2) ?? []))}</h1>
        {cropButton}
        <Button variant="ghost" className="farm-settings" aria-label={t('Settings', 'సెట్టింగులు')}
          onClick={() => setDialog('setup')}><Settings size={21} /></Button>
      </div>
      {home && <Assistant key={lang} {...{ lang, farm, total, url, extraSpend }} save={saveLedger} crop={t(...crops[crop])} area={profile.area + " " + profile.areaUnit}
        open={voice} setOpen={setVoice} reviewEntry={draft => { setVoice(false); setDialog(draft) }} />}
      <div className="wrap content">
        {home && <h2 className="mb-2">{t('Season overview', 'సీజన్ వివరాలు')}</h2>}
        {home && <div className="summaries">
          {summary(Wallet, t('Expenses', 'ఖర్చులు'), money(total), 'expenses', 'gold')}
          <button className="summary" onClick={() => setDialog('inventory')}>
            <span className="symbol green"><Package /></span>
            <span>{t('Farm stock', 'పొలం నిల్వ')}</span>
            <strong>{farm.inventory.length} {farm.inventory.length === 1 ? t('product', 'ఉత్పత్తి') : t('products', 'ఉత్పత్తులు')}</strong>
            <ChevronRight className="text-muted" size={18} />
          </button>
          {summary(CalendarDays, t('Tasks', 'పనులు'), pending.length + ' ' + t('pending', 'పెండింగ్'), 'tasks', 'clay')}
        </div>}
        {home && farm.inventory.filter(row => row.threshold && row.quantity < row.threshold).map(row =>
          <p key={row.item} role="status" className="my-3 font-semibold text-amber-900">
            {row.item[0].toUpperCase() + row.item.slice(1)} {t('running low', 'నిల్వ తగ్గుతోంది')} · {row.quantity} {row.unit}
          </p>)}
        {home && <Button variant="ghost" className="stock-action" onClick={() => setDialog('stock')}>
          <Plus size={18} />{t('Add starting stock', 'ప్రారంభ నిల్వ జోడించండి')}
        </Button>}
        {(home || page === 'tasks' || page === 'expenses') && <div className="quick-add">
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
            {farm.undo && latest && <Button variant="outline" onClick={() => setDialog('undo')}>
              {t('Undo last entry', 'చివరి నమోదును రద్దు చేయండి')}
            </Button>}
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
              <div className="grow"><strong dir="auto">{t(...entry.title)}</strong>
                <p>{entry.date}{t(...entry.detail) && ' · ' + t(...entry.detail)}</p>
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
              <div><strong dir="auto" className={task.done ? 'line-through' : ''}>{t(...task.title)}</strong>
                <p><Clock3 size={15} />{dateLabel(task.date, lang)}{task.time && ' · ' + task.time}</p>
              </div>
              </label>
              {task.invitations?.map(invitation => <div className="mb-3" key={invitation.worker}>
                <p className="font-semibold">Simulated · {invitation.worker}</p>
                <details className="my-2">
                  <summary className="cursor-pointer py-2">{t('View invitation', 'ఆహ్వానం చూడండి')}</summary>
                  <p lang={languages[invitation.language]?.code ?? 'en'}>{invitation.message}</p>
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
        {home && configured && <div className="mt-7 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
          <strong dir="auto">{profile.farm}</strong>
          <Button variant="outline" className="border-[#dfb9b1] px-5 text-[#9c2517] hover:bg-red-50"
            onClick={reviewDeletion}>{t('Delete farm', 'పొలం తొలగించండి')}</Button>
        </div>}
        {loaded.temporary && <p className="mt-5 text-sm" role="status">
          {t('Farm records may reset between requests.', 'రికార్డులు మళ్లీ మొదటికి రావచ్చు.')}
        </p>}
      </div>
      </>}
    </main>

    {url && <nav className="farm-nav" aria-label={t('Farm pages', 'పొలం పేజీలు')}>
      {pages.map(([id, Icon, en, te]) => <button key={id} aria-current={page === id ? 'page' : undefined}
        onClick={() => navigate(id)}><Icon size={21} aria-hidden="true" />{t(en, te)}</button>)}
    </nav>}
    <footer className="bg-forest text-paper">
      <div className="wrap py-8 md:py-12">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-sm">
            <a href="#landing" className="inline-flex items-center gap-2 text-3xl font-semibold tracking-tight"
              onClick={() => navigate('landing')}>
              <img src="/agrivo.png" width="36" height="36" alt="" className="rounded-full bg-paper" />agrivo
            </a>
            <p className="mt-2 text-leaf">{t(
              'Record fieldwork by voice and check your expenses, stock and upcoming tasks.',
              'పొలం పనులను మాటల్లో నమోదు చేయండి. ఖర్చులు, నిల్వ, రాబోయే పనులు తెలుసుకోండి.'
            )}</p>
          </div>
          <nav aria-label={t('Footer links', 'దిగువ లింకులు')} className="flex flex-wrap items-center gap-x-6 font-semibold">
            {headerLinks}
          </nav>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-x-4 border-t border-paper/25 pt-4">
          <button onClick={() => setDialog('video')} className="inline-flex items-center gap-2 font-semibold">
            <PlayCircle size={20} aria-hidden="true" />{t('Watch demo video', 'డెమో వీడియో చూడండి')}
          </button>
          <a href="#top" className="inline-flex items-center gap-2 font-semibold text-lime">
            {t('Back to top', 'పైకి వెళ్లండి')}<ArrowUp size={18} aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>

    {dialog?.deleteCrops && <Sheet title={t('Delete ' + profile.farm + '?', profile.farm + ' తొలగించాలా?')} close={close}>
      <p className="text-[1.05rem]">{t(
        'This will permanently delete the farm details, history, expenses, stock and tasks for every crop and season on this farm.',
        'ఈ పొలంలోని అన్ని పంటలు, సీజన్ల వివరాలు, చరిత్ర, ఖర్చులు, నిల్వ, పనులు శాశ్వతంగా తొలగిపోతాయి.'
      )}</p>
      <p className="mt-4 font-semibold">{dialog.deleteCrops.map(item => t(...item)).join(', ')}</p>
      <p className="mt-2 font-semibold">{t('This cannot be undone.', 'తొలగించిన వివరాలను తిరిగి పొందలేరు.')}</p>
      {changeError && <p role="alert" className="mt-3">{t('Could not confirm deletion. Try again.', 'తొలగింపు నిర్ధారించలేకపోయాం. మళ్లీ ప్రయత్నించండి.')}</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button variant="outline" className="flex-1" disabled={changing} onClick={close}>{t('Cancel', 'రద్దు')}</Button>
        <Button className="flex-1 bg-[#9c2517] hover:bg-red-900" disabled={changing} onClick={confirmDeletion}>
          {changing ? t('Deleting…', 'తొలగిస్తున్నాం…') : t('Delete farm', 'పొలం తొలగించండి')}
        </Button>
      </div>
    </Sheet>}
    {dialog === 'crop' && <Sheet title={t('Choose crop', 'పంట ఎంచుకోండి')} close={close}>
      {crops.map((item, i) => <button className="row w-full" key={item[0]} onClick={() => {
        selectCrop(i)
        close()
        if (!hasProfile(readProfile(i))) {
          navigate('landing')
          setDialog('setup')
        }
      }}>
        <Leaf size={20} />{t(...item)}{crop === i && <Check className="ml-auto" />}
      </button>)}
    </Sheet>}
    {dialog === 'menu' && <Sheet title={t('Menu', 'మెనూ')} close={close}>
      <div className="menu-links">{navigation}</div>
    </Sheet>}
    {dialog === 'video' && <Sheet className="demo-sheet" title={t('agrivo demo', 'agrivo డెమో')} close={close}>
      <video controls playsInline preload="metadata" poster="/agrivo-poster.jpg"
        aria-label={t('agrivo demo', 'agrivo డెమో')} className="w-full" width="1280" height="800">
        <source src="/agrivo-demo.mp4" type="video/mp4" />
        <source src="/agrivo-demo.webm" type="video/webm" />
        <track kind="captions" src="/agrivo-demo.vtt" srcLang="en" label="English" default />
      </video>
      <a className="link mt-2" href="/agrivo-demo.mp4" download>{t('Download video (MP4)', 'వీడియో డౌన్‌లోడ్ (MP4)')}</a>
    </Sheet>}
    {dialog === 'undo' && latest && <Sheet title={t('Undo last entry', 'చివరి నమోదును రద్దు చేయండి')} close={close}>
      <p>{t(...latest.title)} · {latest.date} · {t(...latest.detail)} · {money(latest.cost)}</p>
      <p className="my-3">{t('Remove this entry and its expense?', 'ఈ నమోదు, ఖర్చు తొలగించాలా?')}</p>
      {latest.type === 'fertilizer' && <p>{t('Return to stock', 'నిల్వకు తిరిగి చేర్చండి')} · {latest.quantity} {latest.unit}</p>}
      {changeWarning}
      <div className="review-actions">
        <Button disabled={changing} onClick={() => changeLedger('/proposals/' + farm.undo + '/undo')}>{t('Confirm undo', 'రద్దు నిర్ధారించండి')}</Button>
        <Button disabled={changing} variant="outline" onClick={close}>{t('Cancel', 'రద్దు')}</Button>
      </div>
    </Sheet>}
    {dialog === 'inventory' && <Sheet title={t('Farm stock', 'పొలం నిల్వ')} close={close}>
      {!farm.inventory.length && <p>{t('Add a product to track its quantity and unit price.', 'నిల్వ, ధర తెలుసుకోవడానికి ఉత్పత్తిని జోడించండి.')}</p>}
      {Object.entries(categories).map(([id, label]) => {
        const products = farm.inventory.filter(row => row.category === id)
        if (!products.length) return null
        return <section key={id} className="mb-5">
          <h2 className="mb-2 font-semibold text-muted">{t(...label)}</h2>
          {products.map(row => <div className="row stock-product" key={row.item}>
            <strong className="capitalize">{row.item}</strong>
            <dl className="grid grid-cols-2 gap-3 tabular-nums">
              <div><dt>{t('Remaining', 'మిగిలిన నిల్వ')}</dt><dd>{row.quantity} {row.unit}</dd></div>
              <div><dt>{t('Unit price', 'యూనిట్ ధర')}</dt><dd>{money(row.price)}/{row.unit}</dd></div>
            </dl>
            {row.threshold && row.quantity < row.threshold && <strong role="status">{t('Low stock', 'తక్కువ నిల్వ')}</strong>}
            <div className="flex flex-wrap gap-2">
              <Button className="grow" onClick={() => setDialog({ update: row })}>{t('Update stock', 'నిల్వ మార్చండి')}</Button>
              <Button className="grow" variant="outline" onClick={() => setDialog({ limit: row })}>
                {t('Low stock alert', 'తక్కువ నిల్వ హెచ్చరిక')}{row.threshold ? ' · ' + row.threshold + ' ' + row.unit : ''}
              </Button>
            </div>
          </div>)}
        </section>
      })}
      <Button className="mt-4 w-full" variant="outline" onClick={() => setDialog('stock')}><Plus size={18}/>{t('Add starting stock', 'ప్రారంభ నిల్వ జోడించండి')}</Button>
    </Sheet>}
    {dialog?.update && <StockUpdate row={dialog.update} t={t} url={url} save={saveLedger} close={close} />}
    {dialog?.limit && <Sheet title={t('Low stock alert', 'తక్కువ నిల్వ హెచ్చరిక')} close={close}>
      <form onSubmit={event => {
        event.preventDefault()
        const value = event.currentTarget.elements.threshold.value
        changeLedger('/stock-limit', { item: dialog.limit.item, threshold: value ? Number(value) : null })
      }}>
        <label>{dialog.limit.item} · {t('Alert below', 'ఇంతకంటే తక్కువైతే హెచ్చరిక')} ({dialog.limit.unit})
          <input name="threshold" type="number" min="1" max="100000" defaultValue={dialog.limit.threshold ?? ''} />
        </label>
        <p>{t('Leave blank to turn off the alert.', 'హెచ్చరిక ఆపడానికి ఖాళీగా ఉంచండి.')}</p>
        {changeWarning}
        <div className="review-actions">
          <Button disabled={changing}>{t('Save alert', 'హెచ్చరిక సేవ్ చేయండి')}</Button>
          <Button type="button" variant="outline" disabled={changing} onClick={close}>{t('Cancel', 'రద్దు')}</Button>
        </div>
      </form>
    </Sheet>}
    {dialog === 'setup' && <Sheet title={configured ? t('Farm settings', 'పొలం సెట్టింగులు') : setupLabel} close={close}>
      <form className="farm-setup" onSubmit={event => {
        event.preventDefault()
        const fields = new FormData(event.currentTarget)
        const selected = Number(fields.get('crop'))
        localStorage.setItem('agrivo.profile:' + crops[selected][0], JSON.stringify(Object.fromEntries(fields)))
        selectCrop(selected)
        navigate('home')
      }}>
        <label>{t('Language', 'భాష')}<select name="language" required value={lang} onChange={event => selectLanguage(Number(event.target.value))}>
          {languages.map(({ code, name }, i) => <option key={code} value={i}>{name}</option>)}
        </select></label>
        <label>{t('Farmer name', 'రైతు పేరు')}<input name="name" autoComplete="name" required pattern=".*\S.*" maxLength="80" defaultValue={profile.name} /></label>
        <label>{t('Phone number', 'ఫోన్ నంబర్')}<input name="phone" type="tel" autoComplete="tel" required pattern="(\+91[ ]?)?[6-9][0-9]{9}" placeholder="9876543210" defaultValue={profile.phone} /></label>
        <label>{t('Email (optional)', 'ఈమెయిల్ (ఐచ్ఛికం)')}<input name="email" type="email" autoComplete="email" defaultValue={profile.email} /></label>
        <h3 className="mb-3 font-bold">{t('Farm details', 'పొలం వివరాలు')}</h3>
        <label>{t('Crop', 'పంట')}<select name="crop" required defaultValue={localStorage.getItem('agrivo.crop') ? crop : ''}>
          <option value="" disabled>{t("Choose a crop", "పంట ఎంచుకోండి")}</option>
          {crops.map(([en, te], i) => <option key={en} value={i}>{t(en, te)}</option>)}
        </select></label>
        <label>{t('Farm or field name', 'పొలం పేరు')}<input name="farm" required pattern=".*\S.*" maxLength="80" defaultValue={profile.farm} /></label>
        <label>{t('Village or town', 'గ్రామం లేదా పట్టణం')}<input name="village" maxLength="80" defaultValue={profile.village} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label>{t('Land area', 'భూమి విస్తీర్ణం')}<input name="area" type="number" min="0.01" step="any" required defaultValue={profile.area} /></label>
          <label>{t('Area unit', 'విస్తీర్ణం యూనిట్')}<select name="areaUnit" required defaultValue={profile.areaUnit || ''}>
            <option disabled value="">{t('Choose unit', 'యూనిట్ ఎంచుకోండి')}</option>
            <option value="acres">{t('Acres', 'ఎకరాలు')}</option>
            <option value="hectares">{t('Hectares', 'హెక్టార్లు')}</option>
            <option value="guntas">{t('Guntas', 'గుంటలు')}</option>
          </select></label>
        </div>
        <label>{t('Sowing date (optional)', 'విత్తిన తేదీ (ఐచ్ఛికం)')}<input type="date" name="sown" defaultValue={profile.sown} /></label>
        <p>{t('Farm details are saved on this browser.', 'పొలం వివరాలు ఈ బ్రౌజర్‌లో భద్రపరుస్తాం.')}</p>
        <Button className="mt-4 w-full">{configured ? t('Save changes', 'మార్పులు భద్రపరచండి') : t('Continue', 'కొనసాగించండి')}</Button>
      </form>
    </Sheet>}
    {dialog?.intent === 'invite_worker'
      ? <Invitation draft={dialog} crop={crops[crop]} lang={lang} close={close} save={saveInvitation} />
      : dialog?.intent && <EntryForm draft={dialog} lang={lang} close={close} save={saveEntry} url={url} saveLedger={saveLedger} />}
    {dialog === 'stock' && <OpeningStock t={t} url={url} close={close} save={saveLedger} />}
  </div>
}

createRoot(document.getElementById('root')).render(<App />)
