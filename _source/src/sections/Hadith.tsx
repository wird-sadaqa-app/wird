import React, { useEffect, useMemo, useState } from 'react';
import { Caption, Group, useLocalState } from '@instinct/files';
import { HADITHS } from '../data/hadiths';
import { ar, hash, ordinal } from '../lib/format';
import { hadithSpeechText } from '../lib/audio';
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

    const [spk, setSpk] = useState<'idle' | 'speaking' | 'novoice' | 'unsupported'>('idle');
    const timer = React.useRef<number | undefined>(undefined);
    const stopSpeak = React.useCallback(() => {
        window.clearTimeout(timer.current);
        try {
            window.speechSynthesis?.cancel();
        } catch {
            /* ignore */
        }
        setSpk('idle');
    }, []);
    useEffect(() => stopSpeak, [n, stopSpeak]);

    function speak() {
        if (spk === 'speaking') {
            stopSpeak();
            return;
        }
        const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
        if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
            setSpk('unsupported');
            return;
        }
        synth.cancel();
        const u = new SpeechSynthesisUtterance(hadithSpeechText(hadith[1]));
        u.lang = 'ar-SA';
        u.rate = 0.85;
        const v = synth.getVoices().find((x) => x.lang.toLowerCase().startsWith('ar'));
        if (v) u.voice = v;
        u.onstart = () => {
            window.clearTimeout(timer.current);
            setSpk('speaking');
        };
        u.onend = () => setSpk('idle');
        u.onerror = () => {
            window.clearTimeout(timer.current);
            setSpk('novoice');
        };
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
            synth.cancel();
            setSpk('novoice');
        }, 4000);
        setSpk('speaking');
        synth.speak(u);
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
            <Group label="الأربعون النووية" heading="حديث تحفظه">
                <div className="wr-progress-row">
                    <span className="wr-progress-text">
                        حفظت {ar(knownCount)} من {ar(HADITHS.length)}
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
                            {known ? '✓ محفوظ' : 'أضف إلى المحفوظ'}
                        </button>
                    </header>

                    <HadithText text={hadith[1]} level={level} seed={n} />

                    <div className="wr-actions">
                        <button type="button" className="wr-btn wr-btn-primary" onClick={speak}>
                            {spk === 'speaking' ? '⏹ إيقاف القراءة' : '🔊 اسمعي الحديث'}
                        </button>
                    </div>
                    {spk === 'novoice' && (
                        <p className="wr-hint wr-warn">
                            ما قدرناش نشغّل صوت عربي على جهازك. من إعدادات الموبايل (تحويل النص إلى كلام) نزّلي صوتاً عربياً، وبعدين جرّبي تاني.
                        </p>
                    )}
                    {spk === 'unsupported' && <p className="wr-hint wr-warn">المتصفح ده مش بيدعم قراءة النص بصوت عالٍ.</p>}
                    <p className="wr-hint">القراءة بصوت الجهاز نفسه (مش تسجيل لشيخ)، وقد تختلف جودتها من جهاز لآخر.</p>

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
                            ? 'اختر نسبة إخفاء لتبدأ اختبار الحفظ، ثم اكشف الكلمات واحدة واحدة.'
                            : 'اضغط على أي كلمة مخفية لتكشفها.'}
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
                        <p className="wr-note-src">تلخيص مبسّط مبني على «الوافي في شرح الأربعين النووية» (د. مصطفى البغا ومحيي الدين مستو). للتوسع ارجعي إلى الكتاب نفسه.</p>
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
