import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Caption, useLocalState } from '@instinct/files';
import { MUSHAF_PAGES, SURAHS, clampPage, pageImage, startsSurah, surahOfPage } from '../data/mushaf';
import { ar } from '../lib/format';

type Saved = { page: number; zoom: boolean };
const INIT: Saved = { page: 1, zoom: false };

/** Letters only, so «الفاتحة» matches «الفاتحه» and «آل عمران» matches «ال عمران». */
function bare(s: string): string {
    return s
        .replace(/[\u064b-\u0652\u0670\u0640]/g, '')
        .replace(/[أإآٱ]/g, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/ة/g, 'ه')
        .trim();
}

function IconNext() {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14.5 6 8.5 12l6 6" />
        </svg>
    );
}

function IconPrev() {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9.5 6l6 6-6 6" />
        </svg>
    );
}

export function MushafPages() {
    const [saved, setSaved] = useLocalState<Saved>('mushaf', INIT);
    const page = clampPage(saved.page);
    const zoom = !!saved.zoom;

    const [nonce, setNonce] = useState(0);
    const [failed, setFailed] = useState(false);
    const [busy, setBusy] = useState(true);
    const [indexOpen, setIndexOpen] = useState(false);
    const [q, setQ] = useState('');
    const [jump, setJump] = useState('');
    const view = useRef<HTMLDivElement | null>(null);
    const touch = useRef<{ x: number; y: number; t: number } | null>(null);

    const surah = useMemo(() => surahOfPage(page), [page]);

    const goTo = useCallback(
        (next: number) => {
            const target = clampPage(next);
            if (target === page) return;
            setSaved({ page: target, zoom });
            setFailed(false);
            setBusy(true);
            setIndexOpen(false);
            if (view.current) view.current.scrollTop = 0;
        },
        [page, setSaved, zoom],
    );

    const setZoom = useCallback((on: boolean) => setSaved({ page, zoom: on }), [page, setSaved]);

    // Warm the neighbouring pages so a flip is instant when online.
    useEffect(() => {
        for (const p of [page + 1, page - 1]) {
            if (p >= 1 && p <= MUSHAF_PAGES) {
                const img = new Image();
                img.src = pageImage(p);
            }
        }
    }, [page]);

    // The very first page is drawn before the service worker takes control, so it would
    // never reach the offline cache. Ask for it once more the moment the worker is in
    // charge: that request goes through the worker and is kept.
    const [warmed, setWarmed] = useState(false);
    useEffect(() => {
        if (warmed || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
        const again = () => {
            setWarmed(true);
            setNonce((n) => n + 1);
        };
        if (navigator.serviceWorker.controller) {
            again();
            return;
        }
        navigator.serviceWorker.addEventListener('controllerchange', again, { once: true });
        return () => navigator.serviceWorker.removeEventListener('controllerchange', again);
    }, [warmed]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setIndexOpen(false);
            else if (e.key === 'ArrowLeft') goTo(page + 1);
            else if (e.key === 'ArrowRight') goTo(page - 1);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [goTo, page]);

    const onTouchStart = (e: React.TouchEvent) => {
        if (zoom) return;
        const t = e.touches[0];
        touch.current = { x: t.clientX, y: t.clientY, t: Date.now() };
    };

    // A mushaf is turned from its left edge to the right, so a rightward swipe
    // is the next page and a leftward swipe is the one before it.
    const onTouchEnd = (e: React.TouchEvent) => {
        const start = touch.current;
        touch.current = null;
        if (!start || zoom) return;
        const t = e.changedTouches[0];
        const dx = t.clientX - start.x;
        const dy = t.clientY - start.y;
        if (Date.now() - start.t > 900) return;
        if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        goTo(page + (dx > 0 ? 1 : -1));
    };

    const rows = useMemo(() => {
        const needle = bare(q);
        if (!needle) return SURAHS;
        return SURAHS.filter((s) => bare(s.name).includes(needle) || String(s.n) === needle);
    }, [q]);

    const doJump = () => {
        const n = parseInt(jump.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))), 10);
        if (Number.isFinite(n)) goTo(n);
        setJump('');
    };

    return (
        <section className="wr-section ms" aria-label="المصحف">
            <div className="ms-top">
                <button type="button" className="ms-chip" onClick={() => setIndexOpen(true)}>
                    فهرس السور
                </button>
                <div className="ms-where">
                    <span className="ms-surah">سورة {surah.name}</span>
                    <span className="ms-pos">
                        صفحة {ar(page)} من {ar(MUSHAF_PAGES)}
                    </span>
                </div>
                <button type="button" className="ms-chip" onClick={() => setZoom(!zoom)} aria-pressed={zoom}>
                    {zoom ? 'تصغير' : 'تكبير'}
                </button>
            </div>

            <div
                className={'ms-view' + (zoom ? ' is-zoom' : '')}
                ref={view}
                onTouchStart={onTouchStart}
                onTouchEnd={onTouchEnd}
            >
                {failed ? (
                    <div className="ms-fail">
                        <p className="ms-fail-t">هذه الصفحة لم تُحمَّل بعد</p>
                        <p className="ms-fail-p">
                            الصفحات التي فتحتها من قبل محفوظة على جهازك وتعمل بدون إنترنت. هذه الصفحة تحتاج اتصالاً
                            أول مرة.
                        </p>
                        <button
                            type="button"
                            className="wr-btn ms-fail-b"
                            onClick={() => {
                                setFailed(false);
                                setBusy(true);
                                setNonce((n) => n + 1);
                            }}
                        >
                            إعادة المحاولة
                        </button>
                    </div>
                ) : (
                    <img
                        key={`${page}:${nonce}`}
                        className="ms-page"
                        src={pageImage(page)}
                        alt={`صفحة ${page} من المصحف`}
                        draggable={false}
                        onClick={() => {
                            if (!zoom) setZoom(true);
                        }}
                        onLoad={() => {
                            setBusy(false);
                            setFailed(false);
                        }}
                        onError={() => {
                            setBusy(false);
                            setFailed(true);
                        }}
                    />
                )}
                {busy && !failed ? <div className="ms-busy">جارٍ فتح الصفحة…</div> : null}
            </div>

            <div className="ms-foot">
                <button type="button" className="ms-nav" onClick={() => goTo(page - 1)} disabled={page <= 1}>
                    <IconPrev />
                    <span>السابقة</span>
                </button>
                <button type="button" className="ms-nav ms-nav-main" onClick={() => setIndexOpen(true)}>
                    {startsSurah(page) ? `أول ${surah.name}` : `صفحة ${ar(page)}`}
                </button>
                <button type="button" className="ms-nav" onClick={() => goTo(page + 1)} disabled={page >= MUSHAF_PAGES}>
                    <span>التالية</span>
                    <IconNext />
                </button>
            </div>

            <Caption>
                مصحف المدينة المنورة كما هو مطبوع، ٥٦٩ صفحة. تُفتح كل صفحة أول مرة بإنترنت وتبقى بعدها محفوظة على جهازك،
                فالصفحات التي قرأتها تعمل بدون إنترنت. اضغطي على الصفحة لتكبيرها، واسحبيها لتقليب الصفحات.
            </Caption>

            {indexOpen ? (
                <div className="ms-idx" role="dialog" aria-modal="true" aria-label="فهرس السور">
                    <div className="ms-idx-panel">
                        <div className="ms-idx-head">
                            <input
                                className="ms-idx-q"
                                type="search"
                                inputMode="search"
                                placeholder="ابحثي عن سورة…"
                                value={q}
                                onChange={(e) => setQ(e.target.value)}
                                aria-label="بحث في السور"
                            />
                            <button type="button" className="ms-chip" onClick={() => setIndexOpen(false)}>
                                إغلاق
                            </button>
                        </div>
                        <div className="ms-idx-jump">
                            <input
                                className="ms-idx-page"
                                type="text"
                                inputMode="numeric"
                                placeholder="رقم الصفحة"
                                value={jump}
                                onChange={(e) => setJump(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') doJump();
                                }}
                                aria-label="انتقال إلى صفحة"
                            />
                            <button type="button" className="ms-chip" onClick={doJump}>
                                انتقال
                            </button>
                        </div>
                        <ul className="ms-idx-list">
                            {rows.map((s) => (
                                <li key={s.n}>
                                    <button
                                        type="button"
                                        className={'ms-idx-row' + (s.n === surah.n ? ' is-here' : '')}
                                        onClick={() => goTo(s.page)}
                                    >
                                        <span className="ms-idx-n">{ar(s.n)}</span>
                                        <span className="ms-idx-name">سورة {s.name}</span>
                                        <span className="ms-idx-p">{ar(s.page)}</span>
                                    </button>
                                </li>
                            ))}
                            {rows.length === 0 ? <li className="ms-idx-empty">لا سورة بهذا الاسم</li> : null}
                        </ul>
                    </div>
                </div>
            ) : null}
        </section>
    );
}
