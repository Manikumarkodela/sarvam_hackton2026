export const crops = [
  ['Chilli', 'మిరప'],
  ['Rice', 'వరి'],
  ['Cotton', 'పత్తి'],
  ['Maize', 'మొక్కజొన్న'],
]

export const sample = {
  stock: 40,
  records: [
    { type: 'fertilizer', title: ['Urea applied', 'యూరియా వేశారు'], detail: ['10 kg', '10 కిలోలు'], cost: 280, day: 0 },
    { type: 'labor', title: ['Weeding', 'కలుపు తీశారు'], detail: ['6 workers', '6 మంది కూలీలు'], cost: 2400, day: 1 },
    { type: 'fertilizer', title: ['DAP applied', 'డీఏపీ వేశారు'], detail: ['25 kg', '25 కిలోలు'], cost: 1250, day: 3 },
    { type: 'labor', title: ['Field preparation', 'పొలం సిద్ధం చేశారు'], detail: ['4 workers', '4 మంది కూలీలు'], cost: 1600, day: 5 },
  ],
  tasks: [
    { title: ['Water the field', 'పొలానికి నీళ్లు పెట్టాలి'], date: 0, time: '4:30 PM' },
    { title: ['Arrange workers for harvest', 'కోతకు కూలీలను ఏర్పాటు చేయాలి'], date: 1, time: '7:00 AM' },
    { title: ['Check drip lines', 'డ్రిప్ పైపులు చూడాలి'], date: 2, time: '9:00 AM' },
  ],
  workers: [
    { name: ['Ramesh', 'రమేష్'], work: ['Harvest', 'కోత'], count: 4 },
    { name: ['Lakshmi', 'లక్ష్మి'], work: ['Weeding', 'కలుపు తీయడం'], count: 6 },
  ],
}

export const money = value => '₹' + value.toLocaleString('en-IN')

export function dateLabel(days, lang) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  if (!days) return ['Today', 'ఈ రోజు'][lang]
  if (days === 1) return ['Tomorrow', 'రేపు'][lang]
  if (days === -1) return ['Yesterday', 'నిన్న'][lang]
  return date.toLocaleDateString(lang ? 'te-IN' : 'en-IN', { day: 'numeric', month: 'short' })
}
