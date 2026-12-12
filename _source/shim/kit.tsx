import React, { useCallback, useEffect, useState } from 'react';

export function FileRouter({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
export function FileCard({ children, lang, dir }: { children: React.ReactNode; lang?: string; dir?: string }) {
    return <div className="file-card" lang={lang} dir={dir}>{children}</div>;
}
export function Header({ title, fact, intro }: { title: string; fact?: string; factKnown?: boolean; intro?: string }) {
    return (
        <header className="file-header">
            <div>
                <h1 className="file-title">{title}</h1>
                {fact ? <p className="file-fact">{fact}</p> : null}
                {intro ? <p className="file-intro">{intro}</p> : null}
            </div>
        </header>
    );
}
export function Group({ label, heading, children }: { label?: string; heading?: string | boolean; children: React.ReactNode }) {
    return (
        <section className="file-group">
            <div className="file-heading">
                {label ? <p className="file-group-label">{label}</p> : null}
                {typeof heading === 'string' ? <h2 className="file-h2">{heading}</h2> : null}
            </div>
            {children}
        </section>
    );
}
export function Caption({ children }: { children?: React.ReactNode }) {
    if (!children) return null;
    return <p className="file-caption">{children}</p>;
}
export function Closing({ children }: { children: React.ReactNode }) {
    return <p className="file-closing">{children}</p>;
}

export function useHash(): string {
    const get = () => (window.location.hash.replace(/^#/, '') || '/');
    const [h, setH] = useState(get);
    useEffect(() => {
        const f = () => { setH(get()); window.scrollTo(0, 0); };
        window.addEventListener('hashchange', f);
        return () => window.removeEventListener('hashchange', f);
    }, []);
    return h;
}
export function NavLink({ to, end, children }: { to: string; end?: boolean; children: React.ReactNode }) {
    const h = useHash();
    const on = end ? h === to : h.startsWith(to);
    return <a href={'#' + to} aria-current={on ? 'page' : undefined}>{children}</a>;
}
export function Route(_p: { path: string; element: React.ReactElement }) { return null; }
export function Routes({ children }: { children: React.ReactNode }) {
    const h = useHash();
    const kids = React.Children.toArray(children) as React.ReactElement<{ path: string; element: React.ReactElement }>[];
    const hit = kids.find((k) => k.props.path === h) ?? kids[0];
    return hit.props.element;
}

let storageOk = true;
function read<T>(key: string, init: T): T {
    try {
        const raw = window.localStorage.getItem('wird:' + key);
        if (raw) return { ...(init as object), ...JSON.parse(raw) } as T;
    } catch { storageOk = false; }
    return init;
}
const mem: Record<string, unknown> = {};
export function useLocalState<T>(key: string, init: T): [T, (v: T) => void, { ready: boolean; message: string }] {
    const [v, setV] = useState<T>(() => (key in mem ? (mem[key] as T) : read(key, init)));
    const set = useCallback((n: T) => {
        mem[key] = n;
        setV(n);
        try { window.localStorage.setItem('wird:' + key, JSON.stringify(n)); } catch { storageOk = false; }
    }, [key]);
    return [v, set, { ready: true, message: storageOk ? '' : 'تنبيه: هذا المتصفح لا يحفظ التقدّم عند الإغلاق. يُفضّل فتح الملف في متصفح كروم.' }];
}
