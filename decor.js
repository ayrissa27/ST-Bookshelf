import { ctx, save, settings, t, el, button, fileButton, uploadImage, STYLES } from './data.js';
import { addDecor } from './shelf.js';

const PACK_URL = new URL('./decor/', import.meta.url).href;
let pack = new Map();

/** Готовый набор картинок из папки decor/ (pack.json). Нужен, чтобы можно было положить в репозиторий реалистичные PNG */
export async function loadPack() {
    try {
        const response = await fetch(`${PACK_URL}pack.json`, { cache: 'no-cache' });
        if (!response.ok) return;
        const { items = [] } = await response.json();
        pack = new Map(items.filter(i => i.id && i.file).map(i => [i.id, { ...i, src: PACK_URL + encodeURIComponent(i.file) }]));
    } catch (error) {
        console.warn('[Bookshelf] decor pack', error);
    }
}

const svg = (w, body) => `<svg viewBox="0 0 ${w} 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>
<linearGradient id="gWax" x1="0" x2="1"><stop offset="0" stop-color="#cdb98f"/><stop offset=".45" stop-color="#fff6e2"/><stop offset="1" stop-color="#c3ae82"/></linearGradient>
<radialGradient id="gGlow"><stop offset="0" stop-color="#ffd27a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
<linearGradient id="gFlame" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff8a1f"/><stop offset=".6" stop-color="#ffc247"/><stop offset="1" stop-color="#fff2b8"/></linearGradient>
<linearGradient id="gBrass" x1="0" x2="1"><stop offset="0" stop-color="#6d4f1c"/><stop offset=".35" stop-color="#f1d98a"/><stop offset=".6" stop-color="#b58a35"/><stop offset="1" stop-color="#5e4316"/></linearGradient>
<linearGradient id="gCactus" x1="0" x2="1"><stop offset="0" stop-color="#244f2f"/><stop offset=".35" stop-color="#6fb56c"/><stop offset=".7" stop-color="#3f8446"/><stop offset="1" stop-color="#1f4629"/></linearGradient>
<linearGradient id="gCream" x1="0" x2="1"><stop offset="0" stop-color="#b8aa8e"/><stop offset=".4" stop-color="#f6ecd4"/><stop offset="1" stop-color="#a99b7d"/></linearGradient>
<linearGradient id="gCeramic" x1="0" x2="1"><stop offset="0" stop-color="#b9b3a6"/><stop offset=".4" stop-color="#fbf8f0"/><stop offset="1" stop-color="#aaa497"/></linearGradient>
<linearGradient id="gLeaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fd18f"/><stop offset="1" stop-color="#2d6a3a"/></linearGradient>
<linearGradient id="gCat" x1="0" x2="1"><stop offset="0" stop-color="#16141a"/><stop offset=".35" stop-color="#4a4452"/><stop offset="1" stop-color="#121016"/></linearGradient>
<linearGradient id="gMarble" x1="0" x2="1"><stop offset="0" stop-color="#9d9786"/><stop offset=".4" stop-color="#f7f4ec"/><stop offset=".75" stop-color="#d4cfc0"/><stop offset="1" stop-color="#8d8776"/></linearGradient>
<radialGradient id="gSphere" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#8cc3e6"/><stop offset=".6" stop-color="#3a78a6"/><stop offset="1" stop-color="#1c4568"/></radialGradient>
<linearGradient id="gTeal" x1="0" x2="1"><stop offset="0" stop-color="#1f5a5c"/><stop offset=".4" stop-color="#4fa3a0"/><stop offset="1" stop-color="#1a4d50"/></linearGradient>
<linearGradient id="gWood" x1="0" x2="1"><stop offset="0" stop-color="#5a3a1f"/><stop offset=".5" stop-color="#a87444"/><stop offset="1" stop-color="#4f3219"/></linearGradient>
<linearGradient id="gGlass" x1="0" x2="1"><stop offset="0" stop-color="#dff0f7" stop-opacity=".45"/><stop offset=".3" stop-color="#ffffff" stop-opacity=".12"/><stop offset=".7" stop-color="#ffffff" stop-opacity=".1"/><stop offset="1" stop-color="#b6d6e6" stop-opacity=".4"/></linearGradient>
<linearGradient id="gPaper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2dc"/><stop offset="1" stop-color="#d9b98a"/></linearGradient>
<linearGradient id="gGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset="1" stop-color="#c9962b"/></linearGradient>
<filter id="fBlur" x="-30%" y="-150%" width="160%" height="400%"><feGaussianBlur stdDeviation="2.2"/></filter>
<filter id="fGrain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3" result="n"/><feColorMatrix in="n" values="0 0 0 0 .25  0 0 0 0 .13  0 0 0 0 .07  0 0 0 .55 -.12" result="g"/><feComposite in="g" in2="SourceGraphic" operator="in" result="gg"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="gg"/></feMerge></filter>
<filter id="fMarble" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".03 .09" numOctaves="3" seed="8" result="n"/><feColorMatrix in="n" values="0 0 0 0 .35  0 0 0 0 .33  0 0 0 0 .3  0 0 0 1.3 -.5" result="g"/><feComposite in="g" in2="SourceGraphic" operator="in" result="gg"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="gg"/></feMerge></filter>
</defs>${body}</svg>`;

const shadow = (cx, rx) => `<ellipse cx="${cx}" cy="97.5" rx="${rx}" ry="2.6" fill="#000" opacity=".55" filter="url(#fBlur)"/>`;

const tufts = () => {
    let s = '';
    for (let row = 0; row < 9; row++) {
        for (const x of [26.5, 31.5, 36.5]) {
            const y = 17 + row * 6.4 + (x === 31.5 ? 3 : 0);
            s += `<path d="M${x - 2.2} ${y}h4.4M${x} ${y - 2.2}v4.4M${x - 1.5} ${y - 1.5}l3 3M${x + 1.5} ${y - 1.5}l-3 3" stroke="#f6e9b8" stroke-width=".6"/>`;
        }
    }
    return s;
};
const potLeaves = () => {
    let s = '';
    for (let x = 17; x <= 47; x += 6) s += `<path d="M${x} 93c-3.2-6-3.2-12 0-18 3.2 6 3.2 12 0 18z" fill="#7d9c7f" stroke="#5c7a5f" stroke-width=".4"/>`;
    return s;
};

/** Встроенный декор: векторные предметы с объёмом, текстурой и мягкой тенью */
export const BUILTIN = {
    candlejar: svg(60, `${shadow(30, 25)}<path d="M8 38h44v52q0 8-8 8H16q-8 0-8-8z" fill="#dfeef5" fill-opacity=".18"/>
<path d="M11 50h38v40q0 5-5 5H16q-5 0-5-5z" fill="url(#gWax)"/><ellipse cx="30" cy="50" rx="19" ry="4" fill="#f9efd7"/><ellipse cx="30" cy="50.5" rx="14" ry="2.4" fill="#e6d3a6"/>
<rect x="29" y="42" width="2" height="9" rx="1" fill="#2b2420"/><path d="M30 24c6.5 8 5.5 16 0 17.5-5.5-1.5-6.5-9.5 0-17.5z" fill="url(#gFlame)"/><path d="M30 32c3 3.5 2.4 7 0 7s-3-3.5 0-7z" fill="#fffbe6"/>
<path d="M8 38h44v52q0 8-8 8H16q-8 0-8-8z" fill="url(#gGlass)" stroke="#c7dde8" stroke-opacity=".6"/><ellipse cx="30" cy="38" rx="22" ry="3.5" fill="none" stroke="#d6e9f2" stroke-opacity=".8"/>
<path d="M12.5 44v44" stroke="#fff" stroke-opacity=".7" stroke-width="2.4" stroke-linecap="round"/><path d="M48 46v38" stroke="#fff" stroke-opacity=".3" stroke-width="1.6" stroke-linecap="round"/><path d="M10 93h40" stroke="#fff" stroke-opacity=".45"/>`),
    candle: svg(44, `${shadow(22, 18)}<path d="M22 8c8 10 6 19 0 20-6-1-8-10 0-20z" fill="url(#gFlame)"/><path d="M22 16c3 4 2 8 0 8s-3-4 0-8z" fill="#fffbe6"/>
<rect x="21" y="27" width="2" height="8" fill="#2b2420"/><path d="M12 36h20v34H12z" fill="url(#gWax)"/><ellipse cx="22" cy="36" rx="10" ry="2.8" fill="#fff9ea"/><path d="M14 38q1 10 3 10t2-10" fill="#fff9ea"/>
<path d="M16 70h12l2 8H14z" fill="url(#gBrass)"/><path d="M20 78h4v12h-4z" fill="url(#gBrass)"/><path d="M22 84c-8 0-14 3-14 8h28c0-5-6-8-14-8z" fill="url(#gBrass)"/><path d="M36 86c8-2 8 8 0 8" stroke="url(#gBrass)" stroke-width="3" fill="none"/><ellipse cx="22" cy="92" rx="15" ry="2.5" fill="#f4dc8e" opacity=".8"/>`),
    cactus: svg(62, `${shadow(31, 24)}<path d="M25 52h-8a8 8 0 0 1-8-8V33a5.5 5.5 0 0 1 11 0v6h5z" fill="url(#gCactus)"/>
<path d="M37 46h9a8 8 0 0 0 8-8V28a5.5 5.5 0 0 0-11 0v10h-6z" fill="url(#gCactus)"/><rect x="21" y="10" width="21" height="66" rx="10.5" fill="url(#gCactus)"/>
<path d="M26.5 12v62M31.5 10v66M36.5 12v62" stroke="#173a22" stroke-opacity=".45" fill="none"/>${tufts()}
<circle cx="31.5" cy="9" r="4.5" fill="#e65f8a"/><circle cx="31.5" cy="9" r="2" fill="#ffd1df"/>
<path d="M12 72h38l-5 26c0 2-2 3-4 3H21c-2 0-4-1-4-3z" fill="url(#gCream)" filter="url(#fGrain)"/><rect x="9" y="66" width="44" height="9" rx="3" fill="url(#gCream)"/>${potLeaves()}
<ellipse cx="31" cy="66" rx="20" ry="2.5" fill="#6b5a3e"/><path d="M14 67l3-1M22 67l3-1M30 67l3-1M38 67l3-1" stroke="#9b8a6a" stroke-width="1.5"/><path d="M9 74h44" stroke="#fff" stroke-opacity=".4"/>`),
    plant: svg(72, `${shadow(36, 24)}<g stroke="#245a30" stroke-width="1">
<path d="M36 70C30 44 34 22 36 10c4 14 8 34 0 60z" fill="url(#gLeaf)"/><path d="M36 70C18 62 8 44 10 28c16 6 26 22 26 42z" fill="url(#gLeaf)"/>
<path d="M36 70c18-8 28-26 26-42C46 34 36 50 36 70z" fill="url(#gLeaf)"/><path d="M34 72C20 74 6 66 4 52c14 0 26 8 30 20z" fill="url(#gLeaf)"/><path d="M38 72c14 2 28-6 30-20-14 0-26 8-30 20z" fill="url(#gLeaf)"/></g>
<path d="M36 70V14M36 66 14 34M36 66l22-32M34 70 10 56M38 70l24-14" stroke="#1f4a2a" stroke-opacity=".45" fill="none"/><path d="M33 34q4-14 9-18" stroke="#fff" stroke-opacity=".3" stroke-width="2" fill="none"/>
<path d="M17 68h38l-4 28c0 2-2 3-4 3H25c-2 0-4-1-4-3z" fill="url(#gCeramic)" filter="url(#fGrain)"/><rect x="14" y="64" width="44" height="9" rx="3" fill="url(#gCeramic)"/><path d="M19 84h34" stroke="#6f8f86" stroke-width="5" opacity=".75"/><ellipse cx="36" cy="65" rx="21" ry="2.4" fill="#4b3a2a"/>`),
    cat: svg(66, `${shadow(33, 24)}<path d="M46 94c18 2 20-14 11-24" stroke="url(#gCat)" stroke-width="7" fill="none" stroke-linecap="round"/>
<path d="M13 96C9 68 18 50 33 50s24 18 20 46z" fill="url(#gCat)"/><path d="M15 39V13l12 9h12l12-9v26a19 15 0 0 1-36 0z" fill="url(#gCat)"/><path d="M19 16l7 6M47 16l-7 6" stroke="#9a7f96" stroke-width="2" opacity=".55"/>
<ellipse cx="26" cy="35" rx="3.2" ry="3.6" fill="#f6d34a"/><ellipse cx="40" cy="35" rx="3.2" ry="3.6" fill="#f6d34a"/><rect x="25" y="32" width="2" height="7" rx="1" fill="#111"/><rect x="39" y="32" width="2" height="7" rx="1" fill="#111"/>
<path d="M31 42h4l-2 2.5z" fill="#d78a9a"/><path d="M22 74q4 11 2 20M30 52q8 6 6 14" stroke="#fff" stroke-opacity=".16" stroke-width="3" fill="none"/><path d="M12 88h42" stroke="#caa04a" stroke-width="3" opacity=".8"/>`),
    statue: svg(58, `${shadow(29, 22)}<rect x="10" y="90" width="38" height="8" rx="1.5" fill="url(#gMarble)"/><rect x="14" y="85" width="30" height="6" rx="1.5" fill="url(#gMarble)"/>
<path d="M44 12v76" stroke="#8a6a3b" stroke-width="2"/><path d="M44 5l-3 8h6z" fill="#c9a24a"/>
<g filter="url(#fMarble)"><path d="M26 30c-8 0-12 6-12 14l-3 40h36l-3-40c0-8-4-14-12-14z" fill="url(#gMarble)"/>
<ellipse cx="29" cy="20" rx="7.5" ry="9" fill="url(#gMarble)"/><path d="M20 20q1-13 9-13t9 13l-3-4q-6-3-12 0z" fill="#b9b2a0"/><path d="M29 5q6 0 6 6" stroke="#8d8776" fill="none"/></g>
<path d="M20 46q6 14 3 38M26 46q4 16 2 38M32 46q2 16-1 38M16 60q-3 10-2 24" stroke="#8d8776" stroke-opacity=".6" fill="none"/><path d="M14 52q-4 6-2 14" stroke="#fff" stroke-opacity=".5" fill="none" stroke-width="2"/>
<ellipse cx="42" cy="54" rx="6" ry="13" fill="url(#gMarble)" stroke="#8d8776" stroke-opacity=".7"/><circle cx="42" cy="54" r="2.5" fill="#bfb8a6"/>`),
    globe: svg(66, `${shadow(33, 22)}<path d="M33 66v20" stroke="url(#gBrass)" stroke-width="5"/><rect x="14" y="88" width="38" height="10" rx="3" fill="url(#gWood)" filter="url(#fGrain)"/><path d="M16 86h34l-3 5H19z" fill="url(#gBrass)"/>
<circle cx="33" cy="40" r="27" fill="url(#gSphere)"/><path d="M14 30q12-12 22-5t-4 14-14 4zM36 50q14-5 15 3t-12 13z" fill="#8fc07a"/><path d="M10 40h46M33 13c-12 14-12 40 0 54M33 13c12 14 12 40 0 54" stroke="#fff" stroke-opacity=".25" fill="none"/>
<path d="M54 14a33 33 0 0 1-44 52" stroke="url(#gBrass)" stroke-width="3.5" fill="none"/><ellipse cx="24" cy="26" rx="7" ry="4" transform="rotate(-35 24 26)" fill="#fff" opacity=".4"/>`),
    vase: svg(60, `${shadow(30, 20)}<g stroke="#8a6a3b" stroke-width="1.2" fill="none"><path d="M30 50C24 34 16 22 14 8M30 50C30 32 30 20 30 4M30 50C36 34 44 22 46 8M28 50C20 40 12 36 6 30M32 50C40 40 48 36 54 30"/></g>
<g fill="#ecdcbc" opacity=".95"><ellipse cx="14" cy="9" rx="5" ry="9"/><ellipse cx="30" cy="6" rx="5" ry="10"/><ellipse cx="46" cy="9" rx="5" ry="9"/><ellipse cx="6" cy="30" rx="4" ry="7" transform="rotate(-50 6 30)"/><ellipse cx="54" cy="30" rx="4" ry="7" transform="rotate(50 54 30)"/></g>
<path d="M22 46h16c4 8 12 18 11 32-1 14-8 20-19 20s-18-6-19-20c-1-14 7-24 11-32z" fill="url(#gTeal)" filter="url(#fGrain)"/><ellipse cx="30" cy="46" rx="8" ry="2.5" fill="#0f3436"/><path d="M20 66q10 6 20 0" stroke="#fff" stroke-opacity=".25" fill="none" stroke-width="3"/><path d="M19 58q-2 14 4 28" stroke="#fff" stroke-opacity=".3" stroke-width="2.5" fill="none"/>`),
    hourglass: svg(44, `${shadow(22, 17)}<rect x="4" y="6" width="36" height="7" rx="2" fill="url(#gWood)" filter="url(#fGrain)"/><rect x="4" y="87" width="36" height="7" rx="2" fill="url(#gWood)" filter="url(#fGrain)"/>
<path d="M10 13h24c0 18-8 24-10 37 2 13 10 19 10 37H10c0-18 8-24 10-37-2-13-10-19-10-37z" fill="url(#gGlass)" stroke="#9ec4d8" stroke-opacity=".6"/>
<path d="M13 16h18c-1 8-5 12-9 17-4-5-8-9-9-17z" fill="#e8c27a" opacity=".4"/><path d="M22 52v22" stroke="#e8c27a" stroke-width="1.4"/><path d="M12 86h20c-1-8-5-13-10-17-5 4-9 9-10 17z" fill="#e8c27a"/><path d="M13 20q0 12 6 20" stroke="#fff" stroke-opacity=".6" stroke-width="2" fill="none"/>
<path d="M4 6v88M40 6v88" stroke="url(#gWood)" stroke-width="3"/>`),
    teacup: svg(64, `${shadow(32, 26)}<path d="M26 40q-3-8 2-12M34 40q-3-9 3-14M42 40q-3-8 2-12" stroke="#fff" stroke-opacity=".35" stroke-width="2" fill="none" stroke-linecap="round"/>
<ellipse cx="32" cy="92" rx="28" ry="6" fill="url(#gCeramic)"/><ellipse cx="32" cy="90" rx="16" ry="3" fill="#dcd6c8"/>
<path d="M12 52h40c0 22-8 36-20 36S12 74 12 52z" fill="url(#gCeramic)" filter="url(#fGrain)"/><ellipse cx="32" cy="52" rx="20" ry="4" fill="#6b3f26"/><ellipse cx="32" cy="51" rx="20" ry="3.4" fill="none" stroke="#fff" stroke-opacity=".6"/>
<path d="M51 58c10-2 10 14-2 14" stroke="#e9e3d4" stroke-width="3.5" fill="none"/><path d="M16 62q16 6 32 0" stroke="#6f8f86" stroke-width="3" fill="none" opacity=".7"/><path d="M17 58q0 14 7 24" stroke="#fff" stroke-opacity=".55" stroke-width="2.5" fill="none"/>`),
    cranes: svg(70, `<g stroke="#e8dcc4" stroke-opacity=".7" stroke-width=".7"><path d="M12 0v26M35 0v44M58 0v18"/></g>
<g><path d="M4 28l8-4 8 4-8 8z" fill="url(#gPaper)"/><path d="M12 24l-7 -6 7 6zM12 36l9 12-9-8z" fill="#e8c9a0"/><path d="M20 28l6-5-3 8z" fill="#d9b98a"/>
<path d="M26 46l9-4 9 4-9 9z" fill="#f4b6b0"/><path d="M35 42l-8-6 8 6zM35 55l9 12-9-8z" fill="#e69a94"/><path d="M44 46l6-5-3 8z" fill="#d98a84"/>
<path d="M50 20l8-4 8 4-8 8z" fill="#bcd6e8"/><path d="M58 16l-7-6 7 6zM58 28l9 12-9-8z" fill="#9ec0d8"/><path d="M66 20l5-5-2 8z" fill="#86a9c2"/></g>`),
    stars: svg(60, `<g stroke="#e8dcc4" stroke-opacity=".7" stroke-width=".7"><path d="M12 0v20M30 0v46M48 0v30"/></g>
<g fill="url(#gGold)" stroke="#a97a1c" stroke-width=".6"><path d="M12 22l2.6 5.4 6 .8-4.4 4.2 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.4-4.2 6-.8z"/><path d="M30 48l3.4 7 7.6 1.1-5.5 5.4 1.3 7.6-6.8-3.6-6.8 3.6 1.3-7.6-5.5-5.4 7.6-1.1z"/><path d="M48 32l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z"/></g>`),
};

/** Категории и свойства встроенных предметов. height — высота на полке в пикселях (до 150) */
const META = {
    candle: { cat: 'candles', height: 92, glow: '#ffb347' },
    candlejar: { cat: 'candles', height: 68, glow: '#ffb347' },
    cactus: { cat: 'plants', height: 112 },
    plant: { cat: 'plants', height: 112 },
    vase: { cat: 'plants', height: 112 },
    cat: { cat: 'figures', height: 104 },
    statue: { cat: 'figures', height: 148 },
    globe: { cat: 'figures', height: 108 },
    hourglass: { cat: 'figures', height: 96 },
    teacup: { cat: 'figures', height: 70 },
    cranes: { cat: 'hanging', height: 110, hang: true },
    stars: { cat: 'hanging', height: 100, hang: true },
};
const CATEGORIES = ['candles', 'figures', 'plants', 'hanging', 'other'];

/** Свойства предмета на полке: высота, свечение, подвеска, название */
export function decorMeta(item) {
    if (item.type === 'gap') return { height: 150, name: t('decor_gap') };
    if (item.type === 'pack') {
        const entry = pack.get(item.id);
        return entry ? { height: entry.height ?? 110, glow: entry.glow, hang: entry.hang, thread: !!entry.hang, name: (settings().lang === 'en' && entry.name_en) || entry.name || entry.id } : null;
    }
    if (META[item.type]) return { ...META[item.type], name: t(`decor_${item.type}`) };
    return { height: 110, name: t('decor_custom'), hang: item.hang, thread: item.hang };
}

export function decorArt(item) {
    const box = el('span', 'stbs-art');
    if (item.type === 'gap') return box;
    if (BUILTIN[item.type]) {
        box.innerHTML = BUILTIN[item.type];
        return box;
    }
    const src = item.type === 'pack' ? pack.get(item.id)?.src : item.src;
    if (!src) return box;
    const img = el('img');
    img.src = src;
    img.alt = '';
    img.draggable = false;
    box.append(img);
    return box;
}

/** Окно предмета на полке: размер и удаление */
export function openDecorMenu(key, onChange) {
    const { Popup, POPUP_TYPE } = ctx();
    const item = settings().decor[key];
    const meta = decorMeta(item) ?? { name: '' };
    const content = el('div', 'stbs-card stbs-compact stbs-center');
    const popup = new Popup(content, POPUP_TYPE.DISPLAY, '', {});
    const preview = el('div', 'stbs-decorpreview');
    preview.append(decorArt(item));
    const slider = el('input', 'stbs-slider');
    slider.type = 'range';
    slider.min = '0.5';
    slider.max = '1.5';
    slider.step = '0.05';
    slider.value = String(item.scale ?? 1);
    slider.setAttribute('aria-label', t('decorSize'));
    slider.addEventListener('input', () => {
        item.scale = Math.round(Number(slider.value) * 100) / 100;
        save();
        onChange();
    });
    const remove = button('fa-trash', t('removeDecorBtn'), async () => {
        delete settings().decor[key];
        save();
        await popup.completeCancelled();
        onChange(true);
    }, true);
    remove.classList.add('stbs-danger');
    const actions = el('div', 'stbs-actions stbs-center');
    actions.append(remove);
    content.append(el('h3', '', meta.name), preview, el('small', '', t('decorSize')), slider, actions);
    popup.show();
}

export function openDecorPicker(onChange) {
    const { Popup, POPUP_TYPE } = ctx();
    const content = el('div', 'stbs-card');
    const popup = new Popup(content, POPUP_TYPE.DISPLAY, '', { allowVerticalScrolling: true });

    function add(item) {
        addDecor(item);
        onChange();
        toastr.success(t('decorAdded'));
    }

    function view() {
        const sections = new Map(CATEGORIES.map(c => [c, []]));
        const tile = (item, label) => {
            const node = el('button', 'stbs-tile menu_button');
            node.type = 'button';
            node.append(decorArt(item), el('span', '', label));
            node.addEventListener('click', () => add(item));
            return node;
        };
        for (const type of Object.keys(BUILTIN)) sections.get(META[type].cat).push(tile({ type }, t(`decor_${type}`)));
        for (const entry of pack.values()) {
            const cat = sections.has(entry.category) ? entry.category : 'other';
            sections.get(cat).push(tile({ type: 'pack', id: entry.id }, decorMeta({ type: 'pack', id: entry.id }).name));
        }
        sections.get('other').push(tile({ type: 'gap' }, t('decor_gap')));
        for (const src of settings().myDecor) {
            const wrap = el('div', 'stbs-mine');
            wrap.append(tile({ type: 'custom', src }, t('decor_custom')), button('fa-trash', t('removeFromList'), () => {
                settings().myDecor = settings().myDecor.filter(s => s !== src);
                save();
                view();
            }));
            sections.get('other').push(wrap);
        }

        const upload = fileButton(t('uploadDecor'), 'image/png,image/webp', async (file) => {
            try {
                settings().myDecor.push(await uploadImage(file, 'decor'));
                save();
                view();
            } catch (error) {
                console.error('[Bookshelf] decor', error);
                toastr.error(t('coverError'));
            }
        });
        content.replaceChildren(el('h3', '', t('decor')));
        for (const [cat, tiles] of sections) {
            if (!tiles.length) continue;
            const grid = el('div', 'stbs-picker');
            grid.append(...tiles);
            content.append(el('b', '', t(`cat_${cat}`)), grid);
        }
        content.append(el('small', '', t('decorHint')), upload);
    }

    view();
    popup.show();
}

export function openStylePicker(onChange) {
    const { Popup, POPUP_TYPE } = ctx();
    const content = el('div', 'stbs-card');
    const popup = new Popup(content, POPUP_TYPE.DISPLAY, '', {});
    const grid = el('div', 'stbs-picker');
    for (const style of STYLES) {
        const tile = el('button', 'stbs-tile menu_button');
        tile.type = 'button';
        const swatch = el('div', 'stbs-swatch');
        swatch.dataset.style = style;
        tile.append(swatch, el('span', '', t(`style_${style}`)));
        tile.setAttribute('aria-pressed', String(settings().shelfStyle === style));
        tile.addEventListener('click', () => {
            settings().shelfStyle = style;
            save();
            onChange();
            popup.completeCancelled();
        });
        grid.append(tile);
    }
    content.append(el('h3', '', t('shelfStyle')), grid);
    popup.show();
}
