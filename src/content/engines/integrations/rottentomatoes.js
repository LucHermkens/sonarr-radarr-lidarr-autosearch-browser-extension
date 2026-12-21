(function(){
    if (!window.__servarrEngines) window.__servarrEngines = { list: [], helpers: {} };
    
    var Def = window.__servarrEngines.helpers.DefaultEngine;

    function titleFromOg(doc){
        var m = doc.querySelector('meta[property="og:title"]');
        var v = (m && m.getAttribute('content')) || '';
        return v.replace(/ \| Rotten Tomatoes/i, '').trim();
    }

    // e.g. <script type="application/ld+json">{"@type":"Movie","dateCreated":"2024-03-01",...}</script>
    function yearFromMetadata(doc){
        var nodes = doc.querySelectorAll('script[type="application/ld+json"]');
        for (var i = 0; i < nodes.length; i++) {
            try {
                var data = JSON.parse(nodes[i].textContent);
                if (/^(Movie|TVSeries)$/.test(data['@type'])) return parseInt(data.dateCreated, 10) || null;
            } catch (e) { /* not valid json, try the next */ }
        }
        return null;
    }

    var Movies = Def({
        id: 'rottentomatoes',
        key: 'rottentomatoes-movies',
        urlIncludes: ['rottentomatoes.com/m'],
        siteType: 'radarr',
        containerSelector: '#hero-wrap [context="heading"]',
        insertWhere: 'prepend',
        iconStyle: 'width: 30px; margin: 0 10px 0 0;',
        getSearch: function(_el, doc){ return titleFromOg(doc); },
        getYear: function(_el, doc){ return yearFromMetadata(doc); }
    });

    var TV = Def({
        id: 'rottentomatoes',
        key: 'rottentomatoes-tv',
        urlIncludes: ['rottentomatoes.com/tv'],
        siteType: 'sonarr',
        containerSelector: '#hero-wrap [context="heading"]',
        insertWhere: 'prepend',
        iconStyle: 'width: 30px; margin: 0 10px 0 0;',
        getSearch: function(_el, doc){ return titleFromOg(doc); },
        getYear: function(_el, doc){ return yearFromMetadata(doc); }
    });

    // Cross links to the same title on IMDb and Letterboxd
    function crossLink(siteType, mediaType, url) {
        return Def({
            id: 'rottentomatoes',
            key: 'rottentomatoes-' + mediaType + '-' + siteType,
            urlIncludes: [url],
            siteType: siteType,
            containerSelector: '#hero-wrap [context="heading"]',
            insertWhere: 'prepend',
            iconStyle: 'width: 30px; margin: 0 10px 0 0;',
            getSearch: function(_el, doc){ return titleFromOg(doc).replace(/\s*\(\d{4}\)$/, ''); },
            getYear: function(_el, doc){ return yearFromMetadata(doc); },
            getMediaType: function(){ return mediaType; }
        });
    }

    window.__servarrEngines.list.push(
        Movies,
        TV,
        crossLink('imdb-search', 'movie', 'rottentomatoes.com/m/'),
        crossLink('imdb-search', 'tv', 'rottentomatoes.com/tv/'),
        // Letterboxd has no regular series
        crossLink('letterboxd-search', 'movie', 'rottentomatoes.com/m/')
    );
})();
