const AR = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/** Arabic-Indic digits. */
export function ar(n: number): string {
    return String(n).replace(/[0-9]/g, (d) => AR[Number(d)]);
}

/** Local calendar day key, yyyy-mm-dd. */
export function dayKey(date = new Date()): string {
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${m}-${d}`;
}

export function shiftDay(offset: number): string {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return dayKey(d);
}

/** Today's Hijri date in Arabic, e.g. الجمعة، ٢٤ جمادى الآخرة ١٤٤٨ هـ */
export function hijriToday(): string {
    try {
        return new Intl.DateTimeFormat('ar-EG-u-ca-islamic-umalqura', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        }).format(new Date());
    } catch {
        return '';
    }
}

const ONES = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];
const TEENS = ['', 'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر'];
const TENS = ['', '', 'العشرون', 'الثلاثون', 'الأربعون'];

/** Arabic ordinal: 1 -> الأول, 21 -> الحادي والعشرون. */
export function ordinal(n: number): string {
    if (n <= 10) return ONES[n] ?? String(n);
    if (n < 20) return TEENS[n - 10] ?? String(n);
    const tens = Math.floor(n / 10);
    const unit = n % 10;
    const t = TENS[tens] ?? String(n);
    if (unit === 0) return t;
    return `${ONES[unit]} و${t}`;
}

/** Small deterministic hash in [0, 1) for stable word hiding. */
export function hash(i: number, seed: number): number {
    const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
    return x - Math.floor(x);
}
