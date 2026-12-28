const key = 'kisanmitra.sampleFarm'
let farmId = localStorage.getItem(key)
if (!farmId) {
  farmId = crypto.randomUUID()
  localStorage.setItem(key, farmId)
}

export function ledgerUrl(crop) {
  return '/api/farms/' + encodeURIComponent(farmId) + '/' + crop.toLowerCase() + '/rabi-2026'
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
