import { Icon } from './Icon';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'back'];

export function Keypad({ onKey, allowComma }: { onKey: (key: string) => void; allowComma: boolean }) {
  return (
    <div className="keypad">
      {KEYS.map((k) => (
        <button
          key={k}
          type="button"
          className="key"
          disabled={k === ',' && !allowComma}
          aria-label={k === 'back' ? 'Löschen' : k === ',' ? 'Komma' : k}
          onClick={() => {
            onKey(k);
            navigator.vibrate?.(8);
          }}
        >
          {k === 'back' ? <Icon name="backspace" /> : k}
        </button>
      ))}
    </div>
  );
}
