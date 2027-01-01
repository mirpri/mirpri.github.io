/**
 * Interactive Mirpri Owl Emblem
 * Faithful vector geometry from Mirpri's favicon.svg with subtle cursor-tracking
 * pupils and occasional natural blinking.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

export function createOwlSvg(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('width', '28');
  svg.setAttribute('height', '28');
  svg.setAttribute('class', 'shell-nav__owl');
  svg.setAttribute('aria-hidden', 'true');

  svg.innerHTML = `
    <g>
      <path fill="#FFFFFF" stroke="#1c1a17" stroke-width="1.35" stroke-miterlimit="10"
        d="M51.05,12.18v25.91c0,0.13,0,0.26,0,0.38c-0.15,6.92-4.22,12.91-10.16,15.94c-2.65,1.36-5.67,2.13-8.89,2.13c-3.21,0-6.23-0.77-8.88-2.13c-5.92-3.03-10-8.99-10.16-15.89c0-0.12-0.01-0.24-0.01-0.37V12.18c0-2.6,2.18-4.72,4.87-4.72h28.36C48.87,7.46,51.05,9.57,51.05,12.18z"/>
      <g class="owl-eyes">
        <path fill="#1c1a17"
          d="M23.98,14.06c-3.74,0-6.77,3.03-6.77,6.77c0,3.74,3.03,6.77,6.77,6.77s6.77-3.03,6.77-6.77C30.75,17.1,27.72,14.06,23.98,14.06z M23.98,26.13c-2.92,0-5.29-2.37-5.29-5.29c0-2.92,2.37-5.29,5.29-5.29s5.29,2.37,5.29,5.29C29.27,23.76,26.9,26.13,23.98,26.13z"/>
        <path fill="#1c1a17"
          d="M43.97,14.06H35.5c-1.4,0-2.54,1.14-2.54,2.54v4.23c0,3.74,3.03,6.77,6.77,6.77c3.74,0,6.77-3.03,6.77-6.77V16.6C46.51,15.2,45.37,14.06,43.97,14.06z M39.74,26.13c-2.92,0-5.29-2.37-5.29-5.29c0-2.92,2.37-5.29,5.29-5.29c2.92,0,5.29,2.37,5.29,5.29C45.03,23.76,42.66,26.13,39.74,26.13z"/>
        <circle class="owl-pupil" fill="#1c1a17" cx="23.98" cy="20.84" r="4.1"/>
        <circle class="owl-pupil" fill="#1c1a17" cx="39.74" cy="20.84" r="4.1"/>
      </g>
      <path fill="#1c1a17"
        d="M38.02,31.94l-4.71,5.54c-0.69,0.81-1.94,0.81-2.62,0l-4.71-5.54c-0.95-1.12-0.15-2.84,1.31-2.84h9.41C38.17,29.1,38.97,30.82,38.02,31.94z"/>
      <path fill="#1c1a17"
        d="M51,37.7c0,0.05,0,0.09,0,0.14c-0.01,0.41-0.03,0.83-0.07,1.23c0,0.05-0.01,0.09-0.01,0.14c-0.01,0.08-0.02,0.17-0.03,0.25c0,0.01,0,0.02,0,0.03c-0.01,0.11-0.03,0.22-0.04,0.33c-0.01,0.1-0.03,0.2-0.04,0.3c-0.01,0.1-0.03,0.2-0.04,0.3c-0.95,6.03-4.72,11.13-9.93,13.88c-0.13,0.07-0.26,0.13-0.39,0.2V38.03c0-2.91,2.36-5.28,5.28-5.28C48.54,32.75,50.83,34.94,51,37.7z"/>
      <path fill="#1c1a17"
        d="M13,37.7c0,0.05,0,0.09,0,0.14c0.01,0.41,0.03,0.83,0.07,1.23c0,0.05,0.01,0.09,0.01,0.14c0.01,0.08,0.02,0.17,0.03,0.25c0,0.01,0,0.02,0,0.03c0.01,0.11,0.03,0.22,0.04,0.33c0.01,0.1,0.03,0.2,0.04,0.3c0.01,0.1,0.03,0.2,0.04,0.3c0.95,6.03,4.72,11.13,9.93,13.88c0.13,0.07,0.26,0.13,0.39,0.2V38.03c0-2.91-2.36-5.28-5.28-5.28C15.46,32.75,13.17,34.94,13,37.7z"/>
    </g>
  `;

  return svg;
}

export function attachOwlBehavior(svg: SVGSVGElement): () => void {
  if (typeof window === 'undefined') return () => {};
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return () => {};
  }

  const eyesGroup = svg.querySelector<SVGGElement>('.owl-eyes');
  const pupils = Array.from(svg.querySelectorAll<SVGCircleElement>('.owl-pupil'));

  let rafId: number | null = null;
  let pointerX = 0;
  let pointerY = 0;
  let blinkTimer: number | null = null;
  let unblinkTimer: number | null = null;
  let disposed = false;

  const setPupils = (dx: number, dy: number) => {
    const transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`;
    for (const p of pupils) {
      p.style.transform = transform;
    }
  };

  const applyTracking = () => {
    rafId = null;
    if (disposed || !svg.isConnected) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height * 0.34;
    const vx = pointerX - cx;
    const vy = pointerY - cy;
    const dist = Math.hypot(vx, vy) || 1;
    const maxOffset = 1.55;
    const strength = Math.min(1, dist / 180);
    const dx = (vx / dist) * maxOffset * strength;
    const dy = (vy / dist) * maxOffset * strength;
    setPupils(dx, dy);
  };

  const onPointerMove = (e: PointerEvent) => {
    pointerX = e.clientX;
    pointerY = e.clientY;
    if (rafId === null) {
      rafId = requestAnimationFrame(applyTracking);
    }
  };

  const onDocumentLeave = () => {
    setPupils(0, 0);
  };

  const finePointer = !window.matchMedia?.('(pointer: coarse)').matches;
  if (finePointer) {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onDocumentLeave, { passive: true });
  }

  const scheduleBlink = () => {
    if (disposed) return;
    const delay = 4500 + Math.random() * 4000;
    blinkTimer = window.setTimeout(() => {
      if (disposed) return;
      if (!document.hidden && eyesGroup) {
        eyesGroup.classList.add('is-blinking');
        unblinkTimer = window.setTimeout(() => {
          eyesGroup.classList.remove('is-blinking');
          unblinkTimer = null;
          scheduleBlink();
        }, 120);
      } else {
        scheduleBlink();
      }
    }, delay);
  };

  scheduleBlink();

  return () => {
    disposed = true;
    if (finePointer) {
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onDocumentLeave);
    }
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (blinkTimer !== null) {
      window.clearTimeout(blinkTimer);
      blinkTimer = null;
    }
    if (unblinkTimer !== null) {
      window.clearTimeout(unblinkTimer);
      unblinkTimer = null;
    }
  };
}
