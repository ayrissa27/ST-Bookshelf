import { ctx, save, settings, t, el, button, uploadImage } from './data.js';
import { addDecor } from './shelf.js';

const svg = (w, body) => `<svg viewBox="0 0 ${w} 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;

/** Встроенный декор: простые рисунки, чтобы не зависеть от внешних картинок */
export const BUILTIN = {
    candle: svg(44, '<path d="M22 8c9 11 6 21 0 22-6-1-9-11 0-22z" fill="#ffb347"/><path d="M22 18c4 6 3 11 0 11s-4-5 0-11z" fill="#fff3b0"/><path d="M22 30v7" stroke="#333" stroke-width="2"/><rect x="10" y="36" width="24" height="56" rx="4" fill="#f1e3c6"/><path d="M10 40q6 16 9 3t15 2v-5z" fill="#fff5df"/><rect x="4" y="92" width="36" height="8" rx="3" fill="#8a6d3b"/>'),
    cactus: svg(60, '<rect x="22" y="14" width="18" height="60" rx="9" fill="#4f8a55"/><path d="M24 52h-7a7 7 0 0 1-7-7V34a5 5 0 0 1 10 0v8h4zM38 46h8V30a5 5 0 0 1 10 0v17a9 9 0 0 1-9 9h-9z" fill="#4f8a55"/><path d="M31 18v52M15 36v8M51 32v12" stroke="#a9d18e" stroke-dasharray="2 5"/><path d="M12 72h38l-6 28H18z" fill="#c4704a"/><rect x="10" y="68" width="42" height="9" rx="2" fill="#d98a62"/>'),
    plant: svg(70, '<g fill="#5c9962"><ellipse cx="35" cy="30" rx="10" ry="24"/><ellipse cx="18" cy="46" rx="9" ry="21" transform="rotate(-42 18 46)"/><ellipse cx="52" cy="46" rx="9" ry="21" transform="rotate(42 52 46)"/></g><path d="M35 14v56M35 66 14 38M35 66l22-28" stroke="#315c38" fill="none"/><path d="M16 66h38l-5 34H21z" fill="#e8ddc8"/><path d="M18 78h34" stroke="#6f8f86" stroke-width="5"/>'),
    cat: svg(66, '<path d="M48 92c14 2 18-12 12-20" stroke="#2f2b33" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M14 98c-4-26 4-46 18-46s22 20 18 46z" fill="#3a3540"/><path d="M16 40V14l11 9h10l11-9v26a16 14 0 0 1-32 0z" fill="#3a3540"/><circle cx="26" cy="36" r="2.5" fill="#f2c94c"/><circle cx="38" cy="36" r="2.5" fill="#f2c94c"/><rect x="8" y="96" width="50" height="4" fill="#8a6d3b"/>'),
    statue: svg(52, '<circle cx="26" cy="20" r="11" fill="#d9d4c7"/><path d="M26 32c-12 0-16 10-15 20l6 24h18l6-24c1-10-3-20-15-20z" fill="#d9d4c7"/><path d="M20 38q6 20 2 36" stroke="#b5ad9c" fill="none" stroke-width="2"/><rect x="11" y="76" width="30" height="8" fill="#bdb5a3"/><rect x="6" y="84" width="40" height="16" rx="2" fill="#8f887a"/>'),
    globe: svg(64, '<circle cx="32" cy="42" r="26" fill="#4a7fa5"/><path d="M14 32q12-12 22-6t-4 14-14 2zM34 50q14-4 14 4t-12 12z" fill="#8fb573"/><path d="M50 16a32 32 0 0 1-40 48" stroke="#b8923f" stroke-width="4" fill="none"/><path d="M28 72v18" stroke="#b8923f" stroke-width="5"/><rect x="12" y="90" width="34" height="10" rx="3" fill="#8a6d3b"/>'),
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

        const file = el('input', 'text_pole');
        file.type = 'file';
        file.accept = 'image/png,image/webp';
        file.addEventListener('change', async () => {
            if (!file.files[0]) return;
            try {
                const src = await uploadImage(file.files[0], 'decor');
                settings().myDecor.push(src);
                save();
                view();
            } catch (error) {
                console.error('[Bookshelf] decor', error);
                toastr.error(t('coverError'));
            }
        });
        const label = el('label', 'stbs-field');
        label.append(el('span', '', t('uploadDecor')), file);
        content.replaceChildren(el('h3', '', t('decor')), grid, label);
    }

    view();
    popup.show();
}
