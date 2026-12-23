import { expect, test, type Page } from '@playwright/test';
import { sitePath } from './paths';

const path = (value = '') => sitePath(value);

const mockAiSearchScript = `
class MockSearchBarSnippet extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    const view = document.createElement('div');
    view.className = 'search-view';
    const input = document.createElement('input');
    input.className = 'search-input';
    input.placeholder = 'Ask about tools, protocols, vendors…';
    input.setAttribute('aria-label', 'Search performance testing tools with AI');
    const content = document.createElement('div');
    content.className = 'search-content';
    const results = document.createElement('div');
    results.className = 'search-results-wrapper';
    content.append(results);
    view.append(input, content);
    this.shadowRoot.append(view);
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') input.value = '';
    });
    input.addEventListener('input', () => {
      results.replaceChildren();
      if (!input.value) return;
      const item = document.createElement('a');
      item.className = 'search-result-item';
      item.href = 'https://perf.jmeter.ai/tools/apache-jmeter';
      const title = document.createElement('div');
      title.className = 'search-result-title';
      title.textContent = 'Apache JMeter';
      item.append(title);
      results.append(item);
    });
  }
}
customElements.define('search-bar-snippet', MockSearchBarSnippet);
`;

const mockCloudflareAiSearch = (page: Page) =>
  page.route(
    'https://f26c3b2c-9eb5-49f9-9425-35070a934ea0.search.ai.cloudflare.com/assets/v0.0.40/search-snippet.es.js',
    (route) =>
      route.fulfill({
        contentType: 'application/javascript',
        body: mockAiSearchScript,
      }),
  );

test.beforeEach(async ({ page }) => {
  await page.route('https://**', (route) => route.abort());
});

test('AI search state is reflected in the URL and command palette opens', async ({
  page,
}) => {
  await mockCloudflareAiSearch(page);
  await page.goto(path());
  await page.locator('[data-act=toggleSearch]').click();
  const aiSearch = page.getByLabel('Search performance testing tools with AI');
  await expect(page.locator('[data-ai-search]')).toHaveAttribute(
    'hide-branding',
    'true',
  );
  await expect(aiSearch).toBeVisible();
  await expect(aiSearch).toHaveAttribute('type', 'search');
  const initialCount = await page
    .locator('[data-tab="All tools"] span')
    .textContent();
  await aiSearch.fill('jmeter');
  await expect(page).toHaveURL(/q=jmeter/);
  await expect(page.locator('[data-tool-card="apache-jmeter"]')).toBeVisible();
  await expect(page.locator('[data-tool-card="grafana-k6"]')).toBeVisible();
  await expect(page.locator('[data-tab="All tools"] span')).toHaveText(
    initialCount || '',
  );
  await expect(page.locator('.search-result-item')).toHaveCount(1);
  await expect(
    page.getByRole('button', { name: 'Open command palette' }),
  ).toHaveCount(0);
  await page.evaluate(() =>
    window.scrollTo({ top: 1000, behavior: 'instant' }),
  );
  const scrollBeforePalette = await page.evaluate(() => window.scrollY);
  await page.keyboard.press('Control+K');
  const palette = page.getByRole('dialog', { name: 'COMMAND PALETTE' });
  const backdrop = page.locator('.palette-backdrop');
  await expect(palette).toBeVisible();
  await expect(backdrop).toHaveCSS('position', 'fixed');
  await expect
    .poll(() =>
      backdrop.evaluate((element) => ({
        zIndex: getComputedStyle(element).zIndex,
      })),
    )
    .toMatchObject({ zIndex: '20' });
  await expect
    .poll(() =>
      palette.evaluate((element) => {
        const box = element.getBoundingClientRect();
        return box.top >= 0 && box.bottom <= window.innerHeight;
      }),
    )
    .toBe(true);
  const toolLabels = await page
    .locator('.palette-item')
    .evaluateAll((items) =>
      items
        .map((item) => item.textContent)
        .filter((label): label is string => Boolean(label)),
    );
  expect(new Set(toolLabels).size).toBe(toolLabels.length);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.palette-item:focus')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.palette-item:focus')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(palette).toBeHidden();
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBe(scrollBeforePalette);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const host = document.querySelector('[data-ai-search]');
        return (
          host?.shadowRoot?.activeElement ===
          host?.shadowRoot?.querySelector('input')
        );
      }),
    )
    .toBe(true);
});

test('desktop AI search stays compact and left aligned in the toolbar', async ({
  page,
}) => {
  await mockCloudflareAiSearch(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(path());
  await page.locator('[data-act=toggleSearch]').click();
  const controlBox = await page.locator('.controlbar').boundingBox();
  const searchBox = await page.locator('.ai-search-shell').boundingBox();
  const viewBox = await page.locator('[data-act=toggleSearch]').boundingBox();
  expect(controlBox).not.toBeNull();
  expect(searchBox).not.toBeNull();
  expect(viewBox).not.toBeNull();
  expect(searchBox!.x - controlBox!.x).toBeGreaterThanOrEqual(0);
  expect(searchBox!.x - controlBox!.x).toBeLessThan(30);
  expect(searchBox!.width).toBeGreaterThan(380);
  expect(searchBox!.width).toBeLessThanOrEqual(521);
  expect(
    controlBox!.x + controlBox!.width - (viewBox!.x + viewBox!.width),
  ).toBeGreaterThanOrEqual(0);
  expect(
    controlBox!.x + controlBox!.width - (viewBox!.x + viewBox!.width),
  ).toBeLessThan(30);
});

test('Escape-cleared AI search is removed from the URL', async ({ page }) => {
  await mockCloudflareAiSearch(page);
  await page.goto(path());
  await page.locator('[data-act=toggleSearch]').click();
  const aiSearch = page.getByLabel('Search performance testing tools with AI');
  await aiSearch.fill('jmeter');
  await expect(page).toHaveURL(/q=jmeter/);
  await page.keyboard.press('Control+K');
  await expect(
    page.getByRole('dialog', { name: 'COMMAND PALETTE' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).not.toHaveURL(/[?&]q=/);
  await page.reload();
  await page.locator('[data-act=toggleSearch]').click();
  await expect(aiSearch).toHaveValue('');
});

test('AI search restores the query parameter without filtering rows', async ({
  page,
}) => {
  await mockCloudflareAiSearch(page);
  await page.goto(`${path()}?q=Locust`);
  await expect(
    page.getByLabel('Search performance testing tools with AI'),
  ).toHaveValue('Locust');
  await expect(page.locator('[data-tool-card="apache-jmeter"]')).toBeVisible();
  await expect(
    page.locator('[data-tool-card="azure-load-testing"]'),
  ).toBeVisible();
});

test('python filter keeps Locust-capable Azure Load Testing visible', async ({
  page,
}) => {
  await mockCloudflareAiSearch(page);
  await page.goto(`${path()}?q=JMeter&language=Python`);
  await expect(
    page.getByLabel('Search performance testing tools with AI'),
  ).toHaveValue('JMeter');
  await expect(page.locator('[data-tool-card="apache-jmeter"]')).toBeHidden();
  await expect(
    page.locator('[data-tool-card="azure-load-testing"]'),
  ).toBeVisible();
});

test('tool pages show expanded catalog copy next to enrichment answers', async ({
  page,
}) => {
  await page.goto(path('tools/apache-jmeter'));
  await expect(page.locator('.answer-box')).toContainText('100% pure Java');
  await expect(page.locator('.detail-copy .lead')).toContainText(
    'mature, self-hosted load and performance testing application',
  );
});

test('released-date sorting puts undated tools last', async ({ page }) => {
  await page.goto(path());
  await page.getByLabel('Sort tools').selectOption('released');
  await expect(page.locator('[data-tool-card]').first()).toHaveAttribute(
    'data-tool-card',
    'loadrunner-professional',
  );
  const more = page.locator('[data-act=more]');
  while (await more.isVisible()) {
    const count = await page.locator('[data-tool-card]').count();
    await more.evaluate((button) => (button as HTMLButtonElement).click());
    await expect
      .poll(() => page.locator('[data-tool-card]').count())
      .toBeGreaterThan(count);
  }
  await expect(page.locator('[data-tool-card]').last()).toHaveAttribute(
    'data-released',
    '',
  );
});

test('empty state and desktop grid view are usable', async ({ page }) => {
  await page.goto(path());
  await page.locator('[data-act=expand]').click();
  await page.locator('[data-key="license"][value="Freemium"]').check();
  await expect(page).toHaveURL(/license=Freemium/);
  await page.locator('#query').fill('no-such-performance-tool');
  await expect(page.locator('[data-empty]')).toBeVisible();
  await expect(page.locator('[data-tool-card]:visible')).toHaveCount(0);
  await page.locator('#refinements [data-act=reset]').first().click();
  await expect(page.locator('[data-empty]')).toBeHidden();
  await page.locator('[data-act=collapse]').click();
  await page.getByRole('button', { name: 'List view' }).click();
  await expect(page.locator('#tiles')).toHaveClass('list');
  await page.getByRole('button', { name: 'Grid view' }).click();
  await expect(page.getByRole('button', { name: 'Grid view' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('[data-card-list]')).toBeVisible();
});

test('directory navigation fits a 320px window with a classic scrollbar', async ({
  page,
}) => {
  // Reserve 15px for a non-overlay scrollbar in headless Chromium.
  await page.setViewportSize({ width: 305, height: 720 });
  await page.goto(sitePath());
  await page.evaluate(() => document.fonts.ready);
  const menu = page.getByRole('button', { name: 'Navigation' });
  await expect(menu).toBeInViewport({ ratio: 1 });
  await page.locator('[data-compare="apache-jmeter"]').check();
  await expect(page.locator('#pickCount')).toHaveText('1');
  await expect(menu).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    305,
  );
});

test('mobile users can open the shared filter controls', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(path());
  await expect(page.locator('#filters')).toBeHidden();
  await page.locator('[data-act=expand]').click();
  const dialog = page.getByRole('dialog', { name: 'Filters' });
  await dialog.locator('[value="Commercial"]').check();
  await dialog.locator('[data-act=apply]').click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/license=Commercial/);
  await expect(page.locator('[data-tool-card="apache-jmeter"]')).toHaveCount(0);
});

test('compare renders a real matrix for two and three tools', async ({
  page,
}) => {
  await page.goto(path('tools/grafana-k6'));
  await expect(page.locator('[data-profile-tab="overview"]')).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.goto(`${path('compare')}?tools=apache-jmeter,grafana-k6`);
  await expect(page.locator('.matrix-table')).toBeVisible();
  await expect(page.locator('.matrix-table thead th')).toHaveCount(3);
  const matrixCell = page.locator('.matrix-table td').first();
  await expect(matrixCell).toHaveCSS('padding-top', '8px');
  await expect(matrixCell).toHaveCSS('height', '48px');
  await expect(page.locator('.matrix-profile-line')).toHaveCount(2);
  await page.goto(`${path('compare')}?tools=apache-jmeter,grafana-k6,locust`);
  await expect(page.locator('.matrix-table thead th')).toHaveCount(4);
  const widths = await page
    .locator('.matrix-table thead th')
    .evaluateAll((headings) =>
      headings.map((heading) => heading.getBoundingClientRect().width),
    );
  const toolWidths = widths.slice(1);
  expect(Math.max(...toolWidths) - Math.min(...toolWidths)).toBeLessThan(1);
  const captionBox = await page.locator('.matrix-table caption').boundingBox();
  expect(captionBox?.width).toBe(1);
  expect(captionBox?.height).toBe(1);
});

test('compare tray names tools and survives navigation', async ({ page }) => {
  await page.goto(path());
  await page.locator('[data-compare="apache-jmeter"]').first().check();
  await page.locator('[data-compare="grafana-k6"]').first().check();
  await expect(page.locator('[data-compare-tray]')).toBeVisible();
  await expect(page.locator('[data-open-compare]')).toHaveAttribute(
    'data-analytics-event',
    'compare_open',
  );
  await expect(page.locator('[data-compare-chips]')).toContainText(
    'Apache JMeter',
  );
  await expect(page.locator('[data-compare-chips] img.logo')).toHaveCount(2);
  const trayLogoBox = await page
    .locator('[data-compare-chips] img.logo')
    .first()
    .boundingBox();
  expect(trayLogoBox?.width).toBe(22);
  expect(trayLogoBox?.height).toBe(22);
  await page.locator('[data-compare="locust"]').first().check();
  await page
    .locator('[data-compare="loadrunner-professional"]')
    .first()
    .click();
  await expect(page.locator('[data-compare-feedback]')).toHaveText(
    'Maximum 3 tools',
  );
  await page.goto(path('about'));
  await page.goto(path());
  await expect(page.locator('[data-compare-tray]')).toBeVisible();
  await expect(page.locator('[data-compare-chips]')).toContainText(
    'Grafana k6',
  );
});
