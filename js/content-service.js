/* =========================================================
   CONTENT SERVICE
   Current phase: serves local XML fixtures.
   Future phase: replace the fixture transport with API requests.
========================================================= */

(function (global) {
    "use strict";

    const MOCK_FEEDS = Object.freeze({
        "home.latest.video":  { url: "data/mock/home/latest-video.xml",  mediaType: "video" },
        "home.popular.video": { url: "data/mock/home/popular-video.xml", mediaType: "video" },
        "home.upcoming.video":{ url: "data/mock/home/upcoming-video.xml",mediaType: "video" },
        "home.latest.audio":  { url: "data/mock/home/latest-audio.xml",  mediaType: "audio" },
        "home.popular.audio": { url: "data/mock/home/popular-audio.xml", mediaType: "audio" },
        "home.upcoming.audio":{ url: "data/mock/home/upcoming-audio.xml",mediaType: "audio" },
        "home.latest.books":  { url: "data/mock/home/latest-books.xml",  mediaType: "book" },
        "home.popular.books": { url: "data/mock/home/popular-books.xml", mediaType: "book" },
        "home.upcoming.books":{ url: "data/mock/home/upcoming-books.xml",mediaType: "book" },
        "home.latest.image":  { url: "data/mock/home/images.xml", mediaType: "image" },
        "home.popular.image": { url: "data/mock/home/images.xml", mediaType: "image" },
        "home.upcoming.image":{ url: "data/mock/home/images.xml", mediaType: "image" }
    });

    async function fetchXmlText(url, signal) {
        const response = await fetch(url, { signal });
        if (!response.ok) {
            throw new Error(`Failed to load ${url}: HTTP ${response.status}`);
        }
        return response.text();
    }

    const DETAIL_MEDIA_TYPES = Object.freeze(["book", "video", "audio"]);

    // Parsed records are shared with page actions so they never need to
    // re-fetch XML that has already been loaded by a feed, search or detail view.
    const contentCacheByTypeAndId = new Map();
    const contentCacheById = new Map();
    const NAVIGATION_CACHE_KEY = "mesbah_content_navigation_cache_v1";

    function rememberRecords(records) {
        for (const record of records || []) {
            if (!record || record.id == null || !record.mediaType) continue;

            const id = String(record.id);
            contentCacheByTypeAndId.set(`${record.mediaType}:${id}`, record);
            contentCacheById.set(id, record);
        }

        return records;
    }

    // Save only the record the user is navigating to. This keeps the session
    // cache small while making the complete row record available after the
    // browser loads content.html/book.html as a new document.
    function persistContentForNavigation(record) {
        if (!record || record.id == null || !record.mediaType) return false;

        try {
            sessionStorage.setItem(NAVIGATION_CACHE_KEY, JSON.stringify({
                id: String(record.id),
                mediaType: String(record.mediaType),
                record
            }));
            return true;
        } catch (error) {
            // The detail page will use the normal getDetail fallback.
            console.warn("Could not persist selected content in session cache:", error);
            return false;
        }
    }

    function getSessionCachedContent(recordId, mediaType) {
        try {
            const raw = sessionStorage.getItem(NAVIGATION_CACHE_KEY);
            if (!raw) return null;

            const cached = JSON.parse(raw);
            if (!cached || String(cached.id) !== recordId || !cached.record) {
                return null;
            }

            if (mediaType && cached.mediaType !== mediaType) {
                return null;
            }

            rememberRecords([cached.record]);
            return cached.record;
        } catch (error) {
            console.warn("Could not read selected content from session cache:", error);
            return null;
        }
    }

    function getCachedContent({ id, mediaType } = {}) {
        const recordId = String(id ?? "").trim();
        if (!recordId) return null;

        if (mediaType) {
            const memoryRecord =
                contentCacheByTypeAndId.get(`${mediaType}:${recordId}`);
            if (memoryRecord) return memoryRecord;

            return getSessionCachedContent(recordId, mediaType);
        }

        // The session entry represents the exact card the user clicked and
        // takes precedence over an ambiguous ID-only in-memory entry.
        const navigationRecord = getSessionCachedContent(recordId);
        if (navigationRecord) return navigationRecord;

        return contentCacheById.get(recordId) || null;
    }

    function normalizeLegacyContentRecord(element, mediaTypeHint) {
        if (!element || !element.querySelector) return null;

        const read = name =>
            element.querySelector(name)?.textContent?.trim() || "";

        const id = String(element.getAttribute("id") || "").trim();
        const mediaType = mediaTypeHint || read("type");
        if (!id || !mediaType) return null;

        const video = read("video");
        const audio = read("audio");
        const cover = read("cover") || read("image");
        const transcript = read("transcript");
        const subjects = Array.from(element.querySelectorAll("tags tag"))
            .map(tag => tag.textContent.trim())
            .filter(Boolean);
        const topic = read("topic") || subjects[0] || "";
        const speaker = read("speaker") || read("author");
        const pdf = read("pdf");

        return {
            id,
            recordNo: id,
            mediaType,
            type: mediaType,
            title: read("title"),
            authors: speaker ? [{
                entry: speaker,
                faceName: speaker,
                post: "",
                facePost: "",
                lifeTime: ""
            }] : [],
            author: speaker,
            speaker,
            publisher: read("publisher") || read("sources"),
            place: read("place"),
            publishYear: read("publishYear") || read("year"),
            subjects,
            topic,
            duration: read("duration"),
            transcript,
            abstract: transcript,
            cover,
            image: cover,
            mediaFile: mediaType === "video" ? video :
                mediaType === "audio" ? audio : "",
            pdf,
            attachments: {
                all: [],
                cover,
                video,
                audio,
                pdf
            }
        };
    }

    /**
     * Persist the complete record already present on the source page.
     * No additional XML request is made here. Legacy playlist/sidebar rows
     * are normalized from the XML element they have already loaded.
     */
    async function prepareContentForNavigation({
        id,
        mediaType,
        record,
        legacyRecord
    } = {}) {
        const recordId = String(id ?? record?.id ?? legacyRecord?.getAttribute?.("id") ?? "").trim();
        if (!recordId) return null;

        let selectedRecord = record || getCachedContent({
            id: recordId,
            mediaType
        });

        if (!selectedRecord && legacyRecord) {
            selectedRecord = normalizeLegacyContentRecord(legacyRecord, mediaType);
        }

        if (selectedRecord) {
            rememberRecords([selectedRecord]);
            persistContentForNavigation(selectedRecord);
        }

        return selectedRecord || null;
    }

    // Universal navigation guard for every ordinary link to a detail page.
    // Cached records are persisted synchronously; legacy links get one async
    // lookup before navigation so the detail page can avoid its detail XML.
    if (typeof document !== "undefined") {
        document.addEventListener("click", async event => {
            if (event.defaultPrevented || event.button !== 0 ||
                event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                return;
            }

            if (event.target.closest("button, .playlist-action")) return;

            const anchor = event.target.closest("a[href]");
            if (!anchor) return;

            let destination;
            try {
                destination = new URL(anchor.href, window.location.href);
            } catch {
                return;
            }

            const path = destination.pathname.toLowerCase();
            const isBookPage = path.endsWith("/book.html") || path.endsWith("book.html");
            const isContentPage = path.endsWith("/content.html") || path.endsWith("content.html");
            const isImagePage = path.endsWith("/image.html") || path.endsWith("image.html");
            if (!isBookPage && !isContentPage && !isImagePage) return;

            const recordId = destination.searchParams.get("id");
            if (!recordId) return;

            const mediaType = anchor.dataset.mediaType ||
                (isBookPage ? "book" : isImagePage ? "image" : "");

            const cachedRecord = getCachedContent({ id: recordId, mediaType });
            const attachedRecord = anchor.__contentRecord || null;
            const legacyRecord = anchor.__legacyContentRecord || null;

            if (cachedRecord || attachedRecord || legacyRecord) {
                const selectedRecord = cachedRecord || attachedRecord ||
                    normalizeLegacyContentRecord(legacyRecord, mediaType);
                if (selectedRecord) {
                    rememberRecords([selectedRecord]);
                    persistContentForNavigation(selectedRecord);
                }
                return;
            }

            // No full record is available on this page. Let the normal detail
            // page fallback run instead of issuing a second, larger XML request.
            return;
        }, true);
    }

    // Mock related requests are fixture-based, not locally searched.
    // Request keys identify the related-content request; the server will later use the current record context.
    const MOCK_RELATED_FEEDS = Object.freeze({
        "video-topic":   { url: "data/mock/related/video-topic.xml",   mediaType: "video" },
        "audio-topic":   { url: "data/mock/related/audio-topic.xml",   mediaType: "audio" },
        "video-speaker": { url: "data/mock/related/video-speaker.xml", mediaType: "video" },
        "audio-speaker": { url: "data/mock/related/audio-speaker.xml", mediaType: "audio" },
        "book-related":  { url: "data/mock/related/book-related.xml",  mediaType: "book" }
    });

    /**
     * Search transport boundary.
     *
     * MOCK MODE: query is deliberately ignored; every request returns the same
     * complete MARCXML fixture and the page performs the search locally.
     *
     * SERVER MODE: replace only this method's body with a request that sends
     * `query` to the search endpoint, then parse the returned MARCXML. The
     * page-level searchContents() function can then be removed.
     */
    async function getSearchRecords({ query, signal } = {}) {
        void query; // Intentionally unused by the mock transport.
        const xmlText = await fetchXmlText("data/mock/search/all-content.xml", signal);
        return rememberRecords(global.GanjinehParser.parse(xmlText));
    }

    async function parseLegacyXmlRecords(url, selector, signal) {
        const xmlText = await fetchXmlText(url, signal);
        const xml = new DOMParser().parseFromString(xmlText, "application/xml");
        const parserError = xml.querySelector("parsererror");

        if (parserError) {
            throw new Error(`Invalid XML in ${url}: ${parserError.textContent}`);
        }

        return Array.from(xml.querySelectorAll(selector));
    }

    async function getAllContentRecords(signal) {
        const xmlText = await fetchXmlText("data/mock/search/all-content.xml", signal);
        return rememberRecords(global.GanjinehParser.parse(xmlText));
    }

    async function getAllImageRecords(signal) {
        const xmlText = await fetchXmlText("data/mock/search/images.xml", signal);
        return rememberRecords(global.GanjinehParser.parse(xmlText, {
            mediaType: "image"
        }));
    }

    async function getImageDetail({ id, signal } = {}) {
        const recordId = String(id ?? "").trim();
        if (!recordId) {
            throw new Error("An image record ID is required.");
        }

        const cached = getCachedContent({
            id: recordId,
            mediaType: "image"
        });
        if (cached) return cached;

        const records = await getAllImageRecords(signal);
        const image = records.find(record => String(record.id) === recordId);
        if (!image) {
            throw new Error(`Image record ${recordId} was not found.`);
        }

        return image;
    }

    /**
     * Results-page transport boundary.
     *
     * MOCK MODE:
     * - newest -> home.latest.*
     * - popular -> home.popular.*
     * - upcoming -> home.upcoming.*
     * - saved/history -> one all-content MARCXML plus the playlist/image XMLs.
     *
     * SERVER MODE:
     * Replace this method with requests that send pageType + format for regular
     * pages, or idsByType for saved/history pages. Parse each returned XML here
     * and keep the returned object shape unchanged for results.js.
     */
    async function getResults({ pageType, format, idsByType, signal } = {}) {
        const normalizedPageType = String(pageType || "").trim();
        const normalizedFormat = String(format || "").trim();

        if (normalizedPageType === "saved" || normalizedPageType === "history") {
            // idsByType is passed through this boundary for the future API.
            // In mock mode, all records are returned and filtered by results.js.
            void idsByType;

            const [allContent, playlists, images] = await Promise.all([
                getAllContentRecords(signal),
                parseLegacyXmlRecords("data/playlists.xml", "playlist", signal),
                getAllImageRecords(signal)
            ]);

            return {
                allContent,
                items: allContent.filter(record =>
                    record.mediaType === "video" || record.mediaType === "audio"
                ),
                books: allContent.filter(record => record.mediaType === "book"),
                playlists,
                images
            };
        }

        const categoryMap = Object.freeze({
            newest: "latest",
            popular: "popular",
            upcoming: "upcoming"
        });

        const category = categoryMap[normalizedPageType];

        // A filtered or format-only results page has no home category.
        // Keep its existing broad-results behavior using the shared fixture.
        if (!category) {
            const [allContent, playlists, images] = await Promise.all([
                getAllContentRecords(signal),
                parseLegacyXmlRecords("data/playlists.xml", "playlist", signal),
                getAllImageRecords(signal)
            ]);

            return {
                allContent,
                items: allContent.filter(record =>
                    record.mediaType === "video" || record.mediaType === "audio"
                ),
                books: allContent.filter(record => record.mediaType === "book"),
                playlists,
                images
            };
        }

        const requestedFormats = normalizedFormat
            ? [normalizedFormat]
            : ["video", "audio", "playlist", "book", "image"];

        const result = {
            items: [],
            books: [],
            playlists: [],
            images: []
        };

        const loadedGroups = await Promise.all(
            requestedFormats.map(async requestedType => {
                if (requestedType === "video" || requestedType === "audio") {
                    return {
                        type: requestedType,
                        records: await getFeed({
                            feed: `home.${category}.${requestedType}`,
                            signal
                        })
                    };
                }

                if (requestedType === "book") {
                    return {
                        type: "book",
                        records: await getFeed({
                            feed: `home.${category}.books`,
                            signal
                        })
                    };
                }

                if (requestedType === "playlist") {
                    return {
                        type: "playlist",
                        records: await parseLegacyXmlRecords(
                            "data/playlists.xml",
                            "playlist",
                            signal
                        )
                    };
                }

                if (requestedType === "image") {
                    return {
                        type: "image",
                        records: await getFeed({
                            feed: `home.${category}.image`,
                            signal
                        })
                    };
                }

                return { type: requestedType, records: [] };
            })
        );

        loadedGroups.forEach(({ type, records }) => {
            if (type === "video" || type === "audio") {
                result.items.push(...records);
            } else if (type === "book") {
                result.books.push(...records);
            } else if (type === "playlist") {
                result.playlists = records;
            } else if (type === "image") {
                result.images = records;
            }
        });

        return result;
    }

    async function getFeed({ feed, limit, signal } = {}) {
        const config = MOCK_FEEDS[feed];
        if (!config) {
            throw new Error(`Unknown content feed: ${feed}`);
        }

        const xmlText = await fetchXmlText(config.url, signal);
        const records = rememberRecords(global.GanjinehParser.parse(xmlText, {
            mediaType: config.mediaType
        }));

        return Number.isInteger(limit) && limit > 0
            ? records.slice(0, limit)
            : records;
    }

    async function getDetail({ id, mediaType, signal } = {}) {
        const recordId = String(id ?? "").trim();
        if (!recordId) {
            throw new Error("A record ID is required to load content details.");
        }

        const cachedRecord = getCachedContent({
            id: recordId,
            mediaType
        });
        if (cachedRecord) return cachedRecord;

        const candidates = mediaType
            ? [mediaType]
            : ["video", "audio", "book"];

        const unsupported = candidates.find(type => !DETAIL_MEDIA_TYPES.includes(type));
        if (unsupported) {
            throw new Error(`Unsupported detail media type: ${unsupported}`);
        }

        let lastError = null;
        for (const type of candidates) {
            const url = `data/mock/detail/${encodeURIComponent(type)}-${encodeURIComponent(recordId)}.xml`;
            try {
                const xmlText = await fetchXmlText(url, signal);
                const records = rememberRecords(
                    global.GanjinehParser.parse(xmlText, { mediaType: type })
                );
                const record = records.find(item => String(item.id) === recordId);
                if (record) return record;
                lastError = new Error(`Record ${recordId} was not found in ${url}.`);
            } catch (error) {
                lastError = error;
                if (mediaType) throw error;
            }
        }

        throw lastError || new Error(`Content record ${recordId} was not found.`);
    }

    async function getRelated({ request, value, currentId, limit, signal } = {}) {
        const requestKey = String(request || "").trim();
        const config = MOCK_RELATED_FEEDS[requestKey];

        if (!config) {
            throw new Error(`Unknown related-content request: ${requestKey}`);
        }

        // "value" is intentionally not searched in mock mode. It is passed
        // through this service boundary for future server-side filtering.
        const xmlText = await fetchXmlText(config.url, signal);
        const records = rememberRecords(global.GanjinehParser.parse(xmlText, {
            mediaType: config.mediaType
        }));

        const currentRecordId = String(currentId ?? "").trim();
        const results = currentRecordId
            ? records.filter(record => String(record.id) !== currentRecordId)
            : records;

        return Number.isInteger(limit) && limit > 0
            ? results.slice(0, limit)
            : results;
    }

    global.ContentService = Object.freeze({
        getFeed,
        getSearchRecords,
        getResults,
        getDetail,
        getImageDetail,
        getCachedContent,
        persistContentForNavigation,
        prepareContentForNavigation,
        getRelated,
        getAvailableFeeds: () => Object.keys(MOCK_FEEDS),
        getAvailableRelatedFeeds: () => Object.keys(MOCK_RELATED_FEEDS),
        getMockFeedConfig: feed => MOCK_FEEDS[feed] || null,
        getMockRelatedConfig: request => MOCK_RELATED_FEEDS[request] || null
    });
})(window);
