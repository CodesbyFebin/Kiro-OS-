import { test, expect } from '@playwright/test';

test('golden path: boot screen -> workspace -> launcher navigation', async ({ page }) => {
  await page.goto('/sandboxes/kiro-boot.html');
  await expect(page.locator('#statusText')).toBeVisible();

  await page.goto('/index.html');
  await expect(page.locator('#launcher')).toBeVisible();
  await expect(page.locator('#frame')).toHaveAttribute('sandbox', /allow-scripts/);
});
