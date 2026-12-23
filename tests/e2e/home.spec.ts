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
  await page.addInitScript(() => {
    Object.defineProperty(window, 'requestIdleCallback', {
      configurable: true,
      value: () => 0,
    });
  });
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
  await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(24);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('a.skip[href="#footer"]').press('Enter');
  await expect(page.locator('#footer')).toBeFocused();
  await expect(page.locator('#footer')).toBeInViewport();
  expect(requests).toBeGreaterThanOrEqual(2);
});

test('card titles navigate directly to full profiles', async ({ page }) => {
  await page.goto(sitePath());
  await page.locator('[data-tool-card="apache-jmeter"] h2 a').click();
  await expect
    .poll(() => new URL(page.url()).pathname)
    .toBe(sitePath('tools/apache-jmeter/'));
  await expect(page.locator('h1')).toContainText('Apache JMeter');
});

test('browser Back restores loaded cards and the second-batch scroll position', async ({
  page,
}) => {
  await page.goto(sitePath());
  const cards = page.locator('[data-tool-card]');
  await page.locator('[data-act=more]').click();
  await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(24);
  const card = cards.nth(15);
  await card.scrollIntoViewIfNeeded();
  const slug = (await card.getAttribute('data-tool-card'))!;
  await card.locator('h2 a').click();
  await expect
    .poll(() => new URL(page.url()).pathname)
    .toBe(sitePath(`tools/${slug}/`));
  const snapshot = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('ptt-directory-return') || 'null'),
  );
  expect(snapshot.loaded).toBeGreaterThanOrEqual(24);
  expect(new URL(snapshot.href).pathname).toBe(sitePath());
  expect(snapshot.scrollY).toBeGreaterThan(0);
  await page.goBack();
  await expect
    .poll(() => page.locator('[data-tool-card]').count())
    .toBe(snapshot.loaded);
  await expect(page.locator(`[data-tool-card="${slug}"]`)).toBeInViewport();
});

test('browser Back restores the directory tab and layout', async ({ page }) => {
  await page.goto(sitePath());
  await page.locator('[data-tab="Reviewed"]').click();
  const list = page.locator('[data-layout]').last();
  await list.click();
  const layout = await page.locator('#tiles').getAttribute('class');
  const card = page.locator('[data-tool-card]').first();
  const slug = (await card.getAttribute('data-tool-card'))!;
  await card.locator('h2 a').click();
  await expect
    .poll(() => new URL(page.url()).pathname)
    .toBe(sitePath(`tools/${slug}/`));
  await page.goBack();
  await expect(page.locator('[data-tab="Reviewed"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('#tiles')).toHaveAttribute('class', layout!);
  await expect(page.locator(`[data-tool-card="${slug}"]`)).toBeVisible();
});

test('browser Back restores comparison picks edited on a profile', async ({
  page,
}) => {
  await page.goto(`${sitePath()}?rig=apache-jmeter`);
  await page.locator('[data-tool-card="apache-jmeter"] h2 a').click();
  const compare = page.locator('[data-profile-compare]');
  await expect(compare).toHaveAttribute('aria-pressed', 'true');
  await compare.click();
  await page.goBack();

  await expect(
    page.locator('[data-compare="apache-jmeter"]'),
  ).not.toBeChecked();
  await expect(page.locator('#tray')).toHaveAttribute('aria-hidden', 'true');
  await expect(page).not.toHaveURL(/rig=/);
});

test('directory accepts a tab selected from the URL', async ({ page }) => {
  await page.goto(`${sitePath()}?tab=Reviewed`);

  await expect(page.locator('[data-tab="Reviewed"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page).toHaveURL(/tab=Reviewed/);
});

test('a fresh visit to the directory starts at the top', async ({ page }) => {
  await page.goto(sitePath());
  await page.locator('[data-act=more]').click();
  const card = page.locator('[data-tool-card]').nth(15);
  await card.scrollIntoViewIfNeeded();
  await card.locator('h2 a').click();
  await page.waitForURL(/\/tools\//);
  await page.goto(sitePath());
  await expect(page.locator('[data-tool-card]')).toHaveCount(12);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('footer shows the live year and curator attribution', async ({ page }) => {
  await page.goto(sitePath());
  const footer = page.locator('#footer .footerBase');
  await expect(footer).toContainText(
    `© ${new Date().getFullYear()} QAInsights · Built by NaveenKumar Namachivayam`,
  );
  const curator = footer.getByRole('link', {
    name: 'NaveenKumar Namachivayam',
  });
  await expect(curator).toHaveAttribute(
    'href',
    'https://qainsights.com/about-naveenkumar/',
  );
  await expect(curator).toHaveAttribute('rel', /noopener/);
});

test('reduced motion keeps newly loaded cards visible without animations', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(sitePath());
  const cards = page.locator('[data-tool-card]');
  await page.locator('[data-act=more]').click();
  await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(24);
  const motion = await cards.nth(12).evaluate((tile) => ({
    opacity: getComputedStyle(tile).opacity,
    running: tile
      .getAnimations()
      .filter((animation) => animation.playState === 'running').length,
  }));
  expect(motion).toEqual({ opacity: '1', running: 0 });
});

test('delayed batch loading keeps the footer below reserved tiles with low CLS', async ({
  page,
}) => {
  await page.addInitScript(() => {
    type CLSWindow = Window & { __directoryCls?: number };
    const target = window as CLSWindow;
    target.__directoryCls = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        };
        if (!shift.hadRecentInput)
          target.__directoryCls = (target.__directoryCls || 0) + shift.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.route('**/catalog/*.json', async (route) => {
    await new Promise<void>((resolve) => setTimeout(resolve, 600));
    await route.continue();
  });
  await page.goto(sitePath());
  const more = page.locator('[data-act=more]');
  const footer = page.locator('#footer');
  for (let step = 0; step < 40; step++) {
    await page.mouse.wheel(0, 150);
    await page.waitForTimeout(50);
    const footerVisible = await footer.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      return bounds.top < window.innerHeight && bounds.bottom > 0;
    });
    if (footerVisible) await expect(more).toBeHidden();
  }
  await expect
    .poll(() => page.locator('[data-tool-card]').count())
    .toBeGreaterThan(12);
  const cls = await page.evaluate(
    () => (window as Window & { __directoryCls?: number }).__directoryCls || 0,
  );
  expect(cls).toBeLessThan(0.02);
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

test('reveals comparison values below tall headers in short landscape', async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 400 });
  await page.goto(sitePath('?rig=locust,gatling,grafana-k6'));
  await page.locator('[data-open-compare]').click();
  const matrix = page.getByRole('dialog', { name: 'Compare tools' });
  const wrap = matrix.locator('.tablewrap');
  await expect(matrix.locator('thead th').first()).toHaveCSS(
    'position',
    'static',
  );
  await wrap.evaluate((element) => {
    element.scrollTop = 160;
  });
  const wrapBox = await wrap.boundingBox();
  const valueBox = await matrix
    .locator('tbody tr:not(.compact)')
    .first()
    .boundingBox();
  expect(wrapBox).not.toBeNull();
  expect(valueBox).not.toBeNull();
  expect(valueBox!.y + valueBox!.height).toBeGreaterThan(wrapBox!.y);
  expect(valueBox!.y).toBeLessThan(wrapBox!.y + wrapBox!.height);
});

test('keeps the comparison header action compact on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(sitePath('?rig=locust,gatling,grafana-k6'));
  await page.locator('[data-open-compare]').click();
  const matrix = page.getByRole('dialog', { name: 'Compare tools' });
  const titleBox = await matrix.locator('.top h2').boundingBox();
  const actionBox = await matrix.locator('.top .fullCompare').boundingBox();
  const closeBox = await matrix.locator('.top form button').boundingBox();
  expect(titleBox!.height).toBeLessThan(40);
  expect(actionBox!.x).toBeGreaterThan(titleBox!.x + titleBox!.width);
  expect(actionBox!.x + actionBox!.width).toBeLessThan(closeBox!.x);
});

test('centers the comparison modal in the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(sitePath('?rig=locust,gatling,grafana-k6'));
  await page.locator('[data-open-compare]').click();
  const matrix = page.getByRole('dialog', { name: 'Compare tools' });
  await expect(matrix.locator('thead')).toContainText('Grafana k6');
  await page.waitForTimeout(250);
  const box = await matrix.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  expect(Math.abs(box!.x + box!.width / 2 - viewport!.width / 2)).toBeLessThan(
    1,
  );
  expect(
    Math.abs(box!.y + box!.height / 2 - viewport!.height / 2),
  ).toBeLessThan(1);
});

test('aligns comparison tool actions and styles differences as a switch', async ({
  page,
}) => {
  await page.goto(sitePath('?rig=locust,grafana-k6,gatling'));
  await page.locator('[data-open-compare]').click();
  const matrix = page.getByRole('dialog', { name: 'Compare tools' });
  const toggle = matrix.locator('#differences');
  await expect(toggle).toHaveAttribute('switch', '');
  await expect(toggle).toHaveAttribute('role', 'switch');
  const switchStyle = await toggle.evaluate((element) => {
    const control = getComputedStyle(element);
    const thumb = getComputedStyle(element, '::before');
    return {
      width: control.width,
      height: control.height,
      appearance: control.appearance,
      borderRadius: control.borderTopLeftRadius,
      thumbWidth: thumb.width,
      thumbHeight: thumb.height,
    };
  });
  expect(switchStyle).toEqual({
    width: '44px',
    height: '24px',
    appearance: 'none',
    borderRadius: '999px',
    thumbWidth: '18px',
    thumbHeight: '18px',
  });
  await toggle.check();
  await expect(matrix.locator('tbody.same:visible')).toHaveCount(0);

  const fullComparison = matrix.locator('.top .fullCompare');
  await expect(fullComparison).toBeVisible();
  await expect(fullComparison).toHaveAttribute(
    'href',
    /compare\/\?tools=locust,grafana-k6,gatling/,
  );
  const headerPositions = await Promise.all([
    matrix.locator('.top h2').boundingBox(),
    fullComparison.boundingBox(),
    matrix.locator('.top form button').boundingBox(),
  ]);
  const [titleBox, fullBox, closeBox] = headerPositions;
  expect(fullBox!.x).toBeGreaterThan(titleBox!.x + titleBox!.width);
  expect(fullBox!.x + fullBox!.width).toBeLessThan(closeBox!.x);
  expect(Math.abs(fullBox!.y - closeBox!.y)).toBeLessThan(6);
  await expect(matrix.locator('.inside .fullCompare')).toHaveCount(0);

  const positions = await matrix
    .locator('thead th .reset')
    .evaluateAll((buttons) =>
      buttons.map((button) => {
        const rect = button.getBoundingClientRect();
        return { top: rect.top, center: rect.left + rect.width / 2 };
      }),
    );
  expect(positions).toHaveLength(3);
  const tops = positions.map((position) => position.top);
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(1);
  const columns = await matrix.locator('thead th').evaluateAll((headings) =>
    headings.slice(1).map((heading) => {
      const rect = heading.getBoundingClientRect();
      return rect.left + rect.width / 2;
    }),
  );
  positions.forEach((position, index) => {
    expect(Math.abs(position.center - columns[index])).toBeLessThan(1);
  });
  const logoHeights = await matrix
    .locator('thead th .logo')
    .evaluateAll((logos) =>
      logos.map((logo) => logo.getBoundingClientRect().height),
    );
  expect(logoHeights).toEqual([40, 40, 40]);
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

test('renders the comparison checkbox check centered in its control', async ({
  page,
}) => {
  await page.goto(sitePath());
  const checkbox = page.locator('[data-compare="apache-jmeter"]').first();
  await checkbox.check();
  const style = await checkbox.evaluate((element) => {
    const control = getComputedStyle(element);
    const check = getComputedStyle(element, '::before');
    return {
      display: control.display,
      placeContent: control.placeContent,
      checkScale: check.scale,
      checkWidth: check.width,
      checkHeight: check.height,
      checkMask: check.maskImage,
      checkColor: check.backgroundColor,
    };
  });
  expect(style).toEqual({
    display: 'grid',
    placeContent: 'center',
    checkScale: '1',
    checkWidth: '10px',
    checkHeight: '10px',
    checkMask: expect.stringContaining('data:image/svg+xml'),
    checkColor: 'rgb(255, 218, 56)',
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
  const request = page.waitForRequest('**/catalog/1.json');
  await page.goto(sitePath());
  await page.locator('.pager').scrollIntoViewIfNeeded();
  await request;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('a.skip[href="#footer"]').press('Enter');
  await expect(page.locator('#footer')).toBeFocused();
  release();
  await expect(page.locator('#tiles')).not.toHaveAttribute('aria-busy', 'true');
  await expect(page.locator('#footer')).toBeInViewport();
  await expect(page.locator('[data-tool-card]')).toHaveCount(12);
});

test('comparison pages open the directory with the pair selected', async ({
  page,
}) => {
  await page.goto(sitePath('vs/grafana-k6-vs-loadrunner-professional/'));
  await page.getByRole('link', { name: 'Choose a third tool' }).click();
  await expect(page.locator('#pickCount')).toHaveText('2');
  await page.locator('[data-compare="apache-jmeter"]').first().check();
  await expect(page.locator('#pickCount')).toHaveText('3');
});
