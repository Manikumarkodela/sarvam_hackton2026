import { useState } from 'react'
import { ArrowRight, BookOpen, CalendarDays, Check, Mic, RotateCcw, Sprout, Wallet } from 'lucide-react'
import { Button } from './ui'
import { VoiceOrb } from './VoiceOrb'

function FarmExample({ t }) {
  const [confirmed, setConfirmed] = useState(false)
  const changes = [
    [BookOpen, t('Season history', 'సీజన్ చరిత్ర'), t('5 kg of urea applied', '5 కిలోల యూరియా వేశారు')],
    [Wallet, t('Expenses', 'ఖర్చులు'), '+₹140'],
    [Sprout, t('Urea stock', 'యూరియా నిల్వ'), '40 kg → 35 kg'],
  ]
  return <section id="about" className="wrap landing-section">
    <div className="about-copy">
      <h2>{t('About agrivo', 'agrivo గురించి')}</h2>
      <p>{t('Tell agrivo what you did in the field. Check the details once, and agrivo updates your farm records together.',
        'పొలంలో చేసిన పనిని agrivoకి చెప్పండి. వివరాలు ఒక్కసారి చూసి నిర్ధారిస్తే మీ పొలం లెక్కలు అన్నీ ఒకేసారి మారతాయి.')}</p>
      <blockquote>
        <Mic size={24} aria-hidden="true" />
        {t('“I used 5 kg of urea today.”', '“ఈ రోజు 5 కిలోల యూరియా వేశాను.”')}
      </blockquote>
    </div>
    <div className="example">
      <div className="example-title">
        <h3>{t('Example entry', 'ఉదాహరణ నమోదు')}</h3>
        <span>{confirmed ? t('Confirmed', 'నిర్ధారించారు') : t('Review', 'తనిఖీ')}</span>
      </div>
      <div aria-live="polite" aria-atomic="true">
        {confirmed ? <dl>
          {changes.map(([Icon, label, value]) => <div key={label}>
            <dt><Icon size={20} aria-hidden="true" />{label}</dt><dd>{value}</dd>
          </div>)}
        </dl> : <dl>
          <div><dt>{t('Urea used', 'యూరియా వాడకం')}</dt><dd>5 kg</dd></div>
          <div><dt>{t('Price per kg', 'కిలో ధర')}</dt><dd>₹28</dd></div>
          <div><dt>{t('Stock before use', 'వాడకానికి ముందు నిల్వ')}</dt><dd>40 kg</dd></div>
        </dl>}
      </div>
      <Button onClick={() => setConfirmed(!confirmed)}>
        {confirmed ? <RotateCcw size={18} aria-hidden="true" /> : <Check size={20} aria-hidden="true" />}
        {confirmed ? t('Try again', 'మళ్లీ చూడండి') : t('Confirm example', 'ఉదాహరణను నిర్ధారించండి')}
      </Button>
    </div>
  </section>
}

export function Landing({ t, setup, configured, setupForm }) {
  const features = [
    [BookOpen, t('Fieldwork', 'పొలం పనులు'), t('Speak or type what you did. Check the details before saving.', 'చేసిన పనిని చెప్పండి లేదా టైప్ చేయండి. నమోదు చేసే ముందు వివరాలు చూడండి.')],
    [Wallet, t('Expenses', 'ఖర్చులు'), t('Record payments and see what you spent this season.', 'చెల్లింపులు నమోదు చేసి ఈ సీజన్ ఖర్చు చూడండి.')],
    [Sprout, t('Fertilizer stock', 'ఎరువుల నిల్వ'), t('Enter your starting stock and check what remains after each use.', 'మొదటి నిల్వను నమోదు చేసి వాడిన తర్వాత ఎంత మిగిలిందో చూడండి.')],
    [CalendarDays, t('Upcoming work', 'రాబోయే పనులు'), t('Plan a task and ask what’s due next.', 'పనిని ప్లాన్ చేసి తరువాత ఏం చేయాలో అడగండి.')],
  ]
  return <>
    <section className="landing">
      <div className="wrap landing-layout">
        <div>
        <h1>{t('Your farm,', 'మీ పొలం,')} <em>{t('in your own words.', 'మీ మాటల్లో.')}</em></h1>
        <p>{t('Keep a record of fieldwork, expenses and fertilizer stock in the language you speak.',
          'మీ భాషలో పొలం పనులు, ఖర్చులు, ఎరువుల నిల్వను నమోదు చేయండి.')}</p>
        <Button onClick={setup}>{configured ? t('My farm', 'నా పొలం') : t('Setup now', 'ఇప్పుడే ప్రారంభించండి')}<ArrowRight size={20} /></Button>
        </div>
        {configured ? <VoiceOrb /> : setupForm}
      </div>
    </section>
    <section id="features" className="wrap landing-section">
      <h2>{t('What we do', 'మేము చేసేది')}</h2>
      <div className="features">
        {features.map(([Icon, label, description]) => <article key={label}>
          <Icon size={28} aria-hidden="true" />
          <div><h3>{label}</h3><p>{description}</p></div>
        </article>)}
      </div>
    </section>
    <FarmExample t={t} />
  </>
}
