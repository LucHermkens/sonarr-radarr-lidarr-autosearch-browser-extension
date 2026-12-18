const fs = require('fs');
const path = require('path');
const vm = require('vm');

const coreSource = fs.readFileSync(path.join(__dirname, '../../src/content/js/core.js'), 'utf8');

/**
 * Load core.js with a fake server.
 * @param {Object<string, {status: number, body: string}>} routes responses by path, anything else is an empty 404 (as Servarr does)
 */
function loadCore(routes) {
    const requested = [];
    const context = vm.createContext({
        console,
        URL,
        fetch: async (url, options = {}) => {
            const { pathname } = new URL(url);
            const apiKey = options.headers && options.headers['X-Api-Key'];
            requested.push({ url: String(url), apiKey });
            let { status, body } = routes[pathname] || { status: 404, body: '' };
            if (status === 200 && apiKey && apiKey !== 'good') ({ status, body } = { status: 403, body: '{}' });
            return { ok: status >= 200 && status < 300, status, json: async () => JSON.parse(body) };
        }
    });

    vm.runInContext(`${coreSource};globalThis.core = { callApi, getSettings, setSettings, getSeerrStatus };`, context);

    return { ...context.core, requested };
}

async function callVersion(core, siteId, apiKey) {
    const settings = await core.getSettings();
    const site = settings.sites.find(s => s.id === siteId);
    Object.assign(site, { enabled: true, apiKey, searchPath: 'unset' });
    await core.setSettings(settings);

    const response = await core.callApi({ siteId, endpoint: 'Version' });
    const updated = (await core.getSettings()).sites.find(s => s.id === siteId);

    return { response, updated };
}

const version = (v) => ({ status: 200, body: JSON.stringify({ version: v }) });

describe('callApi', () => {
    test.each(['3.2.2.5080', '6.0.4.10291', '7.0.3.10918', '8.0.0.1', '10.0.0.1'])('radarr %s is supported', async (v) => {
        const { response, updated } = await callVersion(loadCore({ '/api/v3/system/status': version(v) }), 'radarr', 'key');

        expect(response.success).toBe(true);
        expect(response.data.version).toBe(v);
        expect(updated.searchPath).toBe('/add/new/');
        expect(updated.searchInputSelector).toBe('input[name="movieLookup"]');
    });

    test('old radarr without a v3 api uses the fallback', async () => {
        const { response, updated } = await callVersion(loadCore({ '/api/system/status': version('0.2.0.1480') }), 'radarr', 'key');

        expect(response.success).toBe(true);
        expect(updated.searchPath).toBe('/addmovies/');
    });

    test('a rejected api key is not hidden by the fallback', async () => {
        const { response } = await callVersion(loadCore({ '/api/v3/system/status': { status: 401, body: '' } }), 'radarr', 'wrong');

        expect(response.success).toBe(false);
        expect(response.error).toBe('HTTP 401 (API key rejected)');
    });

    test('an html response is reported as such', async () => {
        const { response } = await callVersion(loadCore({ '/api/v3/system/status': { status: 200, body: '<html>' } }), 'radarr', 'key');

        expect(response.success).toBe(false);
        expect(response.error.message).toBe('the server did not return a JSON response');
    });

    const seerrRoutes = { '/api/v1/status': version('3.5.2'), '/api/v1/auth/me': { status: 200, body: '{"id":1}' } };

    test.each(['', 'good'])('seerr works with api key "%s"', async (apiKey) => {
        const { response, updated } = await callVersion(loadCore(seerrRoutes), 'seerr', apiKey);

        expect(response.success).toBe(true);
        expect(updated.searchPath).toBe('/search?query=');
    });

    test('seerr reports a wrong api key', async () => {
        const { response } = await callVersion(loadCore(seerrRoutes), 'seerr', 'wrong');

        expect(response.success).toBe(false);
        expect(response.error.message).toBe('HTTP 403 (API key rejected)');
    });
});

describe('getSeerrStatus', () => {
    const movie = (id, title, releaseDate, mediaInfo) => ({ id, mediaType: 'movie', title, releaseDate, mediaInfo });
    const show = (id, name, firstAirDate, mediaInfo) => ({ id, mediaType: 'tv', name, firstAirDate, mediaInfo });

    async function status(results, request, apiKey = 'good') {
        const core = loadCore({ '/api/v1/search': { status: 200, body: JSON.stringify({ results }) } });
        const settings = await core.getSettings();
        Object.assign(settings.sites.find(s => s.id === 'seerr'), { enabled: true, apiKey, domain: 'http://seerr:5055/' });
        await core.setSettings(settings);

        return { result: await core.getSeerrStatus({ siteId: 'seerr', siteType: 'radarr', year: null, ...request }), requested: core.requested };
    }

    test.each([
        [undefined, 'none', false],
        [{ status: 1, status4k: 1 }, 'none', false],
        [{ status: 2 }, 'pending', false],
        [{ status: 3 }, 'processing', false],
        [{ status: 4 }, 'partial', false],
        [{ status: 5 }, 'available', false],
        [{ status: 6 }, 'blocklisted', false],
        [{ status: 7 }, 'none', false],
        [{ status: 1, status4k: 5 }, 'available', true]
    ])('media info %j is %s', async (mediaInfo, expected, is4k) => {
        const { result } = await status([movie(693134, 'Dune', '2024-02-27', mediaInfo)], { term: 'imdb:tt15239678' });

        expect(result).toEqual({ status: expected, is4k, url: 'http://seerr:5055/movie/693134' });
    });

    test('a title is matched on type and year', async () => {
        const results = [movie(1, 'Nosferatu', '1922-03-04'), show(2, 'Nosferatu', '2024-01-01'), movie(3, 'Nosferatu', '2024-12-25', { status: 5 }), movie(4, 'Nosferatu Rises', '2024-01-01')];
        const { result, requested } = await status(results, { term: 'Nosferatu (2024)', year: 2024 });

        expect(result.url).toBe('http://seerr:5055/movie/3');
        expect(new URL(requested[0].url).searchParams.get('query')).toBe('Nosferatu');
    });

    test.each([
        ['no year', 'Dune', null, [movie(1, 'Dune', '2021-09-15')]],
        ['another year', 'Dune', 2021, [movie(1, 'Dune', '1984-12-14')]],
        ['another title', 'Dune', 2021, [movie(1, 'Dune Drifter', '2021-01-01')]],
        ['two matches', 'Dune', 2021, [movie(1, 'Dune', '2021-01-01'), movie(2, 'Dune', '2021-09-15')]],
        ['no results', 'imdb:tt1', null, []]
    ])('no status with %s', async (_name, term, year, results) => {
        expect((await status(results, { term, year })).result).toEqual({});
    });

    test('reserved characters are encoded, which Seerr requires', async () => {
        const { result, requested } = await status([movie(424, "Schindler's List", '1993-12-15')], { term: "Schindler's List", year: 1993 });

        expect(result.status).toBe('none');
        expect(requested[0].url).toContain('query=Schindler%27s%20List&');
    });

    test('errors are returned', async () => {
        expect((await status([], { term: 'imdb:tt1' }, 'wrong')).result).toEqual({ error: 'HTTP 403 (API key rejected)' });
        expect((await status([], { term: 'imdb:tt1' }, '')).result).toEqual({ error: 'no api key set for site' });
    });
});
