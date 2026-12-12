import type { Node as PMNode } from 'prosemirror-model';

interface CleanNode {
  type: string;
  attrs: unknown;
  text: string | null;
  marks: unknown[];
  content: CleanNode[];
}

function documentWithoutComments(node: PMNode): CleanNode | null {
  if (node.type.name === 'comment_state') return null;
  const content: CleanNode[] = [];
  node.forEach((child) => {
    const clean = documentWithoutComments(child);
    if (!clean) return;
    const previous = content[content.length - 1];
    if (
      clean.type === 'text' &&
      previous?.type === 'text' &&
      JSON.stringify(previous.attrs) === JSON.stringify(clean.attrs) &&
      JSON.stringify(previous.marks) === JSON.stringify(clean.marks)
    ) {
      previous.text = `${previous.text ?? ''}${clean.text ?? ''}`;
    } else {
      content.push(clean);
    }
  });
  return {
    type: node.type.name,
    attrs: node.attrs,
    text: node.text ?? null,
    marks: node.marks.filter((mark) => mark.type.name !== 'comment').map((mark) => mark.toJSON()),
    content,
  };
}

/** True when the only changes between two document trees are comment anchors or thread data. */
export function sameDocumentOutsideComments(before: PMNode, after: PMNode): boolean {
  return JSON.stringify(documentWithoutComments(before)) === JSON.stringify(documentWithoutComments(after));
}
