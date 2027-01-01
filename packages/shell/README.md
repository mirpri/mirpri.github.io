# @mirpri/shell

Framework-agnostic page skeleton shared across `mirpri.com`, `blog.mirpri.com`, and future projects.

## Components

- `<mirpri-shell>` — Centered paper sheet on desktop + full-bleed mobile layout (`content-width`, `nav-width`, `mode="home"`)
- `<shell-nav>` — Top transparent bar that morphs into a floating Material island on scroll (`brand`, `brand-href`, `avatar="owl"`, `monogram`, `theme-toggle`)
- `<shell-statusline>` — Fixed bottom Neovim-inspired status bar with `NORMAL`/`VISUAL` mode indicator, domain-aware clickable breadcrumb (`root-domain`, `root-label`, `host`), copyright (`owner`), encoding, and click-to-top progress (`TOP` / `XX%` / `BOT`)
- `<shell-end-mark>` — End-of-page owl emblem with orthographic spin & glow on scroll-to-bottom
- `<shell-toc>` — Whisper-quiet right-margin Table of Contents on desktop (`>= 1280px`)

## Quick Usage (Plain HTML / Any Subdomain)

### Auto Mode (Zero Wrapper Markup)

Drop these lines in `<head>` and write normal HTML inside `<body>` — `@mirpri/shell` automatically wraps the page in `<mirpri-shell>`, `<shell-nav>`, `<main class="shell-prose">`, `<shell-end-mark>`, `<shell-statusline>`, and `<shell-toc>`:

```html
<link rel="stylesheet" href="https://mirpri.com/shell/shell.css" />
<script src="https://mirpri.com/shell/theme-init.js"></script>
<script src="https://mirpri.com/shell/shell.iife.js" data-auto defer></script>
```

Optional overrides on the `<script data-auto>` tag: `data-brand`, `data-brand-href`, `data-avatar`, `data-owner`, `data-mode="home"`, `data-content-width`, `data-nav-width`, `data-toc="false"`, `data-end-mark="false"`, `data-statusline="false"`, `data-prose="false"`, or define `window.MirpriShellConfig = { nav: [...] }` before the script runs.

### Explicit Markup Mode (Astro / React / Custom Layouts)

```html
<link rel="stylesheet" href="https://mirpri.com/shell/shell.css" />
<script src="https://mirpri.com/shell/theme-init.js"></script>
<script src="https://mirpri.com/shell/shell.iife.js" defer></script>

<mirpri-shell>
  <shell-nav brand="Mirpri" avatar="owl" brand-href="/">
    <a href="/" aria-current="page">Home</a>
    <a href="/bio/">Bio</a>
  </shell-nav>

  <main class="shell-prose">
    <h1>Page Title</h1>
    <p>Content goes here.</p>
    <shell-end-mark></shell-end-mark>
  </main>

  <shell-statusline owner="© 2027 Mirpri"></shell-statusline>
  <shell-toc></shell-toc>
</mirpri-shell>
```

## Theme & Layout Overrides

```css
:root {
  --shell-accent: #0f766e;
  --shell-sheet-max-width: 920px;
  --shell-nav-max-width: 1120px;
}
```
