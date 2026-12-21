(function () {
    if (!window.__servarrEngines) window.__servarrEngines = { list: [], helpers: {} };
    
    var DefaultEngine = window.__servarrEngines.helpers.DefaultEngine;
    var pickSiteIdFromDocument = window.__servarrEngines.helpers.pickSiteIdFromDocument;

    function extractImdbId(document) {
        var href = (document.querySelector('link[rel="canonical"]') || {}).href || '';
        var m = href.match(/(tt\d{5,10})/i);
        return m ? (`imdb:${m[1]}`) : '';
    }

    // One engine, dynamic site routing using meta[og:type]
    var TV = DefaultEngine({
        id: 'imdb',
        // no static siteType here — we decide at runtime
        urlIncludes: ['imdb.com'],
        containerSelector: 'h1',
        getSearch: function (_el, doc) { return extractImdbId(doc); },
        iconStyle: 'width:35px; height:35px; display:inline-block; vertical-align:middle; margin:0 8px 0 0;',

        // Restore the old "rules" behaviour:
        // if meta[property="og:type"][content] matches /(tv_show|other)/i => 'sonarr'
        // if meta[property="og:type"][content] matches /(movie|other)/i  => 'radarr'
        resolveSiteType: function (document /*, url, settings */) {
            // Prefer the exact field the old config used
            var selector = 'meta[property="og:type"]';
            var attr = 'content';

            var rules = [{ siteId: 'sonarr', pattern: /(video\.tv_show|tv_show|tvseries|tv|other)/i }];

            return pickSiteIdFromDocument(document, selector, attr, rules);
        }
    });

    // One engine, dynamic site routing using meta[og:type]
    var Movie = DefaultEngine({
        id: 'imdb',
        // no static siteType here — we decide at runtime
        urlIncludes: ['imdb.com'],
        containerSelector: 'h1',
        getSearch: function (_el, doc) { return extractImdbId(doc); },
        iconStyle: 'width:35px; height:35px; display:inline-block; vertical-align:middle; margin:0 8px 0 0;',

        // Restore the old "rules" behaviour:
        // if meta[property="og:type"][content] matches /(tv_show|other)/i => 'sonarr'
        // if meta[property="og:type"][content] matches /(movie|other)/i  => 'radarr'
        resolveSiteType: function (document /*, url, settings */) {
            // Prefer the exact field the old config used
            var selector = 'meta[property="og:type"]';
            var attr = 'content';

            var rules = [{ siteId: 'radarr', pattern: /(video\.movie|movie|film|other)/i }];

            return pickSiteIdFromDocument(document, selector, attr, rules);
        }
    });

    // Cross link to the same title on Letterboxd
    var Letterboxd = DefaultEngine({
        id: 'imdb',
        key: 'imdb-letterboxd',
        siteType: 'letterboxd',
        containerSelector: 'h1',
        getSearch: function (_el, doc) { return extractImdbId(doc).replace('imdb:', ''); },
        iconStyle: 'width:35px; height:35px; display:inline-block; vertical-align:middle; margin:0 8px 0 0;',

        match: function (document, url) {
            if (url.indexOf('imdb.com') === -1) return false;

            // Letterboxd has films and some mini series, but no regular series, episodes, games etc.
            // e.g. "Breaking Bad (TV Series 2008-2013) ..." or "Chernobyl (TV Mini Series 2019) ..."
            var ogTitle = document.querySelector('meta[property="og:title"]');

            return !/\((TV Series|TV Episode|Podcast|Video Game|Music Video)/i.test((ogTitle && ogTitle.content) || '');
        }
    });

    // e.g. "Dune: Part Two (2024) ..." or "Breaking Bad (TV Series 2008-2013) ..."
    function parseOgTitle(document) {
        var ogTitle = document.querySelector('meta[property="og:title"]');
        var m = ((ogTitle && ogTitle.content) || '').match(/^(.+?) \(((?:[^()]*\s)?)(\d{4})/);
        return m ? { title: m[1], kind: m[2].trim(), year: parseInt(m[3], 10) } : null;
    }

    // Cross link to the same title on Rotten Tomatoes
    var RottenTomatoes = DefaultEngine({
        id: 'imdb',
        key: 'imdb-rottentomatoes',
        siteType: 'rottentomatoes',
        containerSelector: 'h1',
        getSearch: function (_el, doc) { return parseOgTitle(doc).title; },
        getYear: function (_el, doc) { return parseOgTitle(doc).year; },
        getMediaType: function (_el, doc) { return /^TV (Mini )?Series$/i.test(parseOgTitle(doc).kind) ? 'tv' : 'movie'; },
        iconStyle: 'width:35px; height:35px; display:inline-block; vertical-align:middle; margin:0 8px 0 0;',

        match: function (document, url) {
            var parsed = url.indexOf('imdb.com') >= 0 && extractImdbId(document) && parseOgTitle(document);

            return !!parsed && !/^(TV Episode|Podcast|Video Game|Music Video)/i.test(parsed.kind);
        }
    });

    window.__servarrEngines.list.push(TV, Movie, Letterboxd, RottenTomatoes);
})();
