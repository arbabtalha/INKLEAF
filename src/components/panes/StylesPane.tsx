import { useApp } from '../AppContext';
import { applyStyle, applyTransaction, clearFormatting } from '../../editor/transform';
import { styleAtSelection, STYLE_OPTIONS } from '../ribbon/RibbonControls';
import { Icon } from '../ui/Icon';

export function StylesPane() {
  const { ui, view } = useApp();
  const writable = ui.documentMode === 'editing' && ui.viewMode !== 'read';
  const current = styleAtSelection(view);
  return (
    <div>
      <div className="styles-list">
        {STYLE_OPTIONS.map((option) => (
          <button
            type="button"
            key={option.id}
            className="style-row"
            aria-current={current === option.id}
            onClick={() => {
              if (view) applyTransaction(view, applyStyle(option.id));
            }}
            title={`Apply ${option.label}`}
            disabled={!writable}
          >
            <span className="style-row__name">{option.label}</span>
            <span className={`style-row__sample style-row__sample--${option.id}`}>Aa</span>
          </button>
        ))}
      </div>
      <div style={{ marginTop: 10 }}>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          style={{ width: '100%', justifyContent: 'flex-start' }}
          onClick={() => {
            if (view) applyTransaction(view, clearFormatting());
          }}
          title="Remove character formatting"
          disabled={!writable}
        >
          <Icon name="eraser" size={12} /> Clear formatting
        </button>
      </div>
      <p className="hint" style={{ marginTop: 12 }}>
        Styles set the paragraph itself, so headings stay headings in the outline and in exported files.
      </p>
    </div>
  );
}
