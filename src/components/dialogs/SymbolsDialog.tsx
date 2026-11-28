import { useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';

const SETS: Record<string, string[]> = {
  Common: ['©', '®', '™', '°', '±', '×', '÷', '§', '¶', '·', '…', '–', '—', '‘', '’', '“', '”', '«', '»', '€', '£', '¥', '¢', '†', '‡', '•', '‰', '′', '″', '№'],
  Currency: ['$', '€', '£', '¥', '₹', '₨', '₩', '₽', '₺', '₴', '₦', '₱', '฿', '₫', '₪', '₡', '₲', '₵', '₸', '₮'],
  Legal: ['§', '¶', '©', '®', '™', '†', '‡', '№', '℠', '℗'],
  Maths: ['±', '×', '÷', '≈', '≠', '≤', '≥', '√', '∑', '∏', '∞', '∫', '∂', '∆', '∇', '∈', '∉', '∅', '∩', '∪', '⊂', '⊃', '¬', '∧', '∨', '∀', '∃', '∴', '∵', '∠', '⊥', '∥', '≅', '≡', '∝'],
  Arrows: ['←', '↑', '→', '↓', '↔', '↕', '⇐', '⇑', '⇒', '⇓', '⇔', '↩', '↪', '↺', '↻', '⟵', '⟶', '⟷'],
  Marks: ['✓', '✔', '✗', '✘', '★', '☆', '◆', '◇', '●', '○', '■', '□', '▲', '▼', '►', '◄', '♦', '♠', '♣', '♥', '☐', '☑', '☒', '⚠'],
  Urdu: ['۔', '،', '؛', '؟', 'ء', 'آ', 'ا', 'ب', 'پ', 'ت', 'ٹ', 'ث', 'ج', 'چ', 'ح', 'خ', 'د', 'ڈ', 'ذ', 'ر', 'ڑ', 'ز', 'ژ', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ک', 'گ', 'ل', 'م', 'ن', 'ں', 'ہ', 'ھ', 'و', 'ؤ', 'ی', 'ے', 'ئ'],
};

export function SymbolsDialog() {
  const { api } = useApp();
  const [set, setSet] = useState('Common');
  const [count, setCount] = useState(0);

  return (
    <Dialog
      title="Symbol"
      description="Inserted at the cursor in the current paragraph. The symbol takes the surrounding font and size."
      onClose={api.closeDialog}
      width={660}
      footer={
        <>
          <span className="hint" style={{ marginRight: 'auto' }}>
            {count ? `${count} inserted in this visit` : 'Click a symbol to insert it'}
          </span>
          <button type="button" className="btn btn--primary" onClick={api.closeDialog}>
            Done
          </button>
        </>
      }
    >
      <div className="token-row" style={{ marginBottom: 12 }}>
        {Object.keys(SETS).map((name) => (
          <button
            key={name}
            type="button"
            className="token-chip"
            onClick={() => setSet(name)}
            aria-pressed={set === name}
            style={set === name ? { borderColor: 'var(--accent)', color: 'var(--accent)', background: 'var(--accent-tint)' } : undefined}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="symbol-grid">
        {SETS[set].map((symbol, index) => (
          <button
            type="button"
            key={`${symbol}-${index}`}
            className="symbol-btn"
            onClick={() => {
              api.insertSymbol(symbol);
              setCount((value) => value + 1);
            }}
            title={`Insert ${symbol}`}
            style={set === 'Urdu' || set === 'Common' ? { fontFamily: set === 'Urdu' ? "'Noto Nastaliq Urdu', serif" : 'inherit' } : undefined}
          >
            {symbol}
          </button>
        ))}
      </div>
    </Dialog>
  );
}
