export interface AutoMountNavItem {
  label: string;
  href: string;
  external?: boolean;
}

export interface AutoMountOptions {
  brand?: string;
  brandHref?: string;
  avatar?: string;
  owner?: string;
  mode?: string;
  contentWidth?: string;
  navWidth?: string;
  nav?: AutoMountNavItem[];
  toc?: boolean;
  endMark?: boolean;
  statusline?: boolean;
  prose?: boolean;
}

declare global {
  interface Window {
    MirpriShellConfig?: AutoMountOptions;
  }
}

const DEFAULT_NAV: AutoMountNavItem[] = [
  { label: 'Home', href: 'https://mirpri.com/' },
  { label: 'Bio', href: 'https://mirpri.com/bio/' },
  { label: 'Blog', href: 'https://blog.mirpri.com', external: true },
  { label: 'Notes', href: 'https://mirpri.com/mirnotes', external: true },
];

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'LINK', 'NOSCRIPT']);

function normalizePath(pathname: string): string {
  return pathname.replace(/\/index\.html$/, '/').replace(/\/$/, '') || '/';
}

function isCurrentLocation(href: string): boolean {
  try {
    const target = new URL(href, window.location.href);
    return (
      target.origin === window.location.origin &&
      normalizePath(target.pathname) === normalizePath(window.location.pathname)
    );
  } catch {
    return false;
  }
}

function isExternalUrl(href: string): boolean {
  try {
    const target = new URL(href, window.location.href);
    return target.origin !== window.location.origin;
  } catch {
    return false;
  }
}

function parseBoolAttr(el: HTMLElement, name: string): boolean | undefined {
  if (!el.hasAttribute(name)) return undefined;
  return el.getAttribute(name) !== 'false';
}

/**
 * Wraps the existing <body> content in <mirpri-shell> with default chrome.
 * Safe & idempotent: does nothing if <mirpri-shell> already exists.
 */
export function autoMountShell(options?: AutoMountOptions): HTMLElement | null {
  if (typeof document === 'undefined' || !document.body) return null;
  if (document.querySelector('mirpri-shell')) return null;

  const config: AutoMountOptions = {
    ...(typeof window !== 'undefined' ? window.MirpriShellConfig : undefined),
    ...options,
  };

  const brand = config.brand ?? 'Mirpri';
  const brandHref = config.brandHref ?? 'https://mirpri.com/';
  const avatar = config.avatar ?? 'owl';
  const owner = config.owner ?? '© 2027 Mirpri';
  const navItems = config.nav ?? DEFAULT_NAV;
  const showToc = config.toc ?? true;
  const showEndMark = config.endMark ?? true;
  const showStatusline = config.statusline ?? true;
  const useProse = config.prose ?? true;

  const shell = document.createElement('mirpri-shell');
  if (config.mode) shell.setAttribute('mode', config.mode);
  if (config.contentWidth) shell.setAttribute('content-width', config.contentWidth);
  if (config.navWidth) shell.setAttribute('nav-width', config.navWidth);

  const nav = document.createElement('shell-nav');
  nav.setAttribute('brand', brand);
  nav.setAttribute('brand-href', brandHref);
  if (avatar) nav.setAttribute('avatar', avatar);

  for (const item of navItems) {
    const a = document.createElement('a');
    a.href = item.href;
    a.textContent = item.label;

    const external = item.external ?? isExternalUrl(item.href);
    if (external) {
      a.target = '_blank';
      a.rel = 'noreferrer';
    } else if (isCurrentLocation(item.href)) {
      a.setAttribute('aria-current', 'page');
    }

    nav.appendChild(a);
  }

  const movableNodes = Array.from(document.body.childNodes).filter((node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      return !SKIP_TAGS.has((node as Element).tagName);
    }
    return true;
  });

  const nonWhitespaceNodes = movableNodes.filter(
    (node) => node.nodeType !== Node.TEXT_NODE || Boolean(node.textContent?.trim())
  );

  let main: HTMLElement;
  if (
    nonWhitespaceNodes.length === 1 &&
    nonWhitespaceNodes[0].nodeType === Node.ELEMENT_NODE &&
    (nonWhitespaceNodes[0] as Element).tagName === 'MAIN'
  ) {
    main = nonWhitespaceNodes[0] as HTMLElement;
    if (useProse) main.classList.add('shell-prose');
  } else {
    main = document.createElement('main');
    if (useProse) main.classList.add('shell-prose');
    for (const node of movableNodes) {
      main.appendChild(node);
    }
  }

  if (showEndMark && !main.querySelector('shell-end-mark')) {
    main.appendChild(document.createElement('shell-end-mark'));
  }

  shell.appendChild(nav);
  shell.appendChild(main);

  if (showStatusline) {
    const statusline = document.createElement('shell-statusline');
    statusline.setAttribute('owner', owner);
    shell.appendChild(statusline);
  }

  if (showToc) {
    shell.appendChild(document.createElement('shell-toc'));
  }

  document.body.prepend(shell);
  return shell;
}

/**
 * Triggers autoMountShell() when the loaded <script> tag carries data-auto.
 */
export function initAutoMountFromScript(script: HTMLScriptElement | null): void {
  if (!script || !script.hasAttribute('data-auto')) return;

  const opts: AutoMountOptions = {};
  const brand = script.getAttribute('data-brand');
  const brandHref = script.getAttribute('data-brand-href');
  const avatar = script.getAttribute('data-avatar');
  const owner = script.getAttribute('data-owner');
  const mode = script.getAttribute('data-mode');
  const contentWidth = script.getAttribute('data-content-width');
  const navWidth = script.getAttribute('data-nav-width');

  if (brand !== null) opts.brand = brand;
  if (brandHref !== null) opts.brandHref = brandHref;
  if (avatar !== null) opts.avatar = avatar;
  if (owner !== null) opts.owner = owner;
  if (mode !== null) opts.mode = mode;
  if (contentWidth !== null) opts.contentWidth = contentWidth;
  if (navWidth !== null) opts.navWidth = navWidth;

  const toc = parseBoolAttr(script, 'data-toc');
  const endMark = parseBoolAttr(script, 'data-end-mark');
  const statusline = parseBoolAttr(script, 'data-statusline');
  const prose = parseBoolAttr(script, 'data-prose');

  if (toc !== undefined) opts.toc = toc;
  if (endMark !== undefined) opts.endMark = endMark;
  if (statusline !== undefined) opts.statusline = statusline;
  if (prose !== undefined) opts.prose = prose;

  const run = () => {
    autoMountShell(opts);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run, { once: true });
  } else {
    run();
  }
}
