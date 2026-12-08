/* =========================================================
   BOOK PAGE
========================================================= */

document.addEventListener("DOMContentLoaded", () => {

    loadBook();

});


/* =========================================================
   LOAD BOOK
========================================================= */

async function loadBook() {
    const params = new URLSearchParams(window.location.search);
    const bookId = params.get("id");
    if (!bookId) return;

    try {
        // Prefer the complete book record passed from its row through Session Cache.
        // Fall back to the detail XML only when the page is opened directly.
        const book = ContentService.getCachedContent({
            id: bookId,
            mediaType: "book"
        }) || await ContentService.getDetail({
            id: bookId,
            mediaType: "book"
        });

        const title = book.title || "";
        const author = book.author || book.speaker || "";
        const publisher = book.publisher || "";
        const year = book.publishYear || "";
        const image = book.cover || "";
        const pdf = book.pdf || "";

        // Record this successfully opened book in its own history list.
        addBookToHistory(book.id || bookId);

        const titleElement = document.getElementById("book-title");
        if (titleElement) titleElement.textContent = title;

        const authorElement = document.getElementById("book-author");
        if (authorElement) authorElement.textContent = author;

        const publisherElement = document.getElementById("book-publisher");
        if (publisherElement) publisherElement.textContent = publisher;

        const yearElement = document.getElementById("book-year");
        if (yearElement) yearElement.textContent = year;

        const coverElement = document.getElementById("book-cover");
        if (coverElement) {
            if (image) coverElement.src = image;
            coverElement.alt = title;
        }

        const download = document.getElementById("book-download");
        if (download) {
            if (pdf) {
                download.href = pdf;
                download.hidden = false;
            } else {
                download.removeAttribute("href");
                download.hidden = true;
            }

            const fileName = (title || "کتاب")
                .replace(/[<>:"/\\|?*\x00-\x1F]/g, "-")
                .trim();
            download.setAttribute("download", `${fileName}.pdf`);
        }

        document.title = title || "کتاب";

        if (window.ContentRows?.loadRelated) {
            await ContentRows.loadRelated(book);
        }
    } catch (error) {
        console.error("خطا در بارگذاری کتاب:", error);
        const page = document.querySelector("main");
        if (page) {
            const message = document.createElement("p");
            message.className = "page-load-error";
            message.textContent = `خطا در بارگذاری کتاب: ${error.message}`;
            page.prepend(message);
        }
    }
}

/* =========================================================
   BOOK HISTORY
========================================================= */

function addBookToHistory(bookId) {
    const id = String(bookId ?? "").trim();
    if (!id) return;

    const key = "mesbah_history_books";
    let history = [];

    try {
        const stored = JSON.parse(localStorage.getItem(key) || "[]");
        history = Array.isArray(stored) ? stored : [];
    } catch (error) {
        console.warn("BOOK HISTORY READ ERROR:", error);
    }

    history = history.filter(item => {
        const savedId = item && typeof item === "object" ? item.id : item;
        return String(savedId ?? "") !== id;
    });

    history.unshift({ id, time: Date.now() });
    localStorage.setItem(key, JSON.stringify(history.slice(0, 50)));
}


/* =========================================================
   BOOK SAVE
========================================================= */

const BookSaveStorage = {

    key: "mesbah_saved_books",

    get() {

        try {

            const data =
                localStorage.getItem(this.key);

            if (!data) {
                return [];
            }

            const ids =
                JSON.parse(data);

            return Array.isArray(ids)
                ? ids.map(String)
                : [];

        }

        catch (error) {

            console.error(
                "BOOK SAVE GET ERROR:",
                error
            );

            return [];

        }

    },


    set(ids) {

        localStorage.setItem(
            this.key,
            JSON.stringify(ids)
        );

    },


    has(id) {

        return this
            .get()
            .includes(String(id));

    },


    toggle(id) {

        id = String(id);

        const ids = this.get();


        if (ids.includes(id)) {

            this.set(
                ids.filter(
                    item => item !== id
                )
            );

            return false;

        }


        ids.push(id);

        this.set(ids);

        return true;

    }

};


/* =========================================================
   UPDATE BOOK SAVE BUTTON
========================================================= */

function updateBookSaveButton(
    button,
    saved
) {

    const icon =
        button.querySelector("i");

    if (!icon) return;


    if (saved) {

        button.classList.add("saved");

        icon.classList.remove(
            "fa-regular"
        );

        icon.classList.add(
            "fa-solid"
        );

        button.title =
            "ذخیره شد";

    }

    else {

        button.classList.remove("saved");

        icon.classList.remove(
            "fa-solid"
        );

        icon.classList.add(
            "fa-regular"
        );

        button.title =
            "ذخیره";

    }

}


/* =========================================================
   BOOK SHARE
========================================================= */

// async function handleBookShare() {

//     const bookId =
//         new URLSearchParams(
//             window.location.search
//         ).get("id");

//     if (!bookId) return;


//     const title =
//         document
//             .getElementById("book-title")
//             ?.textContent
//             .trim() || "کتاب";


//     const pageUrl =
//         window.location.href;


//     if (navigator.share) {

//         try {

//             await navigator.share({

//                 title: title,

//                 text:
//                     `«${title}»\n\nاز سامانه مصباح`,

//                 url: pageUrl

//             });

//         }

//         catch (error) {

//             if (
//                 error.name !== "AbortError"
//             ) {

//                 console.error(
//                     "BOOK SHARE ERROR:",
//                     error
//                 );

//             }

//         }

//         return;

//     }


//     /* =========================
//        BROWSER WITHOUT SHARE
//     ========================= */

//     try {

//         await navigator.clipboard.writeText(
//             pageUrl
//         );

//         alert(
//             "لینک کتاب کپی شد."
//         );

//     }

//     catch (error) {

//         console.error(
//             "BOOK SHARE ERROR:",
//             error
//         );

//     }

// }

async function handleBookShare() {

    const title =
        document.getElementById("book-title")
            ?.textContent.trim() || "";

    const author =
        document.getElementById("book-author")
            ?.textContent.trim() || "";

    const publisher =
        document.getElementById("book-publisher")
            ?.textContent.trim() || "";

    const year =
        document.getElementById("book-year")
            ?.textContent.trim() || "";

    const pdfPath =
        document.getElementById("book-download")
            ?.href || "";

    const url = window.location.href;

    const shareText = [
        title,
        author ? `نویسنده: ${author}` : "",
        publisher ? `ناشر: ${publisher}` : "",
        year ? `سال انتشار: ${year}` : "",
        "از سامانه مصباح",
        url
    ].filter(Boolean).join("\n");

    try {

        // دریافت و اشتراک‌گذاری خود فایل PDF
        if (pdfPath && navigator.share && navigator.canShare) {

            const response = await fetch(pdfPath);

            if (!response.ok) {
                throw new Error("دریافت فایل PDF ناموفق بود.");
            }

            const blob = await response.blob();

            const file = new File(
                [blob],
                `${title || "book"}.pdf`,
                { type: "application/pdf" }
            );

            if (navigator.canShare({ files: [file] })) {

                await navigator.share({
                    title: title || "کتاب از سامانه مصباح",
                    text: shareText,
                    files: [file]
                });

                return;
            }
        }

        // اگر اشتراک‌گذاری فایل پشتیبانی نشد
        if (navigator.share) {

            await navigator.share({
                title: title || "کتاب از سامانه مصباح",
                text: shareText
            });

        } else {

            await navigator.clipboard.writeText(shareText);

            alert("اطلاعات کتاب و لینک آن کپی شد.");

        }

    } catch (error) {

        if (error.name === "AbortError") return;

        console.error(
            "خطا در اشتراک‌گذاری کتاب:",
            error
        );

        alert("اشتراک‌گذاری انجام نشد.");

    }

}

/* =========================================================
   BOOK ACTIONS
========================================================= */

document.addEventListener(
    "DOMContentLoaded",
    () => {

        const saveButton =
            document.getElementById(
                "book-save"
            );

        const shareButton =
            document.getElementById(
                "book-share"
            );


        const bookId =
            new URLSearchParams(
                window.location.search
            ).get("id");


        /* =========================
           SAVE STATE
        ========================= */

        if (
            saveButton &&
            bookId
        ) {

            updateBookSaveButton(
                saveButton,
                BookSaveStorage.has(
                    bookId
                )
            );

        }


        /* =========================
           SAVE
        ========================= */

        if (saveButton) {

            saveButton.addEventListener(
                "click",
                () => {

                    if (!bookId) return;


                    const saved =
                        BookSaveStorage.toggle(
                            bookId
                        );


                    updateBookSaveButton(
                        saveButton,
                        saved
                    );

                }
            );

        }


        /* =========================
           SHARE
        ========================= */

        if (shareButton) {

            shareButton.addEventListener(
                "click",
                handleBookShare
            );

        }

    }
);