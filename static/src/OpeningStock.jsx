import { useState } from 'react'
import { Button, Sheet } from './ui'
import { money } from './data'

export const categories = {
  fertilizer: ['Fertilizer', 'ఎరువులు'],
  pesticide: ['Pesticide', 'పురుగుమందులు'],
  herbicide: ['Herbicide', 'కలుపుమందులు'],
  fungicide: ['Fungicide', 'శిలీంద్రనాశకాలు'],
}

export function StockUpdate({ row, t, url, close, save }) {
  const [added, setAdded] = useState('0')
  const [price, setPrice] = useState(String(row.price))
  const [review, setReview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const unit = row.unit
  const unchanged = Number(added) === 0 && Number(price) === row.price

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const response = await fetch(url + '/stock-update' + (review ? '' : '/preview'), {
        method: review ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          item: row.item, expected_quantity: row.quantity, expected_price: row.price,
          added: Number(added), price: Number(price),
        }),
      })
      if (response.status === 409) {
        setError(t('Stock changed. Reload your farm and review again.', 'నిల్వ మారింది. పేజీని మళ్లీ తెరిచి తనిఖీ చేయండి.'))
        return
      }
      if (!response.ok) throw new Error()
      const data = await response.json()
      if (review) {
        save(data)
        close()
      } else {
        setReview(data)
      }
    } catch {
      setError(t('Could not update stock. Try again.', 'నిల్వ మార్చలేకపోయాం. మళ్లీ ప్రయత్నించండి.'))
    } finally {
      setBusy(false)
    }
  }

  return <Sheet title={t('Update stock', 'నిల్వ మార్చండి')} close={() => !busy && close()}>
    <h2 className="mb-3 text-xl font-bold capitalize">{row.item}</h2>
    <form onSubmit={submit}>
      <dl className="review-details mb-4 tabular-nums">
        <div><dt>{t('Remaining', 'మిగిలిన నిల్వ')}</dt>
          <dd>{row.quantity} {unit}{review && ' → ' + review.quantity + ' ' + unit}</dd></div>
        <div><dt>{t('Unit price', 'యూనిట్ ధర')}</dt>
          <dd>{money(row.price)}/{unit}{review && ' → ' + money(review.price) + '/' + unit}</dd></div>
      </dl>
      {!review && <>
        <label>{t('Quantity to add', 'జోడించే పరిమాణం')} ({unit})
          <input type="number" required min="0" max={100000 - row.quantity} value={added} onChange={e => setAdded(e.target.value)} />
        </label>
        <label>{t('New price', 'కొత్త ధర')} (₹/{unit})
          <input type="number" required min="1" max="1000000" value={price} onChange={e => setPrice(e.target.value)} />
        </label>
        <p>{t('To change only the price, leave quantity at zero.', 'ధర మాత్రమే మార్చాలంటే పరిమాణం సున్నాగా ఉంచండి.')}</p>
      </>}
      {review && <p>{t('The new price applies to future use. Expenses are recorded when you use stock.', 'కొత్త ధర ఇకపై వాడే నిల్వకు వర్తిస్తుంది. వాడినప్పుడు ఖర్చు నమోదవుతుంది.')}</p>}
      {error && <p role="alert">{error}</p>}
      <div className="review-actions">
        <Button disabled={busy || unchanged}>{review ? t('Confirm', 'నిర్ధారించండి') : t('Review', 'తనిఖీ చేయండి')}</Button>
        {review && <Button type="button" variant="outline" disabled={busy} onClick={() => { setReview(null); setError('') }}>{t('Edit', 'సవరించండి')}</Button>}
        <Button type="button" variant="outline" disabled={busy} onClick={close}>{t('Cancel', 'రద్దు')}</Button>
      </div>
    </form>
  </Sheet>
}

export function OpeningStock({ t, url, close, save, fertilizer }) {
  const [entry, setEntry] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  async function confirm() {
    setBusy(true)
    try {
      const response = await fetch(url + '/opening-stock', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(entry),
      })
      if (!response.ok) throw new Error()
      save(await response.json())
      close()
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  const [unit, setUnit] = useState(fertilizer?.unit || '')
  const quantity = t('Quantity', 'పరిమాణం') + (unit ? ' (' + unit + ')' : '')
  const price = t('Price per unit', 'యూనిట్ ధర') + (unit ? ' (₹/' + unit + ')' : '')
  return <Sheet title={t('Starting stock', 'ప్రారంభ నిల్వ')} close={close}>
    {entry ? <dl className="review-details">
      <div><dt>{t(...categories[entry.category])}</dt><dd>{entry.item}</dd></div>
      <div><dt>{quantity}</dt><dd>{entry.quantity}</dd></div>
      <div><dt>{price}</dt><dd>{money(entry.price)}</dd></div>
    </dl> : <form id="opening-stock" onSubmit={event => {
      event.preventDefault()
      const fields = new FormData(event.currentTarget)
      setEntry({ item: fields.get('item').trim(), category: fertilizer ? 'fertilizer' : fields.get('category'), unit,
        quantity: Number(fields.get('quantity')), price: Number(fields.get('price')) })
    }}>
      <label>{t('Category', 'వర్గం')}<select required name="category" defaultValue={fertilizer ? 'fertilizer' : ''} disabled={!!fertilizer}>
        <option disabled value="">{t('Choose category', 'వర్గం ఎంచుకోండి')}</option>
        {Object.entries(categories).map(([id, label]) => <option key={id} value={id}>{t(...label)}</option>)}
      </select></label>
      <label>{t('Product name', 'ఉత్పత్తి పేరు')}<input name="item" required maxLength="80" pattern=".*\S.*" placeholder="DAP, Urea, …" defaultValue={fertilizer?.item} readOnly={!!fertilizer} /></label>
      <label>{t('Unit', 'యూనిట్')}<select required value={unit} onChange={e => setUnit(e.target.value)}>
        <option disabled value="">{t('Choose unit', 'యూనిట్ ఎంచుకోండి')}</option>
        {['kg', 'g', 'L', 'ml'].map(value => <option key={value}>{value}</option>)}
      </select></label>
      <label>{quantity}<input type="number" name="quantity" required min="1" max="100000" /></label>
      <label>{price}<input type="number" name="price" required min="1" max="1000000" /></label>
    </form>}
    {error && <p role="alert">{t('Could not save. Check for a duplicate product or reload your farm.', 'నిల్వను మళ్లీ తనిఖీ చేయండి.')}</p>}
    <div className="review-actions">
      {entry ? <Button disabled={busy} onClick={confirm}>{t('Confirm', 'నిర్ధారించండి')}</Button> :
        <Button type="submit" form="opening-stock">{t('Review', 'తనిఖీ చేయండి')}</Button>}
      <Button variant="outline" disabled={busy} onClick={close}>{t('Cancel', 'రద్దు')}</Button>
    </div>
  </Sheet>
}
