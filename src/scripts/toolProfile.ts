const profiles = document.querySelectorAll<HTMLElement>('[data-tool-profile]');

for (const profile of profiles) {
  const tabs = Array.from(
    profile.querySelectorAll<HTMLButtonElement>('[data-profile-tab]'),
  );
  const panels = Array.from(
    profile.querySelectorAll<HTMLElement>('[data-profile-panel]'),
  );
  const tablist = profile.querySelector<HTMLElement>('[data-profile-tablist]');
  const availableTabs = new Set(
    tabs.map((tab) => tab.dataset.profileTab ?? ''),
  );
  const initialTab = profile.dataset.profileInitialTab ?? 'overview';

  const revealTab = (tab: HTMLButtonElement) => {
    if (!tablist) return;

    const listRect = tablist.getBoundingClientRect();
    const tabRect = tab.getBoundingClientRect();
    const safeStart = listRect.left + 24;
    const safeEnd = listRect.right - 24;

    if (tabRect.left < safeStart) {
      tablist.scrollLeft -= safeStart - tabRect.left;
    } else if (tabRect.right > safeEnd) {
      tablist.scrollLeft += tabRect.right - safeEnd;
    }
  };

  const updateTabOverflow = () => {
    if (!tablist) return;
    const overflows = tablist.scrollWidth > tablist.clientWidth + 1;
    tablist.toggleAttribute('data-overflow', overflows);
    if (!overflows) tablist.removeAttribute('data-more-end');
  };

  if (tablist) {
    updateTabOverflow();
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(updateTabOverflow).observe(tablist);
    } else {
      window.addEventListener('resize', updateTabOverflow);
    }

    const needsStaticFade =
      !CSS.supports('animation-timeline', 'scroll()') ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (needsStaticFade) {
      const lastTab = tabs.at(-1);
      if (lastTab && 'IntersectionObserver' in window) {
        const fadeObserver = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              tablist.toggleAttribute(
                'data-more-end',
                entry.intersectionRatio < 1,
              );
            }
          },
          { root: tablist, threshold: 1, rootMargin: '1px' },
        );
        fadeObserver.observe(lastTab);
      } else {
        const updateStaticFade = () => {
          tablist.toggleAttribute(
            'data-more-end',
            tablist.scrollLeft + tablist.clientWidth < tablist.scrollWidth - 1,
          );
        };
        tablist.addEventListener('scroll', updateStaticFade, {
          passive: true,
        });
        updateStaticFade();
      }
    }
  }

  const activate = (id: string, updateHash = true) => {
    if (!availableTabs.has(id)) return;

    tabs.forEach((tab) => {
      const selected = tab.dataset.profileTab === id;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });

    panels.forEach((panel) => {
      const selected = panel.dataset.profilePanel === id;
      panel.toggleAttribute('hidden', !selected);
      if (selected) panel.tabIndex = 0;
      else panel.removeAttribute('tabindex');
    });

    const selectedTab = tabs.find((tab) => tab.dataset.profileTab === id);
    if (selectedTab) revealTab(selectedTab);
    updateTabOverflow();

    document.documentElement.dataset.profileActive = id;

    if (updateHash && location.hash !== `#${id}`) {
      history.replaceState(
        history.state,
        '',
        `${location.pathname}${location.search}#${id}`,
      );
    }
  };

  const hashId = () => {
    try {
      return decodeURIComponent(location.hash.slice(1));
    } catch {
      return location.hash.slice(1);
    }
  };
  const hashTarget = (id: string) =>
    document.getElementById(
      initialTab === 'review' && id === 'faq' ? 'review-faq' : id,
    );
  const activateHashTarget = (fallbackToInitialTab = false) => {
    const id = hashId();
    const target = hashTarget(id);
    const targetTab = target
      ?.closest<HTMLElement>('[data-profile-panel]')
      ?.dataset.profilePanel;
    if (target && targetTab && availableTabs.has(targetTab)) {
      activate(targetTab, false);
      requestAnimationFrame(() =>
        target.scrollIntoView({ block: 'center' }),
      );
      return;
    }
    if (availableTabs.has(id)) activate(id, false);
    else if (fallbackToInitialTab) activate(initialTab, false);
  };
  activateHashTarget(true);

  const moveTabFocus = (tab: HTMLButtonElement) => {
    tabs.forEach((item) => {
      item.tabIndex = item === tab ? 0 : -1;
    });
    tab.focus({ preventScroll: true });
    revealTab(tab);
  };

  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      activate(tab.dataset.profileTab ?? 'overview');
    });
  }

  const activeTablist = profile.querySelector<HTMLElement>('[role="tablist"]');
  activeTablist?.addEventListener('keydown', (event) => {
    if (!(event instanceof KeyboardEvent)) return;
    const current = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (current < 0) return;

    let next = current;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      next = (current + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      next = (current - 1 + tabs.length) % tabs.length;
    } else if (event.key === 'Home') {
      next = 0;
    } else if (event.key === 'End') {
      next = tabs.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    moveTabFocus(tabs[next]);
  });

  activeTablist?.addEventListener('focusout', () => {
    requestAnimationFrame(() => {
      if (activeTablist.contains(document.activeElement)) return;
      const selected = tabs.find(
        (tab) => tab.getAttribute('aria-selected') === 'true',
      );
      if (selected) {
        tabs.forEach((tab) => {
          tab.tabIndex = tab === selected ? 0 : -1;
        });
      }
    });
  });

  profile
    .querySelectorAll<HTMLButtonElement>('[data-profile-open-tab]')
    .forEach((button) => {
      button.addEventListener('click', () => {
        const id = button.dataset.profileOpenTab;
        if (id) activate(id);
      });
    });

  const slug = profile.dataset.profileSlug ?? '';
  const name = profile.dataset.profileName ?? 'tool';
  const saveButton = profile.querySelector<HTMLButtonElement>(
    '[data-profile-save]',
  );
  const compareButton = profile.querySelector<HTMLButtonElement>(
    '[data-profile-compare]',
  );
  const compareLink = profile.querySelector<HTMLAnchorElement>(
    '[data-profile-compare-link]',
  );
  const status = profile.querySelector<HTMLElement>('[data-profile-status]');

  const readList = (key: string, kind: 'local' | 'session') => {
    try {
      const storage = kind === 'local' ? localStorage : sessionStorage;
      const value: unknown = JSON.parse(storage.getItem(key) ?? '[]');
      return Array.isArray(value)
        ? value.filter((item): item is string => typeof item === 'string')
        : [];
    } catch {
      return [];
    }
  };

  let saved = readList('perf-tools-saved', 'local');
  let compared = [...new Set(readList('ptt-compare', 'session'))].slice(0, 3);

  const updateActionState = () => {
    if (saveButton) {
      const isSaved = saved.includes(slug);
      saveButton.setAttribute('aria-pressed', String(isSaved));
      saveButton.title = isSaved
        ? `Remove ${name} from saved tools`
        : `Save ${name}`;
      saveButton.hidden = false;
    }

    if (compareButton) {
      const isCompared = compared.includes(slug);
      compareButton.setAttribute('aria-pressed', String(isCompared));
      compareButton.title = isCompared
        ? `Remove ${name} from comparison`
        : `Add ${name} to compare`;
      compareButton.hidden = false;
    }

    if (compareLink) {
      const visible = compared.length >= 2;
      compareLink.hidden = !visible;
      compareLink.textContent = `Compare ${compared.length}`;
      const target = new URL(
        profile.dataset.profileCompareUrl ?? '/compare',
        location.origin,
      );
      if (visible) target.searchParams.set('tools', compared.join(','));
      else target.searchParams.delete('tools');
      compareLink.href = `${target.pathname}${target.search}`;
      compareLink.title = `Compare ${compared.length} selected tools`;
    }
  };

  const refreshActionState = () => {
    saved = readList('perf-tools-saved', 'local');
    compared = [...new Set(readList('ptt-compare', 'session'))].slice(0, 3);
    updateActionState();
  };

  window.addEventListener('storage', refreshActionState);
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) refreshActionState();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refreshActionState();
  });

  saveButton?.addEventListener('click', () => {
    saved = readList('perf-tools-saved', 'local');
    saved = saved.includes(slug)
      ? saved.filter((item) => item !== slug)
      : [...saved, slug];
    let storageAvailable = true;
    try {
      localStorage.setItem('perf-tools-saved', JSON.stringify(saved));
    } catch {
      storageAvailable = false;
    }
    updateActionState();
    if (status) {
      status.textContent = storageAvailable
        ? saved.includes(slug)
          ? `${name} saved.`
          : `${name} removed from saved tools.`
        : 'This browser could not save the tool.';
    }
  });

  compareButton?.addEventListener('click', () => {
    compared = [...new Set(readList('ptt-compare', 'session'))].slice(0, 3);
    if (compared.includes(slug)) {
      compared = compared.filter((item) => item !== slug);
      if (status) status.textContent = `${name} removed from comparison.`;
    } else if (compared.length >= 3) {
      if (status) status.textContent = 'You can compare up to three tools.';
      return;
    } else {
      compared = [...compared, slug];
      if (status) status.textContent = `${name} added to comparison.`;
    }
    try {
      sessionStorage.setItem('ptt-compare', JSON.stringify(compared));
    } catch {
      if (status)
        status.textContent = 'This browser could not save the comparison.';
    }
    updateActionState();
  });

  updateActionState();

  window.addEventListener('hashchange', () => activateHashTarget());
}
