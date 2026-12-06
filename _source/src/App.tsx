import React from 'react';
import { Closing, FileCard, Header, NavLink, Route, Routes, useHash } from '@instinct/files';
import { Quran } from './sections/Quran';
import { Hadith } from './sections/Hadith';
import { Adhkar } from './sections/Adhkar';
import { Tasbih } from './sections/Tasbih';
import { MushafPages } from './sections/MushafPages';
import { hijriToday } from './lib/format';

function IconBook() {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 6.5C10.4 5.2 8.3 4.6 5.5 4.6c-.6 0-1 .4-1 1v11.3c0 .6.4 1 1 1 2.8 0 4.9.6 6.5 1.9 1.6-1.3 3.7-1.9 6.5-1.9.6 0 1-.4 1-1V5.6c0-.6-.4-1-1-1-2.8 0-4.9.6-6.5 1.9Z" />
            <path d="M12 6.5v13.3" />
        </svg>
    );
}

function IconScroll() {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 0 2 2H8a2 2 0 0 1-2-2V4Z" />
            <path d="M6 4a2 2 0 0 0-2 2v1h2" />
            <path d="M9.5 8.5h6M9.5 12h6M9.5 15.5h3.5" />
        </svg>
    );
}

function IconBeads() {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 15c0-4.4 3.6-8 8-8s8 3.6 8 8" />
            <circle cx="12" cy="19" r="1.7" />
            <circle cx="7" cy="17.2" r="1.2" />
            <circle cx="17" cy="17.2" r="1.2" />
            <circle cx="5.2" cy="13" r="1.2" />
            <circle cx="18.8" cy="13" r="1.2" />
            <circle cx="8.6" cy="9.2" r="1.2" />
            <circle cx="15.4" cy="9.2" r="1.2" />
            <circle cx="12" cy="7.5" r="1.2" />
        </svg>
    );
}

function IconMushaf() {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="4.6" y="3.2" width="14.8" height="17.6" rx="2.4" />
            <path d="M8 7.4h8M8 10.6h8M8 13.8h8M8 17h4.8" />
        </svg>
    );
}

function IconCircle() {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="8" />
            <circle cx="12" cy="12" r="2.4" />
            <path d="M12 4v2.2M12 17.8V20M4 12h2.2M17.8 12H20" />
        </svg>
    );
}

export function App() {
    const today = hijriToday();
    const route = useHash();
    // The mushaf tab reads like a book, so the app header and dedication step aside.
    const reading = route.startsWith('/mushaf');

    return (
        <FileCard lang="ar" dir="rtl">
            <div className={"wr-app" + (reading ? " is-reading" : "")}>
                <Header
                    title="وردك اليومي"
                    fact={today}
                    factKnown
                    intro="صفحة من القرآن تقرأها، وحديث من الأربعين النووية تحفظه، وأذكارك، ومسبحتك — في مكان واحد."
                />

                <div className="wr-dedication">
                    <div className="wr-ded-orn" aria-hidden="true">
                        ❖
                    </div>
                    <p className="wr-ded-main">صدقة جارية على روح والدي وزوجي</p>
                    <p className="wr-ded-dua">اللهم اغفر لهما وارحمهما، واجعل ما يُقرأ ويُذكر هنا في ميزان حسناتهما.</p>
                </div>

                <nav className="wr-nav" aria-label="أقسام التطبيق">
                    <NavLink to="/" end>
                        <IconBook />
                        <span>القرآن</span>
                    </NavLink>
                    <NavLink to="/mushaf">
                        <IconMushaf />
                        <span>المصحف</span>
                    </NavLink>
                    <NavLink to="/hadith">
                        <IconScroll />
                        <span>الحديث</span>
                    </NavLink>
                    <NavLink to="/adhkar">
                        <IconBeads />
                        <span>الأذكار</span>
                    </NavLink>
                    <NavLink to="/tasbih">
                        <IconCircle />
                        <span>التسبيح</span>
                    </NavLink>
                </nav>

                <Routes>
                    <Route path="/" element={<Quran />} />
                    <Route path="/mushaf" element={<MushafPages />} />
                    <Route path="/hadith" element={<Hadith />} />
                    <Route path="/adhkar" element={<Adhkar />} />
                    <Route path="/tasbih" element={<Tasbih />} />
                </Routes>

                <Closing>
                    نص القرآن بالرسم العثماني عن رواية حفص، والأحاديث من الأربعين النووية، والأذكار من حصن المسلم.
                    وصفحات المصحف من مصحف المدينة المنورة. تقدّمك محفوظ على جهازك وحده.
                </Closing>
            </div>
        </FileCard>
    );
}
