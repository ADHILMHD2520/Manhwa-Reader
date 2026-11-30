import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { publicApi } from "../api";
import { readerPath } from "../routes";

function getResumePoint(manhwaId) {
    try {
        const point = JSON.parse(localStorage.getItem(`manhwa-resume:${manhwaId}`) || "null");
        return point?.chapterId ? point : undefined;
    }
    catch {
        return undefined;
    }
}
function chapterUrlParts(value) {
    const match = value?.match(/^(.*)-(\d+(?:\.\d+)?)$/);
    return match && match[1] ? { manhwaSlug: match[1], chapterNumber: match[2] } : undefined;
}

export function ManhwaDetailPage() {
    const { manhwaSlug } = useParams();
    const navigate = useNavigate();
    const [manhwa, setManhwa] = useState();
    const [chapters, setChapters] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    useEffect(() => {
        if (!manhwaSlug)
            return;
        let cancelled = false;
        setLoading(true);
        setError("");
        async function loadManhwa() {
            try {
                return await Promise.all([publicApi.manhwa(manhwaSlug), publicApi.chapters(manhwaSlug)]);
            }
            catch (error) {
                // Also accept the compact form from older shared links, such as
                // /eat-and-go-1, while canonical navigation uses /eat-and-go/1.
                const parts = chapterUrlParts(manhwaSlug);
                if (!parts)
                    throw error;
                const [title, items] = await Promise.all([publicApi.manhwa(parts.manhwaSlug), publicApi.chapters(parts.manhwaSlug)]);
                const chapter = items.find((item) => String(item.chapterNumber) === parts.chapterNumber);
                if (!chapter)
                    throw error;
                if (!cancelled)
                    navigate(readerPath(title, chapter), { replace: true });
                return undefined;
            }
        }
        void loadManhwa()
            .then((result) => {
            if (cancelled || !result)
                return;
            const [title, items] = result;
            if (cancelled)
                return;
            setManhwa(title);
            setChapters(items);
        })
            .catch(() => !cancelled && setError("This title is unavailable."))
            .finally(() => !cancelled && setLoading(false));
        return () => { cancelled = true; };
    }, [manhwaSlug, navigate]);
    if (loading)
        return _jsx("main", { className: "public-state", children: "Loading manhwa..." });
    if (error || !manhwa)
        return _jsxs("main", { className: "public-state", children: [_jsx("p", { children: error || "Manhwa not found." }), _jsx(Link, { to: "/", children: "Back to library" })] });
    const resume = getResumePoint(manhwa._id);
    const resumeChapter = resume && chapters.find((chapter) => chapter._id === resume.chapterId);
    const firstChapter = chapters[0];
    return (_jsxs("main", { className: "public-page", children: [_jsxs("header", { className: "public-header", children: [_jsx(Link, { to: "/", className: "public-brand", children: "MANHWA" }), _jsx(Link, { to: "/", className: "back-link", children: "Back to library" })] }), _jsxs("section", { className: "detail-hero", children: [_jsx("img", { className: "detail-cover", src: manhwa.coverImage, alt: `${manhwa.title} cover` }), _jsxs("div", { className: "detail-copy", children: [_jsx("span", { className: `public-status status-${manhwa.status}`, children: manhwa.status }), _jsx("h1", { children: manhwa.title }), _jsxs("p", { className: "detail-creators", children: ["Written by ", manhwa.author, " - Art by ", manhwa.artist] }), _jsx("p", { className: "detail-description", children: manhwa.description }), _jsx("div", { className: "public-genres", children: manhwa.genres.map((genre) => _jsx("span", { children: genre }, genre)) }), _jsxs("div", { className: "detail-actions", children: [resumeChapter && _jsx(Link, { className: "primary", to: readerPath(manhwa, resumeChapter), children: "Continue reading" }), firstChapter && _jsx(Link, { className: resumeChapter ? "secondary-button" : "primary", to: readerPath(manhwa, firstChapter), children: resumeChapter ? "Start from Chapter 1" : "Start reading" })] })] })] }), _jsxs("section", { className: "chapter-directory", children: [_jsxs("div", { className: "public-section-heading", children: [_jsx("h2", { children: "Chapters" }), _jsx("span", { children: `${chapters.length} published` })] }), !chapters.length ? _jsx("p", { className: "public-empty", children: "Chapters will appear here when they are published." }) : _jsx("div", { className: "public-chapter-list", children: chapters.map((chapter) => _jsxs(Link, { to: readerPath(manhwa, chapter), className: "public-chapter", children: [_jsxs("div", { children: [_jsx("strong", { children: `Chapter ${chapter.chapterNumber}` }), _jsx("span", { children: chapter.title })] }), _jsx("span", { children: `${chapter.pageCount ?? 0} pages` })] }, chapter._id)) })] })] }));
}
