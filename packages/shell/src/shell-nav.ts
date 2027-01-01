import { createOwlSvg, attachOwlBehavior } from './owl-emblem';

const THEME_STORAGE_KEY = 'mirpri-shell-theme';
const GLITCH_CHARS = ['$', '@', '#', '%', '&', '!', '/', '\\', '|', '[', ']'];

export type ThemeMode = 'auto' | 'light' | 'dark';

const AUTO_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" stroke="none"/></svg>`;
const SUN_ICON = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`;
const MOON_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;

function getSystemTheme(): 'light' | 'dark' {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function getThemeMode(): ThemeMode {
  const attr = document.documentElement.getAttribute('data-theme-mode');
  if (attr === 'auto' || attr === 'light' || attr === 'dark') return attr;
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'auto' || saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage restriction
  }
  return 'auto';
}

export function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  return mode === 'auto' ? getSystemTheme() : mode;
}

let themeTransitionTimer: number | null = null;

export function applyShellTheme(mode: ThemeMode, persist = true): void {
  const theme = resolveTheme(mode);
  if (persist) {
    document.documentElement.setAttribute('data-theme-transition', 'true');
    if (themeTransitionTimer !== null) {
      window.clearTimeout(themeTransitionTimer);
    }
    themeTransitionTimer = window.setTimeout(() => {
      document.documentElement.removeAttribute('data-theme-transition');
      themeTransitionTimer = null;
    }, 340);
  }
  document.documentElement.setAttribute('data-theme-mode', mode);
  document.documentElement.setAttribute('data-theme', theme);
  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage restriction
    }
  }
  window.dispatchEvent(
    new CustomEvent('mirpri-shell:theme', { detail: { mode, theme, userInitiated: persist } })
  );
}

/**
 * <shell-nav> — Responsive Liquid Glass Floating Pill Navigation
 *
 * Attributes:
 *   brand          Brand name shown on the left (desktop)
 *   brand-href     Brand link URL (default: "/")
 *   monogram       1-2 character monogram inside the brand badge
 *   theme-toggle   Include built-in light/dark theme toggle button (default: true unless "false")
 *   refract        Enable Chromium SVG bezel refraction (default: true unless "false")
 *
 * Light DOM usage:
 *   <shell-nav brand="J. Doe" monogram="JD">
 *     <a href="/" aria-current="page">Home</a>
 *     <a href="/publications/">Publications</a>
 *   </shell-nav>
 */
export class ShellNavElement extends HTMLElement {
  private resizeObserver: ResizeObserver | null = null;
  private indicator: HTMLSpanElement | null = null;
  private linksWrap: HTMLElement | null = null;
  private themeBtn: HTMLButtonElement | null = null;
  private onScrollBound: (() => void) | null = null;
  private onResizeBound: (() => void) | null = null;
  private onThemeEventBound: ((e: Event) => void) | null = null;
  private onMediaChangeBound: (() => void) | null = null;
  private onStorageBound: ((e: StorageEvent) => void) | null = null;
  private mediaQuery: MediaQueryList | null = null;
  private onBeforeSwapBound: (() => void) | null = null;
  private onRouteChangeBound: (() => void) | null = null;
  private onPageLoadBound: (() => void) | null = null;
  private onTransitionEndBound: ((e: TransitionEvent) => void) | null = null;
  private isSwapping = false;
  private owlSvg: SVGSVGElement | null = null;
  private owlCleanup: (() => void) | null = null;
  private activeDecodes = new Map<HTMLElement, { rafId: number; originalText: string }>();
  private scrollRafId: number | null = null;
  private movingTimer: number | null = null;
  private upgraded = false;

  connectedCallback(): void {
    if (!this.hasAttribute('role')) {
      this.setAttribute('role', 'navigation');
    }
    if (!this.hasAttribute('aria-label')) {
      this.setAttribute('aria-label', 'Primary');
    }

    // Apply initial theme cleanly
    applyShellTheme(getThemeMode(), false);

    if (!this.upgraded) {
      this.buildStructure();
      this.upgraded = true;
    }

    this.setAttribute('data-upgraded', 'true');
    this.setupScrollState();
    this.setupLayoutObserver();
    this.setupRouteSync();
    this.setupThemeSync();
    this.syncRoute(false);
    if (this.owlSvg && !this.owlCleanup) {
      this.owlCleanup = attachOwlBehavior(this.owlSvg);
    }
  }

  disconnectedCallback(): void {
    this.owlCleanup?.();
    this.owlCleanup = null;
    for (const [el, entry] of this.activeDecodes) {
      cancelAnimationFrame(entry.rafId);
      el.textContent = entry.originalText;
      el.classList.remove('is-decoding');
      el.style.minWidth = '';
    }
    this.activeDecodes.clear();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.scrollRafId !== null) {
      cancelAnimationFrame(this.scrollRafId);
      this.scrollRafId = null;
    }
    if (this.movingTimer !== null) {
      window.clearTimeout(this.movingTimer);
      this.movingTimer = null;
    }
    if (this.onScrollBound) {
      window.removeEventListener('scroll', this.onScrollBound);
      this.onScrollBound = null;
    }
    if (this.onResizeBound) {
      window.removeEventListener('resize', this.onResizeBound);
      this.onResizeBound = null;
    }
    if (this.onThemeEventBound) {
      window.removeEventListener('mirpri-shell:theme', this.onThemeEventBound);
      this.onThemeEventBound = null;
    }
    if (this.mediaQuery && this.onMediaChangeBound) {
      this.mediaQuery.removeEventListener('change', this.onMediaChangeBound);
      this.onMediaChangeBound = null;
      this.mediaQuery = null;
    }
    if (this.onStorageBound) {
      window.removeEventListener('storage', this.onStorageBound);
      this.onStorageBound = null;
    }
    if (this.onBeforeSwapBound) {
      document.removeEventListener('astro:before-swap', this.onBeforeSwapBound);
      this.onBeforeSwapBound = null;
    }
    if (this.onRouteChangeBound) {
      document.removeEventListener('astro:after-swap', this.onRouteChangeBound);
      window.removeEventListener('popstate', this.onRouteChangeBound);
      this.onRouteChangeBound = null;
    }
    if (this.onPageLoadBound) {
      document.removeEventListener('astro:page-load', this.onPageLoadBound);
      this.onPageLoadBound = null;
    }
    if (this.onTransitionEndBound) {
      this.removeEventListener('transitionend', this.onTransitionEndBound);
      this.onTransitionEndBound = null;
    }
  }

  private buildStructure(): void {
    // Allow callers to either pass raw <a> children OR pre-structured markup
    const existingLinksWrap = this.querySelector<HTMLElement>('.shell-nav__links');
    if (!existingLinksWrap) {
      const directLinks = Array.from(this.children).filter(
        (child) => child.tagName === 'A' && !child.hasAttribute('data-nav-action')
      );
      const customActions = Array.from(this.children).filter((child) =>
        child.hasAttribute('data-nav-action')
      );

      // 1. Brand (left)
      const brandText = this.getAttribute('brand');
      const brandHref = this.getAttribute('brand-href') ?? '/';
      const avatarSrc = this.getAttribute('avatar');
      const monogram =
        this.getAttribute('monogram') ??
        (brandText && !avatarSrc
          ? brandText
              .split(/\s+/)
              .map((w) => w[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()
          : '');

      if (brandText || avatarSrc || monogram) {
        const brandEl = document.createElement('a');
        brandEl.className = 'shell-nav__brand';
        brandEl.href = brandHref;
        brandEl.setAttribute('aria-label', brandText ?? 'Home');

        if (avatarSrc) {
          const isOwl = avatarSrc === 'owl' || /owl\.svg$/i.test(avatarSrc);
          if (isOwl) {
            const owl = createOwlSvg();
            this.owlSvg = owl;
            brandEl.appendChild(owl);
          } else {
            const img = document.createElement('img');
            img.className = 'shell-nav__avatar';
            img.src = avatarSrc;
            img.alt = '';
            img.width = 28;
            img.height = 28;
            brandEl.appendChild(img);
          }
        } else if (monogram) {
          const badge = document.createElement('span');
          badge.className = 'shell-nav__monogram';
          badge.textContent = monogram;
          brandEl.appendChild(badge);
        }
        if (brandText) {
          const span = document.createElement('span');
          span.className = 'shell-nav__brand-text';
          span.textContent = brandText;
          brandEl.appendChild(span);
          this.attachDecodeEffect(brandEl, span, brandText, 560, 55);
        }
        this.prepend(brandEl);
      }

      // 2. Center nav links
      const linksWrap = document.createElement('div');
      linksWrap.className = 'shell-nav__links';
      for (const link of directLinks) {
        linksWrap.appendChild(link);
      }
      this.appendChild(linksWrap);
      this.linksWrap = linksWrap;

      // 3. Right actions
      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'shell-nav__actions';
      for (const action of customActions) {
        actionsWrap.appendChild(action);
      }
      this.appendChild(actionsWrap);
    } else {
      this.linksWrap = existingLinksWrap;
    }

    // Sliding liquid indicator inside linksWrap
    if (this.linksWrap) {
      let ind = this.linksWrap.querySelector<HTMLSpanElement>('.shell-nav__indicator');
      if (!ind) {
        ind = document.createElement('span');
        ind.className = 'shell-nav__indicator';
        ind.setAttribute('aria-hidden', 'true');
        this.linksWrap.prepend(ind);
      }
      this.indicator = ind;

      // Auto-detect active link by pathname if none explicitly marked
      this.autoMarkCurrentLink();

      // Smoothly preview indicator on hover, snap back on leave
      const links = Array.from(this.linksWrap.querySelectorAll<HTMLAnchorElement>('a'));
      for (const link of links) {
        link.addEventListener('pointerenter', () => this.moveIndicatorTo(link));
        link.addEventListener('focus', () => this.moveIndicatorTo(link));
        if (link.children.length === 0 && link.textContent?.trim()) {
          this.attachDecodeEffect(link, link, link.textContent, 480, 50);
        }
        link.addEventListener('click', () => {
          // For same-page hash navigation, update active link immediately
          if (link.getAttribute('href')?.startsWith('#')) {
            for (const other of links) other.removeAttribute('aria-current');
            link.setAttribute('aria-current', 'page');
            this.moveIndicatorTo(link);
          }
        });
      }
      this.linksWrap.addEventListener('pointerleave', () => this.syncActiveIndicator(true));
    }

    // Theme toggle button (enabled by default unless theme-toggle="false")
    if (this.getAttribute('theme-toggle') !== 'false') {
      let actionsWrap = this.querySelector<HTMLElement>('.shell-nav__actions');
      if (!actionsWrap) {
        actionsWrap = document.createElement('div');
        actionsWrap.className = 'shell-nav__actions';
        this.appendChild(actionsWrap);
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shell-nav__icon-btn';
      btn.setAttribute('aria-label', 'Switch color theme (auto, light, dark)');
      btn.addEventListener('click', () => {
        const current = getThemeMode();
        const next: ThemeMode =
          current === 'auto' ? 'light' : current === 'light' ? 'dark' : 'auto';
        applyShellTheme(next, true);
      });
      actionsWrap.appendChild(btn);
      this.themeBtn = btn;
      this.renderThemeIcon(false);

      this.onThemeEventBound = (e: Event) => {
        const animate = Boolean((e as CustomEvent<{ userInitiated?: boolean }>).detail?.userInitiated);
        this.renderThemeIcon(animate);
      };
      window.addEventListener('mirpri-shell:theme', this.onThemeEventBound);
    }

    // Subtle reading progress hairline along bottom inner rim
    if (!this.querySelector('.shell-nav__progress')) {
      const progress = document.createElement('span');
      progress.className = 'shell-nav__progress';
      progress.setAttribute('aria-hidden', 'true');
      this.appendChild(progress);
    }
  }

  private attachDecodeEffect(
    triggerEl: HTMLElement,
    textEl: HTMLElement,
    originalText: string,
    duration = 520,
    frameInterval = 55
  ): void {
    const canAnimate =
      !window.matchMedia?.('(pointer: coarse)').matches &&
      !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!canAnimate || !originalText.trim()) return;

    triggerEl.addEventListener('pointerenter', () => {
      const existing = this.activeDecodes.get(textEl);
      if (existing) {
        cancelAnimationFrame(existing.rafId);
      } else {
        const width = textEl.getBoundingClientRect().width;
        if (width > 0) {
          textEl.style.minWidth = `${width}px`;
        }
      }

      textEl.classList.add('is-decoding');

      const start = performance.now();
      let lastFrame = start - frameInterval;
      const len = originalText.length;

      const tick = (now: number) => {
        const progress = Math.min(1, (now - start) / duration);
        if (progress >= 1) {
          textEl.textContent = originalText;
          textEl.classList.remove('is-decoding');
          textEl.style.minWidth = '';
          this.activeDecodes.delete(textEl);
          return;
        }

        if (now - lastFrame >= frameInterval) {
          lastFrame = now;
          const resolvedCount = Math.floor(progress * len);
          let out = '';
          for (let i = 0; i < len; i++) {
            const ch = originalText[i];
            if (ch === ' ' || i < resolvedCount) {
              out += ch;
            } else {
              out += GLITCH_CHARS[Math.floor(Math.random() * GLITCH_CHARS.length)];
            }
          }
          textEl.textContent = out;
        }
        const rafId = requestAnimationFrame(tick);
        this.activeDecodes.set(textEl, { rafId, originalText });
      };

      const rafId = requestAnimationFrame(tick);
      this.activeDecodes.set(textEl, { rafId, originalText });
    });
  }

  private setupThemeSync(): void {
    if (!this.onMediaChangeBound && window.matchMedia) {
      this.mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      this.onMediaChangeBound = () => {
        if (getThemeMode() === 'auto') {
          applyShellTheme('auto', false);
        }
      };
      this.mediaQuery.addEventListener('change', this.onMediaChangeBound);
    }
    if (!this.onStorageBound) {
      this.onStorageBound = (e: StorageEvent) => {
        if (e.key === THEME_STORAGE_KEY) {
          const mode: ThemeMode =
            e.newValue === 'light' || e.newValue === 'dark' || e.newValue === 'auto'
              ? e.newValue
              : 'auto';
          applyShellTheme(mode, false);
        }
      };
      window.addEventListener('storage', this.onStorageBound);
    }
  }

  private renderThemeIcon(animate = false): void {
    if (!this.themeBtn) return;
    const mode = getThemeMode();
    if (mode === 'auto') {
      this.themeBtn.innerHTML = AUTO_ICON;
      this.themeBtn.title = 'Theme: Auto (System)';
    } else if (mode === 'light') {
      this.themeBtn.innerHTML = SUN_ICON;
      this.themeBtn.title = 'Theme: Light';
    } else {
      this.themeBtn.innerHTML = MOON_ICON;
      this.themeBtn.title = 'Theme: Dark';
    }
    this.themeBtn.setAttribute('aria-label', this.themeBtn.title);
    if (animate) {
      const svg = this.themeBtn.querySelector('svg');
      if (svg) {
        svg.classList.remove('is-switching');
        void svg.getBoundingClientRect();
        svg.classList.add('is-switching');
      }
    }
  }

  private autoMarkCurrentLink(force = false): void {
    if (!this.linksWrap) return;
    const links = Array.from(this.linksWrap.querySelectorAll<HTMLAnchorElement>('a'));
    if (!force && links.some((a) => a.getAttribute('aria-current') === 'page')) return;

    const currentPath = window.location.pathname.replace(/\/index\.html$/, '/').replace(/\/$/, '') || '/';
    let matched: HTMLAnchorElement | null = null;
    for (const a of links) {
      const href = a.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('http')) continue;
      const resolved = new URL(href, window.location.origin).pathname
        .replace(/\/index\.html$/, '/')
        .replace(/\/$/, '') || '/';
      if (resolved === currentPath) {
        matched = a;
        break;
      }
    }
    if (matched) {
      for (const a of links) a.removeAttribute('aria-current');
      matched.setAttribute('aria-current', 'page');
    } else if (force) {
      for (const a of links) a.removeAttribute('aria-current');
    }
  }

  public syncRoute(animate = true): void {
    this.autoMarkCurrentLink(true);
    this.syncActiveIndicator(animate);
    this.scheduleScrollUpdate();
  }

  private setupRouteSync(): void {
    if (this.onRouteChangeBound) return;
    this.onBeforeSwapBound = () => {
      this.isSwapping = true;
      if (this.scrollRafId !== null) {
        cancelAnimationFrame(this.scrollRafId);
        this.scrollRafId = null;
      }
    };
    this.onRouteChangeBound = () => {
      this.autoMarkCurrentLink(true);
      this.syncActiveIndicator(true);
      if (!this.isSwapping) {
        this.scheduleScrollUpdate();
      }
    };
    this.onPageLoadBound = () => {
      this.isSwapping = false;
      this.syncRoute(true);
    };
    document.addEventListener('astro:before-swap', this.onBeforeSwapBound);
    document.addEventListener('astro:after-swap', this.onRouteChangeBound);
    document.addEventListener('astro:page-load', this.onPageLoadBound);
    window.addEventListener('popstate', this.onRouteChangeBound);
  }

  private getActiveLink(): HTMLAnchorElement | null {
    if (!this.linksWrap) return null;
    return (
      this.linksWrap.querySelector<HTMLAnchorElement>('a[aria-current="page"]') ??
      this.linksWrap.querySelector<HTMLAnchorElement>('a[data-active="true"]')
    );
  }

  private moveIndicatorTo(target: HTMLElement | null, animate = true): void {
    if (!this.indicator || !this.linksWrap) return;
    if (!target) {
      this.indicator.style.opacity = '0';
      return;
    }

    const wrapRect = this.linksWrap.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const x = targetRect.left - wrapRect.left + this.linksWrap.scrollLeft;

    if (!animate) {
      const prevTransition = this.indicator.style.transition;
      this.indicator.style.transition = 'none';
      this.indicator.style.width = `${targetRect.width}px`;
      this.indicator.style.transform = `translate3d(${x}px, 0, 0)`;
      this.indicator.style.opacity = '1';
      this.indicator.removeAttribute('data-moving');
      // Force reflow before restoring transition
      void this.indicator.offsetWidth;
      this.indicator.style.transition = prevTransition;
    } else {
      const prevTransform = this.indicator.style.transform;
      const nextTransform = `translate3d(${x}px, 0, 0)`;
      this.indicator.style.width = `${targetRect.width}px`;
      this.indicator.style.transform = nextTransform;
      this.indicator.style.opacity = '1';
      if (prevTransform && prevTransform !== nextTransform) {
        this.indicator.setAttribute('data-moving', 'true');
        if (this.movingTimer !== null) window.clearTimeout(this.movingTimer);
        this.movingTimer = window.setTimeout(() => {
          this.indicator?.removeAttribute('data-moving');
          this.movingTimer = null;
        }, 280);
      }
    }
  }

  public syncActiveIndicator(animate = true): void {
    const active = this.getActiveLink();
    requestAnimationFrame(() => this.moveIndicatorTo(active, animate));
  }

  private scheduleScrollUpdate(): void {
    if (this.isSwapping || this.scrollRafId !== null) return;
    this.scrollRafId = requestAnimationFrame(() => {
      this.scrollRafId = null;
      const y = window.scrollY || 0;
      const scrollP = Math.max(0, Math.min(1, y / 96));
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const readP = maxScroll > 4 ? Math.max(0, Math.min(1, y / maxScroll)) : 0;

      this.style.setProperty('--shell-scroll-p', scrollP.toFixed(4));
      this.style.setProperty('--shell-read-p', readP.toFixed(4));

      if (y > 16) {
        this.setAttribute('data-scrolled', 'true');
      } else {
        this.removeAttribute('data-scrolled');
      }
    });
  }

  private setupScrollState(): void {
    if (this.onScrollBound) return;
    this.onScrollBound = () => this.scheduleScrollUpdate();
    this.onResizeBound = () => this.scheduleScrollUpdate();
    window.addEventListener('scroll', this.onScrollBound, { passive: true });
    window.addEventListener('resize', this.onResizeBound, { passive: true });
    this.scheduleScrollUpdate();
  }

  private setupLayoutObserver(): void {
    const refresh = () => {
      this.syncActiveIndicator(false);
    };

    this.resizeObserver = new ResizeObserver(refresh);
    this.resizeObserver.observe(this);
    if (!this.onTransitionEndBound) {
      this.onTransitionEndBound = (e: TransitionEvent) => {
        if (e.target === this && (e.propertyName === 'width' || e.propertyName === 'padding-left')) {
          refresh();
        }
      };
      this.addEventListener('transitionend', this.onTransitionEndBound);
    }
    requestAnimationFrame(refresh);
  }
}
