import type { Entry } from '../lib/catalog';
export function initSearch(
  root: HTMLElement,
  tools: Entry[],
  updateFilters: () => void,
) {
  const projectBase = root.dataset.base!.replace(/\/$/, '');
  let searchQuery = new URLSearchParams(location.search).get('q')?.trim() || '';
  const update = () => {
    const url = new URL(location.href);
    if (searchQuery) url.searchParams.set('q', searchQuery);
    else url.searchParams.delete('q');
    history.replaceState(history.state, '', url);
  };
  const aiSearch = root.querySelector<HTMLElement>('[data-ai-search]');
  const aiSearchShell = aiSearch?.closest('.ai-search-shell');
  const getAiSearchInput = () =>
    aiSearch?.shadowRoot?.querySelector<HTMLInputElement>('input') ?? null;

  const local = root.querySelector<HTMLElement>('.search')!;
  const query = root.querySelector<HTMLInputElement>('#query')!;
  const toggle = root.querySelector<HTMLButtonElement>(
    '[data-act=toggleSearch]',
  )!;
  function toggleSearch(active = local.hidden === false, focus = true) {
    local.hidden = active;
    aiSearchShell?.toggleAttribute('hidden', !active);
    toggle.setAttribute('aria-pressed', String(active));
    toggle.textContent = active ? 'Local search' : 'AI search';
    if (focus) (active ? getAiSearchInput() : query)?.focus();
  }
  toggleSearch(!!searchQuery, false);
  aiSearch?.addEventListener('input', () => {
    searchQuery = getAiSearchInput()?.value.trim() || '';
    aiSearchShell?.classList.toggle(
      'ai-search-shell--has-query',
      Boolean(searchQuery),
    );
    update();
  });
  if (aiSearch) {
    window.setTimeout(() => {
      if (customElements.get('search-bar-snippet')) return;
      const fallback = aiSearch.querySelector('.ai-search-fallback');
      if (fallback)
        fallback.textContent = 'AI search is temporarily unavailable';
    }, 6000);
    customElements.whenDefined('search-bar-snippet').then(() => {
      const input = getAiSearchInput();
      if (!input || !aiSearch.shadowRoot) return;

      aiSearchShell?.classList.toggle(
        'ai-search-shell--has-query',
        Boolean(searchQuery),
      );
      input.type = 'search';
      input.setAttribute('enterkeyhint', 'search');
      input.setAttribute('autocorrect', 'off');
      input.setAttribute('autocapitalize', 'none');
      input.setAttribute('spellcheck', 'false');

      if (!aiSearch.shadowRoot.querySelector('[data-ptt-search-overrides]')) {
        const style = document.createElement('style');
        style.dataset.pttSearchOverrides = 'true';
        style.textContent = [
          '.search-view{box-sizing:border-box;min-height:48px;border:0!important;border-radius:12px;background:transparent;box-shadow:none!important;}',
          '.search-input-wrapper:has(.search-input:focus-visible){outline:2px solid var(--perf-focus)!important;outline-offset:-2px!important;box-shadow:none!important;}',
          '.search-input:focus{outline:none!important;box-shadow:none!important;}',
          '.button:focus{box-shadow:none!important;}',
          '.button:focus-visible{outline:2px solid var(--perf-focus)!important;outline-offset:-6px!important;box-shadow:none!important;}',
          '.search-input-wrapper{min-width:0;height:48px;padding:0 0 0 12px;gap:8px;border:1px solid var(--perf-line)!important;border-radius:10px!important;background:var(--perf-field);overflow:hidden;}',
          '.search-icon{width:18px;height:18px;margin-left:0;color:var(--perf-muted);}',
          '.search-input{font:inherit;font-size:max(1rem,1em);font-weight:400;height:48px;min-width:0;padding-right:4px;}',
          '.search-view:has(.search-input:placeholder-shown) .search-content{display:none;}',
          '.search-view:has(.search-input:not(:placeholder-shown)) .search-input-wrapper{border-bottom-right-radius:0!important;border-bottom-left-radius:0!important;}',
          '.search-view:has(.search-input:not(:placeholder-shown)) .search-content{position:absolute;inset-inline:0;box-sizing:border-box;max-width:100%;max-height:min(60vh,480px);overscroll-behavior:contain;border:var(--perf-rule);border-top:0;border-radius:0 0 10px 10px;background:var(--perf-paper);color:var(--perf-ink);box-shadow:0 12px 28px rgb(25 28 33 / 0.08);}',
          '@media (max-width:620px){.search-view:has(.search-input:not(:placeholder-shown)) .search-content{position:static;max-height:min(55vh,420px);box-shadow:none;}}',
          '.button{color:var(--ptt-search-button-text,var(--perf-ink));font-family:var(--perf-sans,sans-serif);font-size:14px;font-weight:650;letter-spacing:normal;text-transform:none;}',
          '.button.search-submit-button{height:48px;border:4px solid transparent;border-radius:10px;background-color:var(--search-snippet-primary-color);background-clip:padding-box;padding:0 14px;}',
          '.button.search-submit-button:hover:not(:disabled){background-color:var(--search-snippet-primary-hover);background-clip:padding-box;}',
          'a.search-result-item{min-width:0;max-width:100%;border-radius:0;background:var(--perf-paper);}',
          'a.search-result-item:hover{transform:none;background:var(--perf-tile-hover);}',
          '.search-result-content{min-width:0;}',
          '.search-result-title{color:var(--perf-ink);font-weight:600;}',
          '.search-result-snippet{color:var(--perf-muted);}',
          '.search-result-url,.search-count{color:var(--perf-muted);font-family:var(--perf-sans,sans-serif);}',
          '.search-result-url{overflow-wrap:anywhere;}',
        ].join('');
        aiSearch.shadowRoot.appendChild(style);
      }

      const entityDecoder = document.createElement('textarea');
      const cleanResultText = (value: string) => {
        entityDecoder.innerHTML = value;
        return entityDecoder.value
          .replace(/<[^>]*>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
      };
      const sanitizeResultText = () => {
        aiSearch.shadowRoot
          ?.querySelectorAll('.search-result-title, .search-result-snippet')
          .forEach((element) => {
            const current = element.textContent || '';
            const cleaned = cleanResultText(current);
            if (current !== cleaned) element.textContent = cleaned;
          });
      };
      const resultsWrapper = aiSearch.shadowRoot.querySelector(
        '.search-results-wrapper',
      );
      if (resultsWrapper) {
        new MutationObserver(sanitizeResultText).observe(resultsWrapper, {
          childList: true,
          subtree: true,
          characterData: true,
        });
      }

      if (searchQuery && !input.value) {
        input.value = searchQuery;
        input.dispatchEvent(
          new Event('input', { bubbles: true, composed: true }),
        );
      }
    });
  }
  document.addEventListener('keyup', (event) => {
    if (event.key !== 'Escape') return;
    const input = getAiSearchInput();
    if (!input) return;
    const nextQuery = input.value.trim();
    if (nextQuery === searchQuery) return;
    searchQuery = nextQuery;
    aiSearchShell?.classList.toggle(
      'ai-search-shell--has-query',
      Boolean(searchQuery),
    );
    update();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey)
      return;
    const path = event.composedPath();
    const isTyping = path.some(
      (target) =>
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable),
    );
    if (isTyping || root.querySelector('dialog[open]')) return;
    event.preventDefault();
    if (
      !root.querySelector('dialog[open]') &&
      !root.querySelector('#catalog[hidden]')
    )
      (local.hidden ? getAiSearchInput() : query)?.focus();
  });
  const palette = root.querySelector<HTMLDialogElement>('[data-palette]');
  const paletteInput = root.querySelector<HTMLInputElement>(
    '[data-palette-search]',
  );
  const paletteResults = root.querySelector<HTMLElement>(
    '[data-palette-results]',
  );
  let paletteOpener: HTMLElement | null = null;
  let paletteScrollY = 0;
  let restorePaletteScroll = true;
  const paletteCategories = [...new Set(tools.map((tool) => tool.category))];
  const paletteFilters = (['license', 'deployment', 'status'] as const).flatMap(
    (key) =>
      [...new Set(tools.map((tool) => tool[key]))].map((value) => ({
        label: `Filter: ${value}`,
        key,
        filter: value,
      })),
  );
  const openPalette = () => {
    if (!palette || palette.open || root.querySelector('dialog[open]')) return;
    paletteOpener =
      document.activeElement === aiSearch
        ? getAiSearchInput()
        : (document.activeElement as HTMLElement);
    paletteScrollY = window.scrollY;
    restorePaletteScroll = true;
    if (paletteInput) paletteInput.value = '';
    palette.showModal();
    paletteInput?.focus();
    renderPalette('');
  };
  const closePalette = (restoreScroll = true) => {
    restorePaletteScroll = restoreScroll;
    if (palette?.open) palette.close();
  };
  let paletteIndex = 0;
  const renderPalette = (query: string) => {
    if (!paletteResults) return;
    const toolsEntries = tools.map((tool) => ({
      label: tool.name,
      href: projectBase + '/tools/' + tool.slug + '/',
    }));
    const entries = [
      ...toolsEntries,
      ...paletteCategories.map((cat) => ({
        label: `Category: ${cat}`,
        href: `${projectBase}/categories/${cat.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')}/`,
      })),
      ...paletteFilters,
    ];
    const filtered = entries
      .filter((entry) =>
        entry.label.toLowerCase().includes(query.toLowerCase()),
      )
      .slice(0, 12);
    paletteResults.replaceChildren();
    filtered.forEach((entry, index) => {
      const item = document.createElement('href' in entry ? 'a' : 'button');
      item.className = 'palette-item focus-ring';
      item.textContent = entry.label;
      item.dataset.paletteIndex = String(index);
      if ('href' in entry) (item as HTMLAnchorElement).href = entry.href;
      if ('filter' in entry)
        (item as HTMLButtonElement).addEventListener('click', () => {
          const input = root.querySelector<HTMLInputElement>(
            `#facets [data-key="${entry.key}"][value="${CSS.escape(entry.filter)}"]`,
          );
          if (input) {
            closePalette(false);
            input.checked = true;
            updateFilters();
          } else closePalette();
        });
      paletteResults.append(item);
    });
    paletteIndex = 0;
  };
  const movePalette = (delta: number) => {
    const items = [
      ...(paletteResults?.querySelectorAll<HTMLElement>('.palette-item') || []),
    ];
    if (!items.length) return;
    paletteIndex = (paletteIndex + delta + items.length) % items.length;
    items.forEach((item, index) =>
      item.classList.toggle('selected', index === paletteIndex),
    );
    items[paletteIndex]?.focus();
  };
  paletteInput?.addEventListener('input', () =>
    renderPalette(paletteInput.value),
  );
  root
    .querySelector('[data-palette-close]')
    ?.addEventListener('click', () => closePalette());
  palette?.addEventListener('click', (event) => {
    if (event.target === palette) closePalette();
  });
  paletteInput?.addEventListener('keydown', (event) => {
    const items = [
      ...(paletteResults?.querySelectorAll<HTMLElement>('.palette-item') || []),
    ];
    if (
      (event.key === 'ArrowDown' || event.key === 'ArrowUp') &&
      items.length
    ) {
      event.preventDefault();
      movePalette(event.key === 'ArrowDown' ? 1 : -1);
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      items[paletteIndex]?.click();
    }
  });
  paletteResults?.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      movePalette(event.key === 'ArrowDown' ? 1 : -1);
    }
  });
  palette?.addEventListener('cancel', (event) => {
    event.preventDefault();
    closePalette();
  });
  palette?.addEventListener('close', () => {
    if (paletteOpener) paletteOpener.focus({ preventScroll: true });
    else getAiSearchInput()?.focus({ preventScroll: true });
    if (!restorePaletteScroll) return;
    const scrollY = paletteScrollY;
    const restore = () =>
      window.setTimeout(
        () =>
          requestAnimationFrame(() =>
            window.scrollTo({ top: scrollY, behavior: 'instant' }),
          ),
        0,
      );
    if (matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      let timeout = 0;
      const onTransitionEnd = (event: TransitionEvent) => {
        if (event.target !== palette || event.propertyName !== 'opacity')
          return;
        window.clearTimeout(timeout);
        palette.removeEventListener('transitionend', onTransitionEnd);
        restore();
      };
      palette?.addEventListener('transitionend', onTransitionEnd);
      timeout = window.setTimeout(() => {
        palette?.removeEventListener('transitionend', onTransitionEnd);
        restore();
      }, 260);
    } else restore();
  });
  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openPalette();
    }
  });
  return toggleSearch;
}
