/* =========================================================
   GANJINEH MARCXML PARSER
   Converts SRW/MARC21 XML into the site's normalized model.
========================================================= */

(function (global) {
    "use strict";

    const MARC_NS = "http://www.loc.gov/MARC21/slim";
    const SRW_NS = "http://www.loc.gov/zing/srw/";

    function textOf(node) {
        return (node?.textContent || "").trim();
    }

    function marcChildren(parent, localName) {
        if (!parent) return [];
        return Array.from(parent.getElementsByTagNameNS(MARC_NS, localName));
    }

    function directMarcChildren(parent, localName) {
        if (!parent) return [];
        return Array.from(parent.children).filter(element =>
            element.namespaceURI === MARC_NS && element.localName === localName
        );
    }

    function getControlField(record, tag) {
        return directMarcChildren(record, "controlfield")
            .find(field => field.getAttribute("tag") === tag)
            ?.textContent.trim() || "";
    }

    function getDatafields(record, tag) {
        return directMarcChildren(record, "datafield")
            .filter(field => field.getAttribute("tag") === tag);
    }

    function getSubfield(datafield, code) {
        return directMarcChildren(datafield, "subfield")
            .find(field => field.getAttribute("code") === code)
            ?.textContent.trim() || "";
    }

    function getFirstSubfield(record, fieldTag, code) {
        const field = getDatafields(record, fieldTag)[0];
        return getSubfield(field, code);
    }

    function getAllSubfields(record, fieldTag, code) {
        return getDatafields(record, fieldTag)
            .map(field => getSubfield(field, code))
            .filter(Boolean);
    }

    function parseFileAddress(rawValue) {
        const value = (rawValue || "").trim();
        const match = value.match(/(?:^|;)\s*FileAddress=([^;]+)/i);
        return match ? match[1].trim() : value;
    }

    function extractAuthors(record) {
        return getDatafields(record, "author").map(field => ({
            entry: getSubfield(field, "entry"),
            faceName: getSubfield(field, "faceName"),
            post: getSubfield(field, "post"),
            facePost: getSubfield(field, "facePost"),
            lifeTime: getSubfield(field, "lifeTime")
        }));
    }

    function extractSpeaker(authors) {
        if (!authors.length) return "";

        const speaker = authors.find(author =>
            [author.facePost, author.post]
                .some(role => (role || "").trim() === "سخنران")
        );

        const selected = speaker || authors[0];
        return selected.faceName || selected.entry || "";
    }

    function extractDuration(record) {
        const descriptions = getAllSubfields(record, "physicalDesc", "a");
        for (const description of descriptions) {
            const match = description.match(/(?:مدت\s*زمان\s*[:：]?\s*)?((?:\d{1,2}:)?\d{1,2}:\d{2})/);
            if (match) return match[1];
        }
        return "";
    }

    function extractAttachments(record, mediaType = "") {
        const attachments = getDatafields(record, "appendix").map(field => {
            const rawAddress = getSubfield(field, "fileAddress");
            return {
                address: parseFileAddress(rawAddress),
                rawAddress,
                description: getSubfield(field, "fileDescription")
            };
        }).filter(item => item.address || item.description);

        const findByDescription = predicate =>
            attachments.find(item => predicate((item.description || "").trim()));

        const cover = findByDescription(description =>
            /جلد|cover/i.test(description)
        );
        const video = findByDescription(description =>
            /ویدئو|ویدیو|video|کیفیت\s*(بالا|پایین)/i.test(description)
        );
        const audio = findByDescription(description =>
            /صوت|audio/i.test(description)
        );
        const image = findByDescription(description =>
            /تصویر|عکس|پوستر|والپیپر|wallpaper|image|photo|photograph/i.test(description)
        ) || (mediaType === "image"
            ? attachments.find(item => item.address)
            : null);
        const pdf = findByDescription(description =>
            /^pdf$/i.test(description) || /^کتاب$/i.test(description)
        );

        return {
            all: attachments,
            cover: cover?.address || "",
            image: image?.address || "",
            video: video?.address || "",
            audio: audio?.address || "",
            pdf: pdf?.address || ""
        };
    }

    function inferMediaType(record) {
        const materialType = getFirstSubfield(record, "materialType", "a")
            .toLowerCase();

        if (/video|videodisc|dvd/.test(materialType)) return "video";
        if (/sound|audio|phonograph|sound disc/.test(materialType)) return "audio";
        if (/book|text|printed/.test(materialType)) return "book";
        if (/image|picture|photo|photograph|graphic|عکس|تصویر/.test(materialType)) return "image";

        return "";
    }

    function normalizeRecord(record, options = {}) {
        const authors = extractAuthors(record);
        const mediaType = options.mediaType || inferMediaType(record);
        const attachments = extractAttachments(record, mediaType);
        const author = authors[0]?.faceName || authors[0]?.entry || "";
        const abstract = getFirstSubfield(record, "abstract", "a");
        const duration = extractDuration(record);

        return {
            id: getControlField(record, "RecordNo"),
            recordNo: getControlField(record, "RecordNo"),
            mediaType,
            type: mediaType,
            title: getFirstSubfield(record, "title", "a"),
            authors,
            author,
            speaker: extractSpeaker(authors),
            publisher: getFirstSubfield(record, "publisher", "publisher"),
            place: getFirstSubfield(record, "publisher", "place"),
            publishYear: getFirstSubfield(record, "chapDate", "chapDate"),
            subjects: getAllSubfields(record, "subject", "a"),
            topic: getAllSubfields(record, "subject", "a")[0] || "",
            duration,
            transcript: abstract,
            abstract,
            cover: attachments.cover,
            image: mediaType === "image"
                ? attachments.image
                : attachments.cover,
            mediaFile: mediaType === "video"
                ? attachments.video
                : mediaType === "audio"
                    ? attachments.audio
                    : "",
            pdf: attachments.pdf,
            attachments
        };
    }

    function parse(xmlText, options = {}) {
        const xml = new DOMParser().parseFromString(xmlText, "application/xml");
        const parserError = xml.getElementsByTagName("parsererror")[0];
        if (parserError) {
            throw new Error(`Invalid MARCXML: ${textOf(parserError)}`);
        }

        const records = Array.from(xml.getElementsByTagNameNS(MARC_NS, "record"));
        if (!records.length) {
            throw new Error("No MARC21 records were found in the XML response.");
        }

        return records.map(record => normalizeRecord(record, options));
    }

    global.GanjinehParser = Object.freeze({
        parse,
        normalizeRecord,
        extractSpeaker,
        inferMediaType,
        namespaces: Object.freeze({ MARC_NS, SRW_NS })
    });
})(window);
