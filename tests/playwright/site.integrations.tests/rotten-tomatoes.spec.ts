import { iconDataLocator } from '../constants';
import { test, expect } from '../fixtures';
import { getExpectedRadarrUrl, getExpectedSonarrUrl, waitForServarrIcon } from '../helpers';

test('rotten tomatoes tv has sonarr icon', async ({ page }) => {
  await page.goto('https://www.rottentomatoes.com/tv/fringe', { waitUntil: 'commit' });
  
  // Wait for the extension to inject (reloads if the MV3 service worker missed it)
  await waitForServarrIcon(page);

  await expect(page.locator(iconDataLocator)).toHaveCount(2);
  await expect(page.locator(`${iconDataLocator}[title="Sonarr"]`)).toHaveAttribute('href', getExpectedSonarrUrl('fringe'), { ignoreCase: true });
});

test('rotten tomatoes movie has radarr icon', async ({ page }) => {
  await page.goto('https://www.rottentomatoes.com/m/the_dark_knight', { waitUntil: 'commit' });
  
  // Wait for the extension to inject (reloads if the MV3 service worker missed it)
  await waitForServarrIcon(page);

  await expect(page.locator(iconDataLocator)).toHaveCount(3);
  await expect(page.locator(`${iconDataLocator}[title="Radarr"]`)).toHaveAttribute('href', getExpectedRadarrUrl('the%20dark%20knight'), { ignoreCase: true });
});

test('rotten tomatoes movie links to the exact imdb and letterboxd pages', async ({ page }) => {
  await page.goto('https://www.rottentomatoes.com/m/the_dark_knight', { waitUntil: 'commit' });

  await waitForServarrIcon(page);

  for (const [title, url] of [['Open in IMDb', 'https://www.imdb.com/title/tt0468569/'], ['Open in Letterboxd', 'https://letterboxd.com/imdb/tt0468569']]) {
    const icon = page.locator(`${iconDataLocator}[title="${title}"]`);
    await icon.dispatchEvent('mouseenter');
    await expect(icon).toHaveAttribute('href', url);
  }
});
