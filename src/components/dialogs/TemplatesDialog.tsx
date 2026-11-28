import { useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';
import { TEMPLATES } from '../../editor/templates';

export function TemplatesDialog() {
  const { api } = useApp();
  const [selected, setSelected] = useState('blank');
  const template = TEMPLATES.find((candidate) => candidate.id === selected) ?? TEMPLATES[0];

  const use = () => {
    api.closeDialog();
    api.newDocument(template.id);
 };

  return (
    <Dialog
      title="New from a template"
      description="Templates are ordinary documents once they open. Your current document stays in the browser, so nothing is lost."
      onClose={api.closeDialog}
      width={720}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={api.closeDialog}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={use}>
            Use {template.name}
          </button>
        </>
      }
    >
      <div className="template-grid">
        {TEMPLATES.map((candidate) => (
          <button
            type="button"
            key={candidate.id}
            className={`template-card${selected === candidate.id ? ' is-selected' : ''}`}
            onClick={() => setSelected(candidate.id)}
            onDoubleClick={() => {
              api.closeDialog();
              api.newDocument(candidate.id);
            }}
            aria-pressed={selected === candidate.id}
          >
            <div className="template-preview" aria-hidden="true">
              {candidate.accent === 'urdu' ? (
                <div className="template-preview__rtl">
                  <div className="template-preview__rule" style={{ width: '40%' }} />
                  <div className="template-preview__line" />
                  <div className="template-preview__line" />
                  <div className="template-preview__line template-preview__line--short" />
                  <div className="template-preview__block" />
                </div>
              ) : candidate.accent === 'letter' ? (
                <>
                  <div className="template-preview__line" style={{ width: '44%' }} />
                  <div className="template-preview__line" style={{ width: '36%' }} />
                  <div className="template-preview__line" style={{ width: '52%' }} />
                  <div className="template-preview__block" style={{ marginTop: 8 }} />
                  <div className="template-preview__line template-preview__line--short" />
                </>
              ) : candidate.accent === 'report' ? (
                <>
                  <div className="template-preview__rule" />
                  <div className="template-preview__line" />
                  <div className="template-preview__line template-preview__line--short" />
                  <div className="template-preview__line" style={{ width: '82%' }} />
                  <div className="template-preview__block" />
                  <div className="template-preview__line" />
                </>
              ) : (
                <>
                  {candidate.id === 'blank' ? null : <div className="template-preview__rule" />}
                  <div className="template-preview__line" />
                  <div className="template-preview__line" />
                  <div className="template-preview__line template-preview__line--short" />
                  <div className="template-preview__line" style={{ width: '74%' }} />
                </>
              )}
            </div>
            <div className="template-info">
              <div className="template-info__name">{candidate.name}</div>
              <div className="template-info__desc">{candidate.description}</div>
            </div>
          </button>
        ))}
      </div>
    </Dialog>
  );
}
