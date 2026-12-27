import { ArrowRight, BookOpen, CalendarDays, Sprout, Wallet } from 'lucide-react'
import { Button } from './ui'
import { VoiceOrb } from './VoiceOrb'

export function Landing({ t, setup, configured }) {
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
        <VoiceOrb />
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
    <section id="about" className="wrap landing-section">
      <h2>{t('About agrivo', 'agrivo గురించి')}</h2>
      <p>{t('agrivo is a voice notebook for farmers. Choose a crop and a language to start a new record.',
        'agrivo రైతుల కోసం మాటలతో పనిచేసే నోట్‌బుక్. కొత్త రికార్డు కోసం పంట, భాష ఎంచుకోండి.')}</p>
      <p>{t('For example, say “I used 5 kg of urea today.” With 40 kg in stock at ₹28 per kg, confirming adds the work to your history, records ₹140 in expenses and leaves 35 kg.',
        'ఉదాహరణకు, “ఈ రోజు 5 కిలోల యూరియా వేశాను” అని చెప్పండి. కిలోకు ₹28 చొప్పున 40 కిలోల నిల్వ ఉంటే, నిర్ధారించిన తర్వాత పని చరిత్రలో చేరుతుంది, ₹140 ఖర్చు నమోదవుతుంది, 35 కిలోలు మిగులుతాయి.')}</p>
    </section>
  </>
}
