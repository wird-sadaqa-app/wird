// التلاوة المتصلة: ملف واحد لكل سورة من quranicaudio، ومعاه توقيتات كل آية،
// عشان التلاوة تمشي سرد وراء بعض من غير وقفة بين الآية واللي بعدها.
export type VerseTiming = { s: number; a: number; from: number; to: number };
export type SurahAudio = { url: string; verses: VerseTiming[] };

// رقم القارئ في كتالوج quranicaudio. الغامدي والحذيفي مالهمش ملفات متصلة،
// فدول بيفضلوا على ملف لكل آية.
const RECITER_IDS: Record<string, number> = {
    Alafasy_128kbps: 7,
    Abdul_Basit_Murattal_192kbps: 2,
    Husary_128kbps: 6,
    Minshawy_Murattal_128kbps: 9,
    'Abdurrahmaan_As-Sudais_192kbps': 3,
    'Abu_Bakr_Ash-Shaatree_128kbps': 4,
};

export function continuousReciterId(reciter: string): number | null {
    return RECITER_IDS[reciter] ?? null;
}

const cache = new Map<string, Promise<SurahAudio>>();

export function loadSurahAudio(reciterId: number, chapter: number): Promise<SurahAudio> {
    const key = `${reciterId}:${chapter}`;
    const hit = cache.get(key);
    if (hit) return hit;
    const p = (async () => {
        const res = await fetch(
            `https://api.qurancdn.com/api/qdc/audio/reciters/${reciterId}/audio_files?chapter=${chapter}&segments=true`,
        );
        if (!res.ok) throw new Error('timings');
        const data = await res.json();
        const file = Array.isArray(data?.audio_files) ? data.audio_files[0] : null;
        if (!file || !file.audio_url || !Array.isArray(file.verse_timings)) throw new Error('timings');
        const verses: VerseTiming[] = file.verse_timings
            .map((v: any) => {
                const [s, a] = String(v.verse_key || '').split(':').map(Number);
                return { s, a, from: Number(v.timestamp_from), to: Number(v.timestamp_to) };
            })
            .filter((v: VerseTiming) => v.s === chapter && v.a > 0 && v.to > v.from);
        if (!verses.length) throw new Error('timings');
        return { url: String(file.audio_url), verses };
    })();
    cache.set(key, p);
    p.catch(() => cache.delete(key));
    return p;
}

/** الآية اللي جوه مداها التوقيت الحالي، أو null لو الوقت بين آيتين. */
export function verseAt(verses: VerseTiming[], ms: number): VerseTiming | null {
    let lo = 0;
    let hi = verses.length - 1;
    while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const v = verses[mid];
        if (ms < v.from) hi = mid - 1;
        else if (ms >= v.to) lo = mid + 1;
        else return v;
    }
    return null;
}
