import { useState } from 'react';
import { CornerDownLeft, Delete, Keyboard, X } from 'lucide-react';

/**
 * Tactile Luxury On-Screen Numeric Keypad for House of Tailors POS.
 * Supports both docked/floating panel mode and embedded checkout mode.
 */
export function PosNumpad({
  value = '',
  onChange,
  onEnter,
  onClose,
  label = 'Amount',
  presets = [],
  showDecimal = true,
  targets = [],
  activeTarget = '',
  onSelectTarget,
  embedded = false,
}) {
  const strVal = value === null || value === undefined ? '' : String(value);

  function press(key) {
    if (key === 'C') {
      onChange('');
      return;
    }
    if (key === 'BS') {
      onChange(strVal.slice(0, -1));
      return;
    }
    if (key === '.') {
      if (!showDecimal || strVal.includes('.')) return;
      onChange(strVal === '' ? '0.' : `${strVal}.`);
      return;
    }
    if (key === '00') {
      if (strVal === '' || strVal === '0') return;
      onChange(`${strVal}00`);
      return;
    }
    // Avoid leading zero stacking like "05"
    if (strVal === '0' && key !== '.') onChange(key);
    else onChange(`${strVal}${key}`);
  }

  function applyPreset(preset) {
    if (preset.additive) {
      const curr = Number(strVal || 0);
      onChange(String(Math.max(0, curr + Number(preset.value || 0))));
    } else {
      onChange(String(preset.value));
    }
  }

  return (
    <div className={`apos-pad-card ${embedded ? 'embedded' : 'floating'}`} onMouseDown={(e) => e.stopPropagation()}>
      <div className="apos-pad-head">
        <div>
          <div className="apos-pad-title">{label}</div>
          <div className="apos-pad-display">{strVal || '0'}</div>
        </div>
        {onClose && (
          <button type="button" className="apos-pad-close" onClick={onClose} aria-label="Close numpad">
            <X size={15} />
          </button>
        )}
      </div>

      {targets.length > 0 && (
        <div className="apos-pad-targets">
          {targets.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`apos-pad-target-btn ${activeTarget === t.id ? 'active' : ''}`}
              onClick={() => onSelectTarget?.(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {presets.length > 0 && (
        <div className="apos-pad-presets">
          {presets.map((p) => (
            <button key={p.label} type="button" className="apos-pad-preset-btn" onClick={() => applyPreset(p)}>
              {p.label}
            </button>
          ))}
        </div>
      )}

      <div className="apos-numpad-grid">
        {['7', '8', '9'].map((k) => (
          <button key={k} type="button" className="apos-key" onClick={() => press(k)}>{k}</button>
        ))}
        <button type="button" className="apos-key fn" onClick={() => press('BS')} aria-label="Backspace">
          <Delete size={17} />
        </button>

        {['4', '5', '6'].map((k) => (
          <button key={k} type="button" className="apos-key" onClick={() => press(k)}>{k}</button>
        ))}
        <button type="button" className="apos-key danger" onClick={() => press('C')}>C</button>

        {['1', '2', '3'].map((k) => (
          <button key={k} type="button" className="apos-key" onClick={() => press(k)}>{k}</button>
        ))}
        <button type="button" className="apos-key fn" onClick={() => press('00')}>00</button>

        <button type="button" className="apos-key zero" onClick={() => press('0')}>0</button>
        <button type="button" className="apos-key" onClick={() => press('.')} disabled={!showDecimal}>.</button>
        <button
          type="button"
          className="apos-key enter"
          onClick={() => (onEnter ? onEnter() : onClose?.())}
          aria-label="Enter"
        >
          <CornerDownLeft size={16} /> OK
        </button>
      </div>
    </div>
  );
}

const KB_ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', '-', '/'],
];

/**
 * Full QWERTY Touch Keyboard for House of Tailors POS.
 */
export function PosKeyboard({
  value = '',
  onChange,
  onEnter,
  onClose,
  label = 'Search',
  targets = [],
  activeTarget = '',
  onSelectTarget,
}) {
  const [shift, setShift] = useState(false);
  const strVal = value === null || value === undefined ? '' : String(value);

  function pressChar(ch) {
    const out = shift ? ch.toUpperCase() : ch;
    onChange(`${strVal}${out}`);
  }

  return (
    <div className="apos-kb-dock" onMouseDown={(e) => e.stopPropagation()}>
      <div className="apos-kb-top">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span className="apos-kb-badge"><Keyboard size={14} /> {label}</span>
          {targets.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`apos-pad-target-btn ${activeTarget === t.id ? 'active' : ''}`}
              onClick={() => onSelectTarget?.(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="apos-kb-preview">{strVal || 'Tap keys to type...'}</div>
        {onClose && (
          <button type="button" className="apos-pad-close" onClick={onClose} aria-label="Close keyboard">
            <X size={15} />
          </button>
        )}
      </div>

      <div className="apos-kb-rows">
        {KB_ROWS.map((row, ri) => (
          <div key={ri} className="apos-kb-row">
            {ri === 3 && (
              <button
                type="button"
                className={`apos-kb-key wide ${shift ? 'active' : ''}`}
                onClick={() => setShift((s) => !s)}
              >
                Shift
              </button>
            )}
            {row.map((k) => {
              const display = /[a-z]/.test(k) && shift ? k.toUpperCase() : k;
              return (
                <button key={k} type="button" className="apos-kb-key" onClick={() => pressChar(k)}>
                  {display}
                </button>
              );
            })}
            {ri === 3 && (
              <button type="button" className="apos-kb-key wide fn" onClick={() => onChange(strVal.slice(0, -1))} aria-label="Backspace">
                <Delete size={16} />
              </button>
            )}
          </div>
        ))}
        <div className="apos-kb-row">
          <button type="button" className="apos-kb-key wide danger" onClick={() => onChange('')}>Clear</button>
          <button type="button" className="apos-kb-key space" onClick={() => onChange(`${strVal} `)}>Space</button>
          <button type="button" className="apos-kb-key" onClick={() => onChange(`${strVal}.`)}>.</button>
          <button type="button" className="apos-kb-key wide enter" onClick={() => (onEnter ? onEnter() : onClose?.())}>
            <CornerDownLeft size={14} /> Done
          </button>
        </div>
      </div>
    </div>
  );
}
