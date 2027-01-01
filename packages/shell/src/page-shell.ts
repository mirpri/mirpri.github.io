import { createAsciiStormElement } from './ascii-storm';

/**
 * <mirpri-shell> — Structural Page Shell Custom Element
 *
 * Uses Light DOM so static HTML / SSR (Astro, Next.js, plain HTML) renders
 * with zero FOUC and full CSS custom property theming.
 *
 * Attributes:
 *   mode="home" | home  Lowers the initial paper sheet and displays the v2 MIRPRI ASCII storm above it.
 *   content-width       Override --shell-sheet-max-width
 *   nav-width           Override --shell-nav-max-width
 */
export class MirpriShellElement extends HTMLElement {
  private stormCleanup: (() => void) | null = null;

  connectedCallback(): void {
    // Allow optional layout width overrides via attributes
    const contentWidth = this.getAttribute('content-width');
    if (contentWidth) {
      this.style.setProperty('--shell-sheet-max-width', contentWidth);
    }
    const navWidth = this.getAttribute('nav-width');
    if (navWidth) {
      this.style.setProperty('--shell-nav-max-width', navWidth);
    }

    const isHome = this.hasAttribute('home') || this.getAttribute('mode') === 'home';
    if (isHome && !this.querySelector('.shell-home-hero')) {
      const { el, destroy } = createAsciiStormElement();
      this.stormCleanup = destroy;
      this.prepend(el);
    }
  }

  disconnectedCallback(): void {
    this.stormCleanup?.();
    this.stormCleanup = null;
  }
}
