import { Plugin, PluginKey } from 'prosemirror-state';
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view';

/**
 * Measured pagination (option C in the architecture plan).
 *
 * The document model is never split. The rendered blocks are measured, breaks
 * are simulated from those measurements, and non-editable spacers are inserted
 * between blocks. The page chrome behind the flow reads the same numbers, so
 * the paper, the gaps and the page count always agree.
 *
 * Two properties make this stable:
 *   1. Blocks are measured with the height of existing spacers subtracted, so a
 *      pass always describes the same underlying layout.
 *   2. A computed break list that matches the applied one within half a pixel
 *      is not dispatched again, so the loop settles in two or three passes.
 */

export interface PaginationConfig {
  enabled: boolean;
  pageHeight: number;
  contentHeight: number;
  marginTop: number;
  marginBottom: number;
  gap: number;
}

export interface PageBreak {
  /** Document position of the spacer (immediately before a block). */
  pos: number;
  height: number;
}

export interface PaginationState {
  breaks: PageBreak[];
  pages: number;
  streamHeight: number;
  stride: number;
  contentHeight: number;
  configKey: string;
  decorations: DecorationSet;
}

export interface PaginationMeta {
  type: 'set' | 'refresh';
  breaks?: PageBreak[];
  pages?: number;
  streamHeight?: number;
  stride?: number;
  contentHeight?: number;
  configKey?: string;
}

export const paginationKey = new PluginKey<PaginationState>('inkleaf-pagination');

const round = (n: number) => Math.round(n * 100) / 100;

const sameBreaks = (a: PageBreak[], b: PageBreak[]): boolean => {
  if (a.length !== b.length) return false;
  return a.every((br, i) => Math.abs(br.pos - b[i].pos) < 0.01 && Math.abs(br.height - b[i].height) < 0.5);
};

function spacer(height: number): HTMLElement {
  const el = document.createElement('div');
  el.className = 'doc-page-gap';
  el.style.height = `${height}px`;
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('contenteditable', 'false');
  return el;
}

function decorationsFor(doc: import('prosemirror-model').Node, breaks: PageBreak[]): DecorationSet {
  const decos = breaks.map((br) =>
    Decoration.widget(br.pos, () => spacer(br.height), {
      side: -1,
      key: `page-gap-${br.pos}-${br.height}`,
      ignoreSelection: true,
    }),
  );
  return DecorationSet.create(doc, decos);
}

function initialState(): PaginationState {
  return {
    breaks: [],
    pages: 1,
    streamHeight: 0,
    stride: 0,
    contentHeight: 0,
    configKey: '',
    decorations: DecorationSet.empty,
  };
}

export function paginationPlugin(getConfig: () => PaginationConfig): Plugin<PaginationState> {
  return new Plugin<PaginationState>({
    key: paginationKey,
    state: {
      init: initialState,
      apply(tr, value, _oldState, newState) {
        const meta = tr.getMeta(paginationKey) as PaginationMeta | undefined;
        if (meta?.type === 'set' && meta.breaks) {
          return {
            breaks: meta.breaks,
            pages: meta.pages ?? 1,
            streamHeight: meta.streamHeight ?? 0,
            stride: meta.stride ?? 0,
            contentHeight: meta.contentHeight ?? 0,
            configKey: meta.configKey ?? '',
            decorations: decorationsFor(newState.doc, meta.breaks),
          };
        }
        if (meta?.type === 'refresh') {
          // Invalidate the measured layout as well as remapping decorations so
          // the view plugin actually recomputes after fonts, zoom, or an
          // explicit layout refresh.
          return { ...value, configKey: '', decorations: value.decorations.map(tr.mapping, tr.doc) };
        }
        if (tr.docChanged && value.breaks.length) {
          // Keep break positions valid while the next measurement runs.
          const mapped = value.breaks
            .map((br) => ({ pos: tr.mapping.map(br.pos, -1), height: br.height }))
            .filter((br) => br.pos >= 0 && br.pos <= tr.doc.content.size);
          return { ...value, breaks: mapped, decorations: value.decorations.map(tr.mapping, tr.doc) };
        }
        return value;
      },
    },
    props: {
      decorations(state) {
        return paginationKey.getState(state)?.decorations ?? null;
      },
    },
    view(view) {
      return new PaginationView(view, getConfig);
    },
  });
}

class PaginationView {
  private frame = 0;
  private destroyed = false;
  private lastConfigKey = '';
  private resizeObserver: ResizeObserver | null = null;
  private readonly onWindowResize = () => this.schedule();

  constructor(
    private view: EditorView,
    private getConfig: () => PaginationConfig,
  ) {
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.schedule());
      this.resizeObserver.observe(view.dom);
    } else {
      window.addEventListener('resize', this.onWindowResize);
    }
    this.schedule();
  }

  update(_view: EditorView, prevState: import('prosemirror-state').EditorState): void {
    const configKey = this.configKey();
    const state = paginationKey.getState(this.view.state);
    if (prevState.doc !== this.view.state.doc || configKey !== this.lastConfigKey || state?.configKey !== configKey) {
      this.schedule();
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.onWindowResize);
    if (this.frame) cancelAnimationFrame(this.frame);
  }

  private configKey(): string {
    const cfg = this.getConfig();
    return [cfg.enabled, cfg.pageHeight, cfg.contentHeight, cfg.marginTop, cfg.marginBottom, cfg.gap].join('|');
  }

  private schedule(): void {
    if (this.destroyed) return;
    if (typeof requestAnimationFrame !== 'function') return;
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      if (!this.destroyed) this.measure();
    });
  }

  private dispatch(meta: PaginationMeta): void {
    const tr = this.view.state.tr.setMeta(paginationKey, meta).setMeta('addToHistory', false);
    tr.setMeta('inkleaf:no-autosave', true);
    this.view.dispatch(tr);
  }

  private measure(): void {
    if (this.destroyed || !this.view.dom.isConnected) return;
    const cfg = this.getConfig();
    const state = paginationKey.getState(this.view.state);
    if (!state) return;

    if (!cfg.enabled) {
      if (state.breaks.length) {
        this.dispatch({
          type: 'set',
          breaks: [],
          pages: 1,
          streamHeight: 0,
          stride: 0,
          contentHeight: 0,
          configKey: this.configKey(),
        });
      }
      return;
    }

    const dom = this.view.dom as HTMLElement;
    if (!dom.offsetParent && dom.offsetHeight === 0) return;

    const existing = state.breaks;
    const sumBefore = (pos: number): number => {
      let total = 0;
      for (const br of existing) if (br.pos <= pos) total += br.height;
      return total;
    };

    const blocks: { pos: number; top: number; height: number; name: string; chapterOpener: boolean }[] = [];
    this.view.state.doc.forEach((node, offset) => {
      const el = this.view.nodeDOM(offset) as HTMLElement | null;
      if (!el || typeof el.offsetTop !== 'number') return;
      blocks.push({
        pos: offset,
        top: el.offsetTop - cfg.marginTop - sumBefore(offset),
        height: el.offsetHeight,
        name: node.type.name,
        chapterOpener: node.type.name === 'heading' && node.attrs.chapterOpener === true,
      });
    });
    if (!blocks.length) return;

    const contentH = cfg.contentHeight;
    const stride = cfg.pageHeight + cfg.gap;
    const gapTotal = cfg.marginBottom + cfg.gap + cfg.marginTop;
    const breaks: PageBreak[] = [];
    let pageStart = 0;
    let forceNext = false;
    let lastBottom = 0;

    for (let blockIndex = 0; blockIndex < blocks.length; blockIndex += 1) {
      const block = blocks[blockIndex];
      let top = block.top;
      const h = block.height;

      if (forceNext) {
        const need = pageStart + contentH - top + gapTotal;
        if (need > 0.5) {
          breaks.push({ pos: block.pos, height: round(need) });
          top += need;
        }
        pageStart += stride;
        forceNext = false;
      }

      while (top > pageStart + contentH + 0.5) pageStart += stride;

      const next = blocks[blockIndex + 1];
      // A heading is kept with the following block when both fit on a fresh
      // page. Without this constraint a heading can be stranded at the bottom.
      if (next && block.name === 'heading' && next.name !== 'page_break'
        && top + h <= pageStart + contentH + 0.5
        && top + h + next.height > pageStart + contentH + 0.5
        && h + next.height <= contentH + 0.5) {
        const need = pageStart + contentH - top + gapTotal;
        if (need > 0.5) {
          breaks.push({ pos: block.pos, height: round(need) });
          top += need;
        }
        pageStart += stride;
      }

      if (block.chapterOpener && blockIndex > 0) {
        const need = pageStart + contentH - top + gapTotal;
        if (need > 0.5) {
          breaks.push({ pos: block.pos, height: round(need) });
          top += need;
        }
        pageStart += stride;
      }

      if (top + h > pageStart + contentH + 0.5 && h <= contentH + 0.5) {
        const need = pageStart + contentH - top + gapTotal;
        if (need > 0.5) {
          breaks.push({ pos: block.pos, height: round(need) });
          top += need;
        }
        pageStart += stride;
      }

      lastBottom = Math.max(lastBottom, top + h);
      if (block.name === 'page_break') forceNext = true;
    }

    if (forceNext) {
      const need = pageStart + contentH - lastBottom + gapTotal;
      if (need > 0.5) {
        breaks.push({ pos: this.view.state.doc.content.size, height: round(need) });
        lastBottom += need;
        pageStart += stride;
      }
    }

    breaks.sort((a, b) => a.pos - b.pos);
    const pages = Math.max(
      1,
      Math.round(pageStart / stride) + 1,
      Math.ceil((lastBottom - contentH) / stride) + 1,
    );

    const configKey = this.configKey();
    const unchanged =
      configKey === state.configKey &&
      sameBreaks(breaks, state.breaks) &&
      pages === state.pages &&
      Math.abs(lastBottom - state.streamHeight) < 0.5;

    this.lastConfigKey = configKey;
    if (unchanged) return;

    this.dispatch({
      type: 'set',
      breaks,
      pages,
      streamHeight: round(lastBottom),
      stride,
      contentHeight: contentH,
      configKey,
    });
  }
}

export function getPagination(view: EditorView | null): PaginationState | null {
  if (!view) return null;
  return paginationKey.getState(view.state) ?? null;
}

/** Force a measurement (page setup changed, font loaded, pane resized). */
export function refreshPagination(view: EditorView | null): void {
  if (!view) return;
  view.dispatch(view.state.tr.setMeta(paginationKey, { type: 'refresh' }).setMeta('addToHistory', false));
}
