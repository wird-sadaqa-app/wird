import React from 'react';
import { renderToString } from 'react-dom/server';
import { App } from './src/App';

const g: any = globalThis;
const store: Record<string, string> = {};
g.window = {
  location: { hash: '#/mushaf' },
  localStorage: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } },
  addEventListener() {}, removeEventListener() {}, scrollTo() {},
};
g.document = { addEventListener() {}, documentElement: {} };
g.Image = class { set src(_v: string) {} };

const html = renderToString(React.createElement(App));
console.log('chars', html.length);
for (const p of ['المصحف', 'فهرس السور', 'ms-view', 'ms-foot', 'mushaf/001.avif', 'الفاتحة', 'التسبيح', 'ms-top']) {
  console.log(p, html.includes(p) ? 'yes' : 'NO');
}
const i = html.indexOf("ms"); console.log(html.slice(html.indexOf("wr-nav")-20, html.indexOf("wr-nav")+700)); console.log("=====MS"); console.log(html.slice(html.indexOf("ms-top")-120, html.indexOf("ms-top")+1400));
