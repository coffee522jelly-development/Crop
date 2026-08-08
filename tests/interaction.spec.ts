import { test, expect } from '@playwright/test';

test.describe('UI Interaction Tests', () => {
  test('should disable save button when no image is processed', async ({ page }) => {
    await page.goto('/');

    const saveButton = page.getByRole('button', { name: 'Save Image' });
    await expect(saveButton).toBeDisabled();
  });
});
