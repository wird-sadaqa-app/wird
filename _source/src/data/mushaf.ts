// The printed mushaf the «المصحف» section shows: the Madinah mushaf, 569 pages.
// Page numbers here are the printed ones, which are also the image numbers
// (mushaf/001.avif ... mushaf/569.avif). The surah start pages come from the
// PDF's own bookmarks; build-mushaf.py --toc prints the same table.

export const MUSHAF_PAGES = 569;

/** [surah name, first page] in mushaf order. Index 0 is الفاتحة. */
const START: [string, number][] = [
    ['الفاتحة', 1],
    ['البقرة', 2],
    ['آل عمران', 45],
    ['النساء', 69],
    ['المائدة', 95],
    ['الأنعام', 115],
    ['الأعراف', 136],
    ['الأنفال', 160],
    ['التوبة', 169],
    ['يونس', 187],
    ['هود', 199],
    ['يوسف', 212],
    ['الرعد', 225],
    ['إبراهيم', 231],
    ['الحجر', 237],
    ['النحل', 242],
    ['الإسراء', 255],
    ['الكهف', 266],
    ['مريم', 277],
    ['طه', 284],
    ['الأنبياء', 294],
    ['الحج', 302],
    ['المؤمنون', 311],
    ['النور', 319],
    ['الفرقان', 329],
    ['الشعراء', 335],
    ['النمل', 345],
    ['القصص', 354],
    ['العنكبوت', 364],
    ['الروم', 371],
    ['لقمان', 377],
    ['السجدة', 381],
    ['الأحزاب', 383],
    ['سبأ', 393],
    ['فاطر', 399],
    ['ياسين', 404],
    ['الصافات', 410],
    ['ص', 417],
    ['الزمر', 422],
    ['غافر', 431],
    ['فصلت', 439],
    ['الشورى', 445],
    ['الزخرف', 451],
    ['الدخان', 457],
    ['الجاثية', 460],
    ['الأحقاف', 464],
    ['محمد', 468],
    ['الفتح', 472],
    ['الحجرات', 477],
    ['ق', 479],
    ['الذاريات', 482],
    ['الطور', 485],
    ['النجم', 487],
    ['القمر', 490],
    ['الرحمن', 493],
    ['الواقعة', 496],
    ['الحديد', 499],
    ['المجادلة', 504],
    ['الحشر', 507],
    ['الممتحنة', 510],
    ['الصف', 513],
    ['الجمعة', 515],
    ['المنافقون', 516],
    ['التغابن', 518],
    ['الطلاق', 520],
    ['التحريم', 522],
    ['الملك', 524],
    ['القلم', 526],
    ['الحاقة', 529],
    ['المعارج', 531],
    ['نوح', 533],
    ['الجن', 534],
    ['المزمل', 537],
    ['المدثر', 538],
    ['القيامة', 540],
    ['الإنسان', 542],
    ['المرسلات', 544],
    ['النبأ', 545],
    ['النازعات', 547],
    ['عبس', 548],
    ['التكوير', 550],
    ['الانفطار', 551],
    ['المطففين', 552],
    ['الانشقاق', 553],
    ['البروج', 554],
    ['الطارق', 555],
    ['الأعلى', 556],
    ['الغاشية', 556],
    ['الفجر', 557],
    ['البلد', 559],
    ['الشمس', 559],
    ['الليل', 560],
    ['الضحى', 561],
    ['الانشراح', 561],
    ['التين', 562],
    ['العلق', 562],
    ['القدر', 563],
    ['البينة', 563],
    ['الزلزلة', 564],
    ['العاديات', 564],
    ['القارعة', 565],
    ['التكاثر', 565],
    ['العصر', 566],
    ['الهمزة', 566],
    ['الفيل', 566],
    ['قريش', 567],
    ['الماعون', 567],
    ['الكوثر', 567],
    ['الكافرون', 568],
    ['النصر', 568],
    ['المسد', 568],
    ['الإخلاص', 569],
    ['الفلق', 569],
    ['الناس', 569],
];

export type Surah = { n: number; name: string; page: number };

export const SURAHS: Surah[] = START.map(([name, page], i) => ({ n: i + 1, name, page }));

/** The surah a page falls in (the last one that starts on or before it). */
export function surahOfPage(page: number): Surah {
    let found = SURAHS[0];
    for (const s of SURAHS) {
        if (s.page <= page) found = s;
        else break;
    }
    return found;
}

/** True when this page is the first page of a surah. */
export function startsSurah(page: number): boolean {
    return SURAHS.some((s) => s.page === page);
}

/** Path of a page image, relative to the app root. */
export function pageImage(page: number): string {
    return `mushaf/${String(page).padStart(3, '0')}.avif`;
}

/** Clamp any page number into the mushaf. */
export function clampPage(page: number): number {
    if (!Number.isFinite(page)) return 1;
    return Math.min(MUSHAF_PAGES, Math.max(1, Math.round(page)));
}
