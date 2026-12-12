import { useMemo } from 'react';
import { Selection } from 'prosemirror-state';
import type { Node as PMNode } from 'prosemirror-model';
import { useApp } from '../AppContext';

interface AccessibilityIssue {
  id: string;
  title: string;
  detail: string;
  position: number;
}

export function collectAccessibilityIssues(doc: PMNode | undefined): AccessibilityIssue[] {
  if (!doc) return [];
  const issues: AccessibilityIssue[] = [];
  const headings: Array<{ level: number; position: number }> = [];

  doc.descendants((node, position) => {
    if (node.type.name === 'image' && !String(node.attrs.alt ?? '').trim()) {
      issues.push({
        id: `image-${position}`,
        title: 'Image is missing alternative text',
        detail: 'Add concise alt text that describes the image’s purpose.',
        position,
      });
    }
    if (node.type.name === 'heading') {
      headings.push({ level: Number(node.attrs.level) || 1, position });
    }
    return true;
  });

  for (let index = 1; index < headings.length; index += 1) {
    const previous = headings[index - 1];
    const current = headings[index];
    if (current.level > previous.level + 1) {
      issues.push({
        id: `heading-${current.position}`,
        title: 'Heading level skips a step',
        detail: `Heading ${current.level} follows heading ${previous.level}; prefer increasing one level at a time.`,
        position: current.position,
      });
    }
  }

  return issues.sort((left, right) => left.position - right.position);
}

export function AccessibilityPane() {
  const { view } = useApp();
  const doc = view?.state.doc;
  const issues = useMemo(() => collectAccessibilityIssues(doc), [doc]);

  const goToIssue = (position: number) => {
    if (!view) return;
    const clampedPosition = Math.max(0, Math.min(position, view.state.doc.content.size));
    const selection = Selection.near(view.state.doc.resolve(clampedPosition));
    view.dispatch(view.state.tr.setSelection(selection).scrollIntoView());
    view.focus();
  };

  return (
    <section className="accessibility-pane" aria-label="Accessibility review">
      <p className="accessibility-pane__intro">A local, document-only scan for common accessibility issues. This is guidance, not a full compliance audit.</p>
      {issues.length ? (
        <ul className="accessibility-pane__list">
          {issues.map((issue) => (
            <li className="accessibility-pane__item" key={issue.id}>
              <button type="button" className="accessibility-pane__link" onClick={() => goToIssue(issue.position)}>
                <strong>{issue.title}</strong>
                <span>{issue.detail}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="accessibility-pane__clear">No missing image descriptions or skipped heading levels found.</p>
      )}
    </section>
  );
}
