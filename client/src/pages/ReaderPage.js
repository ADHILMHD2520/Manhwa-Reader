import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { publicApi } from "../api";
import { LazyPage } from "../components/LazyPage";
import { manhwaPath, readerPath } from "../routes";
function resumeKey(manhwaId) {
    return `manhwa-resume:${manhwaId}`;
}
function readResumePoint(manhwaId) {
    try {
        const raw = localStorage.getItem(resumeKey(manhwaId));
        const point = raw ? JSON.parse(raw) : undefined;
        return point && typeof point.chapterId === "string" && Number.isInteger(point.pageNumber) ? point : undefined;
    }
    catch {
        return undefined;
    }
}
function storeResumePoint(manhwaId, point) {
    localStorage.setItem(resumeKey(manhwaId), JSON.stringify(point));
}
export function ReaderPage() {
    const { manhwaSlug, chapterNumber } = useParams();
    const navigate = useNavigate();
    const [manhwa, setManhwa] = useState();
    const [chapters, setChapters] = useState([]);
    const [catalogLoaded, setCatalogLoaded] = useState(false);
    const [chapter, setChapter] = useState();
    const [pages, setPages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [controlsVisible, setControlsVisible] = useState(true);
    const [showTopButton, setShowTopButton] = useState(false);
    const [resumePoint, setResumePoint] = useState();
    const currentPageRef = useRef(1);
    const saveTimer = useRef(undefined);
    const manhwaId = manhwa?._id;
    const chapterId = chapters.find((item) => String(item.chapterNumber) === chapterNumber)?._id;
    useEffect(() => {
        // `instant` is not supported consistently on mobile browsers. Override the
        // app-wide smooth-scroll rule while reading so standard `auto` is immediate.
        const root = document.documentElement;
        const previousScrollBehavior = root.style.scrollBehavior;
        root.style.scrollBehavior = "auto";
        return () => { root.style.scrollBehavior = previousScrollBehavior; };
    }, []);
    useEffect(() => {
        if (!manhwaSlug)
            return;
        let cancelled = false;
        setLoading(true);
        setError("");
        setCatalogLoaded(false);
        setChapters([]);
        Promise.all([publicApi.manhwa(manhwaSlug), publicApi.chapters(manhwaSlug)])
            .then(([nextManhwa, nextChapters]) => {
            if (cancelled)
                return;
            setManhwa(nextManhwa);
            setChapters(nextChapters);
            setCatalogLoaded(true);
            const savedPoint = readResumePoint(nextManhwa._id);
            const validSavedPoint = savedPoint && nextChapters.some((item) => item._id === savedPoint.chapterId) ? savedPoint : undefined;
            setResumePoint(validSavedPoint);
            if (!nextChapters.length) {
                setError("There are no published chapters yet.");
                setLoading(false);
            }
        })
            .catch(() => {
            if (!cancelled) {
                setError("This manhwa could not be loaded.");
                setLoading(false);
            }
        });
        return () => { cancelled = true; };
    }, [manhwaSlug]);
    useEffect(() => {
        if (!catalogLoaded)
            return;
        if (!chapterId) {
            setError("This chapter is unavailable.");
            setLoading(false);
            return;
        }
        let cancelled = false;
        setPages([]);
        setChapter(undefined);
        setLoading(true);
        setError("");
        currentPageRef.current = 1;
        setCurrentPage(1);
        setControlsVisible(true);
        Promise.all([publicApi.chapter(chapterId), publicApi.pages(chapterId), publicApi.progress(chapterId)])
            .then(([nextChapter, nextPages, pageNumber]) => {
            if (cancelled)
                return;
            const locallySaved = manhwaId ? readResumePoint(manhwaId) : undefined;
            const resumePage = locallySaved?.chapterId === chapterId ? locallySaved.pageNumber : pageNumber;
            const boundedPage = Math.max(1, Math.min(resumePage, nextPages.length));
            setChapter(nextChapter);
            setPages(nextPages);
            currentPageRef.current = boundedPage;
            setCurrentPage(boundedPage);
            if (manhwaId) {
                const point = { chapterId, pageNumber: boundedPage };
                storeResumePoint(manhwaId, point);
                setResumePoint(point);
            }
            // Reader jumps should be immediate; the app-wide smooth setting is too
            // slow when the saved position is far down a chapter.
            window.setTimeout(() => document.getElementById(`page-${boundedPage}`)?.scrollIntoView({ behavior: "auto", block: "start" }), 80);
        })
            .catch(() => !cancelled && setError("This chapter is unavailable."))
            .finally(() => !cancelled && setLoading(false));
        return () => {
            cancelled = true;
            if (saveTimer.current !== undefined)
                window.clearTimeout(saveTimer.current);
            void publicApi.saveProgress(chapterId, currentPageRef.current);
        };
    }, [catalogLoaded, chapterId, manhwaId]);
    const recordVisible = useCallback((pageNumber) => {
        if (!chapterId || !manhwaId || pageNumber === currentPageRef.current)
            return;
        currentPageRef.current = pageNumber;
        setCurrentPage(pageNumber);
        const point = { chapterId, pageNumber };
        storeResumePoint(manhwaId, point);
        setResumePoint(point);
        if (saveTimer.current !== undefined)
            window.clearTimeout(saveTimer.current);
        saveTimer.current = window.setTimeout(() => void publicApi.saveProgress(chapterId, pageNumber), 450);
    }, [chapterId, manhwaId]);
    useEffect(() => {
        // The top bar is only visible while the reader is at the very top of the chapter.
        const updateScrollState = () => {
            setShowTopButton(window.scrollY > 500);
            setControlsVisible(window.scrollY < 24);
        };
        window.addEventListener("scroll", updateScrollState, { passive: true });
        updateScrollState();
        return () => window.removeEventListener("scroll", updateScrollState);
    }, []);
    const currentIndex = chapters.findIndex((item) => item._id === chapterId);
    const previous = currentIndex > 0 ? chapters[currentIndex - 1] : undefined;
    const next = currentIndex >= 0 ? chapters[currentIndex + 1] : undefined;
    const chapterLabel = chapter ? `Chapter ${chapter.chapterNumber}: ${chapter.title}` : "Loading chapter";
    function changeChapter(id) {
        const nextChapter = chapters.find((item) => item._id === id);
        if (manhwa && nextChapter)
            navigate(readerPath(manhwa, nextChapter));
    }
    function scrollDownOnTap(event) {
        const target = event.target;
        // Leave links, buttons and the chapter dropdown alone.
        if (target.closest("a, button, select, option, input, label"))
            return;
        // Do not scroll when the person was selecting text.
        if (String(window.getSelection?.() ?? "").length > 0)
            return;
        window.scrollBy({ top: Math.round(window.innerHeight * 0.85), behavior: "auto" });
    }
    function continueReading() {
        if (!resumePoint || !manhwaId)
            return;
        if (resumePoint.chapterId !== chapterId) {
            const resumedChapter = chapters.find((item) => item._id === resumePoint.chapterId);
            if (resumedChapter)
                changeChapter(resumedChapter._id);
            return;
        }
        document.getElementById(`page-${resumePoint.pageNumber}`)?.scrollIntoView({ behavior: "auto", block: "start" });
    }
    if (error)
        return _jsxs("main", { className: "reader-error", children: [_jsx("p", { children: error }), _jsx(Link, { to: "/", children: "Back to library" })] });
    return (_jsxs("main", { className: `reader-shell ${controlsVisible ? "" : "controls-hidden"}`, onClick: scrollDownOnTap, children: [_jsxs("header", { className: "reader-controls", children: [_jsxs("div", { className: "reader-title", children: [_jsx(Link, { to: "/", className: "brand", children: "M" }), _jsxs("div", { children: [manhwa ? _jsx(Link, { to: manhwaPath(manhwa), className: "reader-manhwa-link", children: manhwa.title }) : _jsx("strong", { children: "Manhwa Reader" }), _jsx("span", { children: chapterLabel })] })] }), _jsxs("div", { className: "chapter-navigation", children: [_jsx("button", { className: "chapter-step", disabled: !previous, onClick: () => previous && changeChapter(previous._id), children: "\u2190 Previous" }), _jsxs("select", { "aria-label": "Choose chapter", value: chapterId ?? "", onChange: (event) => changeChapter(event.target.value), children: [_jsx("option", { value: "", disabled: true, children: "Choose chapter" }), chapters.map((item) => _jsxs("option", { value: item._id, children: ["Chapter ", item.chapterNumber, ": ", item.title] }, item._id))] }), _jsx("button", { className: "chapter-step", disabled: !next, onClick: () => next && changeChapter(next._id), children: "Next \u2192" }), _jsx("button", { className: "continue-button", disabled: !resumePoint, onClick: continueReading, children: "Continue reading" })] })] }), !loading && _jsxs("div", { className: "reader-progress", "aria-live": "polite", children: [Math.min(currentPage, pages.length), "/", pages.length] }), loading && _jsxs("div", { className: "reader-loading", children: [_jsx("span", { className: "spinner" }), "Loading chapter\u2026"] }), !loading && _jsx("section", { className: "page-stack", "aria-live": "polite", children: pages.map((page) => _jsx(LazyPage, { page: page, onVisible: recordVisible }, page.pageNumber)) }), !loading && _jsxs("footer", { className: "reader-footer", children: [_jsx("button", { disabled: !previous, onClick: () => previous && changeChapter(previous._id), children: "\u2190 Previous chapter" }), _jsxs("span", { children: [currentPage, " / ", pages.length] }), _jsx("button", { disabled: !next, onClick: () => next && changeChapter(next._id), children: "Next chapter \u2192" })] }), showTopButton && _jsx("button", { className: "reader-top-button", "aria-label": "Return to top", onClick: () => window.scrollTo({ top: 0, behavior: "instant" }), children: "\u2191" })] }));
}
