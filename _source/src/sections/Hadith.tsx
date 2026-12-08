import React, { useEffect, useMemo, useState } from 'react';
import { Caption, Group, useLocalState } from '@instinct/files';
import { HADITHS } from '../data/hadiths';
import { ar, hash, ordinal } from '../lib/format';
import { HADITH_AUDIO, HADITH_AUDIO_READER, HADITH_AUDIO_SRC, HADITH_AUDIO_SOURCE } from '../data/hadithAudio';
import { EXPL, NARRATORS, NARR_OF } from '../data/extras';

type HadithState = { n: number; known: number[] };

const INIT: HadithState = { n: 1, known: [] };
const LEVELS = [0, 25, 50, 75, 100];

function HadithText({ text, level, seed }: { text: string; level: number; seed: number }) {
    const [shown, setShown] = useState<number[]>([]);
    useEffect(() => {
        setShown([]);
    }, [seed, level]);

    const words = text.split(' ');
    return (
        <p className="wr-hadith-text">
            {words.map((word, i) => {
                const hidden = level > 0 && hash(i, seed) * 100 < level;
                if (!hidden) return <span key={i}>{word} </span>;
                const open = shown.includes(i);
                return (
                    <span
                        key={i}
                        role="button"
                        tabIndex={0}
                        className={`wr-word${open ? ' is-open' : ''}`}
                        onClick={() => setShown((prev) => (prev.includes(i) ? prev : [...prev, i]))}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setShown((prev) => (prev.includes(i) ? prev : [...prev, i]));
                            }
                        }}
                    >
                        {word}{' '}
                    </span>
                );
            })}
        </p>
    );
}

export function Hadith() {
    const [state, setState, saved] = useLocalState('hadith.v2', INIT);
    const [level, setLevel] = useState(0);

    const n = Math.min(Math.max(state.n, 1), HADITHS.length);
    const hadith = HADITHS[n - 1];
    const known = state.known.includes(n);

    const [spk, setSpk] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle');
    const [err, setErr] = useState('');
    const audioRef = React.useRef<HTMLAudioElement | null>(null);
    const fromRef = React.useRef(0);
    const toRef = React.useRef(0);

    const offlineMsg = 'الصوت محتاج إنترنت. الحديث مكتوب تحت والقراءة شغالة بدون نت.';

    const stopAudio = React.useCallback(() => {
        const au = audioRef.current;
        if (au) {
            au.pause();
            au.removeAttribute('src');
            au.load();
        }
        setSpk('idle');
        setErr('');
    }, []);
    useEffect(() => stopAudio, [n, stopAudio]);

    function play() {
        if (spk === 'playing' || spk === 'loading') {
            stopAudio();
            return;
        }
        const seg = HADITH_AUDIO[n - 1];
        if (!seg) {
            setSpk('error');
            setErr('مفيش تسجيل للحديث ده.');
            return;
        }
        if (!navigator.onLine) {
            setSpk('error');
            setErr(offlineMsg);
            return;
        }
        setErr('');
        const au = audioRef.current;
        if (!au) return;
        fromRef.current = seg[0];
        toRef.current = seg[1];
        setSpk('loading');
        au.src = `${HADITH_AUDIO_SRC}#t=${seg[0]},${seg[1]}`;
        au.play().catch(() => {
            setSpk('error');
            setErr(navigator.onLine ? 'تعذّر تشغيل التسجيل دلوقتي. محاولة تانية بعد شوية.' : offlineMsg);
        });
    }

    const knownCount = useMemo(() => state.known.length, [state.known]);

    function select(next: number) {
        if (!saved.ready) return;
        setState({ ...state, n: next });
    }

    function toggleKnown() {
        if (!saved.ready) return;
        const nextKnown = known ? state.known.filter((x) => x !== n) : [...state.known, n];
        setState({ ...state, known: nextKnown });
    }

    return (
        <div className="wr-section">
            <audio
                ref={audioRef}
                preload="auto"
                onPlaying={() => setSpk('playing')}
                onEnded={() => setSpk('idle')}
                onLoadedMetadata={() => {
                    const au = audioRef.current;
                    if (au && Math.abs(au.currentTime - fromRef.current) > 1) au.currentTime = fromRef.current;
                }}
                onTimeUpdate={() => {
                    const au = audioRef.current;
                    if (au && au.currentTime >= toRef.current) {
                        au.pause();
                        setSpk('idle');
                    }
                }}
                onError={() => {
                    setSpk('error');
                    setErr(navigator.onLine ? 'تعذّر تشغيل التسجيل دلوقتي. محاولة تانية بعد شوية.' : offlineMsg);
                }}
            />
            <Group label="الأربعون النووية" heading="حديث تحفظه">
                <div className="wr-progress-row">
                    <span className="wr-progress-text">
                        المحفوظ {ar(knownCount)} من {ar(HADITHS.length)}
                    </span>
                    <span className="wr-progress-bar">
                        <span style={{ width: `${(knownCount / HADITHS.length) * 100}%` }} />
                    </span>
                </div>

                <div className="wr-nums" role="group" aria-label="اختيار الحديث">
                    {HADITHS.map((h) => (
                        <button
                            key={h[0]}
                            type="button"
                            className={`wr-num${h[0] === n ? ' is-on' : ''}${state.known.includes(h[0]) ? ' is-known' : ''}`}
                            aria-pressed={h[0] === n}
                            aria-label={`الحديث ${ordinal(h[0])}`}
                            disabled={!saved.ready}
                            onClick={() => select(h[0])}
                        >
                            {ar(h[0])}
                        </button>
                    ))}
                </div>

                <article className="wr-hadith">
                    <header className="wr-hadith-head">
                        <div>
                            <div className="wr-hadith-kicker">الحديث {ordinal(n)}</div>
                            <div className="wr-hadith-sub">من الأربعين النووية</div>
                        </div>
                        <button
                            type="button"
                            className={`wr-known${known ? ' is-on' : ''}`}
                            aria-pressed={known}
                            disabled={!saved.ready}
                            onClick={toggleKnown}
                        >
                            {known ? '✓ محفوظ' : 'إضافة إلى المحفوظ'}
                        </button>
                    </header>

                    <HadithText text={hadith[1]} level={level} seed={n} />

                    <div className="wr-actions">
                        <button type="button" className="wr-btn wr-btn-primary" onClick={play}>
                            {spk === 'playing'
                                ? '⏹ إيقاف الصوت'
                                : spk === 'loading'
                                  ? '… جارٍ التشغيل'
                                  : '🔊 سماع الحديث'}
                        </button>
                    </div>
                    {spk === 'error' && <p className="wr-hint wr-warn">{err}</p>}
                    <p className="wr-hint">
                        الصوت: تلاوة الشيخ {HADITH_AUDIO_READER}، من {HADITH_AUDIO_SOURCE}، مسموع من
                        مصدره الأصلي بدون أي تغيير في نص الحديث.
                    </p>

                    <div className="wr-field">
                        <span className="wr-field-label">اختبار الحفظ: إخفاء الكلمات</span>
                        <div className="wr-seg" role="group" aria-label="نسبة إخفاء الكلمات">
                            {LEVELS.map((l) => (
                                <button
                                    key={l}
                                    type="button"
                                    className={`wr-seg-btn${level === l ? ' is-on' : ''}`}
                                    aria-pressed={level === l}
                                    onClick={() => setLevel(l)}
                                >
                                    {l === 0 ? 'بدون' : l === 100 ? 'الكل' : `${ar(l)}٪`}
                                </button>
                            ))}
                        </div>
                    </div>
                    <p className="wr-hint">
                        {level === 0
                            ? 'نسبة الإخفاء تبدّل اختبار الحفظ، وبعدها تُكشف الكلمات واحدة واحدة.'
                            : 'الضغط على أي كلمة مخفية يكشفها.'}
                    </p>


                    <section className="wr-note" aria-label="الراوي">
                        <h3 className="wr-note-h">عن الراوي</h3>
                        {NARR_OF[n - 1].map((k) => (
                            <p className="wr-note-p" key={k}>
                                <strong>{NARRATORS[k][0]}:</strong> {NARRATORS[k][1]}
                            </p>
                        ))}
                        <p className="wr-note-src">المصدر: ويكيبيديا العربية (صفحة كل صحابي).</p>
                    </section>

                    <section className="wr-note" aria-label="شرح الحديث">
                        <h3 className="wr-note-h">شرح مبسّط</h3>
                        <p className="wr-note-p">{EXPL[n - 1]}</p>
                        <p className="wr-note-src">تلخيص مبسّط مبني على «الوافي في شرح الأربعين النووية» (د. مصطفى البغا ومحيي الدين مستو). وللتوسع يُرجع إلى الكتاب نفسه.</p>
                    </section>

                    <div className="wr-actions">
                        <div className="wr-steps">
                            <button type="button" className="wr-btn wr-btn-ghost" disabled={!saved.ready} onClick={() => select(n > 1 ? n - 1 : HADITHS.length)}>
                                الحديث السابق
                            </button>
                            <button type="button" className="wr-btn wr-btn-ghost" disabled={!saved.ready} onClick={() => select(n < HADITHS.length ? n + 1 : 1)}>
                                الحديث التالي
                            </button>
                        </div>
                    </div>
                </article>

                <Caption>متن الأربعين النووية كما في النسخة المتداولة، بتمام السند والتخريج.</Caption>
            </Group>

            <Caption>{saved.message}</Caption>
        </div>
    );
}
