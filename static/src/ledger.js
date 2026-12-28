const key = 'kisanmitra.sampleFarm'
let farmId = localStorage.getItem(key)
if (!farmId) {
  farmId = crypto.randomUUID()
  localStorage.setItem(key, farmId)
}

const farmUrl = '/api/farms/' + encodeURIComponent(farmId)

export function ledgerUrl(crop) {
  return farmUrl + '/' + crop.toLowerCase() + '/rabi-2026'
}

export async function deleteFarm(crops) {
  const response = await fetch(farmUrl + '/delete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ crops: crops.map(crop => crop.toLowerCase()), confirmed: true }),
  })
  if (response.status !== 204) throw new Error('Farm deletion failed')

  const keys = Object.keys(localStorage)
  for (const crop of crops) {
    const prefix = 'kisanmitra.entries:' + farmUrl + '/' + crop.toLowerCase() + '/'
    for (const key of keys) {
      if (key.startsWith(prefix)) localStorage.removeItem(key)
    }
    localStorage.removeItem('agrivo.profile:' + crop)
  }
  localStorage.removeItem('agrivo.crop')
}

const titles = {
  labor: ['Labour wages', 'కూలీల వేతనాలు'],
  urea: ['Urea applied', 'యూరియా వేశారు'],
  dap: ['DAP applied', 'డీఏపీ వేశారు'],
  weeding: ['Weeding', 'కలుపు తీశారు'],
  'field preparation': ['Field preparation', 'పొలం సిద్ధం చేశారు'],
}

export function viewOf(ledger) {
  return {
    inventory: ledger.inventory, total: ledger.expenses, undo: ledger.undo,
    records: ledger.history.map(row => ({
      ...row, title: titles[row.item] || [row.item, row.item],
      detail: [row.quantity + ' ' + row.unit, row.quantity + (row.unit === 'workers' ? ' మంది కూలీలు' : ' ' + row.unit)],
    })),
  }
}
