import { siteUrl } from './urls';
import { realValues } from './metadataValues';
import { toolMarks, languageMarks } from '../data/marks';
import {
  labels,
  groups,
  matches,
  results,
  type Facet,
  type Entry,
  type DirectoryState,
} from './catalog';

export const esc = (value: string) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('"', '&quot;');
const icons: Record<string, string> = {
  search: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  tick: '<path d="m5 12 4.5 4.5L19 7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  next: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  open: '<path d="M5 19 19 5M6 5h13v13"/>',
  menu: '<path d="M3 7h18M3 16h18"/>',
  compare:
    '<rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/>',
  filter:
    '<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  book: '<path d="M12 6c-3-2-7-2-10-1v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14"/>',
  code: '<path d="m8 8-4 4 4 4m8-8 4 4-4 4m-5-7-2 6"/>',
  save: '<path d="M5 4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-5-7 5Z"/>',
  saved:
    '<path fill="currentColor" d="M5 4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-5-7 5Z"/>',
  grid: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
  list: '<path d="M3 5h18M3 12h18M3 19h18"/>',
  panel:
    '<rect x="2" y="4" width="20" height="16" rx="1"/><path d="M9 4v16m7-11-3 3 3 3"/>',
  prev: '<path d="M21 12H4m7-7-7 7 7 7"/>',
  sort: '<path d="M7 4v16m-4-4 4 4 4-4M17 20V4m-4 4 4-4 4 4"/>',
};
export const icon = (id: string, size = 19) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[id]}</svg>`;
export function logo(t: Pick<Entry, 'slug' | 'name' | 'vendor'>) {
  const img = toolMarks[t.slug];
  const letters = t.name.split(/[\s.-]+/).filter(Boolean);
  return img
    ? `<img class="logo" title="${esc(t.vendor)}" src="${siteUrl('marks/' + img)}" alt="" width="40" height="40">`
    : `<span class="logo letters" role="img" aria-label="${esc(t.name)}">${esc((letters.length > 1 ? letters[0][0] + letters[1][0] : t.name.slice(0, 2)).toUpperCase())}</span>`;
}
const toolUrl = (t: Entry) => siteUrl('tools/' + t.slug);
export const external = (url: string, label: string) =>
  `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)} ${icon('open', 15)}</a>`;
export const facts = (t: Entry): Record<string, string> => ({
  License: t.license,
  Deployment: t.deployment,
  Scripting: t.scriptingLanguages.join(', '),
  Protocols: t.protocols.join(', '),
  Platforms: t.profile!.osSupport.join(', '),
  Status: t.status,
  Pricing: t.profile!.pricingModel,
});

const toolLink = (t: Entry, content: string, cls = '') =>
  `<a href="${toolUrl(t)}" class="${cls}">${content}</a>`;
function bookmark(t: Entry, state: DirectoryState) {
  const on = state.saved.includes(t.slug);
  const name = esc(t.name);
  return `<button data-save="${t.slug}" aria-label="Save ${name}" title="${on ? 'Unsave' : 'Save'} ${name}" aria-pressed="${on}">${icon(on ? 'saved' : 'save', 19)}</button>`;
}
function checkbox(t: Entry, state: DirectoryState) {
  const on = state.picked.includes(t.slug);
  return `<label class="choose"><input type="checkbox" data-compare="${t.slug}" aria-label="Compare ${esc(t.name)}" ${on ? 'checked' : ''}><span>Compare</span></label>`;
}
export function facetOptions(tools: Entry[], key: Facet) {
  const values = tools.flatMap((tool) => {
    const field = tool[key];
    return Array.isArray(field) ? realValues(field) : [field];
  });
  return [...new Set(values)].sort((a, b) =>
    key === 'category' ? 0 : a.localeCompare(b),
  );
}
export function filterGroups(
  tools: Entry[],
  state: DirectoryState,
  category?: string,
) {
  return groups
    .filter((k) => !category || k !== 'category')
    .map((k, i) => {
      const all = results(tools, state, k);
      const choices = facetOptions(tools, k)
        .map((v) => {
          const active = state.filter.some((f) => f.k === k && f.v === v);
          const count = all.filter((t) => matches(t, k, v)).length;
          return `<label><input type="checkbox" data-key="${k}" value="${esc(v)}" ${active ? 'checked' : count ? '' : 'disabled'}>${esc(v)}<span>${count}</span></label>`;
        })
        .join('');
      return `<details data-group="${k}" ${i < 2 ? 'open' : ''}><summary>${labels[k]} ${icon('down', 16)}</summary><fieldset><legend class="sr">${labels[k]}</legend>${choices}</fieldset></details>`;
    })
    .join('');
}
// Reserve the full wordmark width even before the SVG loads.
const wordmarkWidths: Record<string, number> = {
  Apex: 36,
  Erlang: 30,
  Go: 36,
  Groovy: 36,
  PHP: 32,
  XML: 36,
};

function meta(t: Entry) {
  const langs = realValues(t.scriptingLanguages);
  const marks = langs
    .map((lang) =>
      languageMarks[lang]
        ? `<span title="${esc(lang)}"><img src="${siteUrl('marks/' + languageMarks[lang])}" alt="${esc(lang)}" width="${wordmarkWidths[lang] ?? 22}" height="22"></span>`
        : `<span>${esc(lang)}</span>`,
    )
    .join('');
  return `<span class="meta">${esc(t.status === 'Active' ? t.license : t.status)}<i></i><span class="languages">${marks || esc(t.deployment)}</span></span>`;
}
function card(t: Entry, state: DirectoryState, index: number) {
  return `<article class="tile entering" style="--i:${index}" data-tool-card="${esc(t.slug)}" data-released="${t.firstReleased ?? ''}">
 <div class="headline">${logo(t)}<h2>${toolLink(t, esc(t.name))}</h2>${bookmark(t, state)}</div>
 <p>${esc(t.summary)}</p>${meta(t)}
 <div class="actions">${checkbox(t, state)}${toolLink(t, 'View tool ' + icon('next', 17))}</div>
 </article>`;
}
export function collection(rows: Entry[], state: DirectoryState) {
  if (!rows.length)
    return `<div class="empty" data-empty><h2>${state.tab === 'Saved' && !state.saved.length ? 'No saved tools yet' : 'No matching tools'}</h2><button data-act="clearAll">Show all tools ${icon('next')}</button></div>`;
  return rows.map((t, index) => card(t, state, index)).join('');
}
