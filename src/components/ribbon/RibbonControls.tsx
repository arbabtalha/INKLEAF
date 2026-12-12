import { useRef, useState } from 'react';
import type { RibbonControlId } from '../../commands/ribbon';
import { useApp } from '../AppContext';
import { Icon } from '../ui/Icon';
import { Menu, type MenuEntry } from '../ui/Menu';
import { ColorControl } from '../ui/ColorControl';
import { applyStyle, applyTextStyle, blockAttrs, blockAtSelection, markAttr, setHighlight, setParagraphShading, applyTransaction, type StyleId } from '../../editor/transform';
import { FONT_FAMILIES, FONT_SIZES, FONT_STACKS } from '../../editor/schema';
import { MARGIN_PRESETS, PAGE_SIZES, type PageSizeId } from '../../editor/geometry';
import type { DocLanguage } from '../../editor/docMeta';
import type { PasteBehavior } from '../../app/types';

export function styleAtSelection(view: ReturnType<typeof useApp>['view']): StyleId {
  if (!view) return 'normal';
  const state = view.state;
  const block = blockAtSelection(state);
  if (!block) return 'normal';
  if (block.node.type.name === 'code_block') return 'code';
  if (block.node.type.name === 'heading') {
    const level = Number(block.node.attrs.level) || 1;
    return `h${Math.min(3, level)}` as StyleId;
  }
  const variant = block.node.attrs.variant;
  if (variant === 'title') return 'title';
  if (variant === 'subtitle') return 'subtitle';
  if (variant === 'caption') return 'caption';
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const name = $from.node(depth).type.name;
    if (name === 'blockquote') return 'quote';
  }
  return 'normal';
}

export const STYLE_OPTIONS: { id: StyleId; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'title', label: 'Title' },
  { id: 'subtitle', label: 'Subtitle' },
  { id: 'h1', label: 'Heading 1' },
  { id: 'h2', label: 'Heading 2' },
  { id: 'h3', label: 'Heading 3' },
  { id: 'quote', label: 'Quote' },
  { id: 'caption', label: 'Caption' },
  { id: 'code', label: 'Code' },
];

function useCommandRunner() {
  const { ui, view, run, api } = useApp();
  const writable = ui.documentMode === 'editing' && ui.viewMode !== 'read';
  const blocked = () => api.notify('Switch to Editing mode to change document content.', 'neutral');
  return {
    run,
    writable,
    apply: (command: Parameters<typeof applyTransaction>[1]) => {
      if (!writable) {
        blocked();
        return false;
      }
      if (view) return applyTransaction(view, command);
      return false;
    },
    updateMeta: (patch: Parameters<typeof api.updateMeta>[0]) => {
      if (!writable) {
        blocked();
        return;
      }
      api.updateMeta(patch);
    },
  };
}

function ComboMenu({
  label,
  icon,
  text,
  items,
  width = 220,
  align = 'start',
}: {
  label: string;
  icon: string;
  text?: string;
  items: MenuEntry[];
  width?: number;
  align?: 'start' | 'end';
}) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={anchor}
        type="button"
        className="rbtn rbtn--combo"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
      >
        <Icon name={icon} size={14} />
        {text ? <span>{text}</span> : null}
        <Icon name="chevron-down" size={8} className="rbtn__caret" />
      </button>
      <Menu open={open} onClose={() => setOpen(false)} anchor={anchor} items={items} width={width} align={align} label={label} />
    </>
  );
}

export function RibbonControl({ id }: { id: RibbonControlId }) {
  const { ui, view, run, api } = useApp();
  const { apply, updateMeta, writable } = useCommandRunner();
  const state = view?.state ?? null;

  switch (id) {
    case 'font-family': {
      const current = (state ? (markAttr(state, 'textStyle', 'fontFamily') as string | null) : null) ?? 'Calibri';
      const families = FONT_FAMILIES.includes(current) ? FONT_FAMILIES : [current, ...FONT_FAMILIES];
      return (
        <select
          className="ribbon-select ribbon-select--family"
          aria-label="Font family"
          title="Font family"
          value={current}
          onChange={(event) => apply(applyTextStyle({ fontFamily: event.target.value === 'Calibri' ? null : event.target.value }))}
          disabled={!view || !writable}
        >
          {families.map((family) => (
            <option key={family} value={family} style={{ fontFamily: FONT_STACKS[family] }}>
              {family}
            </option>
          ))}
        </select>
      );
    }
    case 'font-size': {
      const raw = Number((state ? markAttr(state, 'textStyle', 'fontSize') : null) ?? 11);
      const sizes = FONT_SIZES.includes(raw) ? FONT_SIZES : [...FONT_SIZES, raw].sort((a, b) => a - b);
      return (
        <select
          className="ribbon-select ribbon-select--size"
          aria-label="Font size"
          title="Font size"
          value={String(raw)}
          onChange={(event) => apply(applyTextStyle({ fontSize: Number(event.target.value) }))}
          disabled={!view || !writable}
        >
          {sizes.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      );
    }
    case 'font-color':
      return (
        <ColorControl
          label="Font colour"
          icon="palette"
          value={state ? (markAttr(state, 'textStyle', 'color') as string | null) : null}
          onChange={(color) => apply(applyTextStyle({ color }))}
          noneLabel="Automatic"
          disabled={!writable}
        />
      );
    case 'highlight':
      return (
        <ColorControl
          label="Highlight"
          icon="highlighter"
          type="highlight"
          value={state ? (markAttr(state, 'highlight', 'color') as string | null) : null}
          onChange={(color) => apply(setHighlight(color))}
          noneLabel="No highlight"
          disabled={!writable}
        />
      );
    case 'shading': {
      const value = state ? blockAttrs(state).shading : null;
      return (
        <ColorControl
          label="Paragraph shading"
          icon="paint-bucket"
          type="shading"
          value={value}
          onChange={(color) => apply(setParagraphShading(color))}
          noneLabel="No shading"
          disabled={!writable}
        />
      );
    }
    case 'change-case':
      return (
        <ComboMenu
          label="Change case"
          icon="alphabet"
          items={[
            { id: 'upper', label: 'UPPERCASE', shortcut: '', onSelect: () => run('format.caseUpper') },
            { id: 'lower', label: 'lowercase', onSelect: () => run('format.caseLower') },
            { id: 'sentence', label: 'Sentence case', onSelect: () => run('format.caseSentence') },
            { id: 'capitalize', label: 'Capitalise Each Word', onSelect: () => run('format.caseCapitalize') },
            { id: 'toggle', label: 'tOGGLE cASE', onSelect: () => run('format.caseToggle') },
          ]}
          width={210}
        />
      );
    case 'line-spacing':
      return (
        <ComboMenu
          label="Line spacing"
          icon="arrows-vertical"
          items={[
            { id: '1', label: '1.0', onSelect: () => run('para.lineSpacing.1') },
            { id: '1.15', label: '1.15', onSelect: () => run('para.lineSpacing.1_15') },
            { id: '1.5', label: '1.5', onSelect: () => run('para.lineSpacing.1_5') },
            { id: '2', label: '2.0', onSelect: () => run('para.lineSpacing.2') },
            { id: '2.5', label: '2.5', onSelect: () => run('para.lineSpacing.2_5') },
            { id: '3', label: '3.0', onSelect: () => run('para.lineSpacing.3') },
            { id: 'sep', separator: true },
            { id: 'none', label: 'Remove paragraph spacing', onSelect: () => run('para.spacingNone') },
            { id: 'compact', label: 'Compact spacing', onSelect: () => run('para.spacingCompact') },
            { id: 'open', label: 'Open spacing', onSelect: () => run('para.spacingOpen') },
            { id: 'relaxed', label: 'Relaxed spacing', onSelect: () => run('para.spacingRelaxed') },
          ]}
          width={232}
        />
      );
    case 'style-gallery': {
      const style = styleAtSelection(view);
      return (
        <select
          className="ribbon-select ribbon-select--style"
          aria-label="Paragraph style"
          title="Paragraph style"
          value={style}
          onChange={(event) => apply(applyStyle(event.target.value as StyleId))}
          disabled={!view || !writable}
        >
          {STYLE_OPTIONS.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      );
    }
    case 'paste-behavior': {
      const labels: Record<PasteBehavior, string> = {
        'keep-source': 'Keep source',
        merge: 'Merge formatting',
        'text-only': 'Text only',
      };
      return (
        <ComboMenu
          label="Default paste behavior"
          icon="clipboard-check"
          text={labels[ui.pasteBehavior]}
          items={(
            [
              ['keep-source', 'Keep source formatting'],
              ['merge', 'Merge with destination formatting'],
              ['text-only', 'Keep text only'],
            ] as [PasteBehavior, string][]
          ).map(([behavior, label]) => ({
            id: behavior,
            label,
            checked: ui.pasteBehavior === behavior,
            onSelect: () => api.setPasteBehavior(behavior),
          }))}
          width={270}
        />
      );
    }
    case 'sort':
      return (
        <ComboMenu
          label="Sort paragraphs"
          icon="sort-alpha-down"
          items={[
            { id: 'asc', label: 'Sort A to Z', onSelect: () => run('para.sortAsc') },
            { id: 'desc', label: 'Sort Z to A', onSelect: () => run('para.sortDesc') },
          ]}
          width={190}
        />
      );
    case 'page-size': {
      const size = ui.meta.pageSetup.size;
      return (
        <ComboMenu
          label="Paper size"
          icon="file-earmark-ruled"
          text={PAGE_SIZES[size].label}
          items={[
            ...(Object.keys(PAGE_SIZES) as PageSizeId[]).map((key) => ({
              id: key,
              label: PAGE_SIZES[key].label,
              checked: size === key,
              onSelect: () => run(`layout.size.${key}`),
            })),
            { id: 'sep', separator: true },
            { id: 'custom', label: 'Page setup…', onSelect: () => run('layout.pageSetup') },
          ]}
          width={210}
        />
      );
    }
    case 'margins': {
      const margins = ui.meta.pageSetup.margins;
      return (
        <ComboMenu
          label="Margins"
          icon="aspect-ratio"
          text={`${margins.top}"`}
          items={[
            ...MARGIN_PRESETS.map((preset) => ({
              id: preset.id,
              label: preset.label,
              checked:
                margins.top === preset.margins.top &&
                margins.bottom === preset.margins.bottom &&
                margins.left === preset.margins.left &&
                margins.right === preset.margins.right,
              onSelect: () => run(`layout.margins.${preset.id}`),
            })),
            { id: 'sep', separator: true },
            { id: 'custom', label: 'Custom margins…', onSelect: () => run('layout.pageSetup') },
          ]}
          width={264}
        />
      );
    }
    case 'orientation': {
      const orientation = ui.meta.pageSetup.orientation;
      return (
        <ComboMenu
          label="Orientation"
          icon="phone-landscape"
          text={orientation === 'portrait' ? 'Portrait' : 'Landscape'}
          items={[
            { id: 'portrait', label: 'Portrait', checked: orientation === 'portrait', onSelect: () => run('layout.orientationPortrait') },
            { id: 'landscape', label: 'Landscape', checked: orientation === 'landscape', onSelect: () => run('layout.orientationLandscape') },
          ]}
          width={180}
        />
      );
    }
    case 'page-color':
      return (
        <ColorControl
          label="Page colour"
          icon="palette2"
          type="page"
          value={ui.meta.pageColor}
          onChange={(color) => updateMeta({ pageColor: color })}
          noneLabel="No colour"
          disabled={!writable}
        />
      );
    case 'language': {
      const language = ui.meta.language;
      const options: { id: DocLanguage; label: string }[] = [
        { id: 'en', label: 'English (US)' },
        { id: 'ur', label: 'Urdu' },
        { id: 'ar', label: 'Arabic' },
      ];
      return (
        <ComboMenu
          label="Document language"
          icon="translate"
          text={options.find((option) => option.id === language)?.label}
          items={options.map((option) => ({
            id: option.id,
            label: option.label,
            checked: language === option.id,
            onSelect: () => run(`review.language.${option.id}`),
          }))}
          width={200}
        />
      );
    }
    case 'ribbon-mode':
      return (
        <ComboMenu
          label="Ribbon density"
          icon="sliders"
          text={ui.ribbonMode === 'classic' ? 'Classic' : 'Simple'}
          items={[
            { id: 'classic', label: 'Classic ribbon — every group', checked: ui.ribbonMode === 'classic', onSelect: () => run('view.ribbonClassic') },
            { id: 'simple', label: 'Simple ribbon — one row', checked: ui.ribbonMode === 'simple', onSelect: () => run('view.ribbonSimple') },
          ]}
          width={250}
        />
      );
    default:
      return null;
  }
}

