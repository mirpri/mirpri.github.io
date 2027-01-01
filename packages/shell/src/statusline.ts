export interface BreadcrumbSegment {
  label: string;
  href: string | null;
}

/**
 * Generates domain-aware breadcrumb segments:
 *   mirpri.com + /              -> home
 *   xxx.mirpri.com + /          -> home/xxx
 *   xxx.mirpri.com + /abc       -> home/xxx/abc
 *   127.0.0.1 + /publications/  -> home/publications
 */
export function buildBreadcrumbSegments(
  hostname: string,
  pathname: string,
  rootDomain = 'mirpri.com',
  rootLabel = 'home'
): BreadcrumbSegment[] {
  const host = hostname.trim().toLowerCase().replace(/:\d+$/, '');
  const root = rootDomain.trim().toLowerCase();

  const isLocalHost =
    !host ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '[::1]';
  const isRootHost = isLocalHost || host === root || host === `www.${root}`;

  let subParts: string[] = [];
  if (!isRootHost) {
    if (host.endsWith(`.${root}`)) {
      subParts = host
        .slice(0, -(root.length + 1))
        .split('.')
        .filter((part) => part && part !== 'www')
        .reverse();
    } else {
      subParts = [host];
    }
  }

  const cleanPath = pathname.replace(/\/index\.html$/i, '/');
  const pathParts = cleanPath
    .split('/')
    .filter(Boolean)
    .map((part) => {
      try {
        return decodeURIComponent(part);
      } catch {
        return part;
      }
    });

  const segments: BreadcrumbSegment[] = [
    {
      label: rootLabel,
      href: isRootHost ? '/' : `https://${root}/`,
    },
  ];

  for (let i = 0; i < subParts.length; i++) {
    const isCurrentSubdomain = i === subParts.length - 1;
    const subHost = subParts.slice(0, i + 1).reverse().join('.');
    segments.push({
      label: subParts[i],
      href: isCurrentSubdomain || !host.endsWith(`.${root}`) ? '/' : `https://${subHost}.${root}/`,
    });
  }

  for (let i = 0; i < pathParts.length; i++) {
    const prefix = pathParts.slice(0, i + 1).join('/');
    const hasExtension = pathParts[i].includes('.');
    segments.push({
      label: pathParts[i],
      href: hasExtension ? `/${prefix}` : `/${prefix}/`,
    });
  }

  // Current location is never a link
  segments[segments.length - 1].href = null;
  return segments;
}

/**
 * <shell-statusline> — Fixed full-width Neovim-inspired status bar
 *
 * Displays mode tag, domain-aware breadcrumb, owner notice, encoding, theme label,
 * live scroll percentage (TOP / XX% / BOT), and package identifier.
 */
export class ShellStatuslineElement extends HTMLElement {
  private modeEl: HTMLElement | null = null;
  private baseMode = 'NORMAL';
  private routeEl: HTMLElement | null = null;
  private pctEl: HTMLElement | null = null;
  private scrollRafId: number | null = null;
  private onScrollBound: (() => void) | null = null;
  private onRouteBound: (() => void) | null = null;
  private onSelectionBound: (() => void) | null = null;
  private built = false;

  connectedCallback(): void {
    if (!this.hasAttribute('role')) {
      this.setAttribute('role', 'contentinfo');
    }

    if (!this.built) {
      this.render();
      this.built = true;
    }

    this.onScrollBound = () => this.scheduleUpdate();
    this.onRouteBound = () => {
      this.updateRoute();
      this.scheduleUpdate();
    };
    this.onSelectionBound = () => this.updateMode();

    window.addEventListener('scroll', this.onScrollBound, { passive: true });
    window.addEventListener('resize', this.onScrollBound, { passive: true });
    document.addEventListener('astro:after-swap', this.onRouteBound);
    document.addEventListener('astro:page-load', this.onRouteBound);
    document.addEventListener('selectionchange', this.onSelectionBound);
    window.addEventListener('popstate', this.onRouteBound);

    this.updateMode();
    this.updateRoute();
    this.updateScroll();
  }

  disconnectedCallback(): void {
    if (this.scrollRafId !== null) {
      cancelAnimationFrame(this.scrollRafId);
      this.scrollRafId = null;
    }
    if (this.onScrollBound) {
      window.removeEventListener('scroll', this.onScrollBound);
      window.removeEventListener('resize', this.onScrollBound);
      this.onScrollBound = null;
    }
    if (this.onRouteBound) {
      document.removeEventListener('astro:after-swap', this.onRouteBound);
      document.removeEventListener('astro:page-load', this.onRouteBound);
      window.removeEventListener('popstate', this.onRouteBound);
      this.onRouteBound = null;
    }
    if (this.onSelectionBound) {
      document.removeEventListener('selectionchange', this.onSelectionBound);
      this.onSelectionBound = null;
    }
  }

  private render(): void {
    this.baseMode = (this.getAttribute('mode') ?? 'NORMAL').toUpperCase();
    const owner = this.getAttribute('owner') ?? '';

    const left = document.createElement('div');
    left.className = 'statusline__group statusline__left';

    const modeBadge = document.createElement('span');
    modeBadge.className = 'statusline__mode';
    modeBadge.setAttribute('data-mode', 'normal');
    modeBadge.textContent = this.baseMode;
    left.appendChild(modeBadge);
    this.modeEl = modeBadge;

    const route = document.createElement('nav');
    route.className = 'statusline__route';
    route.setAttribute('aria-label', 'Breadcrumb');
    left.appendChild(route);
    this.routeEl = route;

    const right = document.createElement('div');
    right.className = 'statusline__group statusline__right';

    if (owner) {
      const ownerEl = document.createElement('span');
      ownerEl.className = 'statusline__owner';
      ownerEl.textContent = owner;
      right.appendChild(ownerEl);
    }

    const enc = document.createElement('span');
    enc.className = 'statusline__meta';
    enc.textContent = 'UTF-8';
    right.appendChild(enc);

    const pct = document.createElement('button');
    pct.type = 'button';
    pct.className = 'statusline__pct';
    pct.setAttribute('aria-label', 'Back to top');
    pct.addEventListener('click', () => {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    });
    right.appendChild(pct);
    this.pctEl = pct;

    this.textContent = '';
    this.append(left, right);
  }

  private updateMode(): void {
    if (!this.modeEl) return;
    const sel = window.getSelection();
    const hasSelection = Boolean(sel && !sel.isCollapsed && sel.toString().length > 0);
    if (hasSelection) {
      this.modeEl.textContent = 'VISUAL';
      this.modeEl.setAttribute('data-mode', 'visual');
    } else {
      this.modeEl.textContent = this.baseMode;
      this.modeEl.setAttribute('data-mode', 'normal');
    }
  }

  private updateRoute(): void {
    if (!this.routeEl) return;
    const rootDomain = this.getAttribute('root-domain') ?? 'mirpri.com';
    const rootLabel = this.getAttribute('root-label') ?? 'home';
    const host = this.getAttribute('host') ?? window.location.hostname;
    const segments = buildBreadcrumbSegments(host, window.location.pathname || '/', rootDomain, rootLabel);

    this.routeEl.textContent = '';
    segments.forEach((seg, idx) => {
      if (idx > 0) {
        const slash = document.createElement('span');
        slash.className = 'statusline__slash';
        slash.setAttribute('aria-hidden', 'true');
        slash.textContent = '/';
        this.routeEl!.appendChild(slash);
      }
      if (seg.href) {
        const link = document.createElement('a');
        link.href = seg.href;
        link.textContent = seg.label;
        this.routeEl!.appendChild(link);
      } else {
        const current = document.createElement('span');
        current.className = 'statusline__crumb-current';
        current.setAttribute('aria-current', 'page');
        current.textContent = seg.label;
        this.routeEl!.appendChild(current);
      }
    });
  }

  private scheduleUpdate(): void {
    if (this.scrollRafId !== null) return;
    this.scrollRafId = requestAnimationFrame(() => {
      this.scrollRafId = null;
      this.updateScroll();
    });
  }

  private updateScroll(): void {
    if (!this.pctEl) return;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const y = window.scrollY || 0;
    if (maxScroll <= 4 || y <= 4) {
      this.pctEl.textContent = 'TOP';
    } else if (y >= maxScroll - 4) {
      this.pctEl.textContent = 'BOT';
    } else {
      const pct = Math.min(99, Math.max(1, Math.round((y / maxScroll) * 100)));
      this.pctEl.textContent = `${pct}%`;
    }
  }
}
