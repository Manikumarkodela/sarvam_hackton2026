import { useState } from 'react'
import { Button, Sheet } from './ui'
import { money } from './data'

export function OpeningStock({ t, url, close, save }) {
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
  const quantity = t('Urea stock (kg)', 'యూరియా నిల్వ (కిలోలు)')
  const price = t('Price per kg (₹)', 'కిలో ధర (₹)')
  return <Sheet title={t('Starting stock', 'ప్రారంభ నిల్వ')} close={close}>
    {entry ? <dl className="review-details">
      <div><dt>{quantity}</dt><dd>{entry.quantity}</dd></div>
      <div><dt>{price}</dt><dd>{money(entry.price)}</dd></div>
    </dl> : <form id="opening-stock" onSubmit={event => {
      event.preventDefault()
      const fields = new FormData(event.currentTarget)
      setEntry({ quantity: Number(fields.get('quantity')), price: Number(fields.get('price')) })
    }}>
      <label>{quantity}<input type="number" name="quantity" required min="1" max="100000" /></label>
      <label>{price}<input type="number" name="price" required min="1" max="1000000" /></label>
    </form>}
    {error && <p role="alert">{t('Could not save. Reload your farm and check stock.', 'నిల్వను మళ్లీ తనిఖీ చేయండి.')}</p>}
    <div className="review-actions">
      {entry ? <Button disabled={busy} onClick={confirm}>{t('Confirm', 'నిర్ధారించండి')}</Button> :
        <Button type="submit" form="opening-stock">{t('Review', 'తనిఖీ చేయండి')}</Button>}
      <Button variant="outline" disabled={busy} onClick={close}>{t('Cancel', 'రద్దు')}</Button>
    </div>
  </Sheet>
}
