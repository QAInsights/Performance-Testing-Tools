import { curatorPerson } from './methodology';
import { siteUrl } from './urls';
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

const base = siteUrl();
const author = siteUrl('marks/author.jpg');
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
export const mark = `<svg aria-hidden="true" class="mark" width="37" height="29" viewBox="0 0 37 29" fill="currentColor"><path d="M0 27 4 16h7L7 27zm10 0 7-19h7l-7 19zm10 0L30 1h7L27 27z"/></svg>`;
function palette(slug: string) {
  let value = 0;
  for (const character of slug)
    value = (value * 31 + character.charCodeAt(0)) >>> 0;
  return value % 6;
}
export function logo(t: Entry) {
  const img = toolMarks[t.slug];
  const letters = t.name.split(/[\s.-]+/).filter(Boolean);
  return img
    ? `<img class="logo" title="${esc(t.vendor)}" src="${siteUrl('marks/' + img)}" alt="" width="40" height="40">`
    : `<span class="logo letters" data-tone="${palette(t.slug)}" role="img" aria-label="${esc(t.name)}">${esc((letters.length > 1 ? letters[0][0] + letters[1][0] : t.name.slice(0, 2)).toUpperCase())}</span>`;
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

const summaries: Record<string, string> = {
  'apache-jmeter':
    'Build test plans in a GUI and run them from the command line against APIs, databases and message queues.',
  'grafana-k6':
    'Write load tests in JavaScript or TypeScript and set pass criteria for latency and errors in CI.',
  gatling:
    'Model high-throughput HTTP, WebSocket and messaging workloads in Java, Scala or Kotlin.',
  locust:
    'Describe user behavior in Python and adjust the load from a web interface while the test runs.',
  artillery:
    'Test HTTP, WebSocket, Socket.IO and MQTT services with scenarios written in YAML or JavaScript.',
  blazemeter:
    'Run existing JMeter, k6 and Gatling scripts across cloud regions and review results with your team.',
  'azure-load-testing':
    'Run JMeter or Locust workloads in Azure and correlate test results with application metrics.',
};

const toolLink = (t: Entry, content: string, cls = '') =>
  `<a data-tool="${t.slug}" href="${toolUrl(t)}" class="${cls}">${content}</a>`;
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
  return [...new Set(tools.flatMap((t) => t[key]))].sort((a, b) =>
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
function meta(t: Entry) {
  const langs = t.scriptingLanguages.filter(
    (x) => !['None', 'Unknown'].includes(x),
  );
  const marks = langs
    .map((lang) =>
      languageMarks[lang]
        ? `<span title="${esc(lang)}"><img src="${siteUrl('marks/' + languageMarks[lang])}" alt="${esc(lang)}" width="20" height="20"></span>`
        : `<span>${esc(lang)}</span>`,
    )
    .join('');
  return `<span class="meta">${esc(t.status === 'Active' ? t.license : t.status)}<i></i><span class="languages">${marks || esc(t.deployment)}</span></span>`;
}
function card(t: Entry, state: DirectoryState) {
  return `<article class="tile" data-tool-card="${esc(t.slug)}" data-released="${t.firstReleased ?? ''}">
 <div class="headline">${logo(t)}<h2>${toolLink(t, esc(t.name))}</h2>${bookmark(t, state)}</div>
 <p>${esc(summaries[t.slug] || t.profile!.description)}</p>${meta(t)}
 <div class="actions">${checkbox(t, state)}${toolLink(t, 'View tool ' + icon('next', 17))}</div>
 </article>`;
}
export function collection(rows: Entry[], state: DirectoryState) {
  if (!rows.length)
    return `<div class="empty" data-empty><h2>${state.tab === 'Saved' && !state.saved.length ? 'No saved tools yet' : 'No matching tools'}</h2><button data-act="clearAll">Show all tools ${icon('next')}</button></div>`;
  return rows.map((t) => card(t, state)).join('');
}
export function reading(
  t: Entry,
  rows: Entry[],
  state: DirectoryState,
  loaded: number,
) {
  const index = rows.indexOf(t);
  const review = t.profile!.review;
  const parts = [
    'Overview',
    ...(review ? ['Review'] : []),
    ...(t.profile!.faq.length ? ['Q&A'] : []),
  ];
  if (!parts.includes(state.section)) state.section = 'Overview';
  const neighboring = (delta: number, word: string) =>
    `<button aria-label="${word} tool" data-tool="${rows[index + delta]?.slug || ''}" ${rows[index + delta] ? '' : 'disabled'}>${icon(delta < 0 ? 'prev' : 'next')}</button>`;
  return `<div class="readerNav"><div><button data-act="rail" aria-label="Toggle tool list" title="Toggle tool list" aria-controls="toolList" aria-expanded="true">${icon('panel', 20)}</button><button data-act="back">${icon('prev')} Back to tools</button></div>
 <div>${index + 1} of ${rows.length} ${neighboring(-1, 'Previous')}${neighboring(1, 'Next')}</div></div>
 <div class="split"><aside class="rail" id="toolList" aria-label="Matching tools">${railItems(t, rows, Math.max(loaded, index + 1))}</aside>
 <main class="profile"><div class="profileTop"><span>${esc(t.category)}</span>${checkbox(t, state)}${bookmark(t, state)}</div>
 <div class="identity">${logo(t)}<h1 tabindex="-1">${esc(t.name)}</h1></div>
 <p class="desc">${esc(t.profile!.description)}</p>
 <div class="byline">${external(t.profile!.url, 'Website')}${external(toolUrl(t), 'Full profile')}${review ? external(base + 'reviews/' + t.slug + '/', 'Full review') : ''}</div>
 <div class="parts">${parts.map((name) => `<button data-section="${name}" aria-pressed="${state.section === name}">${name}</button>`).join('')}</div>
 <div id="section">${section(t, state)}</div></main></div>`;
}
export function section(t: Entry, state: DirectoryState) {
  const review = t.profile!.review;
  const date =
    review &&
    new Intl.DateTimeFormat('en-US', {
      month: 'short',
      year: 'numeric',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(review.reviewedAt));
  const by = review
    ? `<h2>${review.handsOn ? 'Hands-on review' : 'Desk review'}</h2><div class="author"><img src="${author}" width="36" height="36" alt=""><div><a href="${esc(curatorPerson.url)}" target="_blank" rel="noopener">${esc(curatorPerson.name)}</a><small>${date}</small></div></div><p>${esc(review.verdict)}</p>`
    : '';
  if (state.section === 'Q&A')
    return `<h2>Questions about ${esc(t.name)}</h2>${t.profile!.faq.map((f, i) => `<details ${i === 0 ? 'open' : ''}><summary>${esc(f.question)}</summary><p>${esc(f.answer)}</p></details>`).join('')}`;
  if (review && state.section === 'Review')
    return `${by}<div class="tradeoffs">${(['pickWhen', 'skipWhen'] as const).map((key, i) => `<section><h3>${i ? 'Skip it when' : 'Choose it when'}</h3><ul>${review[key].map((r) => `<li>${esc(r)}</li>`).join('')}</ul></section>`).join('')}</div><h2>Assessment</h2>${review.ratings.map((r) => `<details><summary>${esc(r.dimension)} · ${r.level}</summary><p>${esc(r.note)}</p></details>`).join('')}`;
  const factsGrid = (start: number, end?: number) =>
    Object.entries(facts(t))
      .slice(start, end)
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`)
      .join('');
  return `<dl>${factsGrid(0, 3)}</dl>${by || `<h2>How it works</h2><p>${esc(t.profile!.longDescription)}</p>`}
 ${review ? `<button class="deep" data-section="Review">See tradeoffs and ratings ${icon('next')}</button>` : ''}
 <h2>Technical details</h2><dl class="specs">${factsGrid(3)}</dl>`;
}

export function railItems(t: Entry, rows: Entry[], count: number) {
  const items = rows
    .slice(0, count)
    .map((x) =>
      toolLink(
        x,
        logo(x) +
          `<span>${esc(x.name)}<small>${x.reviewKind || esc(x.category)}</small></span>`,
        x === t ? 'selected' : '',
      ),
    );
  if (count < rows.length)
    items.push('<button data-act="railMore">Load more</button>');
  return items.join('');
}
