export type Reciter = { id: string; name: string };

// مصدر الصوت: everyayah.com (ملف لكل آية).
export const RECITERS: Reciter[] = [
    { id: 'Alafasy_128kbps', name: 'مشاري العفاسي' },
    { id: 'Abdul_Basit_Murattal_192kbps', name: 'عبد الباسط عبد الصمد (مرتّل)' },
    { id: 'Husary_128kbps', name: 'محمود خليل الحصري' },
    { id: 'Minshawy_Murattal_128kbps', name: 'محمد صديق المنشاوي (مرتّل)' },
    { id: 'Abdurrahmaan_As-Sudais_192kbps', name: 'عبد الرحمن السديس' },
    { id: 'Abu_Bakr_Ash-Shaatree_128kbps', name: 'أبو بكر الشاطري' },
    { id: 'Ghamadi_40kbps', name: 'سعد الغامدي' },
    { id: 'Hudhaify_128kbps', name: 'علي الحذيفي' },
];

const pad = (n: number, w: number) => String(n).padStart(w, '0');

export function ayahUrl(reciter: string, s: number, a: number): string {
    return `https://everyayah.com/data/${reciter}/${pad(s, 3)}${pad(a, 3)}.mp3`;
}

export type Step = { s: number; a: number; bism: boolean };

/** خطوات التشغيل لقائمة آيات، مع البسملة قبل أول آية في كل سورة (عدا الفاتحة والتوبة). */
export function buildSteps(ayahs: [number, number][]): Step[] {
    const out: Step[] = [];
    for (const [s, a] of ayahs) {
        if (a === 1 && s !== 1 && s !== 9) out.push({ s: 1, a: 1, bism: true });
        out.push({ s, a, bism: false });
    }
    return out;
}

/** قراءة الحديث بصوت الجهاز: المتن فقط، دون عبارة التخريج «رواه ...». */
export function hadithSpeechText(text: string): string {
    const i = text.search(/رَوَاهُ|رواه|رَوَاهَا|رواها|رَوَاهُمَا/);
    let t = i > 40 ? text.slice(0, i) : text;
    t = t.replace(/\[[^\]]*\]/g, ' ').replace(/["“”]/g, ' ').replace(/\s+/g, ' ').trim();
    return t;
}
