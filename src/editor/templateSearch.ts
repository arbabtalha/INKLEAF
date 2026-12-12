import type { TemplateDef } from './templates';

export interface TemplateSearchOptions {
  query?: string;
  category?: string;
  letter?: string;
}

export function normalizeTemplateText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function templateInitial(name: string): string | null {
  const normalized = normalizeTemplateText(name);
  const first = normalized[0];
  return first && /^[a-z]$/.test(first) ? first.toUpperCase() : null;
}

function searchIndex(template: TemplateDef): string {
  return normalizeTemplateText([
    template.name,
    template.description,
    template.category,
    ...template.keywords,
  ].join(' '));
}

function relevance(template: TemplateDef, query: string, tokens: string[]): number {
  const title = normalizeTemplateText(template.name);
  let score = title === query ? 1000 : title.startsWith(query) ? 300 : title.includes(query) ? 180 : 0;
  for (const token of tokens) {
    if (title.startsWith(token)) score += 40;
    else if (title.includes(token)) score += 25;
    else if (normalizeTemplateText(template.category).includes(token)) score += 12;
    else if (template.keywords.some((keyword) => normalizeTemplateText(keyword).includes(token))) score += 8;
    else score += 2;
  }
  return score;
}

export function filterTemplates(
  templates: readonly TemplateDef[],
  { query = '', category = 'All', letter = 'All' }: TemplateSearchOptions = {},
): TemplateDef[] {
  const normalizedQuery = normalizeTemplateText(query);
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  return templates
    .filter((template) => {
      if (category !== 'All' && template.category !== category) return false;
      if (letter !== 'All' && templateInitial(template.name) !== letter) return false;
      if (!tokens.length) return true;
      const index = searchIndex(template);
      return tokens.every((token) => index.includes(token));
    })
    .sort((left, right) => {
      if (tokens.length) {
        const scoreDifference = relevance(right, normalizedQuery, tokens) - relevance(left, normalizedQuery, tokens);
        if (scoreDifference) return scoreDifference;
      }
      return left.name.localeCompare(right.name, undefined, { sensitivity: 'base' });
    });
}
