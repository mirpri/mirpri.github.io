/**
 * Original v2 MIRPRI ASCII character storm (ported from NewHomepage/components/Dashboard.tsx).
 * Runs in the exposed background canvas above the lowered paper sheet in homepage mode.
 */

export const MIRPRI_ASCII_ART = [
  '  :::   :::   ::::::::::: :::::::::  :::::::::  :::::::::  :::::::::::',
  ' :+:+: :+:+:      :+:     :+:    :+: :+:    :+: :+:    :+:     :+:',
  '+:+ +:+:+ +:+     +:+     +:+    +:+ +:+    +:+ +:+    +:+     +:+',
  '+#+  +:+  +#+     +#+     +#++:++#:  +#++:++#+  +#++:++#:      +#+',
  '+#+       +#+     +#+     +#+    +#+ +#+        +#+    +#+     +#+',
  '#+#       #+#     #+#     #+#    #+# #+#        #+#    #+#     #+#',
  '###       ### ########### ###    ### ###        ###    ### ###########',
].join('\n');

const GLITCH_CHARS = ['$', '@', '#', '%', '&', '!', '?', '<', '>', '/', '\\', '|', '[', ']', '{', '}'];

export function createAsciiStormElement(): { el: HTMLElement; destroy: () => void } {
  const hero = document.createElement('div');
  hero.className = 'shell-home-hero';
  hero.setAttribute('aria-hidden', 'true');

  const pre = document.createElement('pre');
  pre.className = 'shell-home-storm';
  pre.textContent = MIRPRI_ASCII_ART;
  hero.appendChild(pre);

  const prefersReduced =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  if (prefersReduced) {
    return { el: hero, destroy: () => {} };
  }

  const initialLines = MIRPRI_ASCII_ART.split('\n');
  const maxWidth = Math.max(...initialLines.map((l) => l.length));
  const cycle = maxWidth + 40;

  let currentLines = initialLines.slice();
  let frame = 0;

  const interval = window.setInterval(() => {
    if (document.hidden || window.scrollY > 420) return;

    frame++;
    const pos = (frame % cycle) - 20;
    const cycleIndex = Math.floor(frame / cycle);
    const isRecovery = cycleIndex % 2 !== 0;

    currentLines = currentLines.map((line, y) => {
      if (!line) return line;
      let next = '';
      for (let x = 0; x < line.length; x++) {
        const ch = line[x];
        if (ch === ' ') {
          next += ch;
          continue;
        }
        const dist = x - pos;
        if (dist >= 0 && dist < 12) {
          next += GLITCH_CHARS[Math.floor(Math.random() * GLITCH_CHARS.length)];
        } else if (isRecovery && dist < 0) {
          next += initialLines[y][x];
        } else {
          next += ch;
        }
      }
      return next;
    });

    pre.textContent = currentLines.join('\n');
  }, 40);

  return {
    el: hero,
    destroy: () => {
      window.clearInterval(interval);
    },
  };
}
