import { MirpriShellElement } from './page-shell';
import { ShellNavElement, applyShellTheme, getThemeMode, resolveTheme, type ThemeMode } from './shell-nav';
import { ShellStatuslineElement, buildBreadcrumbSegments, type BreadcrumbSegment } from './statusline';
import { ShellEndMarkElement } from './end-mark';
import { ShellTocElement } from './shell-toc';
import { createOwlSvg, attachOwlBehavior } from './owl-emblem';
import { MIRPRI_ASCII_ART, createAsciiStormElement } from './ascii-storm';
import {
  autoMountShell,
  initAutoMountFromScript,
  type AutoMountOptions,
  type AutoMountNavItem,
} from './auto-mount';

export {
  MirpriShellElement,
  ShellNavElement,
  ShellStatuslineElement,
  ShellEndMarkElement,
  ShellTocElement,
  buildBreadcrumbSegments,
  type BreadcrumbSegment,
  applyShellTheme,
  getThemeMode,
  resolveTheme,
  type ThemeMode,
  createOwlSvg,
  attachOwlBehavior,
  MIRPRI_ASCII_ART,
  createAsciiStormElement,
  autoMountShell,
  initAutoMountFromScript,
  type AutoMountOptions,
  type AutoMountNavItem,
};

/**
 * Registers <mirpri-shell>, <shell-nav>, <shell-statusline>, <shell-end-mark>, and <shell-toc> custom elements safely (idempotent).
 */
export function registerMirpriShell(): void {
  if (typeof window === 'undefined' || !('customElements' in window)) return;

  if (!customElements.get('mirpri-shell')) {
    customElements.define('mirpri-shell', MirpriShellElement);
  }
  if (!customElements.get('shell-nav')) {
    customElements.define('shell-nav', ShellNavElement);
  }
  if (!customElements.get('shell-statusline')) {
    customElements.define('shell-statusline', ShellStatuslineElement);
  }
  if (!customElements.get('shell-end-mark')) {
    customElements.define('shell-end-mark', ShellEndMarkElement);
  }
  if (!customElements.get('shell-toc')) {
    customElements.define('shell-toc', ShellTocElement);
  }
}

// Auto-register in browser environments so dropping in <script src="shell.iife.js"> works immediately
const currentScript =
  typeof document !== 'undefined' ? (document.currentScript as HTMLScriptElement | null) : null;
registerMirpriShell();
initAutoMountFromScript(currentScript);
