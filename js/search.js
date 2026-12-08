document.addEventListener(
    "DOMContentLoaded",
    () => {

        loadSearchPage();

    }
);


/* =========================================================
   LOAD SEARCH PAGE
========================================================= */

async function loadSearchPage() {

    const input = document.querySelector("#search-input");
    const button = document.querySelector("#search-button");

    if (!input || !button) return;

    const params = new URLSearchParams(window.location.search);
    const initialQuery = params.get("q") || "";

    if (initialQuery) {
        input.value = initialQuery;
        await executeSearch(initialQuery);
    } else {
        showSearchEmpty("برای جستجو، عبارت مورد نظر خود را وارد کنید.");
    }

    async function executeSearch(query) {
        const value = String(query || "").trim();

        if (!value) {
            const container = document.querySelector("#search-results-list");
            if (container) container.replaceChildren();
            showSearchEmpty("برای جستجو، عبارت مورد نظر خود را وارد کنید.");
            return;
        }

        try {
            hideSearchEmpty();

            const records = await ContentService.getSearchRecords({
                query: value
            });

            // Mock phase: search runs locally over the records returned by Service.
            searchContents(value, records);
        } catch (error) {
            console.error("SEARCH ERROR:", error);
            const container = document.querySelector("#search-results-list");
            if (container) container.replaceChildren();
            showSearchEmpty("دریافت اطلاعات جستجو با خطا مواجه شد.");
        }
    }

    async function doSearch() {
        const value = input.value.trim();

        if (!value) {
            const container = document.querySelector("#search-results-list");
            if (container) container.replaceChildren();
            showSearchEmpty("برای جستجو، عبارت مورد نظر خود را وارد کنید.");
            return;
        }

        const newUrl = `search.html?q=${encodeURIComponent(value)}`;
        window.history.pushState({}, "", newUrl);
        await executeSearch(value);
    }

    button.addEventListener("click", doSearch);

    input.addEventListener("keydown", event => {
        if (event.key === "Enter") doSearch();
    });

    window.addEventListener("popstate", async () => {
        const currentParams = new URLSearchParams(window.location.search);
        const currentQuery = currentParams.get("q") || "";
        input.value = currentQuery;

        if (currentQuery) {
            await executeSearch(currentQuery);
        } else {
            const container = document.querySelector("#search-results-list");
            if (container) container.replaceChildren();
            showSearchEmpty("برای جستجو، عبارت مورد نظر خود را وارد کنید.");
        }
    });
}


/* =========================================================
   SEARCH CONTENTS
========================================================= */

function normalizeSearchText(value) {
    return String(value || "")
        .toLocaleLowerCase()
        .replace(/[يى]/g, "ی")
        .replace(/ك/g, "ک")
        .replace(/[\u064B-\u065F\u0670]/g, "")
        .trim();
}

function searchContents(query, records) {
    const normalizedQuery = normalizeSearchText(query);

    const results = records.filter(record => {
        const searchableValues = [
            record.title,
            record.speaker,
            record.author,
            record.publisher,
            record.abstract,
            record.transcript,
            ...(record.authors || []).flatMap(author => [
                author.entry,
                author.faceName,
                author.post,
                author.facePost
            ]),
            ...(record.subjects || [])
        ];

        const searchableText = normalizeSearchText(
            searchableValues.filter(Boolean).join(" ")
        );

        return searchableText.includes(normalizedQuery);
    });

    renderSearchResults(results, query);
}


/* =========================================================
   RENDER RESULTS
========================================================= */

function renderSearchResults(
    contents,
    query
) {

    const container =
        document.querySelector(
            "#search-results-list"
        );


    if (!container) {
        return;
    }


    container.innerHTML = "";


    if (!contents.length) {

        showSearchEmpty(
            `نتیجه‌ای برای «${query}» پیدا نشد.`
        );

        return;

    }


    hideSearchEmpty();


    contents.forEach(
        content => {

            const id = content.id || "";
            const title = content.title || "";
            const speaker = content.speaker || "";
            const type = content.mediaType || content.type || "";
            const duration = content.duration || "";
            const image = content.cover || content.image || "";


            const typeText =
                type === "video"
                    ? "ویدئو"
                    : "صوت";


            const typeIcon =
                type === "video"
                    ? "fa-video"
                    : "fa-headphones";


            const item =
                document.createElement("div");


            item.className =
                "search-result-item";


            item.innerHTML = `

                <div class="search-result-cover">

                    <img
                        src="${image}"
                        alt="${title}"
                    >

                </div>


                <div class="search-result-info">

<div class="search-result-title">
    <span class="search-title-text">${title}</span>
</div>


                    ${
                        speaker
                            ? `
                                <div class="search-result-speaker">
                                    ${speaker}
                                </div>
                            `
                            : ""
                    }


                    <div class="search-result-meta">

                        <span>
                            <i class="fa-solid ${typeIcon}"></i>
                            ${typeText}
                        </span>

                        ${
                            duration
                                ? `
                                    <span>
                                        <i class="fa-regular fa-clock"></i>
                                        ${duration}
                                    </span>
                                `
                                : ""
                        }

                    </div>

                </div>

            <div class="playlist-content-actions">

                <button
                    type="button"
                    class="playlist-action share-button"
                    data-content-id="${id}"
                    title="اشتراک‌گذاری"
                >
                    <i class="fa-solid fa-share-nodes"></i>
                </button>

                <button
                    type="button"
                    class="playlist-action download-button"
                    data-content-id="${id}"
                    title="دانلود"
                >
                    <i class="fa-solid fa-download"></i>
                </button>

                <button
                    type="button"
                    class="playlist-action save-action"
                    data-content-id="${id}"
                    title="ذخیره"
                >
                    <i class="fa-regular fa-bookmark"></i>
                </button>

            </div>

            `;


            /* =================================================
               CLICK
            ================================================= */

            item.addEventListener(
                "click",
                event => {

if (
    event.target.closest(
        ".playlist-action"
    )
) {
    return;
}


                    if (!id) {
                        return;
                    }


                    ContentService.persistContentForNavigation(content);

                    window.location.href =
                        `content.html?id=${encodeURIComponent(id)}`;

                }
            );


        container.appendChild(item);

        checkSearchTitleOverflow(item);

        }
    );

    loadPlaylistSaveStates();
}


/* =========================================================
   EMPTY STATE
========================================================= */

function showSearchEmpty(message) {

    const empty =
        document.querySelector(
            "#search-empty"
        );


    if (!empty) {
        return;
    }


    empty.textContent =
        message;


    empty.style.display =
        "block";

}


function hideSearchEmpty() {

    const empty =
        document.querySelector(
            "#search-empty"
        );


    if (!empty) {
        return;
    }


    empty.style.display =
        "none";

}


function checkSearchTitleOverflow(item) {

    const titleElement =
        item.querySelector(".search-result-title");

    const titleText =
        item.querySelector(".search-title-text");

    if (!titleElement || !titleText) {
        return;
    }

    /* عنوان اصلی را از data ذخیره می‌کنیم */
    const originalTitle =
        titleText.dataset.originalTitle ||
        titleText.textContent;

    titleText.dataset.originalTitle =
        originalTitle;

    /* اول حالت قبلی را پاک می‌کنیم */
    titleElement.classList.remove("is-long");

    titleText.textContent =
        originalTitle;

    requestAnimationFrame(() => {

        const textWidth =
            titleText.scrollWidth;

        const containerWidth =
            titleElement.clientWidth;

        if (textWidth > containerWidth) {

            titleText.textContent =
                  originalTitle + "\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0"
                + originalTitle + "\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0"
                + originalTitle + "\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0"
                + originalTitle + "\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0"
                + originalTitle;

            titleElement.classList.add("is-long");

        }

    });

}
window.addEventListener("resize", () => {

    document
        .querySelectorAll(".search-result-item")
        .forEach(item => {

            checkSearchTitleOverflow(item);

        });

});