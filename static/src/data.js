export const crops = [
  ['Chilli', 'మిరప'],
  ['Rice', 'వరి'],
  ['Cotton', 'పత్తి'],
  ['Maize', 'మొక్కజొన్న'],
]

export const sample = {
  tasks: [
    { title: ['Water the field', 'పొలానికి నీళ్లు పెట్టాలి'], date: 0, time: '16:30' },
    { title: ['Arrange workers for harvest', 'కోతకు కూలీలను ఏర్పాటు చేయాలి'], date: 1, time: '07:00' },
    { title: ['Check drip lines', 'డ్రిప్ పైపులు చూడాలి'], date: 2, time: '09:00' },
  ],
  workers: [
    { name: ['Ramesh', 'రమేష్'], work: ['Harvest', 'కోత'], count: 4 },
    { name: ['Lakshmi', 'లక్ష్మి'], work: ['Weeding', 'కలుపు తీయడం'], count: 6 },
  ],
}

export const money = value => '₹' + value.toLocaleString('en-IN')

export function taskDate(offset = 0) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date())
  const date = new Date(today)
  date.setUTCDate(date.getUTCDate() + offset)
  return date.toISOString().slice(0, 10)
}

export function dateLabel(date, lang) {
  if (date === taskDate()) return ['Today', 'ఈ రోజు'][lang]
  if (date === taskDate(1)) return ['Tomorrow', 'రేపు'][lang]
  if (date === taskDate(-1)) return ['Yesterday', 'నిన్న'][lang]
  return new Date(date).toLocaleDateString(lang ? 'te-IN' : 'en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric',
  })
}

export function loadSchedule(key) {
  const saved = localStorage.getItem(key)
  if (saved) return JSON.parse(saved)
  return { tasks: sample.tasks.map(task => ({ ...task, date: taskDate(task.date) })), expenses: [] }
}

export function taskOrder(a, b) {
  return a.date.localeCompare(b.date) || (a.time || '24:00').localeCompare(b.time || '24:00')
}
