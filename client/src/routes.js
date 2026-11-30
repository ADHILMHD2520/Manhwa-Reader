export function manhwaPath(manhwa) {
    return `/${encodeURIComponent(manhwa.slug)}`;
}

export function readerPath(manhwa, chapter) {
    return `${manhwaPath(manhwa)}/${encodeURIComponent(String(chapter.chapterNumber))}`;
}
