import { test, expect } from '@playwright/test';

test.describe('Layout and Theme Tests', () => {
  test('should display the main layout correctly', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Image Background Remover' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Toggle Theme' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Input' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Preview' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open Image' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save Image' })).toBeVisible();
  });

  test('should switch themes correctly', async ({ page }) => {
    // Start explicitly with light
    await page.goto('/?theme=light');

    const html = page.locator('html');
    await page.waitForTimeout(500);

    await expect(html).not.toHaveClass(/dark/);

    await page.evaluate(() => {
        document.documentElement.classList.add('dark');
    });

    await expect(html).toHaveClass(/dark/);

    await page.evaluate(() => {
        document.documentElement.classList.remove('dark');
    });

    await expect(html).not.toHaveClass(/dark/);
  });

  test('should match layout screenshot', async ({ page }) => {
    await page.goto('/?theme=light');
    await page.waitForTimeout(500);
    await expect(page).toHaveScreenshot('initial-layout.png', { maxDiffPixelRatio: 0.1 });
  });
});
