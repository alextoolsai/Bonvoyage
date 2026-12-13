import { useState } from 'react';
import { Sheet } from './Sheet';
import { deleteCategory, expensesMatchingCategory, recategorize, saveCategory, updateTrip } from '../db/repo';
import { db } from '../db/db';
import { centsToEurText, parseEurText } from '../lib/money';
import { OTHER_CATEGORY_ID } from '../lib/categories';
import { DICTIONARY } from '../lib/dictionary';
import type { Category, Expense, SplitDefault } from '../lib/types';

const EMOJIS = ['🏠', '🍜', '🛒', '🍹', '⛴️', '✈️', '🚆', '🛺', '🛵', '🚗', '🤿', '🏄', '🧗', '🎟️', '🏛️', '💆', '💇', '💉', '💊', '🛡️', '🛂', '📶', '🛍️', '👕', '🎁', '🧴', '🧺', '🙏', '🏧', '📦', '☕', '🍦', '🥥', '🍺', '🎉', '📚', '📷', '🐘', '🏖️', '⛰️', '🎮', '🐶', '👶', '🧾', '💼', '❤️'];
const COLORS = ['#4F6BD8', '#EA7A3B', '#14A38B', '#E0592A', '#6D5BD0', '#D9A21B', '#7A5AF8', '#E05A8A', '#5A7BC2', '#C2414B', '#2F9BD6', '#D64F9C', '#3BAFA0', '#B9833B', '#64748B', '#0E7C66'];

/** Create or edit a category; for an existing one also hide in this trip and delete/merge. */
export function CategorySheet({ category, categories, tripId, tripBudget, onClose, onSaved }: {
  category?: Category;
  /** Current budget of this category in this trip (EUR cents). */
  tripBudget?: number;
  categories: Category[];
  tripId: string;
  onClose: () => void;
  onSaved?: (c: Category) => void;
}) {
  const isNew = !category;
  const [name, setName] = useState(category?.name ?? '');
  const [emoji, setEmoji] = useState(category?.emoji ?? '🧾');
  const [color, setColor] = useState(category?.color ?? COLORS[categories.length % COLORS.length]!);
  const [terms, setTerms] = useState((category?.keywords ?? []).join(', '));
  const [split, setSplit] = useState<SplitDefault | ''>(category?.defaultSplit ?? '');
  const [budget, setBudget] = useState(centsToEurText(tripBudget));
  const [hidden, setHidden] = useState(category?.hiddenInTripIds.includes(tripId) ?? false);
  const [error, setError] = useState('');
  const [phase, setPhase] = useState<'edit' | 'resort' | 'delete'>('edit');
  const [matches, setMatches] = useState<Expense[]>([]);
  const [saved, setSaved] = useState<Category | null>(null);
  const [target, setTarget] = useState(OTHER_CATEGORY_ID);
  const builtIn = category ? (DICTIONARY[category.id]?.length ?? 0) : 0;

  async function save() {
    if (!name.trim()) return setError('Bitte einen Namen eingeben.');
    if (!emoji.trim()) return setError('Bitte ein Emoji wählen.');
    if (categories.some((c) => c.id !== category?.id && c.name.toLowerCase() === name.trim().toLowerCase())) return setError('Diese Kategorie gibt es schon.');
    const budgetCents = parseEurText(budget);
    if (Number.isNaN(budgetCents)) return setError('Budget bitte als Betrag in Euro angeben.');
    const hiddenIds = new Set(category?.hiddenInTripIds ?? []);
    if (hidden) hiddenIds.add(tripId);
    else hiddenIds.delete(tripId);
    const c: Category = {
      id: category?.id ?? crypto.randomUUID(),
      name: name.trim(),
      emoji: [...emoji.trim()].slice(0, 2).join(''),
      color,
      keywords: terms.split(',').map((t) => t.trim()).filter(Boolean),
      order: category?.order ?? Math.max(0, ...categories.map((x) => x.order)) + 1,
      hiddenInTripIds: [...hiddenIds],
      ...(split ? { defaultSplit: split } : {}),
    };
    await saveCategory(c);
    const trip = await db.trips.get(tripId);
    if (trip && (trip.categoryBudgets?.[c.id] ?? 0) !== budgetCents) {
      const next = { ...(trip.categoryBudgets ?? {}) };
      if (budgetCents > 0) next[c.id] = budgetCents;
      else delete next[c.id];
      await updateTrip(tripId, { categoryBudgets: next });
    }
    const found = await expensesMatchingCategory(c, tripId);
    if (found.length > 0) {
      setSaved(c);
      setMatches(found);
      setPhase('resort');
      return;
    }
    onSaved?.(c);
    onClose();
  }

  if (phase === 'resort' && saved) {
    return (
      <Sheet title="Bisherige Ausgaben umsortieren?" onClose={() => { onSaved?.(saved); onClose(); }}>
        <p className="hint" style={{ margin: '0 4px 12px' }}>
          {matches.length === 1 ? 'Diese Ausgabe passt' : `Diese ${matches.length} Ausgaben passen`} zu „{saved.emoji} {saved.name}“ und {matches.length === 1 ? 'wurde' : 'wurden'} bisher automatisch zugeordnet:
        </p>
        <div className="card card--list" style={{ maxHeight: 260, overflow: 'auto' }}>
          {matches.map((e) => <div key={e.id} className="list-item"><span className="list-item__main">{e.description || 'Ohne Beschreibung'}</span></div>)}
        </div>
        <button className="btn" style={{ marginTop: 14 }} onClick={async () => { await recategorize(matches.map((m) => m.id), saved.id); onSaved?.(saved); onClose(); }}>
          Umsortieren
        </button>
        <button className="btn btn--light" style={{ marginTop: 8 }} onClick={() => { onSaved?.(saved); onClose(); }}>So lassen</button>
      </Sheet>
    );
  }

  if (phase === 'delete' && category) {
    return (
      <Sheet title={`„${category.name}“ löschen`} onClose={() => setPhase('edit')}>
        <p className="hint" style={{ margin: '0 4px 12px' }}>Wohin sollen die Ausgaben dieser Kategorie? (Zusammenführen)</p>
        <select className="input" value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Zielkategorie">
          {categories.filter((c) => c.id !== category.id).map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
        </select>
        <button className="btn btn--danger-solid" style={{ marginTop: 14 }} onClick={async () => { await deleteCategory(category.id, target); onClose(); }}>
          Löschen und zusammenführen
        </button>
        <button className="btn btn--light" style={{ marginTop: 8 }} onClick={() => setPhase('edit')}>Abbrechen</button>
      </Sheet>
    );
  }

  return (
    <Sheet title={isNew ? 'Neue Kategorie' : 'Kategorie ändern'} onClose={onClose}>
      <div className="cat-edit__head">
        <label className="cat-edit__emoji" style={{ ['--c' as string]: color }}>
          <input aria-label="Emoji" value={emoji} onChange={(e) => setEmoji(e.target.value)} onFocus={(e) => e.target.select()} />
        </label>
        <input className="input" placeholder="Name, z. B. Kaffee" value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" />
      </div>
      <div className="emoji-grid" role="group" aria-label="Emoji-Vorschläge">
        {EMOJIS.map((e) => <button key={e} aria-pressed={emoji === e} onClick={() => setEmoji(e)}>{e}</button>)}
      </div>
      <p className="hint" style={{ margin: '4px 4px 12px' }}>Oder tippe oben ins Emoji-Feld und nutze die iOS-Emoji-Tastatur.</p>
      <div className="color-row" role="group" aria-label="Farbe">
        {COLORS.map((c) => <button key={c} aria-label={`Farbe ${c}`} aria-pressed={color === c} style={{ background: c }} onClick={() => setColor(c)} />)}
      </div>
      <label className="field" style={{ marginTop: 12 }}>
        <span className="field__label">Eigene Begriffe (mit Komma getrennt)</span>
        <input className="input" placeholder="z. B. starbucks, latte" value={terms} onChange={(e) => setTerms(e.target.value)} />
        {builtIn > 0 && <span className="hint" style={{ display: 'block', margin: '6px 4px 0' }}>Dazu kommen {builtIn} eingebaute Begriffe.</span>}
      </label>
      <label className="field">
        <span className="field__label">Budget in dieser Reise in € (optional, dein Anteil)</span>
        <input className="input" inputMode="decimal" placeholder="z. B. 300" value={budget} onChange={(e) => setBudget(e.target.value)} />
      </label>
      <div className="field">
        <span className="field__label">Standard-Aufteilung</span>
        <span className="seg seg--wide">
          <button aria-pressed={split === ''} onClick={() => setSplit('')}>Wie Reise</button>
          <button aria-pressed={split === 'me'} onClick={() => setSplit('me')}>Nur ich</button>
          <button aria-pressed={split === 'equal'} onClick={() => setSplit('equal')}>Geteilt</button>
        </span>
      </div>
      {!isNew && category.id !== OTHER_CATEGORY_ID && (
        <div className="field">
          <span className="field__label">In dieser Reise</span>
          <span className="seg seg--wide">
            <button aria-pressed={!hidden} onClick={() => setHidden(false)}>Anzeigen</button>
            <button aria-pressed={hidden} onClick={() => setHidden(true)}>Ausblenden</button>
          </span>
        </div>
      )}
      {error && <p className="error">{error}</p>}
      <button className="btn" style={{ marginTop: 8 }} onClick={() => void save()}>{isNew ? 'Anlegen' : 'Speichern'}</button>
      {!isNew && category.id !== OTHER_CATEGORY_ID && (
        <button className="btn btn--danger" style={{ marginTop: 10 }} onClick={() => setPhase('delete')}>Löschen / zusammenführen</button>
      )}
    </Sheet>
  );
}
