import { expect, test } from '@playwright/test';
import { sitePath } from './paths';

test('desktop Resources popover supports hover, click, and keyboard', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });

  for (const path of ['', 'about/']) {
    await page.mouse.move(0, 0);
    await page.goto(sitePath(path));
    const trigger = page.getByRole('button', { name: 'Resources' });
    const menu = page.locator('#resources-menu');
    await expect(page.getByRole('button', { name: 'Navigation' })).toBeHidden();

    await trigger.hover();
    await expect(menu).toBeVisible();
    if (path === '' && process.env.SAVE_NAV_SCREENSHOTS === '1') {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: '/home/ubuntu/audit/nav/desktop-1440-resources-hover.png',
      });
    }
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await menu.getByRole('link', { name: 'Tool reviews' }).hover();
    await expect(menu).toBeVisible();
    await page.mouse.move(0, 700);
    await expect(menu).toBeHidden();

    await trigger.hover();
    await expect(menu).toBeVisible();
    await trigger.click();
    await page.mouse.move(0, 700);
    await expect(menu).toBeVisible();
    await trigger.click();
    await expect(menu).toBeHidden();

    await page
      .locator('.site-header > nav')
      .getByRole('link', { name: 'Timeline' })
      .focus();
    await page.keyboard.press('Tab');
    await expect(trigger).toBeFocused();
    await expect(menu).toBeHidden();
    await page.keyboard.press('Enter');
    await expect(menu).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
  }
});

test('desktop header fits between 961px and 1100px', async ({ page }) => {
  for (const width of [961, 1024, 1100]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(sitePath());
    await expect(page.getByRole('button', { name: 'Navigation' })).toBeHidden();
    if (width === 1024 && process.env.SAVE_NAV_SCREENSHOTS === '1') {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: '/home/ubuntu/audit/nav/desktop-1024-header.png',
      });
    }

    const dimensions = await page.evaluate(() => ({
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
      headerWidth: document.querySelector('.site-header')!.clientWidth,
      headerScrollWidth: document.querySelector('.site-header')!.scrollWidth,
    }));

    expect(dimensions.documentWidth).toBeLessThanOrEqual(
      dimensions.viewportWidth,
    );
    expect(dimensions.headerScrollWidth).toBeLessThanOrEqual(
      dimensions.headerWidth,
    );
  }
});

test('mobile drawer dimensions, dismissal, resources, and footer link', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(sitePath());

  const trigger = page.getByRole('button', { name: 'Navigation' });
  const drawer = page.getByRole('dialog', { name: 'Navigation' });
  await trigger.click();
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole('button', { name: 'Close' })).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page.waitForFunction(() => {
    const dialog = document.querySelector('#nav-drawer');
    if (!(dialog instanceof HTMLDialogElement) || !dialog.open) return false;
    const rect = dialog.getBoundingClientRect();
    return (
      Math.abs(rect.right - window.innerWidth) < 0.5 &&
      Math.abs(rect.height - window.innerHeight) < 0.5
    );
  });
  const toolReviewsLink = drawer.getByRole('link', { name: 'Tool reviews' });
  await expect(toolReviewsLink).toBeHidden();
  if (process.env.SAVE_NAV_SCREENSHOTS === '1') {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: '/home/ubuntu/audit/nav/mobile-390-drawer.png',
    });
  }

  const dimensions = await drawer.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return {
      right: rect.right,
      width: rect.width,
      height: rect.height,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    };
  });
  expect(dimensions.right).toBeCloseTo(dimensions.viewportWidth, 0);
  expect(dimensions.width).toBeCloseTo(
    Math.min(320, dimensions.viewportWidth * 0.86),
    0,
  );
  expect(dimensions.height).toBe(dimensions.viewportHeight);

  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');

  await trigger.click();
  const resources = drawer.getByRole('button', { name: 'Resources' });
  await resources.click();
  await expect(resources).toHaveAttribute('aria-expanded', 'true');
  await expect(toolReviewsLink).toBeVisible();
  await expect(
    drawer.getByRole('link', { name: 'Skip to footer' }),
  ).toHaveCount(1);
  if (process.env.SAVE_NAV_SCREENSHOTS === '1') {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: '/home/ubuntu/audit/nav/mobile-390-drawer-resources.png',
    });
  }
  await drawer
    .locator('nav[aria-label="Mobile"] > a[data-act="toFooter"]')
    .click();
  await expect(page.locator('#footer')).toBeFocused();
  await expect(page.locator('#footer')).toBeInViewport();
});

test('Resources returns after resizing wide with the drawer open', async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await page.goto(sitePath());

  const menuToggle = page.locator('.menu-toggle');
  const drawer = page.locator('#nav-drawer');
  await menuToggle.click();
  await expect(drawer).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(drawer).toBeHidden();
  await expect
    .poll(() =>
      drawer.evaluate((element) => (element as HTMLDialogElement).open),
    )
    .toBe(false);
  await expect(menuToggle).toHaveAttribute('aria-expanded', 'false');

  const resources = page.getByRole('button', { name: 'Resources' });
  const menu = page.locator('#resources-menu');
  await resources.hover();
  await expect(menu).toBeVisible();
  await expect(drawer).toBeHidden();
});

test('native dialog commands expose mobile Resources without JavaScript', async ({
  browser,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(sitePath('about/'));
  const supportsCommands = await page.evaluate(
    () => 'command' in HTMLButtonElement.prototype,
  );
  test.skip(!supportsCommands, 'Chromium does not support command invokers');

  const menuToggle = page.getByRole('button', { name: 'Navigation' });
  const jsDrawer = page.locator('#nav-drawer');
  await menuToggle.click();
  const commandWorks = await jsDrawer.evaluate(
    (element) => (element as HTMLDialogElement).open,
  );
  test.skip(!commandWorks, 'Chromium command invokers do not open dialogs');
  await expect(menuToggle).toHaveAttribute('aria-expanded', 'true');
  await jsDrawer.evaluate((element) => (element as HTMLDialogElement).close());
  await expect(menuToggle).toHaveAttribute('aria-expanded', 'false');

  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const noJsPage = await context.newPage();
  noJsPage.setDefaultTimeout(8000);
  await noJsPage.goto(page.url(), { waitUntil: 'domcontentloaded' });

  const trigger = noJsPage.locator('.menu-toggle');
  const drawer = noJsPage.locator('#nav-drawer');
  await trigger.click();
  await expect(drawer).toBeVisible();
  await expect(
    drawer.getByRole('link', { name: 'Tool reviews' }),
  ).toBeVisible();
  await expect(drawer.locator('.mobile-resources-toggle')).toBeHidden();
  await drawer.locator('.nav-drawer-close').focus();
  await noJsPage.keyboard.press('Enter');
  await expect(drawer).toBeHidden();
  await context.close();
});

test('no-JS drawer stays open and closeable after resizing wide', async ({
  browser,
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await page.goto(sitePath('about/'));
  const supportsCommands = await page.evaluate(
    () => 'command' in HTMLButtonElement.prototype,
  );
  test.skip(!supportsCommands, 'Chromium does not support command invokers');

  const jsDrawer = page.locator('#nav-drawer');
  await page.locator('.menu-toggle').click();
  const commandWorks = await jsDrawer.evaluate(
    (element) => (element as HTMLDialogElement).open,
  );
  test.skip(!commandWorks, 'Chromium command invokers do not open dialogs');
  await jsDrawer.evaluate((element) => (element as HTMLDialogElement).close());

  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 800, height: 900 },
  });
  const noJsPage = await context.newPage();
  noJsPage.setDefaultTimeout(8000);
  await noJsPage.emulateMedia({ reducedMotion: 'reduce' });
  await noJsPage.goto(page.url(), { waitUntil: 'domcontentloaded' });

  const drawer = noJsPage.locator('#nav-drawer');
  await noJsPage.locator('.menu-toggle').click();
  await expect(drawer).toBeVisible();

  await noJsPage.setViewportSize({ width: 1280, height: 900 });
  await expect(drawer).toBeVisible();
  const drawerBounds = await drawer.boundingBox();
  expect(drawerBounds).not.toBeNull();
  expect(drawerBounds!.x + drawerBounds!.width).toBeCloseTo(1280, 0);

  const close = drawer.locator('.nav-drawer-close');
  await expect(close).toBeVisible();
  await close.click();
  await expect(drawer).toBeHidden();
  await context.close();
});

test('reduced motion still opens and closes navigation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(sitePath());

  const menu = page.locator('#resources-menu');
  await page.getByRole('button', { name: 'Resources' }).hover();
  await expect(menu).toBeVisible();
  await page.mouse.move(0, 700);
  await expect(menu).toBeHidden();

  await page.setViewportSize({ width: 390, height: 844 });
  const trigger = page.getByRole('button', { name: 'Navigation' });
  const drawer = page.getByRole('dialog', { name: 'Navigation' });
  await trigger.click();
  await expect(drawer).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
});
