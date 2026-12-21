import { expect, test } from '@playwright/test';
import { sitePath } from './paths';

test.beforeEach(async ({ page }) => {
  await page.route('https://**', (route) => route.abort());
});

test('directory loads at the configured site base', async ({ page }) => {
  await page.goto(sitePath());
  await expect(page).toHaveTitle(
    /Best Performance Testing Tools \(\d{4}\) - \d+ Compared/,
  );
  await expect(
    page.getByRole('heading', { name: /^Performance Testing Tools$/ }),
  ).toBeVisible();
  await expect(
    page.locator('#footer [data-analytics-placement="footer"]'),
  ).toHaveAttribute('data-analytics-event', 'sponsor_click');
});

test('language marks retain their names and fit the mobile card', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto(sitePath());
  const languages = page.locator(
    '[data-tool-card="loadrunner-professional"] .languages',
  );
  const c = languages.getByRole('img', { name: 'C', exact: true });
  await expect(c).toHaveAttribute('src', /\/lang-c\.svg$/);
  await expect(languages.getByRole('img', { name: 'C#' })).toHaveAttribute(
    'src',
    /\/lang-csharp\.svg$/,
  );
  const groovy = page.getByRole('img', { name: 'Groovy' }).first();
  await expect(c).toHaveCSS('height', '22px');
  await expect(groovy).toHaveCSS('width', '36px');
  await expect(groovy).toHaveCSS('object-fit', 'contain');
  await page
    .locator('.languages img')
    .evaluateAll((images) =>
      Promise.all(images.map((image) => (image as HTMLImageElement).decode())),
    );
  expect(
    await languages.evaluate((row) => row.scrollWidth <= row.clientWidth),
  ).toBe(true);
});

test('loads more profiles on scroll and retries a failed batch', async ({
  page,
}) => {
  let requests = 0;
  await page.route('**/catalog/*.json', (route) =>
    ++requests === 1 ? route.abort() : route.continue(),
  );
  await page.goto(sitePath());
  const cards = page.locator('[data-tool-card]');
  await expect(cards).toHaveCount(12);
  await expect(page.locator('#filters')).toBeHidden();
  await expect(cards.first().locator('.logo')).toHaveAttribute(
    'src',
    /apache\.svg$/,
  );
  await expect(cards.first().getByAltText('Java')).toHaveAttribute(
    'src',
    /lang-java\.svg$/,
  );
  await expect(cards.nth(10).locator('.logo')).toHaveAttribute(
    'src',
    /opentext\.svg$/,
  );
  expect(requests).toBe(0);
  await page.locator('.pager').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(cards).toHaveCount(24);
  await page.locator('header [data-act=resources]').click();
  await page.locator('#sheet [data-act=toFooter]').click();
  await expect(page.locator('#footer')).toBeFocused();
  await expect(page.locator('#footer')).toBeInViewport();
  expect(requests).toBe(2);
});

test('reader preserves saved tools and local results across sections', async ({
  page,
}) => {
  await page.goto(sitePath());
  await page.locator('#query').fill('JMeter');
  await page.locator('[data-save="apache-jmeter"]').click();
  await page.locator('h2 [data-tool="apache-jmeter"]').click();
  await page.locator('.parts [data-section=Review]').click();
  await expect(page.getByText('Choose it when')).toBeVisible();
  await page.locator('.parts [data-section="Q&A"]').click();
  await expect(page.locator('#section details').first()).toHaveAttribute(
    'open',
    '',
  );
  await page.getByRole('button', { name: 'Back to tools' }).click();
  await expect(page.locator('#query')).toHaveValue('JMeter');
  await page.reload();
  await page.locator('header .saves').click();
  await expect(page.locator('[data-tool-card]')).toHaveCount(1);
});

test('comparison resolves a saved selection beyond the first page', async ({
  page,
}) => {
  await page.goto(sitePath('?rig=apache-jmeter,apachebench'));
  await page.locator('[data-open-compare]').click();
  const matrix = page.getByRole('dialog', { name: 'Compare tools' });
  await expect(matrix.locator('thead')).toContainText('ApacheBench');
  await matrix.locator('#differences').check();
  await expect(matrix.locator('tbody.same:visible')).toHaveCount(0);
  await matrix.getByRole('link', { name: 'Full comparison' }).click();
  await expect(page.locator('.matrix-table thead th')).toHaveCount(3);
});

test.describe('static directory', () => {
  test.use({ javaScriptEnabled: false });
  test('links every profile in structured data order', async ({ page }) => {
    await page.goto(sitePath());
    const schema = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((elements) =>
        elements
          .map((element) => JSON.parse(element.textContent!))
          .find((item) => item['@type'] === 'ItemList'),
      );
    const links = await page
      .locator('#content h2 a, #content noscript a')
      .evaluateAll((items) => items.map((item) => item.getAttribute('href')));
    expect(links.length).toBeGreaterThan(12);
    expect(links).toEqual(
      schema.itemListElement.map(
        (item: { url: string }) => new URL(item.url).pathname,
      ),
    );
  });
});

test('keeps comparison picks across categories', async ({ page }) => {
  await page.goto(sitePath('?rig=apache-jmeter'));
  await page.goto(sitePath('categories/database-benchmarking/'));
  await expect(page.locator('[data-tool-card="apache-jmeter"]')).toHaveCount(0);
  await page.locator('[data-compare]').first().check();
  await page.locator('[data-open-compare]').click();
  await expect(page.locator('#sheet thead')).toContainText('Apache JMeter');
  await page.locator('#sheet [data-add="apache-jmeter"]').click();
  await page.locator('#lookup').fill('Apache JMeter');
  await page.locator('#sheet [data-add="apache-jmeter"]').click();
  await expect(page.locator('#sheet thead')).toContainText('Apache JMeter');
  await page.goto(sitePath());
  await expect(page.locator('[data-compare-chips] button')).toHaveCount(2);
});

test('palette distinguishes unknown lifecycle from unknown language', async ({
  page,
}) => {
  await page.goto(sitePath());
  await page.keyboard.press('Control+k');
  await page.locator('[data-palette-search]').fill('Unknown');
  await page.getByRole('button', { name: 'Filter: Unknown' }).click();
  await expect(page).toHaveURL(/status=Unknown/);
  await expect(page.locator('[data-tool-card="httperf"]')).toBeVisible();
});

test('local search includes capabilities in the card summary', async ({
  page,
}) => {
  await page.goto(sitePath());
  await page.locator('#query').fill('database');
  await expect(page.locator('[data-tool-card="apache-jmeter"]')).toBeVisible();
  await expect(page.locator('[data-tool-card="grafana-k6"]')).toHaveCount(0);
});

test('a pending scroll batch cannot move the footer out of view', async ({
  page,
}) => {
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/catalog/1.json', async (route) => {
    await blocked;
    await route.continue();
  });
  await page.goto(sitePath());
  const request = page.waitForRequest('**/catalog/1.json');
  await page.locator('.pager').scrollIntoViewIfNeeded();
  await request;
  await page.locator('[data-act=footer]').click();
  await expect(page.locator('#footer')).toBeFocused();
  release();
  await expect(page.locator('#tiles')).not.toHaveAttribute('aria-busy', 'true');
  await expect(page.locator('#footer')).toBeInViewport();
  await expect(page.locator('[data-tool-card]')).toHaveCount(12);
});
