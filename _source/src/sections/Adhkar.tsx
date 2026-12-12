import React, { useMemo } from 'react';
import { Caption, Group, useLocalState } from '@instinct/files';
import { ADHKAR } from '../data/adhkar';
import { ar, dayKey } from '../lib/format';

type AdhkarState = { ch: string; date: string; counts: Record<string, number> };

const INIT: AdhkarState = { ch: ADHKAR[0].id, date: '', counts: {} };

function key(ch: string, id: number) {
    return `${ch}-${id}`;
}

export function Adhkar() {
    const [state, setState, saved] = useLocalState('adhkar.v2', INIT);

    const today = dayKey();
    const counts = state.date === today ? state.counts : {};
    const ch = ADHKAR.find((c) => c.id === state.ch) ?? ADHKAR[0];

    const done = useMemo(() => ch.items.filter((it) => (counts[key(ch.id, it.id)] ?? 0) >= it.c).length, [ch, counts]);

    function pick(id: string) {
        if (!saved.ready) return;
        setState({ ...state, ch: id, date: today, counts });
    }

    function tap(id: number, target: number) {
        if (!saved.ready) return;
        const k = key(ch.id, id);
        const current = counts[k] ?? 0;
        if (current >= target) return;
        setState({ ...state, date: today, counts: { ...counts, [k]: current + 1 } });
    }

    function reset() {
        if (!saved.ready) return;
        setState({ ...state, date: today, counts: {} });
    }

    return (
        <div className="wr-section">
            <Group label="الأذكار" heading="الأذكار اليومية">
                <div className="wr-seg wr-seg-wide" role="group" aria-label="اختيار الأذكار">
                    {ADHKAR.map((c) => (
                        <button
                            key={c.id}
                            type="button"
                            className={`wr-seg-btn${ch.id === c.id ? ' is-on' : ''}`}
                            aria-pressed={ch.id === c.id}
                            disabled={!saved.ready}
                            onClick={() => pick(c.id)}
                        >
                            {c.title}
                        </button>
                    ))}
                </div>

                <div className="wr-progress-row">
                    <span className="wr-progress-text">
                        تم {ar(done)} من {ar(ch.items.length)}
                    </span>
                    <span className="wr-progress-bar">
                        <span style={{ width: `${(done / ch.items.length) * 100}%` }} />
                    </span>
                </div>

                <div className="wr-adhkar">
                    {ch.items.map((it) => {
                        const current = Math.min(counts[key(ch.id, it.id)] ?? 0, it.c);
                        const finished = current >= it.c;
                        const pct = it.c > 0 ? (current / it.c) * 100 : 0;
                        return (
                            <article key={it.id} className={`wr-dhikr${finished ? ' is-done' : ''}`}>
                                <p className="wr-dhikr-text">{it.t}</p>
                                <div className="wr-dhikr-foot">
                                    {it.c > 1 && <span className="wr-badge">تُقال {ar(it.c)} مرات</span>}
                                    <button
                                        type="button"
                                        className="wr-ring"
                                        style={{ ['--wr-p' as string]: `${pct}%` }}
                                        disabled={!saved.ready}
                                        aria-label={finished ? 'تم' : `العدّ، ${current} من ${it.c}`}
                                        onClick={() => tap(it.id, it.c)}
                                    >
                                        <span className="wr-ring-inner">{finished ? '✓' : ar(current)}</span>
                                    </button>
                                </div>
                            </article>
                        );
                    })}
                </div>

                <div className="wr-actions">
                    <button type="button" className="wr-btn wr-btn-ghost" disabled={!saved.ready} onClick={reset}>
                        بدء الأذكار من جديد
                    </button>
                </div>

                <Caption>
                    الأذكار من كتاب حصن المسلم. تُعدّ الأذكار على هذا الجهاز، وتُصفَّر مع بداية يوم جديد.
                </Caption>
            </Group>

            <Caption>{saved.message}</Caption>
        </div>
    );
}
