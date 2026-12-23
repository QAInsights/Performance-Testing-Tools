import { expect, test } from '@playwright/test';
import { sitePath } from './paths';

test('Cloudflare AI search is themed, navigates, and fits mobile results', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      !message.location().url.includes('server.ethicalads.io')
    )
      consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));

  const searchRequests = new Set();
  let lastSearchActivity = Date.now();
  const isSearchRequest = (request: { url(): string; method(): string }) =>
    new URL(request.url()).pathname.endsWith('/search') &&
    request.method() === 'POST';
  page.on('request', (request) => {
    if (isSearchRequest(request)) {
      searchRequests.add(request);
      lastSearchActivity = Date.now();
    }
  });
  const finishSearchRequest = (request: object) => {
    if (searchRequests.delete(request)) lastSearchActivity = Date.now();
  };
  page.on('requestfinished', finishSearchRequest);
  page.on('requestfailed', finishSearchRequest);

  const searchOnce = async (width: number) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto(sitePath());
    await page.getByRole('button', { name: 'AI search' }).click();
    const widget = page.locator('#aiToolSearch');
    await page.waitForFunction(
      () =>
        Boolean(
          document
            .querySelector('#aiToolSearch')
            ?.shadowRoot?.querySelector('input'),
        ),
      undefined,
      { timeout: 20_000 },
    );

    const input = widget.locator('input');
    const responsePromise = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith('/search') &&
        response.request().method() === 'POST',
      { timeout: 45_000 },
    );
    await input.fill('websocket load testing tool');
    await input.press('Enter');
    const response = await responsePromise;
    expect(response.status()).toBe(200);
    await expect
      .poll(
        () =>
          searchRequests.size === 0 && Date.now() - lastSearchActivity >= 500,
        { timeout: 30_000 },
      )
      .toBe(true);

    const results = widget.locator('a.search-result-item');
    await expect(widget.locator('.search-content')).toContainText(
      /Found \d+ results/,
      { timeout: 30_000 },
    );
    await expect(results.first()).toBeVisible({ timeout: 30_000 });
    await expect(widget.locator('.search-result-title').first()).toBeVisible({
      timeout: 30_000,
    });
    await expect(widget.locator('.search-result-url').first()).toBeVisible({
      timeout: 30_000,
    });
    await expect(widget.locator('.search-content')).toBeVisible();
    return { widget, results };
  };

  const desktop = await searchOnce(1440);
  const desktopTheme = await desktop.widget.evaluate((element) => {
    const shadow = element.shadowRoot!;
    const view = shadow.querySelector<HTMLElement>('.search-view')!;
    const input = shadow.querySelector<HTMLInputElement>('input')!;
    const field = shadow.querySelector<HTMLElement>('.search-input-wrapper')!;
    const button = shadow.querySelector<HTMLButtonElement>(
      '.search-submit-button',
    )!;
    const title = shadow.querySelector<HTMLElement>('.search-result-title')!;
    const url = shadow.querySelector<HTMLElement>('.search-result-url')!;
    return {
      viewHeight: view.getBoundingClientRect().height,
      inputHeight: input.getBoundingClientRect().height,
      buttonHeight: button.getBoundingClientRect().height,
      focusRingWidth: getComputedStyle(field).outlineWidth,
      focusRingStyle: getComputedStyle(field).outlineStyle,
      fieldRadius: getComputedStyle(field).borderRadius,
      fieldBackground: getComputedStyle(field).backgroundColor,
      inputFontSize: getComputedStyle(input).fontSize,
      buttonBorderWidth: getComputedStyle(button).borderTopWidth,
      buttonBackgroundClip: getComputedStyle(button).backgroundClip,
      buttonBackground: getComputedStyle(button).backgroundColor,
      buttonColor: getComputedStyle(button).color,
      buttonFont: getComputedStyle(button).fontFamily,
      titleColor: getComputedStyle(title).color,
      titleWeight: getComputedStyle(title).fontWeight,
      urlColor: getComputedStyle(url).color,
      resultBackground: getComputedStyle(
        shadow.querySelector<HTMLElement>('a.search-result-item')!,
      ).backgroundColor,
    };
  });
  expect(desktopTheme.viewHeight).toBe(48);
  expect(desktopTheme.inputHeight).toBe(48);
  expect(desktopTheme.buttonHeight).toBe(48);
  expect(desktopTheme.focusRingWidth).toBe('2px');
  expect(desktopTheme.focusRingStyle).toBe('solid');
  expect(desktopTheme.fieldRadius).toBe('10px 10px 0px 0px');
  expect(desktopTheme.fieldBackground).toBe('rgb(242, 244, 246)');
  expect(desktopTheme.inputFontSize).toBe('16px');
  expect(desktopTheme.buttonBorderWidth).toBe('4px');
  expect(desktopTheme.buttonBackgroundClip).toBe('padding-box');
  expect(desktopTheme.buttonBackground).toBe('rgb(255, 218, 56)');
  expect(desktopTheme.buttonColor).toBe('rgb(25, 28, 33)');
  expect(desktopTheme.buttonFont).toContain('Geist');
  expect(desktopTheme.titleColor).toBe('rgb(25, 28, 33)');
  expect(desktopTheme.titleWeight).toBe('600');
  expect(desktopTheme.urlColor).toBe('rgb(82, 91, 104)');
  expect(desktopTheme.resultBackground).toBe('rgb(255, 255, 255)');
  await desktop.widget.locator('.search-submit-button').hover();
  await expect
    .poll(() =>
      desktop.widget.evaluate(
        (element) =>
          getComputedStyle(
            element.shadowRoot!.querySelector<HTMLElement>(
              '.search-submit-button',
            )!,
          ).backgroundClip,
      ),
    )
    .toBe('padding-box');
  await desktop.widget.locator('input').focus();
  const inputFocus = await desktop.widget.evaluate((element) => {
    const shadow = element.shadowRoot!;
    const field = shadow.querySelector<HTMLElement>('.search-input-wrapper')!;
    const fieldStyle = getComputedStyle(field);
    const probe = document.createElement('span');
    probe.style.color = 'var(--perf-focus)';
    document.body.append(probe);
    const expectedFocusColor = getComputedStyle(probe).color;
    probe.remove();
    const ancestors = [];
    for (let node: Element | null = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      ancestors.push({
        selector: node.id
          ? `#${node.id}`
          : `.${node.classList.value.replace(/\s+/g, '.')}`,
        boxShadow: style.boxShadow,
        outlineWidth: style.outlineWidth,
      });
      if (node.classList.contains('controlbar')) break;
    }
    return {
      outlineWidth: fieldStyle.outlineWidth,
      outlineStyle: fieldStyle.outlineStyle,
      outlineColor: fieldStyle.outlineColor,
      outlineOffset: fieldStyle.outlineOffset,
      boxShadow: fieldStyle.boxShadow,
      expectedFocusColor,
      ancestors,
    };
  });
  expect(inputFocus.outlineWidth).toBe('2px');
  expect(inputFocus.outlineStyle).toBe('solid');
  expect(inputFocus.outlineColor).toBe(inputFocus.expectedFocusColor);
  expect(inputFocus.outlineOffset).toBe('-2px');
  expect(inputFocus.boxShadow).toBe('none');
  expect(
    inputFocus.ancestors.every(
      (ancestor) =>
        ancestor.boxShadow === 'none' &&
        Number.parseFloat(ancestor.outlineWidth) === 0,
    ),
  ).toBe(true);

  const submitButton = desktop.widget.locator('.search-submit-button');
  await desktop.widget.locator('input').press('Tab');
  await expect(submitButton).toBeFocused();
  await expect(submitButton).toHaveCSS('outline-width', '2px');
  const buttonFocus = await desktop.widget.evaluate((element) => {
    const shadow = element.shadowRoot!;
    const button = shadow.querySelector<HTMLElement>('.search-submit-button')!;
    const field = shadow.querySelector<HTMLElement>('.search-input-wrapper')!;
    return {
      buttonOutlineWidth: getComputedStyle(button).outlineWidth,
      buttonOutlineOffset: getComputedStyle(button).outlineOffset,
      fieldOutlineWidth: getComputedStyle(field).outlineWidth,
      fieldBoxShadow: getComputedStyle(field).boxShadow,
    };
  });
  expect(buttonFocus).toEqual({
    buttonOutlineWidth: '2px',
    buttonOutlineOffset: '-6px',
    fieldOutlineWidth: '0px',
    fieldBoxShadow: 'none',
  });

  await page.getByRole('button', { name: 'Local search' }).focus();
  const fieldBorderColor = await desktop.widget.evaluate(
    (element) =>
      getComputedStyle(
        element.shadowRoot!.querySelector<HTMLElement>(
          '.search-input-wrapper',
        )!,
      ).borderTopColor,
  );
  expect(fieldBorderColor).toBe('rgb(217, 220, 224)');
  await desktop.results.first().hover();
  const expectedHoverBackground = await page.evaluate(() => {
    const probe = document.createElement('div');
    probe.style.backgroundColor = 'var(--perf-tile-hover)';
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  });
  await expect
    .poll(() =>
      desktop.results
        .first()
        .evaluate((element) => getComputedStyle(element).backgroundColor),
    )
    .toBe(expectedHoverBackground);
  expect(consoleErrors).toEqual([]);
  if (process.env.SAVE_NAV_SCREENSHOTS === '1') {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: '/home/ubuntu/audit/nav/ai-1440-results.png',
    });
  }

  const firstResult = desktop.results.first();
  const target = await firstResult.getAttribute('target');
  const beforeUrl = page.url();
  if (target === '_blank') {
    const popupPromise = page.waitForEvent('popup');
    await firstResult.click();
    const popup = await popupPromise;
    await popup.waitForLoadState('domcontentloaded');
    expect(popup.url()).not.toBe('about:blank');
  } else {
    await Promise.all([
      page.waitForURL((url) => url.href !== beforeUrl, { timeout: 30_000 }),
      firstResult.click(),
    ]);
    expect(page.url()).not.toBe(beforeUrl);
  }

  consoleErrors.length = 0;
  const mobile = await searchOnce(390);
  const mobileDimensions = await mobile.widget.evaluate((element) => {
    const panel =
      element.shadowRoot!.querySelector<HTMLElement>('.search-content')!;
    const rect = panel.getBoundingClientRect();
    const tabs = document.querySelector<HTMLElement>('.tabs')!;
    const controlbar = document.querySelector<HTMLElement>('.controlbar')!;
    const searchShell = element.closest<HTMLElement>('.ai-search-shell')!;
    return {
      left: rect.left,
      right: rect.right,
      width: rect.width,
      scrollWidth: panel.scrollWidth,
      clientWidth: panel.clientWidth,
      bottom: rect.bottom,
      tabsTop: tabs.getBoundingClientRect().top,
      controlbarWidth: controlbar.getBoundingClientRect().width,
      searchShellWidth: searchShell.getBoundingClientRect().width,
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
    };
  });
  expect(mobileDimensions.searchShellWidth).toBeCloseTo(
    mobileDimensions.controlbarWidth,
    0,
  );
  expect(mobileDimensions.tabsTop).toBeGreaterThanOrEqual(
    mobileDimensions.bottom,
  );
  expect(mobileDimensions.left).toBeGreaterThanOrEqual(0);
  expect(mobileDimensions.right).toBeLessThanOrEqual(
    mobileDimensions.viewportWidth,
  );
  expect(mobileDimensions.width).toBeLessThanOrEqual(
    mobileDimensions.viewportWidth,
  );
  expect(mobileDimensions.scrollWidth).toBeLessThanOrEqual(
    mobileDimensions.clientWidth,
  );
  expect(mobileDimensions.documentWidth).toBeLessThanOrEqual(
    mobileDimensions.viewportWidth,
  );
  if (process.env.SAVE_NAV_SCREENSHOTS === '1') {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: '/home/ubuntu/audit/nav/ai-390-results.png',
    });
  }

  expect(consoleErrors).toEqual([]);
});
