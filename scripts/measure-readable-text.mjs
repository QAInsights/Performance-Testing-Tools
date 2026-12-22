import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { URL } from 'node:url';

/* global document, NodeFilter, getComputedStyle */

const baseUrl = process.env.AUDIT_BASE_URL;
const outputPath = process.env.AUDIT_OUTPUT;
const screenshotDir = process.env.AUDIT_SCREENSHOT_DIR;
const screenshotPrefix = process.env.AUDIT_SCREENSHOT_PREFIX ?? 'after';

if (!baseUrl || !outputPath) {
  throw new Error('Set AUDIT_BASE_URL and AUDIT_OUTPUT.');
}

const routes = [
  { id: 'directory', path: '' },
  { id: 'profile', path: 'tools/apache-jmeter/' },
  { id: 'profile-review', path: 'tools/apache-jmeter/', tab: 'Review' },
  { id: 'reviews', path: 'reviews/' },
  { id: 'alternatives', path: 'alternatives/gatling-enterprise/' },
  { id: 'alternatives-loaderio', path: 'alternatives/loaderio/' },
  { id: 'alternatives-ghz', path: 'alternatives/ghz/' },
  { id: 'vs', path: 'vs/apache-jmeter-vs-grafana-k6/' },
  { id: 'compare', path: 'compare/?tools=apache-jmeter,grafana-k6' },
  { id: 'guide', path: 'guides/best-open-source-load-testing-tools/' },
  { id: 'protocol', path: 'protocols/http/' },
  { id: 'language', path: 'languages/javascript/' },
  { id: 'deployment', path: 'deployment/cloud/' },
  { id: 'wizard', path: 'wizard/' },
  { id: 'timeline', path: 'timeline/' },
  { id: 'health', path: 'health/' },
  { id: 'report', path: 'reports/state-of-performance-tools/' },
  { id: 'about', path: 'about/' },
  { id: 'sponsors', path: 'sponsors/' },
  { id: 'not-found', path: '__readability-audit-not-found__/' },
];

const viewports = [
  { label: '1440', width: 1440, height: 1000 },
  { label: '390', width: 390, height: 844 },
];

const screenshots = [
  {
    route: 'alternatives-gatling-enterprise',
    path: 'alternatives/gatling-enterprise/',
    widths: [1440, 390],
  },
  {
    route: 'alternatives-loaderio',
    path: 'alternatives/loaderio/',
    widths: [1440, 390],
  },
  {
    route: 'alternatives-ghz',
    path: 'alternatives/ghz/',
    widths: [1440, 390],
  },
  { route: 'directory', path: '', widths: [1440, 390] },
  {
    route: 'profile-apache-jmeter',
    path: 'tools/apache-jmeter/',
    widths: [1440, 390],
  },
  { route: 'about', path: 'about/', widths: [1440] },
  { route: 'timeline', path: 'timeline/', widths: [1440] },
  { route: 'health', path: 'health/', widths: [1440] },
];

const addToHistogram = (target, source) => {
  for (const [size, characters] of Object.entries(source)) {
    target[size] = (target[size] ?? 0) + characters;
  }
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: viewports[0] });
page.setDefaultTimeout(15000);
const results = [];
const aggregate = {};

try {
  for (const route of routes) {
    for (const viewport of viewports) {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      const response = await page.goto(new URL(route.path, baseUrl).href, {
        waitUntil: 'domcontentloaded',
      });
      await page.evaluate(() => document.fonts.ready);
      if (route.tab) {
        await page.getByRole('tab', { name: route.tab }).click();
      }

      const histogram = await page.evaluate(() => {
        const counts = {};
        const walker = document.createTreeWalker(
          document.body,
          NodeFilter.SHOW_TEXT,
        );
        while (walker.nextNode()) {
          const node = walker.currentNode;
          const text = node.nodeValue?.trim();
          const element = node.parentElement;
          if (!text || !element || element.closest('.sr-only, svg, [hidden]')) {
            continue;
          }
          const style = getComputedStyle(element);
          let current = element;
          let hidden = false;
          while (current && current !== document.documentElement) {
            const currentStyle = getComputedStyle(current);
            if (
              currentStyle.display === 'none' ||
              currentStyle.visibility === 'hidden' ||
              Number(currentStyle.opacity) === 0
            ) {
              hidden = true;
              break;
            }
            current = current.parentElement;
          }
          if (hidden) {
            continue;
          }
          const range = document.createRange();
          range.selectNodeContents(node);
          if (!range.getClientRects().length) continue;
          const size = `${Number.parseFloat(style.fontSize).toFixed(2)}px`;
          counts[size] = (counts[size] ?? 0) + text.length;
        }
        return counts;
      });

      const result = {
        route: route.id,
        path: route.path,
        viewport: viewport.label,
        status: response?.status() ?? null,
        charactersByFontSize: histogram,
      };
      results.push(result);
      addToHistogram((aggregate[viewport.label] ??= {}), histogram);

      const screenshot =
        route.id === 'profile-review'
          ? undefined
          : screenshots.find(
              (item) =>
                item.path === route.path &&
                item.widths.includes(viewport.width),
            );
      if (screenshotDir && screenshot) {
        await mkdir(screenshotDir, { recursive: true });
        await page.screenshot({
          path: join(
            screenshotDir,
            `${screenshotPrefix}-${screenshot.route}-${viewport.label}.png`,
          ),
          fullPage: true,
        });
      }
    }
  }

  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(
    outputPath,
    `${JSON.stringify(
      {
        baseUrl,
        capturedAt: new Date().toISOString(),
        viewports,
        routes: results,
        aggregateCharactersByFontSize: aggregate,
      },
      null,
      2,
    )}\n`,
  );
} finally {
  await browser.close();
}
