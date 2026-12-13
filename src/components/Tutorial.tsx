import { useCallback, useEffect, useLayoutEffect, useState } from 'react';

const DONE_KEY = 'bv-tour-done';
const RESTART_EVENT = 'bv-tour-restart';

interface Step {
  target: string;
  title: string;
  text: string;
}

const STEPS: Step[] = [
  { target: 'hero', title: 'Dein Tag auf einen Blick', text: 'Hier steht, was du heute noch ausgeben kannst, ohne dein Budget zu sprengen.' },
  { target: 'add', title: 'Ausgabe erfassen', text: 'Tippe auf +, gib den Betrag ein, fertig. Kategorie, Kurs und Ort schlägt die App selbst vor.' },
  { target: 'tabs', title: 'Tage, Analyse, Salden', text: 'Tage listet alles chronologisch, Analyse zeigt wofür du ausgibst, Salden wer wem noch etwas schuldet.' },
  { target: 'menu', title: 'Reise planen', text: 'Hier legst du Orte, Strecken mit Abfahrtszeiten, Hin- und Rückreise und deine Budgets an.' },
  { target: 'settings', title: 'Einstellungen', text: 'Kategorien, Darstellung und Datensicherung. Diese Einführung kannst du hier jederzeit neu starten.' },
];

export function restartTutorial(): void {
  localStorage.removeItem(DONE_KEY);
  window.dispatchEvent(new Event(RESTART_EVENT));
}

/** Coach marks: dims the screen, highlights one control after another and explains it. */
export function Tutorial() {
  const [step, setStep] = useState<number | null>(() => (localStorage.getItem(DONE_KEY) ? null : 0));
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    const restart = () => setStep(0);
    window.addEventListener(RESTART_EVENT, restart);
    return () => window.removeEventListener(RESTART_EVENT, restart);
  }, []);

  const measure = useCallback(() => {
    if (step === null) return;
    const el = document.querySelector(`[data-tour="${STEPS[step]!.target}"]`);
    setRect(el ? el.getBoundingClientRect() : null);
  }, [step]);

  useLayoutEffect(() => {
    if (step === null) return;
    const el = document.querySelector(`[data-tour="${STEPS[step]!.target}"]`);
    el?.scrollIntoView({ block: 'nearest', behavior: 'instant' as ScrollBehavior });
    measure();
    const t = setTimeout(measure, 300); // after the page's fade-in
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [step, measure]);

  if (step === null) return null;
  const s = STEPS[step]!;
  const finish = () => {
    localStorage.setItem(DONE_KEY, '1');
    setStep(null);
  };
  const last = step === STEPS.length - 1;
  const pad = 6;
  const below = !rect || rect.top + rect.height / 2 < window.innerHeight / 2;
  const bubbleStyle: React.CSSProperties = rect
    ? below
      ? { top: rect.bottom + pad + 12 }
      : { bottom: window.innerHeight - rect.top + pad + 12 }
    : { top: '40%' };

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {rect ? (
        <div
          className="tour__spot"
          style={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2, borderRadius: rect.width === rect.height ? '50%' : 18 }}
        />
      ) : (
        <div className="tour__dim" />
      )}
      <div className="tour__bubble" style={bubbleStyle}>
        <p className="tour__step">{step + 1} von {STEPS.length}</p>
        <h2 id="tour-title">{s.title}</h2>
        <p>{s.text}</p>
        <div className="tour__actions">
          {!last ? <button className="tour__btn tour__btn--ghost" onClick={finish}>Überspringen</button> : <span />}
          {step > 0 ? <button className="tour__btn tour__btn--light" onClick={() => setStep(step - 1)}>Zurück</button> : <span />}
          <button className="tour__btn" onClick={() => (last ? finish() : setStep(step + 1))}>{last ? 'Los geht’s' : 'Weiter'}</button>
        </div>
      </div>
    </div>
  );
}
