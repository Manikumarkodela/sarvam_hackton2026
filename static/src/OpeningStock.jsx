import { useState } from 'react'
import { Button, Sheet } from './ui'
import { money } from './data'

export const categories = {
  fertilizer: ['Fertilizer', 'ఎరువులు'],
  pesticide: ['Pesticide', 'పురుగుమందులు'],
  herbicide: ['Herbicide', 'కలుపుమందులు'],
  fungicide: ['Fungicide', 'శిలీంద్రనాశకాలు'],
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
  const quantity = t('Quantity', 'పరిమాణం') + ' (' + unit + ')'
  const price = t('Price per unit', 'యూనిట్ ధర') + ' (₹/' + unit + ')'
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
