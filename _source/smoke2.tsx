import React from 'react';
import { renderToString } from 'react-dom/server';
import { Quran } from './src/sections/Quran';
import { Hadith } from './src/sections/Hadith';

const g: any = globalThis;
const store: Record<string, string> = {};
g.window = {
    location: { hash: '#/' },
    localStorage: {
        getItem: (k: string) => store[k] ?? null,
        setItem: (k: string, v: string) => {
            store[k] = v;
        },
        removeItem: (k: string) => {
            delete store[k];
        },
    },
    addEventListener() {},
    removeEventListener() {},
    scrollTo() {},
    setTimeout: (f: any) => 0,
    clearTimeout() {},
    speechSynthesis: undefined,
};
g.document = { addEventListener() {}, documentElement: {}, getElementById: () => null };
g.Image = class {
    set src(_v: string) {}
};
g.navigator = { onLine: true };

const q = renderToString(React.createElement(Quran));
const h = renderToString(React.createElement(Hadith));
const count = (s: string, sub: string) => s.split(sub).length - 1;
console.log('quran chars', q.length);
console.log('has فهرس السور', q.includes('فهرس السور') ? 'yes' : 'NO');
console.log('has افتحي فهرس السور', q.includes('افتحي فهرس السور') ? 'yes' : 'NO');
console.log('surah items rendered closed', count(q, 'wr-surah-item'));
console.log('has الفاتحة', q.includes('الفاتحة') ? 'yes' : 'NO');
console.log('wird card still there', q.includes('أتممت ورد اليوم') ? 'yes' : 'NO');
console.log('hadith chars', h.length);
console.log('hadith attribution', h.includes('يوسف بن صالح العقيل') ? 'yes' : 'NO');
console.log('hadith source', h.includes('IslamHouse') ? 'yes' : 'NO');
console.log('hadith button', h.includes('اسمعي الحديث') ? 'yes' : 'NO');
console.log('old device voice text gone', h.includes('تحويل النص إلى كلام') ? 'NO-STILL-THERE' : 'yes');
