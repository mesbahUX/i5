/* =========================================================
   QUESTION EMAIL
========================================================= */

const QUESTION_EMAIL =
    "your-email@example.com";

/* =========================================================
   CONTENT DATA HELPERS
========================================================= */

function getText(content, field) {
    if (!content) return "";

    // ContentService returns normalized records from GanjinehParser.
    if (typeof content === "object" && !content.nodeType) {
        if (field === "type") return content.mediaType || content.type || "";
        if (field === "video") {
            return content.mediaType === "video"
                ? (content.mediaFile || content.attachments?.video || "")
                : (content.attachments?.video || "");
        }
        if (field === "audio") {
            return content.mediaType === "audio"
                ? (content.mediaFile || content.attachments?.audio || "")
                : (content.attachments?.audio || "");
        }

        const value = content[field];
        return Array.isArray(value) ? (value[0] || "") : String(value ?? "").trim();
    }

    // Keep compatibility with any remaining legacy XML-element consumers.
    return (
        content
            ?.querySelector(field)
            ?.textContent
            .trim() || ""
    );
}

function getContentId(button) {
    return (
        button.dataset.contentId ||
        new URLSearchParams(window.location.search).get("id") ||
        ""
    );
}

async function getContentById(contentId, button) {
    const card = button?.closest(".video-card, .audio-card");
    const preferredMediaType = card?.classList.contains("audio-card")
        ? "audio"
        : card?.classList.contains("video-card")
            ? "video"
            : undefined;

    const cachedContent = ContentService.getCachedContent({
        id: contentId,
        mediaType: preferredMediaType
    });

    if (cachedContent) return cachedContent;

    // Only fetch detail XML when the record was not loaded earlier.
    return ContentService.getDetail({
        id: contentId,
        mediaType: preferredMediaType
    });
}

/* =========================================================
   ASK QUESTION
========================================================= */

// async function handleQuestion(button) {

//     try {

//         const contentId =
//             getContentId(button);


//         if (!contentId) {

//             console.warn(
//                 "QUESTION: content ID پیدا نشد."
//             );

//             return;

//         }


//         /* =========================
//            FIND CONTENT
//         ========================= */

//         const content =
//             await getContentById(
//                 contentId
//             );


//         /* =========================
//            CONTENT INFO
//         ========================= */

//         const title =
//             getText(
//                 content,
//                 "title"
//             );


//         /* =========================
//            DETERMINE MEDIA
//         ========================= */

//         const audioActions =
//             button.closest(
//                 ".audio-actions"
//             );

//         let mediaType = "video";


//         if (audioActions) {

//             mediaType = "audio";

//         }

//         else {

//             const type =
//                 getText(
//                     content,
//                     "type"
//                 );


//             if (type === "audio") {

//                 mediaType = "audio";

//             }

//         }


//         /* =========================
//            EMAIL SUBJECT
//         ========================= */

//         const mediaLabel =
//             mediaType === "audio"
//                 ? "صوت"
//                 : "ویدیو";


//         const subject =
//             `سوال درباره ی ${mediaLabel} "${title}"`;


//         /* =========================
//            EMAIL URL
//         ========================= */

//         const mailto =
//             `mailto:${QUESTION_EMAIL}` +
//             `?subject=${encodeURIComponent(subject)}`;


//         /* =========================
//            OPEN EMAIL
//         ========================= */

//         window.location.href =
//             mailto;

//     }

//     catch (error) {

//         console.error(
//             "QUESTION ERROR:",
//             error
//         );

//         alert(
//             "باز کردن ایمیل با خطا مواجه شد."
//         );

//     }

// }
async function handleQuestion(button) {

    try {

        const contentId =
            getContentId(button);

        if (!contentId) {
            console.warn(
                "QUESTION: content ID پیدا نشد."
            );
            return;
        }

        const content =
            await getContentById(contentId, button);

        const title =
            getText(content, "title");

        /* =========================
           تشخیص نوع محتوا
        ========================= */

        const audioActions =
            button.closest(".audio-actions");

        let mediaType = "video";

        if (audioActions) {

            mediaType = "audio";

        } else {

            const type =
                getText(content, "type");

            if (type === "audio") {
                mediaType = "audio";
            }
        }

        const mediaLabel =
            mediaType === "audio"
                ? "صوت"
                : "ویدیوی";


        /* =========================
           SUBJECT
        ========================= */

        const subject =
            `سوال درباره‌ی ${mediaLabel} ${title}`;


        /* =========================
           تشخیص موبایل / دسکتاپ
        ========================= */

        const isMobile =
            /Android|iPhone|iPad|iPod/i.test(
                navigator.userAgent
            );


        /* =========================
           MOBILE
        ========================= */

        if (isMobile) {

            const mailto =
                `mailto:${QUESTION_EMAIL}` +
                `?subject=${encodeURIComponent(subject)}`;

            window.location.href =
                mailto;

            return;
        }


        /* =========================
           DESKTOP
        ========================= */

        const gmailUrl =
            `https://mail.google.com/mail/?view=cm` +
            `&to=${encodeURIComponent(QUESTION_EMAIL)}` +
            `&su=${encodeURIComponent(subject)}`;

        window.open(
            gmailUrl,
            "_blank"
        );

    }
    catch (error) {

        console.error(
            "QUESTION ERROR:",
            error
        );

        alert(
            "باز کردن ایمیل با خطا مواجه شد."
            `لطفاً سؤال خود را با ذکر عنوان «${mediaLabel} ${title}» به این ایمیل ارسال کنید:\n\n${QUESTION_EMAIL}`
        );
    }
}


/* =========================================================
   WEB SHARE
========================================================= */

async function handleShare(button) {

    try {

        const contentId =
            getContentId(button);

        if (!contentId) {
            console.warn(
                "SHARE: content ID پیدا نشد."
            );
            return;
        }


        /* =========================
           FIND CONTENT
        ========================= */

        const content =
            await getContentById(
                contentId,
                button
            );


        /* =========================
           CONTENT INFO
        ========================= */

        const title =
            getText(
                content,
                "title"
            );

        const speaker =
            getText(
                content,
                "speaker"
            );

        const type =
            getText(
                content,
                "type"
            );


        /* =========================
           DETERMINE MEDIA
        ========================= */

        const audioActions =
            button.closest(
                ".audio-actions"
            );

        let mediaUrl = "";
        let mediaType = "";


        if (audioActions) {

            mediaUrl =
                getText(
                    content,
                    "audio"
                );

            mediaType = "audio";

        }

        else {

            if (type === "video") {

                mediaUrl =
                    getText(
                        content,
                        "video"
                    );

                mediaType = "video";

            }

            else if (type === "audio") {

                mediaUrl =
                    getText(
                        content,
                        "audio"
                    );

                mediaType = "audio";

            }

        }


        if (!mediaUrl) {

            alert(
                "فایل قابل اشتراک پیدا نشد."
            );

            return;
        }


        /* =========================
           PAGE URL
        ========================= */

        const pageUrl =
            window.location.href;


        /* =========================
           SHARE TEXT
        ========================= */

        let shareText =
            `«${title}»\n\n`;


        if (speaker) {

            shareText +=
                `گوینده: ${speaker}\n\n`;

        }


        shareText +=
            `از سامانه مصباح\n`;

        shareText +=
            pageUrl;


        /* =========================
           GET MEDIA
        ========================= */

        const mediaResponse =
            await fetch(
                mediaUrl
            );


        if (!mediaResponse.ok) {

            throw new Error(
                "فایل رسانه‌ای پیدا نشد."
            );

        }


        const blob =
            await mediaResponse.blob();


        /* =========================
           FILE NAME
        ========================= */

        let fileName =
            mediaUrl
                .split("/")
                .pop()
                .split("?")[0];


        if (!fileName) {

            fileName =
                mediaType === "video"
                    ? "mesbah-video.mp4"
                    : "mesbah-audio.mp3";

        }


        /* =========================
           CREATE FILE
        ========================= */

        const mediaFile =
            new File(
                [blob],
                fileName,
                {
                    type:
                        blob.type ||
                        (
                            mediaType === "video"
                                ? "video/mp4"
                                : "audio/mpeg"
                        )
                }
            );


        /* =========================
           SHARE FILE
        ========================= */

        if (
            navigator.share &&
            navigator.canShare &&
            navigator.canShare({
                files: [mediaFile]
            })
        ) {

            await navigator.share({

                title: title,

                text: shareText,

                files: [mediaFile]

            });

            return;
        }


        /* =========================
           SHARE WITHOUT FILE
        ========================= */

        if (navigator.share) {

            await navigator.share({

                title: title,

                text: shareText,

                url: pageUrl

            });

            return;
        }


        alert(
            "اشتراک‌گذاری در این مرورگر پشتیبانی نمی‌شود."
        );

    }

    catch (error) {

        if (
            error.name ===
            "AbortError"
        ) {
            return;
        }

        console.error(
            "SHARE ERROR:",
            error
        );

    }

}


/* =========================================================
   DOWNLOAD
========================================================= */

async function handleDownload(button) {

    try {

        const contentId =
            getContentId(button);

        if (!contentId) {

            console.warn(
                "DOWNLOAD: content ID پیدا نشد."
            );

            return;
        }


        /* =========================
           FIND CONTENT
        ========================= */

        const content =
            await getContentById(
                contentId,
                button
            );


        const type =
            getText(
                content,
                "type"
            );


        /* =========================
           DETERMINE MEDIA
        ========================= */

        const audioActions =
            button.closest(
                ".audio-actions"
            );

        let mediaUrl = "";


        if (audioActions) {

            mediaUrl =
                getText(
                    content,
                    "audio"
                );

        }

        else {

            if (type === "video") {

                mediaUrl =
                    getText(
                        content,
                        "video"
                    );

            }

            else if (type === "audio") {

                mediaUrl =
                    getText(
                        content,
                        "audio"
                    );

            }

        }


        if (!mediaUrl) {

            alert(
                "فایل قابل دانلود پیدا نشد."
            );

            return;
        }


        /* =========================
           DOWNLOAD MEDIA
        ========================= */

        const mediaResponse =
            await fetch(
                mediaUrl
            );


        if (!mediaResponse.ok) {

            throw new Error(
                "فایل رسانه‌ای پیدا نشد."
            );

        }


        const blob =
            await mediaResponse.blob();


        /* =========================
           FILE NAME
        ========================= */

        const sourceFileName =
            mediaUrl
                .split("/")
                .pop()
                .split("?")[0];

        const extensionMatch = sourceFileName.match(/\.[a-z0-9]+$/i);
        const mimeExtension = {
            "video/mp4": ".mp4",
            "audio/mpeg": ".mp3",
            "audio/mp4": ".m4a",
            "audio/ogg": ".ogg",
            "video/webm": ".webm"
        }[blob.type] || "";
        const fileExtension = extensionMatch?.[0] || mimeExtension;
        const safeTitle = (getText(content, "title") || "mesbah-content")
            .replace(/[\\/:*?"<>|]/g, "_")
            .trim();
        const fileName = `${safeTitle}${fileExtension}`;


        /* =========================
           CREATE DOWNLOAD
        ========================= */

        const blobUrl =
            URL.createObjectURL(
                blob
            );


        const link =
            document.createElement(
                "a"
            );


        link.href =
            blobUrl;

        link.download =
            fileName;


        document.body.appendChild(
            link
        );


        link.click();


        document.body.removeChild(
            link
        );


        URL.revokeObjectURL(
            blobUrl
        );

    }

    catch (error) {

        console.error(
            "DOWNLOAD ERROR:",
            error
        );

        alert(
            "دانلود فایل با خطا مواجه شد."
        );

    }

}
/* =========================================================
   HISTORY STORAGE
========================================================= */

const HistoryStorage = {

    key: "mesbah_history",

    get() {

        try {

            const data =
                localStorage.getItem(this.key);

            if (!data) {
                return [];
            }

            const history =
                JSON.parse(data);

            return Array.isArray(history)
                ? history
                : [];

        }

        catch (error) {

            console.error(
                "HISTORY GET ERROR:",
                error
            );

            return [];

        }

    },


    set(history) {

        try {

            localStorage.setItem(
                this.key,
                JSON.stringify(history)
            );

        }

        catch (error) {

            console.error(
                "HISTORY SET ERROR:",
                error
            );

        }

    },


    add(contentId) {

        contentId =
            String(contentId);

        let history =
            this.get();


        /* اگر قبلاً دیده شده، حذفش کن */

        history =
            history.filter(
                item =>
                    String(item.id) !== contentId
            );


        /* اضافه کردن به ابتدای تاریخچه */

        history.unshift({

            id: contentId,

            time: Date.now()

        });


        this.set(history);

    },


    clear() {

        localStorage.removeItem(
            this.key
        );

    }

};
/* =========================================================
   ADD CURRENT CONTENT TO HISTORY
========================================================= */

function addCurrentContentToHistory() {

    const contentId =
        new URLSearchParams(
            window.location.search
        ).get("id");

    if (!contentId) {
        return;
    }

    HistoryStorage.add(
        contentId
    );

}
/* =========================================================
   SAVE STORAGE
========================================================= */

const SaveStorage = {

    key:
        "mesbah_saved_contents",


    get() {

        try {

            const data =
                localStorage.getItem(
                    this.key
                );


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
                "SAVE STORAGE GET ERROR:",
                error
            );

            return [];

        }

    },


    set(ids) {

        try {

            localStorage.setItem(
                this.key,
                JSON.stringify(ids)
            );

        }

        catch (error) {

            console.error(
                "SAVE STORAGE SET ERROR:",
                error
            );

        }

    },


    add(contentId) {

        contentId =
            String(contentId);


        const ids =
            this.get();


        if (!ids.includes(contentId)) {

            ids.push(
                contentId
            );

        }


        this.set(ids);

    },


    remove(contentId) {

        contentId =
            String(contentId);


        const ids =
            this.get();


        const newIds =
            ids.filter(
                id =>
                    id !== contentId
            );


        this.set(
            newIds
        );

    },


    has(contentId) {

        contentId =
            String(contentId);


        return this
            .get()
            .includes(contentId);

    },


    clear() {

        localStorage.removeItem(
            this.key
        );

    }

};


/* =========================================================
   UPDATE SAVE BUTTON
========================================================= */

function updateSaveButton(
    button,
    saved
) {

    const icon =
        button.querySelector("i");


    if (!icon) {
        return;
    }


    if (saved) {

        button.classList.add(
            "saved"
        );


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

        button.classList.remove(
            "saved"
        );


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
   INITIAL SAVE STATE
========================================================= */

function initSaveStates() {

    document
        .querySelectorAll(
            ".save-action"
        )
        .forEach(button => {

            const contentId =
                getContentId(
                    button
                );


            if (!contentId) {
                return;
            }


            updateSaveButton(
                button,
                SaveStorage.has(
                    contentId
                )
            );

        });

}


/* =========================================================
   COPY LINK
========================================================= */

async function handleCopyLink(button) {

    try {

        await navigator.clipboard.writeText(
            window.location.href
        );


        const icon =
            button.querySelector(
                "i"
            );


        const text =
            button.querySelector(
                "span"
            );


        if (icon) {

            icon.className =
                "fa-solid fa-check";

        }


        if (text) {

            text.textContent =
                "کپی شد";

        }


        setTimeout(() => {

            if (icon) {

                icon.className =
                    "fa-regular fa-copy";

            }


            if (text) {

                text.textContent =
                    "کپی لینک";

            }

        }, 1500);

    }

    catch (error) {

        console.error(
            "خطا در کپی لینک:",
            error
        );

    }

}


/* =========================================================
   EVENT DELEGATION
   برای دکمه‌های داینامیک
========================================================= */

function initContentActions() {

    document.addEventListener(
        "click",
        async event => {

        const button =
            event.target.closest(
                ".share-button, .download-button, .question-action, .save-action, .copy-link-action"
            );


            if (!button) {
                return;
            }


            /* =========================
               SHARE
            ========================= */

            if (
                button.classList.contains(
                    "share-button"
                )
            ) {

                await handleShare(
                    button
                );

                return;
            }


            /* =========================
               DOWNLOAD
            ========================= */

            if (
                button.classList.contains(
                    "download-button"
                )
            ) {

                await handleDownload(
                    button
                );

                return;
            }

            /* =========================
            QUESTION
            ========================= */

            if (
                button.classList.contains(
                    "question-action"
                )
            ) {

                await handleQuestion(
                    button
                );

                return;
            }
            /* =========================
               SAVE
            ========================= */

            if (
                button.classList.contains(
                    "save-action"
                )
            ) {

                const contentId =
                    getContentId(
                        button
                    );


                if (!contentId) {

                    console.warn(
                        "SAVE: content ID پیدا نشد.",
                        button
                    );

                    return;
                }


                const isSaved =
                    SaveStorage.has(
                        contentId
                    );


                if (isSaved) {

                    SaveStorage.remove(
                        contentId
                    );


                    updateSaveButton(
                        button,
                        false
                    );

                }

                else {

                    SaveStorage.add(
                        contentId
                    );


                    updateSaveButton(
                        button,
                        true
                    );

                }


                return;
            }


            /* =========================
               COPY LINK
            ========================= */

            if (
                button.classList.contains(
                    "copy-link-action"
                )
            ) {

                await handleCopyLink(
                    button
                );

                return;
            }

        }
    );


    /*
     * وضعیت ذخیره‌شده‌ی دکمه‌هایی که
     * همین الان در DOM هستند
     */
    initSaveStates();
    /*
    * ثبت محتوا در تاریخچه
    */
    addCurrentContentToHistory();

}


/* =========================================================
   INITIALIZE
========================================================= */

if (
    document.readyState ===
    "loading"
) {

    document.addEventListener(
        "DOMContentLoaded",
        initContentActions
    );

}

else {

    initContentActions();

}