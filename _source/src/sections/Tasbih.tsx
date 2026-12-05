import React, { useMemo } from 'react';
import { Caption, Group, useLocalState } from '@instinct/files';
import { ar } from '../lib/format';

const PHRASES = [
    'سُبْحَانَ اللَّهِ',
    'الْحَمْدُ لِلَّهِ',
    'اللَّهُ أَكْبَرُ',
    'لَا إِلَهَ إِلَّا اللَّهُ',
    'أَسْتَغْفِرُ اللَّهَ',
    'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
];

const TARGETS = [33, 34, 100, 0];

type TasbihState = { i: number; n: number; target: number; total: number; rounds: number };

const INIT: TasbihState = { i: 0, n: 0, target: 33, total: 0, rounds: 0 };

export function Tasbih() {
    const [state, setState, saved] = useLocalState('tasbih.v2', INIT);

    const i = Math.min(Math.max(state.i, 0), PHRASES.length - 1);
    const target = state.target;
    const finished = target > 0 && state.n >= target;
    const pct = target > 0 ? Math.min((state.n / target) * 100, 100) : 0;

    const label = useMemo(() => PHRASES[i], [i]);

    function bump() {
        if (!saved.ready) return;
        if (target > 0 && state.n >= target) return;
        try {
            if (navigator.vibrate) navigator.vibrate(12);
        } catch {
            /* vibration is optional */
        }
        setState({ ...state, n: state.n + 1, total: state.total + 1 });
    }

    function next() {
        if (!saved.ready) return;
        setState({
            ...state,
            i: (i + 1) % PHRASES.length,
            n: 0,
            rounds: state.rounds + (target > 0 && state.n >= target ? 1 : 0),
        });
    }

    function reset() {
        if (!saved.ready) return;
        setState({ ...state, n: 0 });
    }

    function setTarget(t: number) {
        if (!saved.ready) return;
        setState({ ...state, target: t, n: 0 });
    }

    return (
        <div className="wr-section">
            <Group label="ورد التسبيح" heading="مسبحتك">
                <div className="wr-tasbih">
                    <div className="wr-tasbih-phrase">{label}</div>

                    <button
                        type="button"
                        className={`wr-tasbih-btn${finished ? ' is-done' : ''}`}
                        style={{ ['--wr-p' as string]: `${pct}%` }}
                        aria-label={`عدّ التسبيح، ${state.n}${target > 0 ? ` من ${target}` : ''}`}
                        onClick={bump}
                    >
                        <span className="wr-tasbih-inner">
                            <span className="wr-tasbih-count">{ar(state.n)}</span>
                            <span className="wr-tasbih-target">
                                {target > 0 ? (finished ? 'تم' : `من ${ar(target)}`) : 'بلا حد'}
                            </span>
                        </span>
                    </button>

                    <p className="wr-hint wr-hint-center">
                        {finished ? 'أتممت العدد، تقبّل الله.' : 'اضغط على الدائرة لكل تسبيحة.'}
                    </p>

                    <div className="wr-field">
                        <span className="wr-field-label">العدد</span>
                        <div className="wr-seg" role="group" aria-label="عدد التسبيح">
                            {TARGETS.map((t) => (
                                <button
                                    key={t}
                                    type="button"
                                    className={`wr-seg-btn${target === t ? ' is-on' : ''}`}
                                    aria-pressed={target === t}
                                    disabled={!saved.ready}
                                    onClick={() => setTarget(t)}
                                >
                                    {t === 0 ? 'بلا حد' : ar(t)}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="wr-field">
                        <span className="wr-field-label">الذكر</span>
                        <div className="wr-chips" role="group" aria-label="اختيار الذكر">
                            {PHRASES.map((p, idx) => (
                                <button
                                    key={p}
                                    type="button"
                                    className={`wr-chip${i === idx ? ' is-on' : ''}`}
                                    aria-pressed={i === idx}
                                    disabled={!saved.ready}
                                    onClick={() => {
                                        if (!saved.ready) return;
                                        setState({ ...state, i: idx, n: 0 });
                                    }}
                                >
                                    {p}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="wr-actions">
                        <button type="button" className="wr-btn wr-btn-primary" disabled={!saved.ready} onClick={next}>
                            الذكر التالي
                        </button>
                        <button type="button" className="wr-btn wr-btn-ghost" disabled={!saved.ready} onClick={reset}>
                            تصفير العدّاد
                        </button>
                    </div>

                    <div className="wr-stats">
                        <div>
                            <span className="wr-stat-num">{ar(state.total)}</span>
                            <span className="wr-stat-label">مجموع تسبيحاتك</span>
                        </div>
                        <div>
                            <span className="wr-stat-num">{ar(state.rounds)}</span>
                            <span className="wr-stat-label">جولات مكتملة</span>
                        </div>
                    </div>
                </div>

                <Caption>العدّاد محفوظ على هذا الجهاز، ولا يحتاج إلى إنترنت بعد فتح الصفحة.</Caption>
            </Group>

            <Caption>{saved.message}</Caption>
        </div>
    );
}
