/**
 * Related videos in the video detail sidebar.
 *
 * The current record is supplied by content.js after it has been loaded.
 * Related records are requested through ContentService, which owns the
 * mock/server boundary and parses the returned MARCXML.
 */
async function loadVideoSideRow(currentContent) {
    const sideRow = document.querySelector(".video-side-row");
    if (!sideRow || !currentContent || currentContent.mediaType !== "video") return;

    // Keep the existing heading and visual structure intact.
    sideRow.querySelectorAll(".video-side-item, .video-side-more").forEach(item => item.remove());

    const topic = currentContent.topic || currentContent.subjects?.[0] || "";

    try {
        const contents = await ContentService.getRelated({
            request: "video-topic",
            value: topic,
            currentId: currentContent.id
        });

        contents.forEach(content => {
            const id = String(content.id ?? "");
            if (!id) return;

            const title = content.title || "";
            const speaker = content.speaker ||
                content.authors?.find(author =>
                    [author.facePost, author.post].some(role =>
                        String(role || "").trim() === "سخنران"
                    )
                )?.faceName ||
                content.authors?.[0]?.faceName ||
                content.authors?.[0]?.entry ||
                "";

            const image = content.cover ||
                content.attachments?.cover ||
                content.image ||
                "";

            const item = document.createElement("a");
            item.className = "video-side-item";
            item.dataset.mediaType = "video";
            item.__contentRecord = content;
            item.href = `content.html?id=${encodeURIComponent(id)}`;

            const cover = document.createElement("img");
            cover.className = "video-side-cover";
            cover.src = image;
            cover.alt = title;
            cover.loading = "lazy";

            const info = document.createElement("div");
            info.className = "video-side-info";

            const titleElement = document.createElement("span");
            titleElement.className = "video-side-title";
            titleElement.textContent = title;

            const speakerElement = document.createElement("span");
            speakerElement.className = "video-side-speaker";
            speakerElement.textContent = speaker;

            info.appendChild(titleElement);
            info.appendChild(speakerElement);
            item.appendChild(cover);
            item.appendChild(info);
            sideRow.appendChild(item);
        });

        // Preserve the existing "show all" behavior for lists longer than 10.
        const items = sideRow.querySelectorAll(".video-side-item");
        const maxItems = 10;

        if (items.length > maxItems) {
            items.forEach((item, index) => {
                if (index >= maxItems) item.style.display = "none";
            });

            const moreButton = document.createElement("a");
            moreButton.className = "video-side-more";

            const params = new URLSearchParams();
            params.set("format", "video");
            if (topic) params.set("topic", topic);

            moreButton.href = `results.html?${params.toString()}`;
            moreButton.innerHTML = `
                مشاهده همه
                <i class="fa-solid fa-arrow-left"></i>
            `;
            sideRow.appendChild(moreButton);
        }
    } catch (error) {
        console.error("خطا در بارگذاری ویدیوهای مشابه:", error);
    }
}
