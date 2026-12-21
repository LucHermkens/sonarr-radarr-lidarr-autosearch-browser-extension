import { iconDataLocator } from '../constants';
import { test, expect } from '../fixtures';
import { getExpectedRadarrUrl, getExpectedSonarrUrl, waitForServarrIcon } from '../helpers';

test('letterboxd movie has radarr icon', async ({ page }) => {
  await page.goto('https://letterboxd.com/film/the-dark-knight/', { waitUntil: 'commit' });

  // Wait for the extension to inject (reloads if the MV3 service worker missed it)
  await waitForServarrIcon(page);

  await expect(page.locator(iconDataLocator)).toHaveCount(3);
  await expect(page.locator(`${iconDataLocator}[title="Open in IMDb"]`)).toHaveAttribute('href', 'https://www.imdb.com/title/tt0468569');
  await expect(page.locator(`${iconDataLocator}[title="Radarr"]`)).toHaveAttribute('href', getExpectedRadarrUrl('imdb:tt0468569'), { ignoreCase: true });
});

test('letterboxd movie has sonarr icon', async ({ page }) => {
  await page.goto('https://letterboxd.com/film/chernobyl/', { waitUntil: 'commit' });

  // Wait for the extension to inject (reloads if the MV3 service worker missed it)
  await waitForServarrIcon(page);

  await expect(page.locator(iconDataLocator)).toHaveCount(3);
  await expect(page.locator(`${iconDataLocator}[title="Sonarr"]`)).toHaveAttribute('href', getExpectedSonarrUrl('imdb:tt7366338'), { ignoreCase: true });
});

test('letterboxd movie links to the exact rotten tomatoes page', async ({ page }) => {
  await page.goto('https://letterboxd.com/film/the-dark-knight/', { waitUntil: 'commit' });

  await waitForServarrIcon(page);

  const icon = page.locator(`${iconDataLocator}[title="Open in Rotten Tomatoes"]`);
  await expect(icon).toHaveAttribute('href', 'https://www.rottentomatoes.com/search?search=The%20Dark%20Knight');
  await icon.dispatchEvent('mouseenter');
  await expect(icon).toHaveAttribute('href', 'https://www.rottentomatoes.com/m/the_dark_knight');
});

test('letterboxd review has imdb icon', async ({ page }) => {
  await page.goto('https://letterboxd.com/clairersc/film/dune-part-two/', { waitUntil: 'commit' });

  await waitForServarrIcon(page);

  await expect(page.locator(iconDataLocator)).toHaveCount(1);
  await expect(page.locator(iconDataLocator)).toHaveAttribute('href', 'https://www.imdb.com/title/tt15239678');
});
