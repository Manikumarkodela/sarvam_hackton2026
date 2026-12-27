export const crops = [
  ['Chilli', 'మిరప'],
  ['Rice', 'వరి'],
  ['Cotton', 'పత్తి'],
  ['Maize', 'మొక్కజొన్న'],
]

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
  return { tasks: [], expenses: [] }
}

export function taskOrder(a, b) {
  return a.date.localeCompare(b.date) || (a.time || '24:00').localeCompare(b.time || '24:00')
}
