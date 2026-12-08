/* =========================================================
   CONTENT ROWS
   - Home MARC rows use data-feed.
   - Detail-page related rows use data-related-feed.
   - Legacy XML loading remains only for non-MARC rows
     (playlists, topics, speakers).
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".content-slider[data-feed]").forEach(loadServiceRow);
    document.querySelectorAll(".content-slider[data-xml]").forEach(loadLegacyRow);
});

async function loadServiceRow(container) {
    const feed = container.dataset.feed;
    const limit = parsePositiveLimit(container.dataset.limit);

    try {
        container.setAttribute("aria-busy", "true");
        const items = await ContentService.getFeed({ feed, limit });
        renderContentRow(container, items);
    } catch (error) {
        reportRowError(container, `feed '${feed}'`, error);
    } finally {
        container.removeAttribute("aria-busy");
    }
}

/**
 * Load detail-page related rows using the already parsed current record.
 * The current topic/speaker is passed to ContentService when a filter exists;
 * generic rows such as book-related do not send a filter value. Mock mode
 * does not search by it: it selects one fixed XML fixture by request key.
 */
async function loadRelatedRows(content) {
    if (!content || typeof content !== "object") return;

    const rows = document.querySelectorAll(".content-slider[data-related-feed]");

    await Promise.all(Array.from(rows, async container => {
        const request = container.dataset.relatedFeed;
        const filter = container.dataset.filter;
        const value = filter ? getRelatedFilterValue(content, filter) : "";

        if (!request || (filter && !value)) {
            container.replaceChildren();
            container.closest(".content-row")?.setAttribute("hidden", "");
            return;
        }

        const limit = parsePositiveLimit(container.dataset.limit);

        try {
            container.closest(".content-row")?.removeAttribute("hidden");
            container.setAttribute("aria-busy", "true");

            const items = await ContentService.getRelated({
                request,
                value,
                currentId: content.id,
                limit
            });

            renderContentRow(container, items);
        } catch (error) {
            reportRowError(container, `related request '${request}'`, error);
        } finally {
            container.removeAttribute("aria-busy");
        }
    }));
}

function getRelatedFilterValue(content, filter) {
    if (filter === "topic") {
        return content.topic || content.subjects?.[0] || "";
    }
    if (filter === "speaker") {
        return content.speaker || "";
    }
    if (filter === "author") {
        return content.author || content.authors?.[0]?.faceName || content.authors?.[0]?.entry || "";
    }
    return "";
}

function parsePositiveLimit(value) {
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function renderContentRow(container, items) {
    container.replaceChildren();

    items.forEach(item => {
        const card = createCard(item);
        if (!card) return;

        // Persist the complete MARC record before navigating to its detail page.
        // Action buttons inside cards keep their existing click handling.
        if (
            ["book", "video", "audio", "image"].includes(item?.mediaType) &&
            typeof ContentService.persistContentForNavigation === "function"
        ) {
            card.addEventListener("click", event => {
                if (event.defaultPrevented || event.target.closest("button")) return;
                ContentService.persistContentForNavigation(item);
            });
        }

        container.appendChild(card);
        initializeBookCardColor(card);
    });
}

function initializeBookCardColor(card) {
    if (!card.classList.contains("book-card")) return;

    const book = card.querySelector(".book");
    const image = card.querySelector(".book__front-cover img");
    if (!book || !image) return;

    if (image.complete) {
        if (typeof setBookColor === "function") setBookColor(book, image);
        return;
    }

    image.addEventListener("load", () => {
        if (typeof setBookColor === "function") setBookColor(book, image);
    }, { once: true });
}

function reportRowError(container, label, error) {
    console.error(`Failed to load ${label}:`, error);
    container.replaceChildren();
    container.dataset.loadError = "true";
}

/* =========================================================
   LEGACY XML LOADER
   Only non-MARC datasets are allowed here. Do not add book,
   video, or audio rows to this loader.
========================================================= */

async function loadLegacyRow(slider) {
    const xmlFile = slider.dataset.xml;
    const type = slider.dataset.type;

    if (["book", "video", "audio", "image"].includes(type)) {
        reportRowError(
            slider,
            `legacy ${type} row`,
            new Error("MARC content rows must use ContentService.")
        );
        return;
    }

    try {
        const response = await fetch(xmlFile);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const xmlText = await response.text();
        const xml = new DOMParser().parseFromString(xmlText, "application/xml");
        if (xml.querySelector("parsererror")) throw new Error("Invalid XML.");

        let items;
        if (type === "playlist") items = [...xml.querySelectorAll("playlist")];
        else if (type === "speaker") items = [...xml.querySelectorAll("speaker")];
        else if (type === "topic") items = [...xml.querySelectorAll("topic")];
        else throw new Error(`Unsupported legacy row type: ${type || "(missing)"}`);

        const limit = parsePositiveLimit(slider.dataset.limit);
        if (limit) items = items.slice(0, limit);

        renderContentRow(slider, items);
    } catch (error) {
        reportRowError(slider, `legacy XML '${xmlFile}'`, error);
    }
}

window.ContentRows = Object.freeze({
    loadRelated: loadRelatedRows
});
