import { createOwlSvg } from './owl-emblem';

/**
 * <shell-end-mark> — End-of-page owl emblem with scroll-to-bottom 360° spin & glow.
 * Adapted from mirblog's #end-owl easter egg.
 */
export class ShellEndMarkElement extends HTMLElement {
  private svg: SVGSVGElement | null = null;
  private activated = false;
  private onScrollBound: (() => void) | null = null;
  private onAnimationEndBound: (() => void) | null = null;
  private onClickBound: (() => void) | null = null;
  private built = false;

  connectedCallback(): void {
    if (!this.hasAttribute('aria-hidden')) {
      this.setAttribute('aria-hidden', 'true');
    }

    if (!this.built) {
      const owl = createOwlSvg();
      owl.setAttribute('class', 'shell-end-mark__owl');
      owl.setAttribute('width', '32');
      owl.setAttribute('height', '32');
      this.textContent = '';
      this.appendChild(owl);
      this.svg = owl;
      this.built = true;
    }

    this.onScrollBound = () => this.checkBottom();
    this.onAnimationEndBound = () => {
      this.classList.remove('is-activated');
      this.classList.add('is-settled');
    };
    this.onClickBound = () => this.replay();

    window.addEventListener('scroll', this.onScrollBound, { passive: true });
    window.addEventListener('resize', this.onScrollBound, { passive: true });
    this.svg?.addEventListener('animationend', this.onAnimationEndBound);
    this.svg?.addEventListener('click', this.onClickBound);

    this.checkBottom();
  }

  disconnectedCallback(): void {
    if (this.onScrollBound) {
      window.removeEventListener('scroll', this.onScrollBound);
      window.removeEventListener('resize', this.onScrollBound);
      this.onScrollBound = null;
    }
    if (this.onAnimationEndBound) {
      this.svg?.removeEventListener('animationend', this.onAnimationEndBound);
      this.onAnimationEndBound = null;
    }
    if (this.onClickBound) {
      this.svg?.removeEventListener('click', this.onClickBound);
      this.onClickBound = null;
    }
  }

  private prefersReducedMotion(): boolean {
    return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  }

  private checkBottom(): void {
    if (this.activated) return;
    const y = window.scrollY || 0;
    const atBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 2;
    if (atBottom && y > 12) {
      this.trigger();
    }
  }

  public trigger(): void {
    this.activated = true;
    if (this.prefersReducedMotion()) {
      this.classList.add('is-settled');
      return;
    }
    this.classList.remove('is-settled', 'is-activated');
    void this.offsetWidth;
    this.classList.add('is-activated');
  }

  public replay(): void {
    this.trigger();
  }
}
