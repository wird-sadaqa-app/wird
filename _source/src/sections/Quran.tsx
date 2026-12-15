import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Caption, Group, useLocalState } from '@instinct/files';
import { PAGES, SURAHS } from '../data/quran';
import { HIZB, JUZ, JUZ_START_AYAHS, JUZ_WORD, RUB } from '../data/pageMeta';
import { ar, dayKey, shiftDay } from '../lib/format';
import hero from '../photos/hero.jpg';
import { RECITERS, ayahUrl, buildSteps, stepSurah, type Step } from '../lib/audio';
import { continuousReciterId, loadSurahAudio, verseAt, type SurahAudio, type VerseTiming } from '../lib/continuous';

type Pos = [number, number];
type Marks = { red: Pos | null; yellow: Pos | null };
const NO_MARKS: Marks = { red: null, yellow: null };
const pageOf = (s: number, a: number): number => {
    for (let i = 0; i < PAGES.length; i += 1) for (const y of PAGES[i]) if (y[0] === s && y[1] === a) return i + 1;
    return 1;
};

const TOTAL_PAGES = 604;
const JUZ_START_PAGES = JUZ_START_AYAHS.map(([s, a]) => pageOf(s, a));
const compareAyahs = ([s, a]: Pos, [nextS, nextA]: Pos) => s - nextS || a - nextA;
// رقم النسخة اللي شغالة فعلاً على الجهاز، من ميتا في index.html. عشان تتأكد من اللي شغال.
const APP_VERSION =
    (typeof document !== 'undefined' && document.querySelector('meta[name="app-version"]')?.getAttribute('content')) || '';
// إعدادات ملاءمة النص في الصفحة. الأرقام دي هي اللي بتحدد حجم الخط النهائي.
const FIT = { min: 13.5, max: 19.5, lhMin: 1.88, lhMax: 6.2 };
// إطار الصفحة: التخين هو الافتراضي. الرفيع متاح بكود فقط لو رجعت ليه، ومفيش زرار للمستخدم.
const THIN_FRAME = false;
const AMOUNTS = [1, 2, 4, 8, 20];
const BISMILLAH = PAGES[0][0][2];

const AYAH = (() => {
    for (const page of PAGES) {
        for (const ayah of page) {
            if (ayah[0] === 42 && ayah[1] === 20) return ayah[2];
        }
    }
    return '';
})();

type Wird = { pos: number; amount: number; last: string | null; streak: number; khatmat: number };

const INIT: Wird = { pos: 1, amount: 1, last: null, streak: 0, khatmat: 0 };

function SurahHead({ s }: { s: number }) {
    return (
        <>
            <div className="wr-surah">
                <span className="wr-surah-name">سورة {SURAHS[s - 1]}</span>
            </div>
            {s !== 1 && s !== 9 && <div className="wr-basmala">{BISMILLAH}</div>}
        </>
    );
}

function Mushaf({
    from,
    to,
    marks,
    playing,
    juzStart,
    onPick,
    onTurn,
    viewRef,
    compact,
}: {
    from: number;
    to: number;
    marks: Marks;
    playing: Pos | null;
    juzStart: Pos | null;
    onPick: (s: number, a: number) => void;
    onTurn: (dir: number) => void;
    viewRef: React.MutableRefObject<HTMLDivElement | null>;
    compact: boolean;
}) {
    const pages = [];
    for (let p = from; p <= to; p += 1) pages.push(p);
    const is = (m: Pos | null, s: number, a: number) => !!m && m[0] === s && m[1] === a;
    const touch = useRef<{ x: number; y: number; t: number } | null>(null);
    const swipedAt = useRef(0);

    // الصفحة تظهر كاملة زي صفحة المصحف: النص في وسط الصفحة، وحجم الخط أكبر ما يمكن
    // بحيث الصفحة تفضل كاملة من غير تمرير، والصفحة الخفيفة تتوزّع سطورها على ارتفاع
    // الصفحة بدل ما تتكدّس فوق.
    useEffect(() => {
        const root = viewRef.current;
        if (!root) return;
        const cfg = FIT;
        const fit = () => {
            root.querySelectorAll<HTMLElement>('.wr-page').forEach((pg) => {
                const box = pg.querySelector<HTMLElement>('.wr-mushaf-text');
                const flow = pg.querySelector<HTMLElement>('.wr-flow');
                if (!box || !flow) return;
                pg.classList.remove('is-tall');
                flow.style.lineHeight = cfg.lhMin.toFixed(2);
                flow.style.fontSize = `${cfg.min}px`;
                const avail = box.clientHeight;
                if (!avail) return;
                const h = () => flow.getBoundingClientRect().height;
                let best = cfg.min;
                if (h() <= avail) {
                    let lo = cfg.min;
                    let hi = Math.max(cfg.max, cfg.min);
                    for (let i = 0; i < 14; i += 1) {
                        const mid = (lo + hi) / 2;
                        flow.style.fontSize = `${mid}px`;
                        if (h() <= avail) {
                            best = mid;
                            lo = mid;
                        } else hi = mid;
                    }
                }
                // بنقرّب لتحت عشان الصفحة تفضل كاملة من غير تمرير.
                best = Math.floor(best * 10) / 10;
                flow.style.fontSize = `${best.toFixed(1)}px`;
                let guard = 0;
                while (h() > avail && best > cfg.min - 2 && guard < 20) {
                    best = Math.round((best - 0.1) * 10) / 10;
                    flow.style.fontSize = `${best.toFixed(1)}px`;
                    guard += 1;
                }
                // الصفحة الخفيفة: نوسّع تباعد السطور بالتدريج لحد ما الصفحة تتملى،
                // لأن شريط السورة والبسملة ارتفاعهم ثابت ومش بيكبروا مع التباعد.
                let lhNow = cfg.lhMin;
                let steps = 0;
                while (h() < avail * 0.985 && lhNow < cfg.lhMax && steps < 300) {
                    lhNow = Math.round((lhNow + 0.05) * 100) / 100;
                    flow.style.lineHeight = lhNow.toFixed(2);
                    steps += 1;
                }
                while (h() > avail && lhNow > cfg.lhMin && steps < 600) {
                    lhNow = Math.round((lhNow - 0.05) * 100) / 100;
                    flow.style.lineHeight = lhNow.toFixed(2);
                    steps += 1;
                }
                if (h() > avail + 2) pg.classList.add('is-tall');
            });
        };
        fit();
        const raf = window.requestAnimationFrame(fit);
        const later = window.setTimeout(fit, 250);
        const later2 = window.setTimeout(fit, 900);
        window.addEventListener('resize', fit);
        if (document.fonts) document.fonts.ready.then(fit).catch(() => undefined);
        return () => {
            window.cancelAnimationFrame(raf);
            window.clearTimeout(later);
            window.clearTimeout(later2);
            window.removeEventListener('resize', fit);
        };
    }, [from, to, viewRef, compact]);

    // A mushaf is turned from its left edge to the right, so a rightward swipe goes on to
    // the next page and a leftward one goes back. A drag that is mostly vertical is left
    // alone so the text still scrolls, and the tap that ends a swipe does not pick an ayah.
    const onTouchStart = (e: React.TouchEvent) => {
        const t = e.touches[0];
        touch.current = { x: t.clientX, y: t.clientY, t: Date.now() };
    };
    const onTouchEnd = (e: React.TouchEvent) => {
        const start = touch.current;
        touch.current = null;
        if (!start) return;
        const t = e.changedTouches[0];
        const dx = t.clientX - start.x;
        const dy = t.clientY - start.y;
        if (Date.now() - start.t > 900) return;
        if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        swipedAt.current = Date.now();
        onTurn(dx > 0 ? 1 : -1);
    };

    return (
        <div
            className="wr-mushaf"
            ref={viewRef}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            onClickCapture={(e) => {
                if (Date.now() - swipedAt.current < 500) {
                    e.preventDefault();
                    e.stopPropagation();
                }
            }}
        >
            {pages.map((p) => (
                <div className={'wr-page' + (THIN_FRAME ? ' is-thin-frame' : '')} key={p}>
                    <div className="wr-mp-head">
                        <span className="wr-mp-juz">الجزء {JUZ_WORD[JUZ[p - 1]]}{JUZ_START_PAGES[JUZ[p - 1]] === p ? ` / ${JUZ_WORD[JUZ[p - 1] + 1]}` : ''}</span>
                        <span className="wr-mp-sname">{SURAHS[PAGES[p - 1][0][0] - 1]}</span>
                    </div>
                    <div className="wr-mushaf-text">
                        <div className="wr-flow">
                        {PAGES[p - 1].map(([s, a, t]) => {
                            const cls =
                                'wr-ayah is-tap' +
                                (is(marks.red, s, a) ? ' mk-red' : '') +
                                (is(marks.yellow, s, a) ? ' mk-yellow' : '') +
                                (is(playing, s, a) ? ' is-playing' : '') +
                                (is(juzStart, s, a) ? ' is-juz-start' : '');
                            return (
                                <React.Fragment key={`${s}-${a}`}>
                                    {a === 1 && <SurahHead s={s} />}
                                    <span
                                        className={cls}
                                        id={`ay-${s}-${a}`}
                                        role="button"
                                        tabIndex={0}
                                        onClick={() => onPick(s, a)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                onPick(s, a);
                                            }
                                        }}
                                    >
                                        {t}
                                    </span>
                                    <span className={'wr-ayah-num' + (a >= 100 ? ' is-wide' : '')}>
                                        <i>{ar(a)}</i>
                                    </span>{' '}
                                </React.Fragment>
                            );
                        })}
                        </div>
                    </div>
                    <div className="wr-mp-foot">
                        <span className="wr-mp-plq">الحزب {ar(HIZB[p - 1])} · {ar(RUB[p - 1])}/٤</span>
                        <span className="wr-mp-plq wr-mp-pno">{ar(p)}</span>
                    </div>
                </div>
            ))}
        </div>
    );
}

export function Quran() {
    const [wird, setWird, saved] = useLocalState('wird.v2', INIT);

    const wirdFrom = Math.min(Math.max(wird.pos, 1), TOTAL_PAGES);
    const pageSize = Math.max(1, wird.amount);
    const wirdTo = Math.min(wirdFrom + pageSize - 1, TOTAL_PAGES);
    // التصفّح من الفهرس مايلمسش موضع الورد: browse حالة منفصلة، وwird.pos يفضل زي ما هو.
    const [browse, setBrowse] = useState<number | null>(null);
    const [indexOpen, setIndexOpen] = useState(false);
    const [juzIndexOpen, setJuzIndexOpen] = useState(false);
    const [jumpedJuz, setJumpedJuz] = useState<number | null>(null);
    const juzStart = jumpedJuz !== null && JUZ_START_PAGES[jumpedJuz] === browse ? JUZ_START_AYAHS[jumpedJuz] : null;
    // شريط الاستماع يكون رفيع وقت القراءة بس، ويتوسّع أول ما تشتغل التلاوة أو تختار آية.
    const [playerOpen, setPlayerOpen] = useState(false);
    const sectionRef = useRef<HTMLDivElement | null>(null);
    const playerRef = useRef<HTMLDivElement | null>(null);
    const from = browse === null ? wirdFrom : Math.min(Math.max(browse, 1), TOTAL_PAGES);
    const to = Math.min(from + pageSize - 1, TOTAL_PAGES);
    const doneToday = wird.last === dayKey();

    const range = useMemo(() => {
        const seen: number[] = [];
        for (let p = from; p <= to; p += 1) {
            for (const ayah of PAGES[p - 1]) {
                if (!seen.includes(ayah[0])) seen.push(ayah[0]);
            }
        }
        return seen;
    }, [from, to]);

    const [marks, setMarks] = useLocalState('marks.v1', NO_MARKS);
    const [rec, setRec] = useLocalState('reciter.v1', { id: RECITERS[0].id });
    const reciter = RECITERS.some((r) => r.id === rec.id) ? rec.id : RECITERS[0].id;
    const [picked, setPicked] = useState<Pos | null>(null);
    const [cur, setCur] = useState<Step | null>(null);
    const [status, setStatus] = useState<'idle' | 'loading' | 'playing' | 'paused' | 'error'>('idle');
    // المسار اللي شغال فعلاً: ملف متصل للسورة ولا ملف لكل آية. بيظهر في شريط التشغيل
    // عشان أي حد يعرف من غير أدوات مطوّرين.
    const [path, setPath] = useState<'cont' | 'mix' | 'ayah' | null>(null);
    const [err, setErr] = useState('');
    // وقت القراءة بس: الشريط رفيع، وأول ما التلاوة تشتغل أو تختار آية يرجع كامل.
    const compactPlayer = !playerOpen && status === 'idle' && !picked;

    // الصفحة بتاخد ارتفاع الشريط الحقيقي، مش رقم ثابت: الشريط الرفيع، الكامل، أو الكامل
    // ومعاه صف الآية المختارة. من غير كده الشريط يغطي آخر سطر في الصفحة.
    useEffect(() => {
        const el = playerRef.current;
        const sec = sectionRef.current;
        if (!el || !sec) return;
        const apply = () => {
            const h = Math.round(el.getBoundingClientRect().height);
            if (!h) return;
            sec.style.setProperty('--wr-player-space', `${h + 8}px`);
            window.dispatchEvent(new Event('resize'));
        };
        apply();
        const ro = new ResizeObserver(apply);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const viewRef = useRef<HTMLDivElement | null>(null);
    const stepsRef = useRef<Step[]>([]);
    const idxRef = useRef(0);
    const reciterRef = useRef(reciter);
    reciterRef.current = reciter;
    // التلاوة بتكمّل لوحدها من صفحة للي بعدها، فمحتاجين قيم اللحظة دي جوه المشغّل.
    const wirdRef = useRef(wird);
    wirdRef.current = wird;
    const browseRef = useRef(browse);
    browseRef.current = browse;
    const rangeRef = useRef<[number, number]>([wirdFrom, wirdTo]);
    rangeRef.current = [wirdFrom, wirdTo];
    const nextRef = useRef<() => void>(() => undefined);
    // التلاوة المتصلة: السورة اللي شغالة في المشغّل وتوقيتات آياتها.
    const contRef = useRef<{ surah: number; verses: VerseTiming[] } | null>(null);
    const contTokenRef = useRef(0);
    const lastVerseRef = useRef('');
    const contStartRef = useRef<(i: number) => void>(() => undefined);
    const playAyahRef = useRef<(i: number) => void>(() => undefined);
    // تشغيل بدون فواصل للقرّاء اللي مالهمش ملف سورة متصل: ملفات الآيات تتجدول
    // على ساعة صوت واحدة، فتبقى التلاوة مكمّلة من غير وقفة بين آية وآية.
    type GSeg = { idx: number; start: number; dur: number; src: AudioBufferSourceNode };
    const gRef = useRef<{ ctx: AudioContext; gain: GainNode; buf: Map<string, Promise<AudioBuffer>>; plan: GSeg[]; timer: number | null; end: number; planned: number } | null>(null);
    const gGeneration = useRef(0);
    const gChainRef = useRef<() => void>(() => undefined);
    const gTickRef = useRef<() => void>(() => undefined);
    // لو ملف السورة المتصل فشل مرة، منحاولش تاني في نفس الجلسة ونكمّل بملف الآية.
    const contFailRef = useRef(false);

    const rangeAyahs = useMemo(() => {
        const out: Pos[] = [];
        for (let p = from; p <= to; p += 1) for (const y of PAGES[p - 1]) out.push([y[0], y[1]]);
        return out;
    }, [from, to]);

    const offlineMsg = 'الصوت يحتاج إنترنت. القراءة والتسبيح والأذكار شغالين بدون نت.';

    const getAudio = useCallback(() => {
        if (!audioRef.current) {
            const au = new Audio();
            au.preload = 'auto';
            au.onplaying = () => setStatus('playing');
            au.onpause = () => setStatus((x) => (x === 'playing' ? 'paused' : x));
            au.onended = () => nextRef.current();
            au.onerror = () => {
                // ملف السورة المتصل لو فشل، نكمّل بملف الآية بدل ما نقف.
                if (contRef.current) {
                    const i = idxRef.current;
                    contRef.current = null;
                    contFailRef.current = true;
                    setPath('ayah');
                    playAyahRef.current(i);
                    return;
                }
                setStatus('error');
                setErr(navigator.onLine ? 'تعذّر تشغيل الصوت الآن. اختيار قارئ آخر أو محاولة تانية.' : offlineMsg);
            };
            audioRef.current = au;
        }
        return audioRef.current;
    }, []);

    const stop = useCallback(() => {
        const au = audioRef.current;
        if (au) {
            au.onended = null;
            au.ontimeupdate = null;
            au.pause();
            au.removeAttribute('src');
            au.dataset.cont = '';
            au.load();
        }
        contRef.current = null;
        contTokenRef.current += 1;
        lastVerseRef.current = '';
        gStop();
        setPath(null);
        setCur(null);
        setStatus('idle');
        setErr('');
    }, []);

    // الصفحة تتبع التلاوة: أول ما الآية اللي بتتلا تبقى في صفحة تانية، نقلب الصفحة
    // بنفسها ونفضل في نفس مكان القراءة، والتلاوة ما بتقفش عند آخر آية في الصفحة.
    const followPage = useCallback((s: number, a: number) => {
        const pageNow = pageOf(s, a);
        const [fromNow, toNow] = rangeRef.current;
        if (pageNow < fromNow || pageNow > toNow) {
            if (browseRef.current !== null) setBrowse(pageNow);
            else setWird({ ...wirdRef.current, pos: pageNow });
        }
    }, []);

    // مسار الاحتياط: ملف لكل آية من everyayah، للقرّاء اللي مالهمش ملف متصل
    // أو لو التوقيتات ما وصلتش.
    const playAyah = useCallback(
        (i: number) => {
            const st = stepsRef.current[i];
            if (!st) {
                stop();
                return;
            }
            idxRef.current = i;
            setCur(st);
            setErr('');
            if (!st.bism) followPage(st.s, st.a);
            if (!navigator.onLine) {
                setStatus('error');
                setErr(offlineMsg);
                return;
            }
            setStatus('loading');
            setPath('ayah');
            const au = getAudio();
            contRef.current = null;
            au.ontimeupdate = null;
            au.onended = () => nextRef.current();
            au.dataset.cont = '';
            au.src = ayahUrl(reciterRef.current, st.s, st.a);
            au.play().catch(() => undefined);
            const nx = stepsRef.current[i + 1];
            if (nx) {
                const pre = new Audio();
                pre.preload = 'auto';
                pre.src = ayahUrl(reciterRef.current, nx.s, nx.a);
            }
        },
        [followPage, getAudio, stop],
    );

    const gReady = useCallback(() => {
        if (gRef.current) return gRef.current;
        const C = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (!C) return null;
        const ctx: AudioContext = new C();
        const gain = ctx.createGain();
        gain.connect(ctx.destination);
        gRef.current = { ctx, gain, buf: new Map(), plan: [], timer: null, end: 0, planned: -1 };
        return gRef.current;
    }, []);

    const gBuf = useCallback((g: NonNullable<ReturnType<typeof gReady>>, url: string) => {
        const hit = g.buf.get(url);
        if (hit) return hit;
        const p = fetch(url, { mode: 'cors' })
            .then((r) => {
                if (!r.ok) throw new Error('audio');
                return r.arrayBuffer();
            })
            .then((b) => g.ctx.decodeAudioData(b));
        g.buf.set(url, p);
        p.catch(() => g.buf.delete(url));
        if (g.buf.size > 8) {
            const first = g.buf.keys().next().value;
            if (first && first !== url) g.buf.delete(first);
        }
        return p;
    }, []);

    const gStop = useCallback(() => {
        gGeneration.current += 1;
        const g = gRef.current;
        if (!g) return;
        for (const seg of g.plan) {
            try {
                seg.src.stop();
            } catch {
                /* خلص من نفسه */
            }
        }
        g.plan = [];
        g.end = 0;
        g.planned = -1;
        if (g.timer !== null) {
            window.clearInterval(g.timer);
            g.timer = null;
        }
    }, []);

    const gChain = useCallback(() => {
        const g = gRef.current;
        if (!g || g.plan.length >= 3) return;
        const last = g.plan[g.plan.length - 1];
        const i = last ? last.idx + 1 : idxRef.current;
        const st = stepsRef.current[i];
        if (!st || i <= g.planned) return;
        g.planned = i;
        const generation = gGeneration.current;
        const at = last ? last.start + last.dur : g.ctx.currentTime + 0.06;
        gBuf(g, ayahUrl(reciterRef.current, st.s, st.a))
            .then((buf) => {
                const gg = gRef.current;
                if (!gg || generation !== gGeneration.current || gg.plan.length >= 4) return;
                const src = gg.ctx.createBufferSource();
                src.buffer = buf;
                src.connect(gg.gain);
                src.start(at);
                gg.plan.push({ idx: i, start: at, dur: buf.duration, src });
                gg.end = at + buf.duration;
                gChainRef.current();
            })
            .catch(() => {
                if (generation !== gGeneration.current) return;
                if (gRef.current) gRef.current.end = 0;
                setStatus('error');
                setErr('تعذّر تشغيل الصوت الآن. اختيار قارئ آخر أو محاولة تانية.');
            });
    }, [gBuf]);
    gChainRef.current = gChain;

    const gTick = useCallback(() => {
        const g = gRef.current;
        if (!g) return;
        const now = g.ctx.currentTime;
        while (g.plan.length && g.plan[0].start + g.plan[0].dur <= now) g.plan.shift();
        const cur = g.plan[0];
        if (!cur) {
            // خلصت آخر آية في القائمة: وقفة ساكتة عند نهاية الجزء.
            if (g.end > 0 && now >= g.end - 0.02) stop();
            return;
        }
        if (cur.idx !== idxRef.current) {
            idxRef.current = cur.idx;
            const st = stepsRef.current[cur.idx];
            if (st) {
                setCur(st);
                if (!st.bism) followPage(st.s, st.a);
            }
        }
        if (g.plan.length < 3) gChainRef.current();
    }, [followPage, stop]);
    gTickRef.current = gTick;

    const gPlay = useCallback(
        async (i: number) => {
            const st = stepsRef.current[i];
            if (!st) {
                stop();
                return;
            }
            const g = gReady();
            if (!g) {
                playAyahRef.current(i);
                return;
            }
            idxRef.current = i;
            setCur(st);
            setErr('');
            setPath('mix');
            if (!st.bism) followPage(st.s, st.a);
            if (!navigator.onLine) {
                setStatus('error');
                setErr(offlineMsg);
                return;
            }
            setStatus('loading');
            gStop();
            const generation = gGeneration.current;
            try {
                if (g.ctx.state === 'suspended') await g.ctx.resume();
                const buf = await gBuf(g, ayahUrl(reciterRef.current, st.s, st.a));
                if (idxRef.current !== i || generation !== gGeneration.current) return;
                const at = g.ctx.currentTime + 0.06;
                const src = g.ctx.createBufferSource();
                src.buffer = buf;
                src.connect(g.gain);
                src.start(at);
                g.plan.push({ idx: i, start: at, dur: buf.duration, src });
                g.end = at + buf.duration;
                g.planned = i;
                setStatus('playing');
                if (g.timer === null) g.timer = window.setInterval(() => gTickRef.current(), 150);
                gChainRef.current();
            } catch {
                if (generation !== gGeneration.current) return;
                setStatus('error');
                setErr('تعذّر تشغيل الصوت الآن. اختيار قارئ آخر أو محاولة تانية.');
            }
        },
        [followPage, gBuf, gStop, gReady, stop],
    );

    playAyahRef.current = playAyah;

    // الآية اللي بتتلا في اللحظة دي من توقيتات الملف المتصل: هي اللي بتحرّك
    // الصفحة والوقفة الساكتة في آخر الجزء.
    const contTime = useCallback(() => {
        const au = audioRef.current;
        const c = contRef.current;
        if (!au || !c) return;
        const ms = au.currentTime * 1000;
        const last = stepsRef.current[stepsRef.current.length - 1];
        // وقفة ساكتة عند آخر الجزء: آخر آية في القائمة خلصت، من غير أي رسالة.
        if (last && !last.bism && last.s === c.surah) {
            const end = c.verses.find((v) => v.a === last.a);
            if (end && ms >= end.to - 80) {
                stop();
                return;
            }
        }
        const v = verseAt(c.verses, ms);
        if (!v) return;
        const key = `${v.s}:${v.a}`;
        if (key === lastVerseRef.current) return;
        lastVerseRef.current = key;
        const at = stepsRef.current.findIndex((x) => !x.bism && x.s === v.s && x.a === v.a);
        if (at >= 0) idxRef.current = at;
        setCur({ s: v.s, a: v.a, bism: false });
        followPage(v.s, v.a);
    }, [followPage, stop]);

    const contNext = useCallback(
        (from: number) => {
            const c = contRef.current;
            if (!c) {
                stop();
                return;
            }
            // خلصت السورة والقائمة لسه فيها السورة اللي بعدها. البسملة بتخص
            // السورة اللي بعدها، مش الفاتحة، فبنقارن بالسورة اللي الخطوة بتخصها.
            const nextIdx = stepsRef.current.findIndex((x, k) => k > idxRef.current && stepSurah(stepsRef.current, k) !== c.surah);
            if (nextIdx < 0) {
                stop();
                return;
            }
            contStartRef.current(nextIdx);
        },
        [stop],
    );

    const contStart = useCallback(
        async (i: number) => {
            const st = stepsRef.current[i];
            if (!st) {
                stop();
                return;
            }
            const rid = continuousReciterId(reciterRef.current);
            if (!rid) {
                playAyah(i);
                return;
            }
            // البسملة: ملفها المستقل ١:١ زي مسار الآية الواحدة، وبعدها نكمّل
            // السورة نفسها متصلة من أول آية. من غير كده كنا بنحمّل سورة ١ (الفاتحة).
            if (st.bism) {
                playAyah(i);
                setPath('cont');
                return;
            }
            const token = (contTokenRef.current += 1);
            setStatus('loading');
            let data: SurahAudio;
            try {
                data = await loadSurahAudio(rid, st.s);
            } catch {
                if (token === contTokenRef.current) playAyah(i);
                return;
            }
            if (token !== contTokenRef.current) return;
            if (!navigator.onLine) {
                setStatus('error');
                setErr(offlineMsg);
                return;
            }
            const verse = st.bism ? data.verses[0] : data.verses.find((v) => v.a === st.a);
            if (!verse) {
                playAyah(i);
                return;
            }
            contRef.current = { surah: st.s, verses: data.verses };
            lastVerseRef.current = '';
            setPath('cont');
            idxRef.current = i;
            setCur(st);
            setErr('');
            if (!st.bism) followPage(st.s, st.a);
            const au = getAudio();
            au.onended = () => contNext(i);
            au.ontimeupdate = contTime;
            au.dataset.cont = data.url;
            if (au.src !== data.url) au.src = data.url;
            const at = (st.bism ? 0 : verse.from) / 1000;
            const go = () => {
                if (token !== contTokenRef.current) return;
                try {
                    au.currentTime = at;
                } catch {
                    /* الملف لسه ما جهزش */
                }
                au.play().catch(() => undefined);
            };
            if (au.readyState >= 1) go();
            else au.addEventListener('loadedmetadata', go, { once: true });
        },
        [contNext, contTime, followPage, getAudio, playAyah, stop],
    );
    contStartRef.current = (i: number) => {
        void contStart(i);
    };

    const playStep = useCallback(
        (i: number) => {
            const st = stepsRef.current[i];
            if (!st) {
                // آخر آية في الجزء: وقفة ساكتة. الصفحة تفضل مكانها، والشريط يرجع لحالته.
                stop();
                return;
            }
            if (!navigator.onLine) {
                idxRef.current = i;
                setCur(st);
                setStatus('error');
                setErr(offlineMsg);
                return;
            }
            if (!contFailRef.current && continuousReciterId(reciterRef.current)) {
                contStartRef.current(i);
                return;
            }
            void gPlay(i);
        },
        [playAyah, stop],
    );
    nextRef.current = () => playStep(idxRef.current + 1);

    useEffect(
        () => () => {
            const au = audioRef.current;
            if (au) {
                au.onended = null;
                au.onerror = null;
                au.ontimeupdate = null;
                au.pause();
            }
        },
        [],
    );

    // الصفحة كاملة على الشاشة، فمش محتاجين نزوّم عليها كل ما الآية تتغيّر: بنحرّك
    // الشاشة بس لو الآية اللي بتتلا خرجت من اللي بيتشاف (صفحة طويلة أو تصغير الشاشة).
    useEffect(() => {
        if (cur && !cur.bism) {
            const el = document.getElementById(`ay-${cur.s}-${cur.a}`);
            const box = el?.closest('.wr-mushaf-text') as HTMLElement | null;
            if (el && box && box.scrollHeight > box.clientHeight + 4) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
    }, [cur]);

    // قائمة التشغيل بتمتد من الآية اللي تبدأ منها لآخر آية في الجزء الحالي: التلاوة
    // تكمّل من صفحة للي بعدها لوحدها، وتقف عند حد الجزء مش عند حد الصفحة.
    function playFrom(pos: Pos | null) {
        const start: Pos = pos ?? juzStart ?? [PAGES[from - 1][0][0], PAGES[from - 1][0][1]];
        const startPage = pageOf(start[0], start[1]);
        // حد الجزء بالآية، لأنه ممكن يبدأ أو ينتهي في منتصف صفحة.
        const nextJuz = JUZ_START_AYAHS.findIndex((first) => compareAyahs(first, start) > 0);
        const endPage = nextJuz < 0 ? TOTAL_PAGES : JUZ_START_PAGES[nextJuz];
        const endAyah = nextJuz < 0 ? null : JUZ_START_AYAHS[nextJuz];
        const list: Pos[] = [];
        for (let p = startPage; p <= endPage; p += 1) {
            for (const [s, a] of PAGES[p - 1]) {
                const ayah: Pos = [s, a];
                if (compareAyahs(ayah, start) >= 0 && (!endAyah || compareAyahs(ayah, endAyah) < 0)) list.push(ayah);
            }
        }
        stepsRef.current = buildSteps(list.length ? list : [start]);
        playStep(0);
    }

    function togglePlay() {
        const au = audioRef.current;
        const g = gRef.current;
        if (status === 'playing') {
            if (g && g.timer !== null) {
                g.ctx.suspend().catch(() => undefined);
                setStatus('paused');
                return;
            }
            if (au) au.pause();
            return;
        }
        if (status === 'paused') {
            if (g && g.timer !== null) {
                g.ctx.resume().catch(() => undefined);
                setStatus('playing');
                return;
            }
            if (au) au.play().catch(() => undefined);
            return;
        }
        playFrom(picked);
    }

    function changeReciter(id: string) {
        reciterRef.current = id;
        contFailRef.current = false;
        setRec({ id });
        if (cur) playStep(idxRef.current);
    }

    function setMark(color: 'red' | 'yellow') {
        if (!picked) return;
        setMarks({ ...marks, [color]: picked });
    }
    function clearMark(color: 'red' | 'yellow') {
        setMarks({ ...marks, [color]: null });
    }
    function goToMark(m: Pos) {
        setJumpedJuz(null);
        if (!saved.ready) return;
        setBrowse(null);
        setWird({ ...wird, pos: pageOf(m[0], m[1]) });
        window.setTimeout(() => {
            const el = document.getElementById(`ay-${m[0]}-${m[1]}`);
            if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }, 150);
    }
    const markLabel = (m: Pos) => `سورة ${SURAHS[m[0] - 1]} · آية ${ar(m[1])} · صفحة ${ar(pageOf(m[0], m[1]))}`;
    const isMarkedAt = (c: 'red' | 'yellow') => !!picked && !!marks[c] && marks[c]![0] === picked[0] && marks[c]![1] === picked[1];
    const playing: Pos | null = cur && !cur.bism ? [cur.s, cur.a] : null;
    const statusText =
        status === 'error'
            ? err
            : cur
              ? `${status === 'loading' ? 'جارٍ التحميل… ' : ''}${cur.bism ? 'البسملة' : `سورة ${SURAHS[cur.s - 1]} · آية ${ar(cur.a)}`}${path ? ` · ${path === 'cont' ? 'متصلة' : path === 'mix' ? 'متصلة·تجميع' : 'آية بآية'}` : ''}`
              : 'الضغط على أي آية يحدّدها، وزر التشغيل يبدأ سماع الورد.';

    const rangeLabel =
        range.length === 0
            ? ''
            : range.length === 1
              ? `سورة ${SURAHS[range[0] - 1]}`
              : `من سورة ${SURAHS[range[0] - 1]} إلى سورة ${SURAHS[range[range.length - 1] - 1]}`;

    function setAmount(amount: number) {
        if (!saved.ready) return;
        setWird({ ...wird, amount });
    }

    function step(delta: number) {
        setJumpedJuz(null);
        if (!saved.ready) return;
        let pos = from + delta;
        if (pos < 1) pos = TOTAL_PAGES;
        if (pos > TOTAL_PAGES) pos = 1;
        if (browse !== null) setBrowse(pos);
        else setWird({ ...wird, pos });
    }

    // A swipe turns the whole wird over, so reading carries straight on from the last
    // page on screen into the next surah and the next juz without stopping anywhere, and
    // it comes round to the first page after the last one.
    function turn(dir: number) {
        setJumpedJuz(null);
        if (!saved.ready) return;
        let pos = from + dir * pageSize;
        while (pos > TOTAL_PAGES) pos -= TOTAL_PAGES;
        while (pos < 1) pos += TOTAL_PAGES;
        if (browse !== null) setBrowse(pos);
        else setWird({ ...wird, pos });
        window.setTimeout(() => viewRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 80);
    }

    function openSurah(surah: number) {
        setJumpedJuz(null);
        setBrowse(pageOf(surah, 1));
        setIndexOpen(false);
        window.setTimeout(() => viewRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 120);
    }

    function openJuz(index: number) {
        stop();
        setPicked(null);
        setJumpedJuz(index);
        setBrowse(JUZ_START_PAGES[index]);
        setJuzIndexOpen(false);
        window.setTimeout(() => viewRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 120);
    }

    function backToWird() {
        setJumpedJuz(null);
        setBrowse(null);
        window.setTimeout(() => viewRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 120);
    }

    function complete() {
        if (!saved.ready) return;
        const today = dayKey();
        const yesterday = shiftDay(-1);
        const next = wirdFrom + wird.amount;
        const wrapped = next > TOTAL_PAGES;
        const pos = wrapped ? next - TOTAL_PAGES : next;
        const streak = wird.last === today ? wird.streak : wird.last === yesterday ? wird.streak + 1 : 1;
        setWird({ ...wird, pos, last: today, streak, khatmat: wird.khatmat + (wrapped ? 1 : 0) });
    }

    return (
        <div className={'wr-section wr-has-player' + (compactPlayer ? ' is-compact' : '')} ref={sectionRef}>
            <div className="wr-hero">
                <img className="wr-hero-img" src={hero} alt="حقل قمح عند الغروب" />
                <div className="wr-hero-scrim" aria-hidden="true" />
                <div className="wr-hero-body">
                    <div className="wr-hero-ref">
                        سورة الشورى · الآية {ar(20)}
                        <span className="wr-ver">{`نسخة ${APP_VERSION.replace(/^wird-v/, '')}`}</span>
                    </div>
                    <p className="wr-hero-ayah">{AYAH}</p>
                </div>
            </div>
            <div className="wr-hero-note">رسم توضيحي</div>

            <Group label="ورد القرآن" heading="الورد من المصحف">
                <div className={`wr-wird${doneToday ? ' is-done' : ''}`}>
                    <div className="wr-wird-top">
                        <div>
                            <div className="wr-wird-kicker">{doneToday ? 'تم ورد اليوم' : 'ورد اليوم'}</div>
                            <div className="wr-wird-title">
                                {wirdTo === wirdFrom ? `صفحة ${ar(wirdFrom)}` : `الصفحات ${ar(wirdFrom)} إلى ${ar(wirdTo)}`}
                            </div>
                            <div className="wr-wird-sub">{rangeLabel}</div>
                        </div>
                        {doneToday && (
                            <div className="wr-check" aria-hidden="true">
                                ✓
                            </div>
                        )}
                    </div>

                    <div className="wr-field">
                        <span className="wr-field-label">مقدار الورد اليومي</span>
                        <div className="wr-seg" role="group" aria-label="مقدار الورد اليومي">
                            {AMOUNTS.map((a) => (
                                <button
                                    key={a}
                                    type="button"
                                    className={`wr-seg-btn${wird.amount === a ? ' is-on' : ''}`}
                                    aria-pressed={wird.amount === a}
                                    disabled={!saved.ready}
                                    onClick={() => setAmount(a)}
                                >
                                    {a === 1 ? 'صفحة' : `${ar(a)} صفحات`}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="wr-actions">
                        <button
                            type="button"
                            className="wr-btn wr-btn-primary"
                            disabled={!saved.ready || browse !== null}
                            onClick={complete}
                        >
                            {doneToday ? 'إضافة ورد آخر' : 'إنهاء ورد اليوم'}
                        </button>
                        <div className="wr-steps">
                            <button type="button" className="wr-btn wr-btn-ghost" disabled={!saved.ready} onClick={() => step(-1)}>
                                صفحة سابقة
                            </button>
                            <button type="button" className="wr-btn wr-btn-ghost" disabled={!saved.ready} onClick={() => step(1)}>
                                صفحة تالية
                            </button>
                        </div>
                    </div>

                    <div className="wr-stats">
                        <div>
                            <span className="wr-stat-num">{ar(wird.streak)}</span>
                            <span className="wr-stat-label">أيام متتابعة</span>
                        </div>
                        <div>
                            <span className="wr-stat-num">{ar(wird.khatmat)}</span>
                            <span className="wr-stat-label">ختمات</span>
                        </div>
                        <div>
                            <span className="wr-stat-num wr-stat-small">
                                {ar(wirdFrom)} من {ar(TOTAL_PAGES)}
                            </span>
                            <span className="wr-stat-label">موضع القراءة</span>
                        </div>
                    </div>
                </div>
            </Group>

            <Group label="فهرس السور" heading="كل سور القرآن الكريم">
                <div className="wr-actions">
                    <button
                        type="button"
                        className="wr-btn wr-btn-ghost"
                        aria-expanded={indexOpen}
                        onClick={() => {
                            setJuzIndexOpen(false);
                            setIndexOpen((v) => !v);
                        }}
                    >
                        {indexOpen ? 'إغلاق الفهرس' : '📖 فهرس السور'}
                    </button>
                </div>
                <p className="wr-hint">أي سورة تُفتح من الفهرس من غير ما يتغيّر موضع الورد اليومي.</p>
                {indexOpen && (
                    <ul className="wr-surah-index" role="list">
                        {SURAHS.map((name, i) => {
                            const page = pageOf(i + 1, 1);
                            return (
                                <li key={`${i + 1}`}>
                                    <button
                                        type="button"
                                        className={`wr-surah-item${browse === page ? ' is-on' : ''}`}
                                        aria-current={browse === page ? 'true' : undefined}
                                        onClick={() => openSurah(i + 1)}
                                    >
                                        <span className="wr-surah-idx">{ar(i + 1)}</span>
                                        <span className="wr-surah-title">سورة {name}</span>
                                        <span className="wr-surah-page">صفحة {ar(page)}</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </Group>

            <Group label="الأجزاء الثلاثون" heading="فهرس الأجزاء">
                <div className="wr-actions">
                    <button
                        type="button"
                        className="wr-btn wr-btn-ghost"
                        aria-expanded={juzIndexOpen}
                        onClick={() => {
                            setIndexOpen(false);
                            setJuzIndexOpen((v) => !v);
                        }}
                    >
                        {juzIndexOpen ? 'إغلاق فهرس الأجزاء' : 'عرض فهرس الأجزاء'}
                    </button>
                </div>
                <p className="wr-hint">الضغط على أي جزء يفتح أول صفحة فيه، من غير ما يتغيّر مكان الورد اليومي.</p>
                {juzIndexOpen && (
                    <ul className="wr-surah-index" role="list" aria-label="فهرس الأجزاء">
                        {JUZ_START_PAGES.map((page, i) => (
                            <li key={page}>
                                <button
                                    type="button"
                                    className={`wr-surah-item${browse === page ? ' is-on' : ''}`}
                                    aria-current={browse === page ? 'true' : undefined}
                                    onClick={() => openJuz(i)}
                                >
                                    <span className="wr-surah-idx" aria-hidden="true">{ar(i + 1)}</span>
                                    <span className="wr-surah-title">الجزء {JUZ_WORD[i + 1]}</span>
                                    <span className="wr-surah-page">صفحة {ar(page)}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </Group>

            <Group label="علاماتي" heading="موضع القراءة">
                {!marks.red && !marks.yellow ? (
                    <p className="wr-hint">الضغط على أي آية في «صفحات الورد» يفتح اختيار علامة حمراء أو صفراء عند الآية.</p>
                ) : (
                    <div className="wr-marks">
                        {(['red', 'yellow'] as const).map((c) =>
                            marks[c] ? (
                                <div className="wr-mark-row" key={c}>
                                    <span className={`wr-dot wr-dot-${c}`} aria-hidden="true" />
                                    <span className="wr-mark-text">
                                        {c === 'red' ? 'العلامة الحمراء' : 'العلامة الصفراء'}: {markLabel(marks[c]!)}
                                    </span>
                                    <button type="button" className="wr-btn wr-btn-ghost wr-sm" onClick={() => goToMark(marks[c]!)}>
                                        الانتقال إليها
                                    </button>
                                    <button type="button" className="wr-btn wr-btn-ghost wr-sm" onClick={() => clearMark(c)}>
                                        إزالة
                                    </button>
                                </div>
                            ) : null,
                        )}
                    </div>
                )}
            </Group>

            <Group label="نص الورد" heading="صفحات الورد">
                {browse !== null && (
                    <div className="wr-browse-bar" role="status">
                        <span className="wr-browse-text">
                            تصفّح من الفهرس: {juzStart && jumpedJuz !== null ? `الجزء ${JUZ_WORD[jumpedJuz + 1]}` : rangeLabel}. الورد اليومي والموضع زي ما هما.
                        </span>
                        <button type="button" className="wr-btn wr-btn-ghost wr-sm" onClick={backToWird}>
                            رجوع لوردي
                        </button>
                    </div>
                )}
                <Mushaf
                    from={from}
                    to={to}
                    marks={marks}
                    playing={playing}
                    juzStart={juzStart}
                    onPick={(a, b) => setPicked([a, b])}
                    onTurn={turn}
                    viewRef={viewRef}
                    compact={compactPlayer}
                />
                <Caption>نص المصحف بالرسم العثماني، رواية حفص عن عاصم.</Caption>
                <Caption>السحب يميناً أو يساراً يقلّب الورد، والقراءة تكمل من السورة التالية عند نهاية السورة.</Caption>
                <Caption>الصوت من everyayah.com وquranicaudio.com ويحتاج إنترنت. القرّاء: العفاسي، عبد الباسط، الحصري، المنشاوي، السديس، الشاطري، الغامدي، الحذيفي.</Caption>
            </Group>

            <Caption>{saved.message}</Caption>

            <div className={'wr-player' + (compactPlayer ? ' is-mini' : '')} role="region" aria-label="مشغّل القرآن" ref={playerRef}>
                {compactPlayer && (
                    <div className="wr-pl-mini">
                        <button type="button" className="wr-pl-ic wr-pl-main wr-pl-mini-btn" aria-label="تشغيل الورد" onClick={togglePlay}>
                            ▶
                        </button>
                        <span className="wr-pl-mini-label">
                            الاستماع للورد · <b>{RECITERS.find((r) => r.id === reciter)?.name}</b>
                        </span>
                        <button type="button" className="wr-pl-mini-more" aria-label="خيارات المشغّل" onClick={() => setPlayerOpen(true)}>
                            ⌃
                        </button>
                    </div>
                )}
                <div className="wr-pl-full">
                {picked && (
                    <div className="wr-pick">
                        <div className="wr-pick-title">
                            سورة {SURAHS[picked[0] - 1]} · آية {ar(picked[1])}
                        </div>
                        <div className="wr-pick-row">
                            <button type="button" className="wr-pl-btn" onClick={() => playFrom(picked)}>
                                ▶ استماع من هنا
                            </button>
                            <button type="button" className={`wr-pl-btn wr-pl-red${isMarkedAt('red') ? ' is-on' : ''}`} onClick={() => setMark('red')}>
                                <span className="wr-dot wr-dot-red" aria-hidden="true" /> علامة حمراء
                            </button>
                            <button type="button" className={`wr-pl-btn wr-pl-yellow${isMarkedAt('yellow') ? ' is-on' : ''}`} onClick={() => setMark('yellow')}>
                                <span className="wr-dot wr-dot-yellow" aria-hidden="true" /> علامة صفراء
                            </button>
                            {(isMarkedAt('red') || isMarkedAt('yellow')) && (
                                <button
                                    type="button"
                                    className="wr-pl-btn"
                                    onClick={() => {
                                        if (isMarkedAt('red')) clearMark('red');
                                        if (isMarkedAt('yellow')) clearMark('yellow');
                                    }}
                                >
                                    إزالة العلامة
                                </button>
                            )}
                            <button type="button" className="wr-pl-btn" onClick={() => setPicked(null)}>
                                إغلاق
                            </button>
                        </div>
                    </div>
                )}
                <div className="wr-pl-row">
                    <select className="wr-select" aria-label="القارئ" value={reciter} onChange={(e) => changeReciter(e.target.value)}>
                        {RECITERS.map((r) => (
                            <option key={r.id} value={r.id}>
                                {r.name}
                            </option>
                        ))}
                    </select>
                    <button type="button" className="wr-pl-ic" aria-label="الآية السابقة" disabled={!cur} onClick={() => playStep(Math.max(0, idxRef.current - 1))}>
                        ⏮
                    </button>
                    <button type="button" className="wr-pl-ic wr-pl-main" aria-label={status === 'playing' ? 'إيقاف مؤقت' : 'تشغيل'} onClick={togglePlay}>
                        {status === 'playing' || status === 'loading' ? '⏸' : '▶'}
                    </button>
                    <button type="button" className="wr-pl-ic" aria-label="الآية التالية" disabled={!cur} onClick={() => playStep(idxRef.current + 1)}>
                        ⏭
                    </button>
                    <button type="button" className="wr-pl-ic" aria-label="إيقاف" disabled={!cur} onClick={stop}>
                        ⏹
                    </button>
                </div>
                <div className={`wr-pl-status${status === 'error' ? ' is-err' : ''}`} aria-live="polite">
                    {statusText}
                </div>
                </div>
            </div>
        </div>
    );
}
