import { ctx, save, settings, t, el, button, fileButton, uploadImage, STYLES } from './data.js';
import { addDecor } from './shelf.js';

const svg = (w, body) => `<svg viewBox="0 0 ${w} 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>
<linearGradient id="gWax" x1="0" x2="1"><stop offset="0" stop-color="#cdb98f"/><stop offset=".45" stop-color="#fff6e2"/><stop offset="1" stop-color="#c3ae82"/></linearGradient>
<radialGradient id="gGlow"><stop offset="0" stop-color="#ffd27a" stop-opacity=".6"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
<linearGradient id="gFlame" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff8a1f"/><stop offset=".6" stop-color="#ffc247"/><stop offset="1" stop-color="#fff2b8"/></linearGradient>
<linearGradient id="gBrass" x1="0" x2="1"><stop offset="0" stop-color="#7a5a22"/><stop offset=".4" stop-color="#e6c670"/><stop offset="1" stop-color="#6d4f1c"/></linearGradient>
<linearGradient id="gCactus" x1="0" x2="1"><stop offset="0" stop-color="#2f6b3c"/><stop offset=".4" stop-color="#6fb56c"/><stop offset="1" stop-color="#2a5d36"/></linearGradient>
<linearGradient id="gClay" x1="0" x2="1"><stop offset="0" stop-color="#9c4f2c"/><stop offset=".45" stop-color="#d98558"/><stop offset="1" stop-color="#8e4526"/></linearGradient>
<linearGradient id="gCeramic" x1="0" x2="1"><stop offset="0" stop-color="#b9b3a6"/><stop offset=".4" stop-color="#fbf8f0"/><stop offset="1" stop-color="#aaa497"/></linearGradient>
<linearGradient id="gLeaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7bc47f"/><stop offset="1" stop-color="#2d6a3a"/></linearGradient>
<linearGradient id="gCat" x1="0" x2="1"><stop offset="0" stop-color="#16141a"/><stop offset=".35" stop-color="#4a4452"/><stop offset="1" stop-color="#121016"/></linearGradient>
<linearGradient id="gMarble" x1="0" x2="1"><stop offset="0" stop-color="#a9a496"/><stop offset=".4" stop-color="#f4f1e8"/><stop offset="1" stop-color="#97917f"/></linearGradient>
<radialGradient id="gSphere" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#8cc3e6"/><stop offset=".6" stop-color="#3a78a6"/><stop offset="1" stop-color="#1c4568"/></radialGradient>
<linearGradient id="gTeal" x1="0" x2="1"><stop offset="0" stop-color="#1f5a5c"/><stop offset=".4" stop-color="#4fa3a0"/><stop offset="1" stop-color="#1a4d50"/></linearGradient>
<linearGradient id="gWood" x1="0" x2="1"><stop offset="0" stop-color="#5a3a1f"/><stop offset=".5" stop-color="#a87444"/><stop offset="1" stop-color="#4f3219"/></linearGradient>
<linearGradient id="gGlass" x1="0" x2="1"><stop offset="0" stop-color="#cfe6f2" stop-opacity=".35"/><stop offset=".4" stop-color="#ffffff" stop-opacity=".6"/><stop offset="1" stop-color="#9ec4d8" stop-opacity=".3"/></linearGradient>
</defs>${body}</svg>`;

const shadow = (cx, rx) => `<ellipse cx="${cx}" cy="97" rx="${rx}" ry="3" fill="#000" opacity=".35"/>`;

/** Встроенный декор: векторные рисунки с объёмом и тенью, чтобы не зависеть от внешних файлов */
export const BUILTIN = {
    candle: svg(44, `${shadow(22, 19)}<circle cx="22" cy="22" r="22" fill="url(#gGlow)"/>
<path d="M22 8c8 10 6 19 0 20-6-1-8-10 0-20z" fill="url(#gFlame)"/><path d="M22 17c3 4 2 8 0 8s-3-4 0-8z" fill="#fffbe6"/>
<rect x="21" y="27" width="2" height="8" fill="#2b2420"/><path d="M11 36h22v54q-11 5-22 0z" fill="url(#gWax)"/>
<ellipse cx="22" cy="36" rx="11" ry="3" fill="#fff9ea"/><path d="M14 37q1 11 3.5 11t2.5-11" fill="#fff9ea"/>
<path d="M5 90h34l-3 7H8z" fill="url(#gBrass)"/><ellipse cx="22" cy="90" rx="17" ry="2.5" fill="#f0d98a"/>`),
    cactus: svg(62, `${shadow(31, 24)}<path d="M26 52h-8a8 8 0 0 1-8-8V33a5.5 5.5 0 0 1 11 0v6h5z" fill="url(#gCactus)"/>
<path d="M36 46h9a8 8 0 0 0 8-8V28a5.5 5.5 0 0 0-11 0v10h-6z" fill="url(#gCactus)"/>
<rect x="22" y="10" width="19" height="64" rx="9.5" fill="url(#gCactus)"/><path d="M28 14v56M31.5 12v60M35 14v56" stroke="#1f4a2a" stroke-opacity=".35" fill="none"/>
<path d="M27 20l-4-2M36 24l4-2M27 40l-4-2M36 48l4-2M27 58l-4-2M14 36l-3-2M49 30l3-2" stroke="#f3ecd2" stroke-width="1.2"/>
<circle cx="31.5" cy="9" r="4.5" fill="#e65f8a"/><circle cx="31.5" cy="9" r="2" fill="#ffd1df"/>
<path d="M13 70h36l-5 28H18z" fill="url(#gClay)"/><rect x="10" y="65" width="42" height="10" rx="2.5" fill="url(#gClay)"/><rect x="10" y="65" width="42" height="3" rx="1.5" fill="#f0b48b" opacity=".7"/>`),
    plant: svg(72, `${shadow(36, 24)}<g stroke="#245a30" stroke-width="1.2">
<path d="M36 70C30 44 34 22 36 10c4 14 8 34 0 60z" fill="url(#gLeaf)"/>
<path d="M36 70C18 62 8 44 10 28c16 6 26 22 26 42z" fill="url(#gLeaf)"/>
<path d="M36 70c18-8 28-26 26-42C46 34 36 50 36 70z" fill="url(#gLeaf)"/>
<path d="M34 72C20 74 6 66 4 52c14 0 26 8 30 20z" fill="url(#gLeaf)"/>
<path d="M38 72c14 2 28-6 30-20-14 0-26 8-30 20z" fill="url(#gLeaf)"/></g>
<path d="M36 70V14M36 66 14 34M36 66l22-32" stroke="#1f4a2a" stroke-opacity=".5" fill="none"/>
<path d="M17 68h38l-4 31H21z" fill="url(#gCeramic)"/><rect x="14" y="64" width="44" height="9" rx="3" fill="url(#gCeramic)"/><path d="M19 83h34" stroke="#6f8f86" stroke-width="5" opacity=".8"/>`),
    cat: svg(66, `${shadow(33, 24)}<path d="M46 94c18 2 20-14 11-24" stroke="url(#gCat)" stroke-width="7" fill="none" stroke-linecap="round"/>
<path d="M13 96C9 68 18 50 33 50s24 18 20 46z" fill="url(#gCat)"/>
<path d="M15 39V13l12 9h12l12-9v26a19 15 0 0 1-36 0z" fill="url(#gCat)"/><path d="M19 16l7 6M47 16l-7 6" stroke="#8a6f86" stroke-width="2" opacity=".6"/>
<ellipse cx="26" cy="35" rx="3.2" ry="3.6" fill="#f6d34a"/><ellipse cx="40" cy="35" rx="3.2" ry="3.6" fill="#f6d34a"/><rect x="25" y="32" width="2" height="7" rx="1" fill="#111"/><rect x="39" y="32" width="2" height="7" rx="1" fill="#111"/>
<path d="M31 42h4l-2 2.5z" fill="#d78a9a"/><path d="M22 76q4 10 2 18" stroke="#fff" stroke-opacity=".15" stroke-width="3" fill="none"/>`),
    statue: svg(56, `${shadow(28, 22)}<rect x="8" y="82" width="40" height="16" rx="2" fill="url(#gMarble)"/><rect x="12" y="76" width="32" height="8" rx="2" fill="url(#gMarble)"/>
<path d="M28 34c-11 0-16 8-15 18l5 24h20l5-24c1-10-4-18-15-18z" fill="url(#gMarble)"/>
<path d="M19 78q-3-14-1-24M37 78q3-14 1-24" stroke="#8f8878" stroke-opacity=".5" fill="none"/>
<ellipse cx="28" cy="20" rx="11" ry="13" fill="url(#gMarble)"/><path d="M18 18q4-10 12-8 6 1 8 8-8-5-12-1-6-2-8 1z" fill="#8f8878" opacity=".55"/>
<rect x="23" y="30" width="10" height="9" fill="#cfc9b8"/>`),
    globe: svg(66, `${shadow(33, 22)}<path d="M33 66v20" stroke="url(#gBrass)" stroke-width="5"/><rect x="14" y="88" width="38" height="10" rx="3" fill="url(#gWood)"/><path d="M16 86h34l-3 5H19z" fill="url(#gBrass)"/>
<circle cx="33" cy="40" r="27" fill="url(#gSphere)"/><path d="M14 30q12-12 22-5t-4 14-14 4zM36 50q14-5 15 3t-12 13z" fill="#8fc07a"/><path d="M10 40h46M33 13c-12 14-12 40 0 54M33 13c12 14 12 40 0 54" stroke="#fff" stroke-opacity=".25" fill="none"/>
<path d="M54 14a33 33 0 0 1-44 52" stroke="url(#gBrass)" stroke-width="3.5" fill="none"/><ellipse cx="24" cy="26" rx="7" ry="4" transform="rotate(-35 24 26)" fill="#fff" opacity=".35"/>`),
    vase: svg(60, `${shadow(30, 20)}<g stroke="#8a6a3b" stroke-width="1.3" fill="none"><path d="M30 50C24 34 16 22 14 8M30 50C30 32 30 20 30 4M30 50C36 34 44 22 46 8M28 50C20 40 12 36 6 30M32 50C40 40 48 36 54 30"/></g>
<g fill="#e8d6b5" opacity=".95"><ellipse cx="14" cy="9" rx="5" ry="9"/><ellipse cx="30" cy="6" rx="5" ry="10"/><ellipse cx="46" cy="9" rx="5" ry="9"/><ellipse cx="6" cy="30" rx="4" ry="7" transform="rotate(-50 6 30)"/><ellipse cx="54" cy="30" rx="4" ry="7" transform="rotate(50 54 30)"/></g>
<path d="M22 46h16c4 8 12 18 11 32-1 14-8 20-19 20s-18-6-19-20c-1-14 7-24 11-32z" fill="url(#gTeal)"/><ellipse cx="30" cy="46" rx="8" ry="2.5" fill="#0f3436"/><path d="M20 66q10 6 20 0" stroke="#fff" stroke-opacity=".25" fill="none" stroke-width="3"/>`),
    hourglass: svg(44, `${shadow(22, 17)}<rect x="4" y="6" width="36" height="7" rx="2" fill="url(#gWood)"/><rect x="4" y="87" width="36" height="7" rx="2" fill="url(#gWood)"/>
<path d="M10 13h24c0 18-8 24-10 37 2 13 10 19 10 37H10c0-18 8-24 10-37-2-13-10-19-10-37z" fill="url(#gGlass)" stroke="#9ec4d8" stroke-opacity=".6"/>
<path d="M13 16h18c-1 8-5 12-9 17-4-5-8-9-9-17z" fill="#e8c27a" opacity=".35"/><path d="M22 52v22" stroke="#e8c27a" stroke-width="1.4"/><path d="M12 86h20c-1-8-5-13-10-17-5 4-9 9-10 17z" fill="#e8c27a"/>
<path d="M4 6v88M40 6v88" stroke="url(#gWood)" stroke-width="3"/>`),
    teacup: svg(64, `${shadow(32, 26)}<path d="M26 40q-3-8 2-12M34 40q-3-9 3-14M42 40q-3-8 2-12" stroke="#fff" stroke-opacity=".35" stroke-width="2" fill="none" stroke-linecap="round"/>
<ellipse cx="32" cy="92" rx="28" ry="6" fill="url(#gCeramic)"/><ellipse cx="32" cy="90" rx="16" ry="3" fill="#dcd6c8"/>
<path d="M12 52h40c0 22-8 36-20 36S12 74 12 52z" fill="url(#gCeramic)"/><ellipse cx="32" cy="52" rx="20" ry="4" fill="#6b3f26"/><ellipse cx="32" cy="51" rx="20" ry="3.4" fill="none" stroke="#fff" stroke-opacity=".6"/>
<path d="M51 58c10-2 10 14-2 14" stroke="#e9e3d4" stroke-width="3.5" fill="none"/><path d="M16 62q16 6 32 0" stroke="#6f8f86" stroke-width="3" fill="none" opacity=".7"/>`),
};

export function decorArt(item) {
    const box = el('span', 'stbs-art');
    if (item.type === 'gap') return box;
    if (BUILTIN[item.type]) {
        box.innerHTML = BUILTIN[item.type];
    } else {
        const img = el('img');
        img.src = item.src;
        img.alt = '';
        img.draggable = false;
        box.append(img);
    }
    return box;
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
        const grid = el('div', 'stbs-picker');
        const tile = (item, label) => {
            const node = el('button', 'stbs-tile menu_button');
            node.type = 'button';
            node.append(decorArt(item), el('span', '', label));
            node.addEventListener('click', () => add(item));
            return node;
        };
        for (const type of Object.keys(BUILTIN)) grid.append(tile({ type }, t(`decor_${type}`)));
        grid.append(tile({ type: 'gap' }, t('decor_gap')));

        for (const src of settings().myDecor) {
            const wrap = el('div', 'stbs-mine');
            wrap.append(tile({ type: 'custom', src }, t('decor_custom')), button('fa-trash', t('removeFromList'), () => {
                settings().myDecor = settings().myDecor.filter(s => s !== src);
                save();
                view();
            }));
            grid.append(wrap);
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
        content.replaceChildren(el('h3', '', t('decor')), grid, el('small', '', t('decorHint')), upload);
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
