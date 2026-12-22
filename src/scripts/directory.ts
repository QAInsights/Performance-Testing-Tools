import {
  batchSize,
  createState,
  groups,
  queryKey,
  sortLabels,
  labels,
  results as filterResults,
  type Entry,
  type Profile,
  type Filter,
  type Facet,
} from '../lib/catalog';
import {
  filterGroups,
  collection,
  icon,
  esc,
  logo,
  facts,
  external,
  facetOptions,
} from '../lib/catalogView';
import { initSearch } from './directorySearch';
const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const all = <T extends HTMLElement = HTMLElement>(selector: string) =>
  Array.from(document.querySelectorAll<T>(selector));
const root = $('[data-directory]');
const category = root.dataset.category;
const base = root.dataset.base!;
// Comparison picks span categories. Scope only the displayed results and filters.
const catalog: Entry[] = JSON.parse($('#directory-index').textContent!);
const tools = category
  ? catalog.filter((tool) => tool.category === category)
  : catalog;
const state = createState();
const find = (slug: string) => catalog.find((t) => t.slug === slug)!;
const results = (tab?: string) => filterResults(tools, state, undefined, tab);
const sheet = $<HTMLDialogElement>('#sheet');
const mobile = matchMedia('(max-width:960px)');
let filterDraft: Filter[] = [],
  delay: ReturnType<typeof setTimeout>;
const params = new URLSearchParams(location.search);
const requestedTab = params.get('tab');
state.tab = Array.from(
  document.querySelectorAll<HTMLElement>('[data-tab]'),
).some((tab) => tab.dataset.tab === requestedTab)
  ? (requestedTab ?? 'All tools')
  : 'All tools';
const directoryReturnKey = 'ptt-directory-return';
type DirectoryReturn = {
  href: string;
  loaded: number;
  scrollY: number;
  tab: string;
  layout: string;
};
const isBackForward = () =>
  (
    performance.getEntriesByType('navigation')[0] as
      | PerformanceNavigationTiming
      | undefined
  )?.type === 'back_forward';
function takeDirectoryReturn(): DirectoryReturn | null {
  try {
    const saved = JSON.parse(
      sessionStorage.getItem(directoryReturnKey) || 'null',
    ) as Partial<DirectoryReturn> | null;
    sessionStorage.removeItem(directoryReturnKey);
    if (
      !saved ||
      !isBackForward() ||
      saved.href !== location.href ||
      !Number.isInteger(saved.loaded) ||
      !Number.isFinite(saved.scrollY)
    )
      return null;
    return saved as DirectoryReturn;
  } catch {
    return null;
  }
}
const directoryReturn = takeDirectoryReturn();
const requestedSort = params.get('sort');
if (requestedSort && Object.hasOwn(sortLabels, requestedSort))
  state.sort = requestedSort;
state.query = params.get('search') || '';
for (const k of groups) {
  const values = facetOptions(tools, k);
  for (const v of new Set(params.getAll(queryKey(k)))) {
    if (values.includes(v)) state.filter.push({ k, v });
  }
}
function storedIds(key: string, session = false): string[] {
  try {
    const storage = session ? sessionStorage : localStorage;
    const ids: unknown = JSON.parse(storage.getItem(key) || '[]');
    return Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}
state.saved = storedIds('perf-tools-saved');
const rig = isBackForward()
  ? storedIds('ptt-compare', true)
  : (params.get('rig')?.split(',') ?? storedIds('ptt-compare', true));
state.picked = [...new Set(rig)].filter((id) => find(id)).slice(0, 3);
function syncUrl() {
  const params = new URLSearchParams(location.search);
  for (const k of groups) params.delete(queryKey(k));
  for (const { k, v } of state.filter) params.append(queryKey(k), v);
  const update = (key: string, value: string) =>
    value ? params.set(key, value) : params.delete(key);
  update('search', state.query);
  update('sort', state.sort === 'default' ? '' : state.sort);
  update('rig', state.picked.join(','));
  update('tab', state.tab === 'All tools' ? '' : state.tab);
  const query = params.toString();
  history.replaceState(
    history.state,
    '',
    location.pathname + (query ? '?' + query : '') + location.hash,
  );
}
let loaded = Math.min(batchSize, tools.length);
let revision = 0;
let autoPaused = false;
let restoringDirectory = Boolean(directoryReturn);
let restoredScrollY: number | null = null;
let fillSequence = 0;
const pending = new Map<number, Promise<void>>();
const moreButton = $<HTMLButtonElement>('[data-act=more]');
const progress = $('#progress');
window.addEventListener('pagehide', () => {
  try {
    sessionStorage.setItem(
      directoryReturnKey,
      JSON.stringify({
        href: location.href,
        loaded,
        scrollY: window.scrollY,
        tab: state.tab,
        layout: $('#tiles').className,
      }),
    );
  } catch {
    /* Storage may be blocked. */
  }
});
function loadBatch(batch: number) {
  if (!pending.has(batch)) {
    const request = async () => {
      // Astro dev applies trailingSlash to dynamic routes. Static hosts serve the file directly.
      const path = `${base}catalog/${batch}.json`;
      const response = await fetch(import.meta.env.DEV ? path + '/' : path);
      if (!response.ok) throw Error(String(response.status));
      const records: Record<string, Profile> = await response.json();
      for (const tool of catalog) {
        if (tool.batch === batch) {
          if (!Object.hasOwn(records, tool.slug))
            throw Error('Catalog data changed');
          tool.profile = records[tool.slug];
        }
      }
    };
    pending.set(
      batch,
      request().catch((error) => {
        pending.delete(batch);
        throw error;
      }),
    );
  }
  return pending.get(batch)!;
}
function prefetchNextBatch(rows: Entry[]) {
  const batches = [
    ...new Set(
      rows
        .slice(loaded, loaded + batchSize)
        .filter((tool) => !tool.profile)
        .map((tool) => tool.batch),
    ),
  ];
  if (!batches.length) return;
  const prefetch = () => {
    void Promise.all(batches.map(loadBatch)).catch(() => {});
  };
  const idleWindow = window as Window & {
    requestIdleCallback?: (
      callback: () => void,
      options?: { timeout: number },
    ) => number;
  };
  if (typeof idleWindow.requestIdleCallback === 'function')
    idleWindow.requestIdleCallback(prefetch, { timeout: 1000 });
  else window.setTimeout(prefetch, 0);
}
function removeSkeletons(fillId?: number) {
  all<HTMLElement>('.skeleton[data-fill]').forEach((skeleton) => {
    if (fillId === undefined || skeleton.dataset.fill === String(fillId))
      skeleton.remove();
  });
}
async function fill(rows: Entry[], replace = false, manual = false) {
  // Ignore a late response after a search, sort or filter change.
  const token = revision;
  const start = replace ? 0 : loaded;
  const next = rows.slice(start, start + batchSize);
  const tiles = $('#tiles');
  const fillId = ++fillSequence;
  removeSkeletons();
  const skeletonCount = Math.min(rows.length - start, batchSize);
  if (skeletonCount > 0)
    tiles.insertAdjacentHTML(
      'beforeend',
      Array.from(
        { length: skeletonCount },
        () =>
          `<div class="tile skeleton" data-fill="${fillId}" aria-hidden="true"></div>`,
      ).join(''),
    );
  moreButton.disabled = true;
  tiles.setAttribute('aria-busy', 'true');
  try {
    await Promise.all(
      [...new Set(next.filter((t) => !t.profile).map((t) => t.batch))].map(
        loadBatch,
      ),
    );
    // A jump to the footer can pause scrolling while this batch is in flight.
    if (token !== revision || (!replace && autoPaused)) return;
    removeSkeletons(fillId);
    if (!start) tiles.innerHTML = collection(next, state);
    else tiles.insertAdjacentHTML('beforeend', collection(next, state));
    loaded = start + next.length;
    moreButton.hidden = loaded >= rows.length;
    moreButton.innerHTML = 'Load more ' + icon('down', 16);
    progress.textContent =
      loaded + ' of ' + rows.length + (rows.length === 1 ? ' tool' : ' tools');
    if (!replace) $('#announce').textContent = progress.textContent;
    if (manual)
      tiles.children[start]?.querySelector<HTMLElement>('h2 a')?.focus();
    prefetchNextBatch(rows);
    if (next.length && observer && scrollY > 0 && !restoringDirectory) {
      observer.unobserve(moreButton);
      if (!moreButton.hidden) observer.observe(moreButton);
    }
  } catch {
    if (token !== revision || (!replace && autoPaused)) return;
    progress.textContent = 'Could not load tools.';
    $('#announce').textContent = progress.textContent;
    moreButton.hidden = false;
    moreButton.textContent = 'Retry';
    autoPaused = true;
  } finally {
    removeSkeletons(fillId);
    if (token === revision) {
      moreButton.disabled = false;
      tiles.removeAttribute('aria-busy');
    }
  }
}
function appendBatch(manual: boolean) {
  if (moreButton.disabled || moreButton.hidden || restoringDirectory) return;
  fill(results(), false, manual);
}
const observer =
  'IntersectionObserver' in window
    ? new IntersectionObserver(
        (entries) => {
          if (
            entries.at(-1)?.isIntersecting &&
            !autoPaused &&
            !restoringDirectory &&
            !sheet.open &&
            !$('#footer').contains(document.activeElement)
          )
            appendBatch(false);
        },
        { rootMargin: '0px 0px 1200px' },
      )
    : null;
function jumpFooter() {
  observer?.disconnect();
  autoPaused = true;
  const footer = $('#footer');
  footer.focus({ preventScroll: true });
  footer.scrollIntoView();
}
document.addEventListener('focusin', (e) => {
  if ($('#footer').contains(e.target as Node)) autoPaused = true;
});
window.addEventListener(
  'scroll',
  () => {
    if (restoringDirectory) return;
    if (restoredScrollY !== null) {
      if (window.scrollY === restoredScrollY) return;
      restoredScrollY = null;
    }
    if (scrollY > 0 && !autoPaused && !restoringDirectory && !moreButton.hidden)
      observer?.observe(moreButton);
    if (
      autoPaused &&
      $('#footer').getBoundingClientRect().top > innerHeight + 340
    )
      autoPaused = false;
  },
  { passive: true },
);

function updateFilters() {
  const root = $('#facets');
  const expanded = all('#facets details[open]').map((d) => d.dataset.group);
  const active = root.contains(document.activeElement)
    ? document.activeElement
    : null;
  const scroll = $('#filters').scrollTop;
  root.innerHTML = filterGroups(tools, state, category);
  all<HTMLDetailsElement>('#facets details').forEach(
    (d) => (d.open = expanded.includes(d.dataset.group)),
  );
  if (active instanceof HTMLInputElement)
    $(
      `#facets [data-key="${active.dataset.key}"][value="${CSS.escape(active.value)}"]`,
    )?.focus({ preventScroll: true });
  $('#filters').scrollTop = scroll;
  $('.filterHead .clear').hidden = !state.filter.length;
}
function pop(element: HTMLElement) {
  if (!matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
  element.classList.remove('pop');
  void element.offsetWidth;
  element.classList.add('pop');
}
function setCount(element: HTMLElement, count: number) {
  const value = String(count || '');
  if (element.dataset.count !== undefined && element.dataset.count !== value)
    pop(element);
  element.dataset.count = value;
  element.textContent = value;
}
function updateSaved() {
  const n = tools.filter((tool) => state.saved.includes(tool.slug)).length;
  setCount($('#savedCount'), n);
  $('.saves').setAttribute('aria-pressed', String(state.tab === 'Saved'));
  $('.saves').setAttribute('aria-label', 'Saved tools (' + n + ')');
  all('[data-save]').forEach((el) => {
    const t = find(el.dataset.save!);
    const on = state.saved.includes(t.slug);
    el.setAttribute('aria-pressed', String(on));
    el.title = (on ? 'Unsave ' : 'Save ') + t.name;
    el.innerHTML = icon(on ? 'saved' : 'save');
  });
}
function persistComparison() {
  try {
    sessionStorage.setItem('ptt-compare', JSON.stringify(state.picked));
  } catch {
    /* Storage may be blocked. */
  }
}
if (params.has('rig')) persistComparison();
function syncComparison() {
  const n = state.picked.length;
  setCount($('#pickCount'), n);
  all<HTMLInputElement>('[data-compare]').forEach((el) => {
    el.checked = state.picked.includes(el.dataset.compare!);
  });
  const tray = $('#tray');
  tray.classList.toggle('visible', n > 0);
  tray.inert = n === 0;
  tray.setAttribute('aria-hidden', String(n === 0));
  $('[data-compare-count]').textContent = n + ' of 3 selected';
  $('[data-compare-chips]').innerHTML = state.picked
    .map(
      (id) =>
        `<button aria-label="Remove ${esc(find(id).name)}" data-remove="${id}">${esc(find(id).name)} ${icon('close', 16)}</button>`,
    )
    .join('');
  $('[data-open-compare]').innerHTML =
    (n > 1 ? 'Compare' : 'Add tool') + icon('next', 16);
  syncUrl();
}
window.addEventListener('pageshow', (event) => {
  if (!event.persisted && !isBackForward()) return;
  state.picked = [...new Set(storedIds('ptt-compare', true))]
    .filter((id) => find(id))
    .slice(0, 3);
  syncComparison();
});
function render() {
  revision++;
  observer?.disconnect();
  autoPaused = false;
  loaded = 0;
  const rows = results();
  $<HTMLInputElement>('#query').value = state.query;
  $<HTMLSelectElement>('#order').value = state.sort;
  all('[data-tab]').forEach((b) => {
    b.setAttribute('aria-pressed', String(state.tab === b.dataset.tab));
    b.querySelector('span')!.textContent = String(
      results(b.dataset.tab).length,
    );
  });
  $('#tiles').replaceChildren();
  const loading = fill(rows, true);
  const chips = $('#refinements');
  const filtered = !!(
    state.query ||
    state.filter.length ||
    state.tab === 'Saved'
  );
  chips.hidden = !filtered;
  chips.innerHTML = `<b>${rows.length} ${rows.length === 1 ? 'tool' : 'tools'}</b>${state.tab === 'Saved' ? `<button data-act="saved">Saved ${icon('close', 16)}</button>` : ''}
 ${state.filter.map((f, i) => `<button data-clear="${i}" title="Remove ${labels[f.k]} filter">${esc(f.v)} ${icon('close', 15)}</button>`).join('')}
 ${state.query || state.filter.length ? '<button class="clear" data-act="reset">Reset</button>' : ''}`;
  updateFilters();
  syncComparison();
  updateSaved();
  clearTimeout(delay);
  delay = setTimeout(
    () => ($('#announce').textContent = rows.length + ' results'),
    250,
  );
  return loading;
}
async function restoreDirectory(saved: DirectoryReturn) {
  restoringDirectory = true;
  observer?.disconnect();
  const rows = results();
  const target = Math.min(saved.loaded, rows.length);
  while (loaded < target) {
    const before = loaded;
    await fill(rows);
    if (loaded === before) break;
  }
  window.scrollTo(0, Math.max(0, saved.scrollY));
  requestAnimationFrame(() => {
    restoredScrollY = window.scrollY;
    restoringDirectory = false;
  });
}
let feedbackTimer: ReturnType<typeof setTimeout>;
function pick(id: string) {
  if (state.picked.includes(id))
    state.picked = state.picked.filter((x) => x !== id);
  else if (state.picked.length < 3) state.picked.push(id);
  else {
    const feedback = $('[data-compare-feedback]');
    feedback.hidden = false;
    feedback.textContent = 'Maximum 3 tools';
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => (feedback.hidden = true), 2200);
  }

  persistComparison();
  syncComparison();
  $('#announce').textContent = state.picked.length + ' of 3 selected';
}
function modal(title: string, html: string, cls = '') {
  sheet.className = cls;
  sheet.innerHTML = `<div class="row top"><h2 id="dialogTitle">${title}</h2><form method="dialog"><button aria-label="Close" autofocus>${icon('close', 23)}</button></form></div><div class="inside">${html}</div>`;
  if (!sheet.open) sheet.showModal();
  else $('dialog .top button').focus();
  sheet.scrollTop = 0;
}
function showChoices(limit = batchSize) {
  const query = $<HTMLInputElement>('#lookup').value.trim().toLowerCase();
  const selected = state.picked.map(find);
  const choices = [...new Set([...selected, ...results(), ...catalog])].filter(
    (t) => t.name.toLowerCase().includes(query),
  );
  $('.choices').innerHTML =
    choices
      .slice(0, limit)
      .map(
        (t) =>
          `<button data-add="${t.slug}">${logo(t)}${esc(t.name)} ${icon(selected.includes(t) ? 'close' : 'plus')}</button>`,
      )
      .join('') +
    (choices.length > limit
      ? '<button data-act="choiceMore">Load more</button>'
      : choices.length
        ? ''
        : '<p>No matching tools</p>');
}
async function compare() {
  const selected = state.picked.map(find);
  if (selected.length < 2) {
    modal(
      'Compare tools',
      `<p>${selected.length ? 'Choose a second tool to compare with ' + esc(selected[0].name) + '.' : 'Choose up to three tools.'}</p>
 <label class="search">${icon('search')}<input type="search" id="lookup" placeholder="Find a tool" aria-label="Find a tool to compare"></label>
 <div class="choices"></div>`,
    );
    showChoices();
    return;
  }
  const selection = state.picked.join(',');
  try {
    await Promise.all(
      selected.filter((t) => !t.profile).map((t) => loadBatch(t.batch)),
    );
  } catch {
    modal(
      'Comparison unavailable',
      '<button data-act="compare">Retry</button>',
    );
    return;
  }
  if (selection !== state.picked.join(',')) return;
  const headings = selected
    .map(
      (t) =>
        `<th scope="col">${logo(t)}<span class="compareName">${esc(t.name)}</span><button data-add="${t.slug}" class="reset" aria-label="Remove ${esc(t.name)}">Remove</button></th>`,
    )
    .join('');
  const rows = [...Object.keys(facts(selected[0])), 'Source']
    .map((k) => {
      const values = selected.map((t) =>
        k === 'Source' ? external(t.profile!.url, 'Website') : esc(facts(t)[k]),
      );
      return `<tbody class="${new Set(values).size === 1 ? 'same' : ''}"><tr class="compact"><th scope="rowgroup" colspan="${selected.length}">${k}</th></tr><tr><th class="regular" scope="row">${k}</th>${values.map((v) => `<td>${v}</td>`).join('')}</tr></tbody>`;
    })
    .join('');
  modal(
    'Compare tools',
    `<div class="row"><label><input type="checkbox" id="differences">Differences only</label></div>
 <div class="tablewrap" role="region" tabindex="0" aria-label="Tool comparison"><table><caption class="sr">Side-by-side comparison</caption><thead><tr><th class="regular" scope="col">Tool</th>${headings}</tr></thead>${rows}</table></div>
 <div class="row"><a href="${base}compare/?tools=${selection}">Full comparison ${icon('next', 16)}</a><button class="primary" data-act="close">Close</button></div>`,
    'comparison',
  );
}
function navigate(tab: string) {
  sheet.close();
  state.tab = tab;
  state.filter = [];
  state.query = '';
  render();
  window.scrollTo(0, 0);
}
function collapse(value: boolean) {
  $('#catalog').classList.toggle('collapsed', value);
  $('.reveal').setAttribute('aria-expanded', String(!value));
  $('[data-act="collapse"]').setAttribute('aria-expanded', String(!value));
  $(value ? '.reveal' : '[data-act="collapse"]').focus({ preventScroll: true });
}
function changeFilter(list: Filter[], input: HTMLInputElement) {
  const k = input.dataset.key as Facet,
    v = input.value;
  return input.checked
    ? [...list, { k, v }]
    : list.filter((f) => f.k !== k || f.v !== v);
}
function drawer() {
  filterDraft = [...state.filter];
  modal(
    'Filters',
    `<div id="choices"></div><div class="row"><button class="clear" data-act="resetDraft">Reset</button><button class="primary" data-act="apply"></button></div>`,
    'mobileFilters',
  );
  previewFilters();
}
function previewFilters() {
  const draft = { ...state, filter: filterDraft };
  const opened = all('#choices details[open]').map((d) => d.dataset.group);
  const first = !$('#choices details');
  const active = document.activeElement;
  const pos = sheet.scrollTop;
  $('#choices').innerHTML = filterGroups(tools, draft, category);
  if (!first)
    all<HTMLDetailsElement>('#choices details').forEach(
      (d) => (d.open = opened.includes(d.dataset.group)),
    );
  if (active instanceof HTMLInputElement && active.dataset.key)
    $(
      `#choices [data-key="${active.dataset.key}"][value="${CSS.escape(active.value)}"]`,
    )?.focus({ preventScroll: true });
  sheet.scrollTop = pos;
  const n = filterResults(tools, draft).length;
  $('[data-act="apply"]').textContent =
    `Show ${n} ${n === 1 ? 'tool' : 'tools'}`;
}
const actions: Record<string, () => void> = {
  toggleSearch() {
    toggleSearch();
  },
  more() {
    autoPaused = false;
    appendBatch(true);
  },
  choiceMore() {
    showChoices(all('.choices [data-add]').length + batchSize);
  },
  toFooter() {
    sheet.close();
    jumpFooter();
  },
  top() {
    autoPaused = false;
    window.scrollTo(0, 0);
    $('#content').focus({ preventScroll: true });
  },
  menu() {
    modal(
      'Navigation',
      '<div class="links">' +
        $('header nav').innerHTML +
        '<button data-act="toFooter">Skip to footer</button></div>',
    );
  },
  resources() {
    modal(
      'Resources',
      '<div class="links">' +
        [
          ['reviews/', 'Tool reviews'],
          ['health/', 'Repository health'],
          ['reports/state-of-performance-tools/', 'State of performance tools'],
          ['about/', 'About'],
          ['sponsors/', 'Sponsors'],
        ]
          .map(([url, name]) => external(base + url, name))
          .join('') +
        '<button data-act="toFooter">Skip to footer</button></div>',
    );
  },
  home() {
    navigate('All tools');
  },
  saved() {
    navigate(state.tab === 'Saved' ? 'All tools' : 'Saved');
  },
  collapse() {
    collapse(true);
  },
  expand() {
    if (mobile.matches) drawer();
    else collapse(false);
  },
  close() {
    sheet.close();
  },
  apply() {
    state.filter = filterDraft;
    sheet.close();
    render();
    window.scrollTo(0, 0);
  },
  resetDraft() {
    filterDraft = [];
    previewFilters();
  },
  reset() {
    state.query = '';
    state.filter = [];
    render();
    window.scrollTo(0, 0);
  },
  clearAll() {
    actions.home();
  },
  clearPick() {
    state.picked = [];
    persistComparison();
    syncComparison();
  },
  compare,
};
document.addEventListener('click', async (e) => {
  if (!(e.target instanceof Element)) return;
  const b = e.target.closest<HTMLElement>('button,a');
  if (!b || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const d = b.dataset;
  if (b.getAttribute('href') === '#footer') {
    e.preventDefault();
    jumpFooter();
  } else if (d.act) actions[d.act]();
  else if (d.tab) {
    state.tab = d.tab;
    render();
    window.scrollTo(0, 0);
  } else if (d.clear !== undefined) {
    state.filter.splice(+d.clear, 1);
    render();
  } else if (d.layout) {
    $('#tiles').className = d.layout;
    all('[data-layout]').forEach((x) =>
      x.setAttribute('aria-pressed', String(x === b)),
    );
  } else if (d.save) {
    const wasSaved = state.saved.includes(d.save);
    if (wasSaved) state.saved = state.saved.filter((id) => id !== d.save);
    else state.saved.push(d.save);
    try {
      localStorage.setItem('perf-tools-saved', JSON.stringify(state.saved));
    } catch {
      /* Keep session state in memory if storage is blocked. */
    }
    if (state.tab === 'Saved') render();
    else updateSaved();
    if (!wasSaved) {
      const saveButton = all<HTMLButtonElement>('[data-save]').find(
        (el) => el.dataset.save === d.save,
      );
      if (saveButton) pop(saveButton);
    }
    $('#announce').textContent = state.saved.length + ' saved tools';
  } else if (d.remove) pick(d.remove);
  else if (d.add) {
    const tool = find(d.add);
    if (!tool.profile) {
      b.setAttribute('disabled', '');
      try {
        await loadBatch(tool.batch);
      } catch {
        b.removeAttribute('disabled');
        b.textContent = 'Retry ' + tool.name;
        return;
      }
      if (!b.isConnected || !sheet.open) return;
    }
    pick(d.add);
    compare();
  }
});
document.addEventListener('input', (e) => {
  if (!(e.target instanceof HTMLInputElement)) return;
  if (e.target.id === 'query') {
    state.query = e.target.value;
    render();
  }
  if (e.target.id === 'lookup') showChoices();
});
document.addEventListener('change', (e) => {
  const input = e.target;
  if (input instanceof HTMLSelectElement && input.id === 'order') {
    state.sort = input.value;
    render();
    return;
  }
  if (!(input instanceof HTMLInputElement)) return;
  if (input.dataset.compare) pick(input.dataset.compare);
  if (input.dataset.key) {
    if (sheet.open) {
      filterDraft = changeFilter(filterDraft, input);
      previewFilters();
    } else {
      state.filter = changeFilter(state.filter, input);
      render();
      window.scrollTo(0, 0);
    }
  }

  if (input.id === 'differences')
    all('tbody.same').forEach((x) => (x.hidden = input.checked));
});
const toggleSearch = initSearch(root, tools, () => {
  state.filter = all<HTMLInputElement>('#facets [data-key]:checked').map(
    (input) => ({ k: input.dataset.key as Facet, v: input.value }),
  );
  render();
  window.scrollTo(0, 0);
});
async function initializeDirectory() {
  if (directoryReturn) {
    if (
      typeof directoryReturn.tab === 'string' &&
      document.querySelector(`[data-tab="${CSS.escape(directoryReturn.tab)}"]`)
    )
      state.tab = directoryReturn.tab;
    const layout = all<HTMLElement>('[data-layout]').find(
      (x) => x.dataset.layout === directoryReturn.layout,
    );
    if (layout) {
      $('#tiles').className = layout.dataset.layout!;
      all('[data-layout]').forEach((x) =>
        x.setAttribute('aria-pressed', String(x === layout)),
      );
    }
  }
  if (
    state.query ||
    state.filter.length ||
    state.sort !== 'default' ||
    state.tab !== 'All tools'
  )
    await render();
  else {
    // Static builds may outlive the recent additions window.
    $('[data-tab="Recently added"] span').textContent = String(
      results('Recently added').length,
    );
    syncComparison();
    updateSaved();
    prefetchNextBatch(results());
  }
  if (directoryReturn) await restoreDirectory(directoryReturn);
}
void initializeDirectory();
