import { expect, test } from '@playwright/test';
import { sitePath } from './paths';

test('a directory card opens the profile and Review stays in place', async ({
  page,
}) => {
  await page.goto(sitePath());
  await page.locator('[data-tool-card="apache-jmeter"] h2 a').click();
  await expect
    .poll(() => new URL(page.url()).pathname)
    .toBe(sitePath('tools/apache-jmeter/'));
  await expect(page.locator('.profile-identity')).toBeInViewport();

  const profilePath = new URL(page.url()).pathname;
  await page.getByRole('tab', { name: 'Review' }).click();
  await expect(page).toHaveURL(/#review$/);
  expect(new URL(page.url()).pathname).toBe(profilePath);
  await expect(
    page.locator('[data-profile-panel="review"]').getByRole('heading', {
      name: 'The short version',
    }),
  ).toBeVisible();
  await expect(page.locator('[data-profile-panel="overview"]')).toBeHidden();
});

test('/reviews opens with the Review tab selected', async ({ page }) => {
  await page.goto(sitePath('reviews/apache-jmeter/'));
  await expect(page.getByRole('tab', { name: 'Review' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.locator('[data-profile-panel="review"]')).toBeVisible();
});

test('/reviews section fragments activate Review and remain in view', async ({
  page,
}) => {
  await page.goto(`${sitePath('reviews/apache-jmeter/')}#scorecard`);
  await expect(page.getByRole('tab', { name: 'Review' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page).toHaveURL(/#scorecard$/);
  await expect
    .poll(() =>
      page.locator('#scorecard').evaluate((target) => {
        const rect = target.getBoundingClientRect();
        return rect.top < innerHeight && rect.bottom > 0;
      }),
    )
    .toBe(true);

  await page.goto(`${sitePath('reviews/apache-jmeter/')}#faq`);
  await expect(page.getByRole('tab', { name: 'Review' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page).toHaveURL(/#faq$/);
  await expect
    .poll(() =>
      page.locator('#review-faq').evaluate((target) => {
        const rect = target.getBoundingClientRect();
        return rect.top < innerHeight && rect.bottom > 0;
      }),
    )
    .toBe(true);
});

test('unrelated fragments leave the selected profile tab unchanged', async ({
  page,
}) => {
  await page.goto(sitePath('tools/apache-jmeter/'));
  const specs = page.getByRole('tab', { name: 'Specs' });
  await specs.click();

  await page.evaluate(() => {
    location.hash = 'footer';
  });

  await expect(page).toHaveURL(/#footer$/);
  await expect(specs).toHaveAttribute('aria-selected', 'true');
});

test('Alternatives tab includes related links without a comparison hub', async ({
  page,
}) => {
  await page.goto(sitePath('tools/loadfocus/'));
  const tab = page.getByRole('tab', { name: 'Alternatives' });
  await expect(tab).toBeVisible();
  await tab.click();
  const panel = page.locator('[data-profile-panel="alternatives"]');
  await expect(panel).toBeVisible();
  await expect(panel.locator('.profile-related-links a').first()).toBeVisible();
});

test('mobile profile keeps actions in one row and tabs above the fold', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(sitePath('tools/apache-jmeter/'));

  const tablist = page.locator('[data-profile-tablist]');
  await expect(tablist).toBeVisible();
  expect(
    await tablist.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= window.innerHeight;
    }),
  ).toBe(true);

  const actions = await page.locator('.profile-actions').evaluate((element) => {
    const controls = Array.from(
      element.querySelectorAll<HTMLElement>(':scope > .profile-action'),
    ).filter((control) => !control.hidden);
    const tops = controls.map((control) =>
      Math.round(control.getBoundingClientRect().top),
    );
    return {
      flexWrap: getComputedStyle(element).flexWrap,
      fits: element.scrollWidth <= element.clientWidth,
      oneRow: new Set(tops).size === 1,
    };
  });
  expect(actions).toEqual({ flexWrap: 'nowrap', fits: true, oneRow: true });

  const repository = page.getByRole('link', {
    name: 'Repository',
    exact: true,
  });
  await expect(repository).toBeVisible();
  await expect(repository).toHaveAttribute('title', 'Repository');
  await expect(
    page.locator('.profile-action--repository .profile-action-label'),
  ).toBeHidden();
  await expect(
    page.locator(
      '.profile-action--repository .profile-action-icon--repository svg',
    ),
  ).toBeVisible();
  await expect(
    page.locator('.profile-action--repository .profile-action-icon--external'),
  ).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Save Apache JMeter' }),
  ).toHaveAttribute('title', 'Save Apache JMeter');
  await expect(
    page.getByRole('button', { name: 'Add Apache JMeter to compare' }),
  ).toBeVisible();

  const tile = await page.locator('.profile-mark').evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const imageRect = element.querySelector('img')!.getBoundingClientRect();
    return {
      width: rect.width,
      height: rect.height,
      padding: getComputedStyle(element).padding,
      imageFits:
        imageRect.left >= rect.left + 8 &&
        imageRect.right <= rect.right - 8 &&
        imageRect.top >= rect.top + 8 &&
        imageRect.bottom <= rect.bottom - 8,
    };
  });
  expect(tile).toEqual({
    width: 48,
    height: 48,
    padding: '8px',
    imageFits: true,
  });
});

test('announcement banner uses enterprise typography and action colors', async ({
  page,
}) => {
  await page.goto(sitePath('tools/apache-jmeter/'));
  const banner = page.locator('#jmai-banner');
  const styles = await banner.evaluate((element) => {
    const pill = element.querySelector('.jb-pill')!;
    const link = element.querySelector('.jb-cta')!;
    return {
      fontFamily: getComputedStyle(element).fontFamily,
      background: getComputedStyle(element).backgroundColor,
      pillText: pill.textContent?.trim(),
      pillBackground: getComputedStyle(pill).backgroundColor,
      pillColor: getComputedStyle(pill).color,
      linkColor: getComputedStyle(link).color,
      linkDecoration: getComputedStyle(link).textDecorationLine,
    };
  });
  expect(styles.fontFamily.toLowerCase()).not.toContain('mono');
  expect(styles.background).toBe('rgb(23, 26, 30)');
  expect(styles.pillText).toBe('New');
  expect(styles.pillBackground).toBe('rgb(255, 218, 56)');
  expect(styles.pillColor).toBe('rgb(23, 26, 30)');
  expect(styles.linkColor).toBe('rgb(255, 218, 56)');
  expect(styles.linkDecoration).toBe('underline');
});

test('desktop sidebar aligns with the Answer and avoids duplicate links', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(sitePath('tools/apache-jmeter/'));
  const alignment = await page.evaluate(() => {
    const answer = document.querySelector('.profile-answer')!;
    const sidebar = document.querySelector('.profile-sidebar')!;
    return {
      answerTop: answer.getBoundingClientRect().top,
      sidebarTop: sidebar.getBoundingClientRect().top,
      resourceLinks: Array.from(
        sidebar.querySelectorAll('.profile-glance-links a'),
      ).map((link) => link.textContent?.trim()),
    };
  });
  expect(Math.abs(alignment.answerTop - alignment.sidebarTop)).toBeLessThan(1);
  expect(alignment.resourceLinks).not.toContain('Visit website ↗');
  expect(alignment.resourceLinks).not.toContain('Repository ↗');
});

test('non-active status stays compact on a narrow profile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 305, height: 720 });
  await page.goto(sitePath('tools/rational-performance-tester/'));
  const status = page.locator('.profile-status');
  await expect(status).toContainText('Successor: IBM DevOps Test Performance');
  expect(
    await status.evaluate((element) => element.getBoundingClientRect().height),
  ).toBeLessThan(120);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
});

test('Flood status links to the NeoLoad successor profile', async ({
  page,
}) => {
  await page.goto(sitePath('tools/flood/'));

  const successor = page.locator('.profile-status a');
  await expect(successor).toHaveText('Tricentis NeoLoad');
  await expect(successor).toHaveAttribute('href', sitePath('tools/neoload/'));
});

test('Rational Performance Tester keeps its compact status and tabs above the fold', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(sitePath('tools/rational-performance-tester/'));

  const announcement = page.getByRole('region', { name: 'Announcement' });
  await expect(announcement).toBeVisible();
  await expect(announcement).toContainText(/rankings/i);

  const status = page.locator('.profile-status');
  await expect(status).toHaveAttribute('role', 'note');
  await expect(status).toContainText(
    'Discontinued · Successor: IBM DevOps Test Performance',
  );
  expect(
    await status.evaluate((element) => element.getBoundingClientRect().height),
  ).toBeLessThanOrEqual(40);

  const tabTop = await page
    .locator('[data-profile-tablist]')
    .evaluate((tablist) => tablist.getBoundingClientRect().top);
  expect(tabTop).toBeLessThanOrEqual(844);
});

test('all profile panels remain visible without JavaScript', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(sitePath('tools/apache-jmeter/'));
  const panels = page.locator('[role="tabpanel"]');
  await expect(panels).toHaveCount(5);
  await expect(page.locator('[data-profile-save]')).toBeHidden();
  await expect(page.locator('[data-profile-compare]')).toBeHidden();
  for (const panel of await panels.all()) {
    await expect(panel).toBeVisible();
  }
  await context.close();
});

test('profile tabs support roving focus and keyboard activation', async ({
  page,
}) => {
  await page.goto(sitePath('tools/apache-jmeter/'));
  const overview = page.getByRole('tab', { name: 'Overview' });
  const review = page.getByRole('tab', { name: 'Review' });
  const alternatives = page.getByRole('tab', { name: 'Alternatives' });

  await overview.focus();
  await page.keyboard.press('ArrowRight');
  await expect(review).toBeFocused();
  await expect(overview).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Enter');
  await expect(review).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveURL(/#review$/);

  await page.keyboard.press('End');
  await expect(alternatives).toBeFocused();
  expect(
    await alternatives.evaluate((tab) => {
      const list = tab.closest('[role="tablist"]')!.getBoundingClientRect();
      const rect = tab.getBoundingClientRect();
      return rect.left >= list.left + 24 && rect.right <= list.right - 24;
    }),
  ).toBe(true);
  await page.keyboard.press('Space');
  await expect(alternatives).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveURL(/#alternatives$/);

  await page.keyboard.press('Home');
  await expect(overview).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(overview).toHaveAttribute('aria-selected', 'true');
});

test('profile actions save tools and build a comparison selection', async ({
  page,
}) => {
  await page.goto(sitePath('tools/apache-jmeter/'));
  const save = page.locator('[data-profile-save]');
  const compare = page.locator('[data-profile-compare]');
  await expect(save).toBeVisible();
  await expect(save).toHaveAttribute('title', 'Save Apache JMeter');
  await save.click();
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  await expect(save).toHaveAttribute(
    'title',
    'Remove Apache JMeter from saved tools',
  );
  await compare.click();
  await expect(compare).toHaveAttribute('aria-pressed', 'true');
  await expect(compare).toHaveAttribute(
    'title',
    'Remove Apache JMeter from comparison',
  );

  await page.goto(sitePath('tools/grafana-k6/'));
  await page.locator('[data-profile-compare]').click();
  await page.getByRole('link', { name: 'Compare 2' }).click();
  await expect(page.locator('.matrix-table thead th')).toHaveCount(3);
});

test('profile toggles preserve newer saved and comparison selections', async ({
  page,
}) => {
  await page.goto(sitePath('tools/apache-jmeter/'));
  await page.evaluate(() => {
    localStorage.setItem('perf-tools-saved', JSON.stringify(['grafana-k6']));
    sessionStorage.setItem('ptt-compare', JSON.stringify(['grafana-k6']));
  });

  await page.locator('[data-profile-save]').click();
  await page.locator('[data-profile-compare]').click();

  const selections = await page.evaluate(() => ({
    saved: JSON.parse(localStorage.getItem('perf-tools-saved') || '[]'),
    compared: JSON.parse(sessionStorage.getItem('ptt-compare') || '[]'),
  }));
  expect(selections).toEqual({
    saved: ['grafana-k6', 'apache-jmeter'],
    compared: ['grafana-k6', 'apache-jmeter'],
  });
});

test('profile action state refreshes when storage changes externally', async ({
  page,
}) => {
  await page.goto(sitePath('tools/apache-jmeter/'));

  await page.evaluate(() => {
    localStorage.setItem('perf-tools-saved', JSON.stringify(['apache-jmeter']));
    sessionStorage.setItem('ptt-compare', JSON.stringify(['apache-jmeter']));
    window.dispatchEvent(new StorageEvent('storage'));
  });
  await expect(page.locator('[data-profile-save]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('[data-profile-compare]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.evaluate(() => {
    localStorage.removeItem('perf-tools-saved');
    sessionStorage.removeItem('ptt-compare');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('[data-profile-save]')).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(page.locator('[data-profile-compare]')).toHaveAttribute(
    'aria-pressed',
    'false',
  );

  await page.evaluate(() => {
    localStorage.setItem('perf-tools-saved', JSON.stringify(['apache-jmeter']));
    sessionStorage.setItem('ptt-compare', JSON.stringify(['apache-jmeter']));
    window.dispatchEvent(
      new PageTransitionEvent('pageshow', { persisted: true }),
    );
  });
  await expect(page.locator('[data-profile-save]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('[data-profile-compare]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
