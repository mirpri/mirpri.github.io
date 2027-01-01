/**
 * <shell-toc> — Optional whisper-quiet right-margin Table of Contents
 *
 * Visible on wide desktop viewports (>= 1280px). Stays very subtle at rest
 * and becomes crisp on hover/focus. Tracks active heading via IntersectionObserver.
 *
 * Attributes:
 *   selector  CSS selector for headings to index (default: "main h2")
 *   label     Heading text above the list (default: "ON THIS PAGE")
 */
export class ShellTocElement extends HTMLElement {
  private observer: IntersectionObserver | null = null;
  private linksById = new Map<string, HTMLAnchorElement>();
  private onRouteBound: (() => void) | null = null;
  private onScrollBound: (() => void) | null = null;
  private onResizeBound: (() => void) | null = null;
  private scrollRafId: number | null = null;
  private sheetOffset = 84;

  connectedCallback(): void {
    this.onRouteBound = () => this.rebuild();
    this.onScrollBound = () => this.scheduleSyncPosition();
    this.onResizeBound = () => {
      this.readSheetOffset();
      this.scheduleSyncPosition();
    };
    document.addEventListener('astro:page-load', this.onRouteBound);
    document.addEventListener('astro:after-swap', this.onRouteBound);
    window.addEventListener('scroll', this.onScrollBound, { passive: true });
    window.addEventListener('resize', this.onResizeBound, { passive: true });

    this.readSheetOffset();
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.rebuild(), { once: true });
    } else {
      this.rebuild();
    }
  }

  disconnectedCallback(): void {
    this.cleanupObserver();
    if (this.scrollRafId !== null) {
      cancelAnimationFrame(this.scrollRafId);
      this.scrollRafId = null;
    }
    if (this.onScrollBound) {
      window.removeEventListener('scroll', this.onScrollBound);
      this.onScrollBound = null;
    }
    if (this.onResizeBound) {
      window.removeEventListener('resize', this.onResizeBound);
      this.onResizeBound = null;
    }
    if (this.onRouteBound) {
      document.removeEventListener('astro:page-load', this.onRouteBound);
      document.removeEventListener('astro:after-swap', this.onRouteBound);
      this.onRouteBound = null;
    }
  }

  private readSheetOffset(): void {
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--shell-sheet-offset');
    this.sheetOffset = parseFloat(raw) || 84;
  }

  private scheduleSyncPosition(): void {
    if (this.scrollRafId !== null) return;
    this.scrollRafId = requestAnimationFrame(() => {
      this.scrollRafId = null;
      this.syncPosition();
    });
  }

  private syncPosition(): void {
    const main = document.querySelector<HTMLElement>('mirpri-shell > main, main');
    if (!main) {
      this.style.transform = '';
      return;
    }
    const extraY = Math.max(0, main.getBoundingClientRect().top - this.sheetOffset);
    this.style.transform = extraY > 0.5 ? `translate3d(0, ${extraY.toFixed(1)}px, 0)` : '';
  }

  private cleanupObserver(): void {
    this.observer?.disconnect();
    this.observer = null;
    this.linksById.clear();
  }

  private slugify(text: string): string {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^\w\u4e00-\u9fa5\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'section';
  }

  private setActive(id: string): void {
    for (const [key, link] of this.linksById) {
      if (key === id) {
        link.setAttribute('aria-current', 'true');
        link.classList.add('is-active');
      } else {
        link.removeAttribute('aria-current');
        link.classList.remove('is-active');
      }
    }
  }

  public rebuild(): void {
    this.cleanupObserver();

    const selector = this.getAttribute('selector') ?? 'main h2';
    const labelText = this.getAttribute('label') ?? 'ON THIS PAGE';
    const headings = Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(
      (el) => Boolean(el.textContent?.trim())
    );

    if (headings.length < 2) {
      this.hidden = true;
      this.textContent = '';
      return;
    }

    this.hidden = false;

    const usedIds = new Set<string>();
    for (const h of headings) {
      if (h.id) usedIds.add(h.id);
    }

    const nav = document.createElement('nav');
    nav.className = 'shell-toc__nav';
    nav.setAttribute('aria-label', 'On this page');

    if (labelText) {
      const title = document.createElement('div');
      title.className = 'shell-toc__title';
      title.textContent = labelText;
      nav.appendChild(title);
    }

    const list = document.createElement('ul');
    list.className = 'shell-toc__list';

    for (const h of headings) {
      let id = h.id;
      if (!id) {
        const base = this.slugify(h.textContent ?? '');
        id = base;
        let i = 2;
        while (usedIds.has(id) || document.getElementById(id)) {
          id = `${base}-${i++}`;
        }
        h.id = id;
        usedIds.add(id);
      }

      const li = document.createElement('li');
      const link = document.createElement('a');
      link.href = `#${id}`;
      link.textContent = (h.textContent ?? '').trim();
      const level = h.tagName === 'H3' ? '3' : '2';
      link.setAttribute('data-level', level);
      link.addEventListener('click', () => this.setActive(id));

      li.appendChild(link);
      list.appendChild(li);
      this.linksById.set(id, link);
    }

    nav.appendChild(list);
    this.textContent = '';
    this.appendChild(nav);
    this.readSheetOffset();
    this.syncPosition();

    // Highlight initial heading
    const initialHash = window.location.hash.replace(/^#/, '');
    if (initialHash && this.linksById.has(initialHash)) {
      this.setActive(initialHash);
    } else if (headings[0]?.id) {
      this.setActive(headings[0].id);
    }

    // Track visible headings cleanly
    if ('IntersectionObserver' in window) {
      this.observer = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((entry) => entry.isIntersecting)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
          if (visible[0]?.target.id) {
            this.setActive(visible[0].target.id);
          }
        },
        { rootMargin: '-12% 0px -70% 0px', threshold: 0 }
      );
      for (const h of headings) {
        this.observer.observe(h);
      }
    }
  }
}
