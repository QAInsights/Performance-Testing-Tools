import { expect, test } from '@playwright/test';
import {
  PROTOCOL_LANDINGS,
  LANGUAGE_LANDINGS,
  DEPLOYMENT_LANDINGS,
  GUIDE_LANDINGS,
} from '../../src/data/landings';
import { reviews } from '../../src/data/reviews';
import { tools } from '../../src/data/tools';
import {
  allAlternativesHubs,
  allComparisonSpecs,
} from '../../src/lib/comparisonContent';
import { sitePath } from './paths';

const landings = [
  ...PROTOCOL_LANDINGS,
  ...LANGUAGE_LANDINGS,
  ...DEPLOYMENT_LANDINGS,
  ...GUIDE_LANDINGS,
];

const landingSections = {
  protocol: 'protocols',
  language: 'languages',
  deployment: 'deployment',
  guide: 'guides',
} as const;

const routes = [
  { name: 'directory', path: '' },
  { name: 'wizard', path: 'wizard/' },
  { name: 'reviews-index', path: 'reviews/' },
  { name: 'timeline', path: 'timeline/' },
  { name: 'health', path: 'health/' },
  {
    name: 'state-of-performance-tools',
    path: 'reports/state-of-performance-tools/',
  },
  { name: 'about', path: 'about/' },
  { name: 'compare-empty', path: 'compare/' },
  {
    name: 'compare-populated',
    path: 'compare/?tools=apache-jmeter,grafana-k6',
  },
  { name: 'developers', path: 'developers/' },
  { name: 'sponsors', path: 'sponsors/' },
  {
    name: 'not-found',
    path: '__responsive-check-not-found__/',
  },
  ...[...new Set(tools.map((tool) => tool.category))].map((category) => ({
    name: `category-${category}`,
    path: `categories/${category.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')}/`,
  })),
  ...tools.map((tool) => ({
    name: `tool-${tool.slug}`,
    path: `tools/${tool.slug}/`,
  })),
  ...reviews.map((review) => ({
    name: `review-${review.slug}`,
    path: `reviews/${review.slug}/`,
  })),
  ...landings.map((landing) => ({
    name: `${landingSections[landing.kind]}-${landing.slug}`,
    path: `${landingSections[landing.kind]}/${landing.slug}/`,
  })),
  ...allAlternativesHubs(tools).map((hub) => ({
    name: `alternatives-${hub.toolSlug}`,
    path: `alternatives/${hub.toolSlug}/`,
  })),
  ...allComparisonSpecs(tools).map((spec) => ({
    name: `vs-${spec.pairPath}`,
    path: `vs/${spec.pairPath}/`,
  })),
];

const viewports = [
  { label: '320-classic', width: 305, height: 780 },
  { label: '390', width: 390, height: 844 },
  { label: '768', width: 768, height: 900 },
  { label: '1024', width: 1024, height: 900 },
  { label: '1440', width: 1440, height: 900 },
];

test.beforeEach(async ({ page }) => {
  await page.route('https://**', (route) => route.abort());
});

test('all migrated routes fit the page shell at required viewports', async ({
  page,
}) => {
  test.setTimeout(0);
  const saveScreenshots = process.env.SAVE_PAGE_SCREENSHOTS === '1';
  const coverageViewports = saveScreenshots
    ? viewports.filter(
        (viewport) => viewport.label === '390' || viewport.label === '1440',
      )
    : viewports;

  for (const route of routes) {
    for (const viewport of coverageViewports) {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      const response = await page.goto(sitePath(route.path));
      expect(response?.status(), route.name).toBe(
        route.name === 'not-found' ? 404 : 200,
      );
      await expect(page.locator('body')).toHaveClass(/\bperf\b/);
      await expect(page.locator('.site-header').first()).toBeVisible();
      await expect(page.locator('#footer')).toBeVisible();
      const breadcrumbRoot = page
        .locator('.page-breadcrumbs a, .profile-breadcrumbs a')
        .first();
      if (await breadcrumbRoot.count()) {
        await expect(breadcrumbRoot).toHaveText('Tools');
      }
      if (route.path === 'about/') {
        await expect(page.locator('.about-card p a').first()).toHaveCSS(
          'display',
          'inline',
        );
      }
      if (route.path === 'tools/apache-jmeter/') {
        await expect(page.locator('.profile-curator a')).toHaveCSS(
          'display',
          'inline',
        );
        await expect(
          page.locator('.profile-review-byline a').first(),
        ).toHaveCSS('display', 'inline');
        await expect(page.locator('.profile-sources li a').first()).toHaveCSS(
          'display',
          'grid',
        );
      }
      if (route.path === 'timeline/' && viewport.width >= 1024) {
        const columns = await page
          .locator('.timeline-items')
          .first()
          .evaluate(
            (element) =>
              getComputedStyle(element).gridTemplateColumns.split(' ').length,
          );
        expect(columns).toBeGreaterThanOrEqual(2);
        await expect(page.locator('.timeline-card.tile').first()).toHaveCSS(
          'min-height',
          '0px',
        );
      }

      const dimensions = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(
        dimensions.scrollWidth,
        `${route.name} overflows at ${viewport.label}px`,
      ).toBeLessThanOrEqual(dimensions.innerWidth);

      if (
        saveScreenshots &&
        (viewport.label === '390' || viewport.label === '1440')
      ) {
        await page.evaluate(() => document.fonts.ready);
        const name = route.name.replaceAll(/[^a-z0-9-]+/gi, '-').toLowerCase();
        await page.screenshot({
          path: `/home/ubuntu/audit/pages/${name}-${viewport.label}.png`,
          fullPage: true,
        });
      }
    }
  }
});

test('comparison share links include the session-stored tool selection', async ({
  page,
}) => {
  await page.addInitScript(() => {
    type TestWindow = Window & { copiedShareLink?: string };
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (value: string) => {
          (window as TestWindow).copiedShareLink = value;
        },
      },
    });
    sessionStorage.setItem(
      'ptt-compare',
      JSON.stringify(['apache-jmeter', 'grafana-k6']),
    );
  });
  await page.goto(sitePath('compare/'));
  await page.getByRole('button', { name: 'Copy share link' }).click();

  const copied = await page.evaluate(
    () => (window as Window & { copiedShareLink?: string }).copiedShareLink,
  );
  expect(copied).toBeDefined();
  const shareUrl = new URL(copied!);
  expect(shareUrl.pathname).toBe(sitePath('compare/'));
  expect(shareUrl.searchParams.get('tools')).toBe('apache-jmeter,grafana-k6');
});

test('About footer Back to top scrolls to the page start', async ({ page }) => {
  await page.goto(sitePath('about/'));
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const backToTop = page.getByRole('link', { name: 'Back to top' });
  await backToTop.click();

  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.locator('.site-header')).toBeFocused();
});

test('answer panels and the profile sidebar size to their content', async ({
  page,
}) => {
  const routes: Array<{ path: string; selector: string }> = [
    {
      path: 'reports/state-of-performance-tools/',
      selector: '[aria-label="Answer"]',
    },
    {
      path: 'guides/best-open-source-load-testing-tools/',
      selector: '[aria-label="Answer"]',
    },
    {
      path: 'vs/apache-jmeter-vs-grafana-k6/',
      selector: '[aria-label="Answer"]',
    },
    { path: 'sponsors/', selector: '[aria-label="Answer"]' },
    { path: 'tools/apache-jmeter/', selector: '.profile-sidebar' },
  ];

  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });

    for (const { path, selector } of routes) {
      await page.goto(sitePath(path));
      const dimensions = await page.locator(selector).evaluate((element) => {
        const style = getComputedStyle(element);
        const contentHeight = Array.from(element.children).reduce(
          (height, child) => {
            const childStyle = getComputedStyle(child);
            const marginStart = Number.parseFloat(childStyle.marginBlockStart);
            const marginEnd = Number.parseFloat(childStyle.marginBlockEnd);
            return (
              height +
              child.getBoundingClientRect().height +
              (Number.isNaN(marginStart) ? 0 : marginStart) +
              (Number.isNaN(marginEnd) ? 0 : marginEnd)
            );
          },
          0,
        );
        const padding =
          Number.parseFloat(style.paddingBlockStart) +
          Number.parseFloat(style.paddingBlockEnd);
        const borders =
          Number.parseFloat(style.borderBlockStartWidth) +
          Number.parseFloat(style.borderBlockEndWidth);

        return {
          height: element.getBoundingClientRect().height,
          contentHeight: contentHeight + padding + borders,
        };
      });

      expect(
        dimensions.height,
        `${path} panel height at ${width}px`,
      ).toBeLessThanOrEqual(dimensions.contentHeight + 64);
    }
  }
});

test('alternatives Answer box fits its paragraph width', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(sitePath('alternatives/grafana-k6/'));

  const dimensions = await page
    .locator('.guide-answer.alternatives-answer')
    .evaluate((element) => {
      const paragraph = element.querySelector('p:last-child')!;
      const main = element.closest('main')!;
      const boxRect = element.getBoundingClientRect();
      const paragraphRect = paragraph.getBoundingClientRect();
      const style = getComputedStyle(element);
      const padding =
        Number.parseFloat(style.paddingInlineStart) +
        Number.parseFloat(style.paddingInlineEnd);

      return {
        rightEdgeGap: Math.abs(boxRect.right - paragraphRect.right),
        allowedGap: padding + 2,
        width: boxRect.width,
        mainWidth: main.getBoundingClientRect().width,
      };
    });

  expect(dimensions.rightEdgeGap).toBeLessThanOrEqual(dimensions.allowedGap);
  expect(dimensions.width).toBeLessThan(dimensions.mainWidth);
});

test('Review commands have no whitespace outside the code text', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(sitePath('tools/grafana-k6/'));
  await page.getByRole('tab', { name: 'Review' }).click();

  const pre = page.locator('[data-profile-panel="review"] .profile-commands');
  const code = pre.locator('code');
  await expect(pre).toBeVisible();

  const [preText, codeText] = await Promise.all([
    pre.textContent(),
    code.textContent(),
  ]);
  expect(codeText?.startsWith('$ ')).toBe(true);
  expect(codeText).toBe(codeText?.trimEnd());
  expect(preText).toBe(codeText);
});

test('AIPerf Answer renders inline code instead of literal backticks', async ({
  page,
}) => {
  await page.goto(sitePath('tools/aiperf/'));
  const answer = page.locator('#verdict p');

  await expect(answer.locator('code')).toHaveText('aiperf profile');
  await expect(answer).not.toContainText('`');
});

test('Azure profile Answer summary continues in Overview', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(sitePath('tools/azure-load-testing/'));

  const dimensions = await page.locator('.profile-answer').evaluate((box) => {
    const paragraph = box.querySelector('p')!;
    const paragraphRect = paragraph.getBoundingClientRect();
    const boxRect = box.getBoundingClientRect();
    const style = getComputedStyle(box);
    const answerText = paragraph.textContent?.trim() ?? '';

    return {
      answerText,
      overviewText:
        document.querySelector('#panel-overview')?.textContent?.trim() ?? '',
      wordCount: answerText.split(/\s+/).filter(Boolean).length,
      rightEdgeGap: boxRect.right - paragraphRect.right,
      allowedGap: Number.parseFloat(style.paddingInlineEnd) + 2,
    };
  });

  expect(dimensions.wordCount).toBeLessThanOrEqual(55);
  expect(dimensions.rightEdgeGap).toBeLessThanOrEqual(dimensions.allowedGap);
  expect(dimensions.overviewText).toContain(
    'It abstracts infrastructure management',
  );
  expect(dimensions.answerText).not.toContain(
    'It abstracts infrastructure management',
  );
});

test('Azure profile chips wrap and keep tabs above the fold on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(sitePath('tools/azure-load-testing/'));

  const azure = tools.find((tool) => tool.slug === 'azure-load-testing')!;
  const metrics = await page.evaluate(() => {
    const tags = document.querySelector('.profile-tags')!;
    const answer = document.querySelector('.profile-answer p')!;
    const tab = document.querySelector('.profile-tab')!;
    return {
      tagTexts: Array.from(tags.querySelectorAll('li')).map(
        (tag) => tag.textContent?.trim() ?? '',
      ),
      scrollWidth: tags.scrollWidth,
      clientWidth: tags.clientWidth,
      firstTabTop: tab.getBoundingClientRect().top,
      answerWords:
        answer.textContent?.trim().split(/\s+/).filter(Boolean).length ?? 0,
    };
  });

  expect(
    metrics.tagTexts.some((text) => text.includes(azure.pricingModel)),
  ).toBe(false);
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
  expect(metrics.firstTabTop).toBeLessThan(844);
  expect(metrics.answerWords).toBeLessThanOrEqual(55);
});

test('an un-enriched profile does not repeat its Answer in Overview', async ({
  page,
}) => {
  await page.goto(sitePath('tools/jmeterhub/'));

  const answerText = (
    await page.locator('.profile-answer p').textContent()
  )?.trim();
  const overviewText = (
    await page.locator('#panel-overview').textContent()
  )?.trim();

  expect(answerText).toBeTruthy();
  expect(overviewText).not.toContain(answerText);
});

test('the profile glance stays below the header while scrolling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(sitePath('tools/azure-load-testing/'));

  const dimensions = await page.evaluate(() => {
    window.scrollTo(0, 1200);
    const glance = document.querySelector('.profile-glance')!;
    const header = document.querySelector('.site-header')!;
    return {
      glanceTop: glance.getBoundingClientRect().top,
      headerHeight: header.getBoundingClientRect().height,
      scrollY: window.scrollY,
    };
  });

  expect(dimensions.scrollY).toBeGreaterThanOrEqual(1200);
  expect(dimensions.glanceTop).toBeGreaterThan(0);
  expect(dimensions.glanceTop).toBeLessThanOrEqual(
    dimensions.headerHeight + 40,
  );
});

test('mobile profile headers align details and actions at 320px and 390px', async ({
  page,
}) => {
  for (const slug of ['apache-jmeter', 'rational-performance-tester']) {
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(sitePath(`tools/${slug}/`));

      const layout = await page.evaluate(() => {
        const mark = document.querySelector<HTMLElement>('.profile-mark')!;
        const heading = document.querySelector<HTMLElement>(
          '.profile-heading h1',
        )!;
        const vendor = document.querySelector<HTMLElement>('.profile-vendor')!;
        const firstTag =
          document.querySelector<HTMLElement>('.profile-tags li')!;
        const actions =
          document.querySelector<HTMLElement>('.profile-actions')!;
        const primary = actions.querySelector<HTMLElement>(
          '.profile-action--primary',
        )!;
        const visibleActions = Array.from(
          actions.querySelectorAll<HTMLElement>('.profile-action'),
        ).filter(
          (action) =>
            !action.hidden && getComputedStyle(action).display !== 'none',
        );
        const lastAction = visibleActions.at(-1)!;
        const iconButtons = Array.from(
          actions.querySelectorAll<HTMLElement>(
            '.profile-action--icon, .profile-action--repository',
          ),
        ).filter(
          (action) =>
            !action.hidden && getComputedStyle(action).display !== 'none',
        );
        const rect = (element: HTMLElement) => {
          const { left, right, top, bottom, width, height } =
            element.getBoundingClientRect();
          return { left, right, top, bottom, width, height };
        };
        const compareLink = document.querySelector<HTMLElement>(
          '.profile-compare-link',
        )!;
        const primaryIcon = primary.querySelector('svg');

        return {
          mark: rect(mark),
          heading: rect(heading),
          vendor: rect(vendor),
          firstTag: rect(firstTag),
          actions: rect(actions),
          primary: rect(primary),
          lastAction: rect(lastAction),
          iconButtons: iconButtons.map(rect),
          actionScrollWidth: actions.scrollWidth,
          actionClientWidth: actions.clientWidth,
          pageScrollWidth: document.documentElement.scrollWidth,
          viewportWidth: window.innerWidth,
          compareGridColumn: getComputedStyle(compareLink).gridColumn,
          compareJustifySelf: getComputedStyle(compareLink).justifySelf,
          primaryIconIsAccessible:
            primaryIcon?.getAttribute('aria-hidden') === 'true',
        };
      });

      expect(
        Math.abs(layout.vendor.left - layout.mark.left),
      ).toBeLessThanOrEqual(1);
      expect(
        Math.abs(layout.firstTag.left - layout.mark.left),
      ).toBeLessThanOrEqual(1);
      expect(
        Math.abs(layout.primary.left - layout.mark.left),
      ).toBeLessThanOrEqual(1);
      expect(layout.heading.left).toBeGreaterThanOrEqual(layout.mark.right - 1);
      expect(
        Math.abs(layout.actions.right - layout.lastAction.right),
      ).toBeLessThanOrEqual(1);
      expect(layout.primary.right).toBeLessThan(layout.lastAction.right);
      expect(layout.iconButtons.length).toBeGreaterThanOrEqual(2);
      expect(
        layout.iconButtons.every(
          ({ width: iconWidth, height: iconHeight }) =>
            Math.abs(iconWidth - 44) <= 1 && Math.abs(iconHeight - 44) <= 1,
        ),
      ).toBe(true);
      expect(layout.actionScrollWidth).toBeLessThanOrEqual(
        layout.actionClientWidth,
      );
      expect(layout.pageScrollWidth).toBeLessThanOrEqual(layout.viewportWidth);
      expect(layout.compareGridColumn).toBe('1 / -1');
      expect(layout.compareJustifySelf).toBe('start');
      expect(layout.primaryIconIsAccessible).toBe(true);

      if (slug === 'apache-jmeter') {
        expect(layout.iconButtons).toHaveLength(3);
      }
    }
  }
});

test('profile tabs and section headings have decorative icons and unchanged labels', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(sitePath('tools/azure-load-testing/'));

  const iconCounts = await page.evaluate(() => ({
    headings: Array.from(document.querySelectorAll('.profile-shell h2')).map(
      (heading) => ({
        label: heading.textContent?.trim(),
        count: heading.querySelectorAll('svg[aria-hidden="true"]').length,
      }),
    ),
    tabs: Array.from(
      document.querySelectorAll<HTMLElement>('.profile-tabs [role="tab"]'),
    ).map((tab) => ({
      label: tab.textContent?.trim(),
      count: tab.querySelectorAll('svg[aria-hidden="true"]').length,
      whiteSpace: getComputedStyle(tab).whiteSpace,
    })),
  }));

  expect(iconCounts.headings.length).toBeGreaterThan(0);
  expect(iconCounts.headings.every(({ count }) => count === 1)).toBe(true);
  expect(iconCounts.tabs).toEqual([
    { label: 'Overview', count: 1, whiteSpace: 'nowrap' },
    { label: 'Review', count: 1, whiteSpace: 'nowrap' },
    { label: 'Specs', count: 1, whiteSpace: 'nowrap' },
    { label: 'Q&A', count: 1, whiteSpace: 'nowrap' },
    { label: 'Alternatives', count: 1, whiteSpace: 'nowrap' },
  ]);

  for (const label of ['Overview', 'Review', 'Specs', 'Q&A', 'Alternatives']) {
    await expect(
      page.getByRole('tab', { name: label, exact: true }),
    ).toHaveCount(1);
  }

  await page.setViewportSize({ width: 320, height: 844 });
  await page.waitForFunction(() => {
    const tabs = document.querySelector<HTMLElement>('.profile-tabs');
    return Boolean(tabs && tabs.scrollWidth > tabs.clientWidth);
  });
  const mobileTabs = await page.locator('.profile-tabs').evaluate((tabs) => ({
    clientWidth: tabs.clientWidth,
    scrollWidth: tabs.scrollWidth,
    overflowX: getComputedStyle(tabs).overflowX,
    maskImage: getComputedStyle(tabs).maskImage,
    pageScrollWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
  }));

  expect(mobileTabs.overflowX).toBe('auto');
  expect(mobileTabs.scrollWidth).toBeGreaterThan(mobileTabs.clientWidth);
  expect(mobileTabs.maskImage).not.toBe('none');
  expect(mobileTabs.pageScrollWidth).toBeLessThanOrEqual(
    mobileTabs.viewportWidth,
  );
});

test('capture required 1440px content screenshots', async ({ page }) => {
  test.skip(process.env.SAVE_NAV_SCREENSHOTS !== '1');
  await page.setViewportSize({ width: 1440, height: 900 });

  for (const [path, filename] of [
    [
      'reports/state-of-performance-tools/',
      '/home/ubuntu/audit/nav/report-1440-top.png',
    ],
    [
      'guides/best-open-source-load-testing-tools/',
      '/home/ubuntu/audit/nav/guide-1440-top.png',
    ],
    ['tools/apache-jmeter/', '/home/ubuntu/audit/nav/profile-1440.png'],
  ]) {
    await page.goto(sitePath(path));
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: filename });
  }
});

test('text meets readable type sizes on representative routes', async ({
  page,
}) => {
  test.setTimeout(0);
  const routes: Array<{ path: string; tab?: string }> = [
    { path: '' },
    { path: 'tools/apache-jmeter/' },
    { path: 'tools/apache-jmeter/', tab: 'Review' },
    { path: 'reviews/' },
    { path: 'alternatives/gatling-enterprise/' },
    { path: 'vs/apache-jmeter-vs-grafana-k6/' },
    { path: 'compare/?tools=apache-jmeter,grafana-k6' },
    { path: 'guides/best-open-source-load-testing-tools/' },
    { path: 'protocols/http/' },
    { path: 'languages/javascript/' },
    { path: 'deployment/cloud/' },
    { path: 'wizard/' },
    { path: 'timeline/' },
    { path: 'health/' },
    { path: 'reports/state-of-performance-tools/' },
    { path: 'about/' },
    { path: 'sponsors/' },
    { path: '__readability-check-not-found__/' },
  ];

  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });

    for (const route of routes) {
      await page.goto(sitePath(route.path));
      if (route.tab) {
        await page.getByRole('tab', { name: route.tab }).click();
      }

      const fontIssues = await page.evaluate(() => {
        const isVisible = (element: Element, rangeForText?: Range) => {
          if (
            element.closest(
              'svg, script, style, noscript, .sr, .sr-only, .skip:not(:focus), [hidden]',
            )
          ) {
            return false;
          }

          let current: Element | null = element;
          while (current) {
            const style = getComputedStyle(current);
            if (
              style.display === 'none' ||
              style.visibility === 'hidden' ||
              style.visibility === 'collapse' ||
              style.contentVisibility === 'hidden' ||
              Number(style.opacity) === 0
            ) {
              return false;
            }
            current = current.parentElement;
          }

          const range = rangeForText ?? document.createRange();
          if (!rangeForText) range.selectNodeContents(element);
          return Array.from(range.getClientRects()).some(
            (rect) => rect.width > 0 && rect.height > 0,
          );
        };
        const undersized: Array<{ text: string; size: number }> = [];
        const walker = document.createTreeWalker(
          document.body,
          NodeFilter.SHOW_TEXT,
        );

        while (walker.nextNode()) {
          const node = walker.currentNode;
          const text = node.nodeValue?.trim();
          const element = node.parentElement;
          if (!text || !element) continue;

          const range = document.createRange();
          range.selectNode(node);
          if (!isVisible(element, range)) continue;

          const size = Number.parseFloat(getComputedStyle(element).fontSize);
          if (size < 13) undersized.push({ text: text.slice(0, 60), size });
        }

        const smallContent = Array.from(
          document.querySelectorAll(
            'main p, main li, [role="main"] p, [role="main"] li, #content p, #content li',
          ),
        )
          .filter((element) => isVisible(element))
          .map((element) => ({
            text: element.textContent?.trim().slice(0, 60) ?? '',
            size: Number.parseFloat(getComputedStyle(element).fontSize),
          }))
          .filter((element) => element.size < 15);

        return { undersized, smallContent };
      });

      expect(
        fontIssues.undersized,
        `${route.path} has visible text below 13px at ${width}px`,
      ).toEqual([]);
      expect(
        fontIssues.smallContent,
        `${route.path} has main p/li below 15px at ${width}px`,
      ).toEqual([]);
    }
  }
});
