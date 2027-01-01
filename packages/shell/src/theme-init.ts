(() => {
  const w = window as Window & { __mirpriThemeInit?: boolean };
  const applyTheme = () => {
    try {
      const saved = localStorage.getItem('mirpri-shell-theme');
      const mode = saved === 'light' || saved === 'dark' || saved === 'auto' ? saved : 'auto';
      const theme =
        mode === 'auto'
          ? window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
          : mode;
      document.documentElement.setAttribute('data-theme-mode', mode);
      document.documentElement.setAttribute('data-theme', theme);
    } catch {}
  };

  applyTheme();

  if (!w.__mirpriThemeInit) {
    w.__mirpriThemeInit = true;
    document.addEventListener('astro:after-swap', applyTheme);
  }
})();
