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
  section,
  reading,
  icon,
  esc,
  logo,
  facts,
  railItems,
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
let returnCount: number,
  returnY = 0,
  returnLink: HTMLElement,
  filterDraft: Filter[] = [],
  delay: ReturnType<typeof setTimeout>;
const params = new URLSearchParams(location.search);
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
const rig = params.get('rig')?.split(',') ?? storedIds('ptt-compare', true);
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
const pending = new Map<number, Promise<void>>();
const moreButton = $<HTMLButtonElement>('[data-act=more]');
const progress = $('#progress');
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
async function fill(rows: Entry[], replace = false, manual = false) {
  // Ignore a late response after a search, sort or filter change.
  const token = revision;
  const start = replace ? 0 : loaded;
  const next = rows.slice(start, start + batchSize);
  const tiles = $('#tiles');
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
    if (next.length && observer && scrollY > 0) {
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
    if (token === revision) {
      moreButton.disabled = false;
      tiles.removeAttribute('aria-busy');
    }
  }
}
function appendBatch(manual: boolean) {
  if (moreButton.disabled || moreButton.hidden || state.selected) return;
  fill(results(), false, manual);
}
const observer =
  'IntersectionObserver' in window
    ? new IntersectionObserver(
        (entries) => {
          if (
            entries.at(-1)?.isIntersecting &&
            !autoPaused &&
            !sheet.open &&
            !$('#footer').contains(document.activeElement)
          )
            appendBatch(false);
        },
        { rootMargin: '0px 0px 320px' },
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
    if (!state.selected && scrollY > 0 && !autoPaused && !moreButton.hidden)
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
function updateSaved() {
  const n = tools.filter((tool) => state.saved.includes(tool.slug)).length;
  $('#savedCount').textContent = String(n || '');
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
  $('#pickCount').textContent = String(n || '');
  all<HTMLInputElement>('[data-compare]').forEach((el) => {
    el.checked = state.picked.includes(el.dataset.compare!);
  });
  const tray = $('#tray');
  tray.hidden = !n;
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
function render() {
  activeRequest++;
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
  fill(rows, true);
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
}
function toggleRail() {
  const hidden = $('#reader').classList.toggle('wideReader');
  $('[data-act=rail]').setAttribute('aria-expanded', String(!hidden));
}
let activeRequest = 0;
async function showTool(id: string) {
  const request = ++activeRequest;
  const tool = find(id);
  if (!tool.profile) {
    try {
      await loadBatch(tool.batch);
    } catch {
      if (request !== activeRequest) return;
      modal(
        'Tool unavailable',
        '<p>Unable to load the profile. Try again.</p>',
      );
      return;
    }
  }
  if (request !== activeRequest) return;
  if (!state.selected) {
    observer?.disconnect();
    returnCount = results().length;
    returnY = window.scrollY;
    returnLink = $(`#tiles [data-tool="${id}"]`);
    state.section = 'Overview';
  }
  state.selected = id;
  $('#catalog').hidden = true;
  $('#reader').hidden = false;
  $('#reader').innerHTML = reading(tool, results(), state, loaded);
  $<HTMLAnchorElement>('.skip').href = '#reader';
  $('[data-act=rail]').setAttribute(
    'aria-expanded',
    String(!$('#reader').classList.contains('wideReader')),
  );
  const rail = $('.rail'),
    link = $('.rail .selected');
  if (link) rail.scrollTop = link.offsetTop - rail.clientHeight / 3;
  $('.profile h1').focus({ preventScroll: true });
  window.scrollTo(0, 0);
  // Static builds may outlive the recent additions window.
  $('[data-tab="Recently added"] span').textContent = String(
    results('Recently added').length,
  );
  syncComparison();
  updateSaved();
}
function leave() {
  activeRequest++;
  $('#reader').hidden = true;
  $('#reader').innerHTML = '';
  $('#catalog').hidden = false;
  $<HTMLAnchorElement>('.skip').href = '#content';
  state.selected = '';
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
  leave();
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
  railMore() {
    const rail = $('.rail');
    const count = rail.querySelectorAll('a').length;
    rail.innerHTML = railItems(
      find(state.selected),
      results(),
      count + batchSize,
    );
    rail.querySelectorAll('a')[count]?.focus();
  },
  choiceMore() {
    showChoices(all('.choices [data-add]').length + batchSize);
  },
  footer: jumpFooter,
  toFooter() {
    sheet.close();
    jumpFooter();
  },
  top() {
    autoPaused = false;
    window.scrollTo(0, 0);
    $(state.selected ? '.profile h1' : '#content').focus({
      preventScroll: true,
    });
  },
  rail: toggleRail,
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
  back() {
    leave();
    if (state.tab === 'Saved' && results().length !== returnCount) render();
    if (returnLink?.isConnected) returnLink.focus({ preventScroll: true });
    window.scrollTo(0, returnY);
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
  else if (d.tool) {
    e.preventDefault();
    showTool(d.tool);
  } else if (d.tab) {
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
    if (state.saved.includes(d.save))
      state.saved = state.saved.filter((id) => id !== d.save);
    else state.saved.push(d.save);
    try {
      localStorage.setItem('perf-tools-saved', JSON.stringify(state.saved));
    } catch {
      /* Keep session state in memory if storage is blocked. */
    }
    if (state.tab === 'Saved' && !state.selected) render();
    else if (state.tab === 'Saved' && state.selected) actions.back();
    else updateSaved();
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
  } else if (d.section) {
    state.section = d.section;
    all('.parts button').forEach((x) =>
      x.setAttribute(
        'aria-pressed',
        String(x.dataset.section === state.section),
      ),
    );
    $('#section').innerHTML = section(find(state.selected), state);
    if (!b.isConnected) $('.parts').scrollIntoView({ block: 'center' });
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
document.addEventListener('keydown', (event) => {
  if (
    sheet.open ||
    !$('[data-palette]').hidden ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey
  )
    return;
  if (event.key === 'Escape' && state.selected) actions.back();
});
const toggleSearch = initSearch(root, tools, () => {
  leave();
  state.filter = all<HTMLInputElement>('#facets [data-key]:checked').map(
    (input) => ({ k: input.dataset.key as Facet, v: input.value }),
  );
  render();
  window.scrollTo(0, 0);
});
if (state.query || state.filter.length || state.sort !== 'default') render();
else {
  // Static builds may outlive the recent additions window.
  $('[data-tab="Recently added"] span').textContent = String(
    results('Recently added').length,
  );
  syncComparison();
  updateSaved();
}
