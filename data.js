import { STRINGS } from './i18n.js';

const MODULE = 'ayrissa_bookshelf';

export const STATUSES = ['', 'roleplay', 'planned', 'finished', 'dropped'];
export const STYLES = ['wood', 'cabinet', 'glass', 'stone', 'minimal'];
export const ctx = () => SillyTavern.getContext();
export const save = () => ctx().saveSettingsDebounced();

export function settings() {
    const store = ctx().extensionSettings;
    store[MODULE] ??= {};
    const data = store[MODULE];
    data.enabled ??= true;
    data.lang ??= 'ru';
    data.hidden ??= {};
    data.books ??= {};
    data.cycles ??= {};
    data.favorites ??= {};
    data.layout ??= { fav: [], main: [] };
    data.decor ??= {};
    data.myDecor ??= [];
    data.spineTitles ??= true;
    data.shelfStyle ??= 'wood';
    return data;
}

export function t(key, n) {
    const text = (STRINGS[settings().lang] ?? STRINGS.ru)[key] ?? key;
    return text.replace('{n}', n);
}

export const stripExt = (name) => String(name ?? '').replace(/\.jsonl$/, '');
export const bookKey = ({ group, avatar, file }) => `${group ? 'group:' + group : 'char:' + avatar}/${file}`;

/** То, что пользователь изменил вручную */
export const custom = (book) => settings().books[bookKey(book)] ?? {};
export const titleOf = (book) => custom(book).title || book.file;
export const authorOf = (book) => custom(book).author || book.author;
export const genreOf = (book) => custom(book).genre || book.tags.join(', ');
export const worldOf = (book) => custom(book).world || book.worlds.join(', ');

export function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

export function button(icon, label, onClick, showLabel = false) {
    const node = el('button', 'stbs-btn menu_button');
    node.type = 'button';
    node.title = label;
    node.setAttribute('aria-label', label);
    node.append(el('i', `fa-solid ${icon}`));
    if (showLabel) node.append(el('span', '', label));
    node.addEventListener('click', onClick);
    return node;
}

/** Явная кнопка выбора файла вместо обычного поля */
export function fileButton(label, accept, onFile) {
    const wrap = el('span', 'stbs-file');
    const input = el('input');
    input.type = 'file';
    input.accept = accept;
    input.hidden = true;
    const pick = button('fa-upload', label, () => input.click(), true);
    pick.classList.add('stbs-upload');
    input.addEventListener('change', async () => {
        const file = input.files[0];
        input.value = '';
        if (file) await onFile(file);
    });
    wrap.append(pick, input);
    return wrap;
}

export function cover(book) {
    const box = el('span', 'stbs-cover');
    const own = custom(book).cover;
    const sources = own ? [own] : book.covers.map(a => `/characters/${encodeURIComponent(a)}`);
    if (sources.length > 1) box.classList.add('stbs-collage');
    for (const src of sources) {
        const img = el('img');
        img.src = src;
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.draggable = false;
        box.append(img);
    }
    if (!sources.length) box.append(el('i', 'fa-solid fa-users'));
    return box;
}

export async function fileToCanvas(file) {
    const bitmap = await createImageBitmap(file);
    const canvas = el('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    return canvas;
}

/** Сохраняет холст на сервере таверны, возвращает адрес картинки */
export async function uploadCanvas(source, prefix, maxSide = 600) {
    const scale = Math.min(1, maxSide / Math.max(source.width, source.height));
    const canvas = el('canvas');
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));
    canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
    const [header, image] = canvas.toDataURL('image/webp', 0.9).split(',');
    const format = header.includes('image/webp') ? 'webp' : 'png';
    const response = await fetch('/api/images/upload', {
        method: 'POST',
        headers: ctx().getRequestHeaders(),
        body: JSON.stringify({ image, format, ch_name: 'bookshelf', filename: `${prefix}_${Date.now()}` }),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const { path } = await response.json();
    return '/' + path.replace(/\\/g, '/').replace(/^\//, '').split('/').map(encodeURIComponent).join('/');
}

export const uploadImage = async (file, prefix) => uploadCanvas(await fileToCanvas(file), prefix);

export const formatRating = (value) => Number(value).toFixed(2).replace(/0$/, '').replace(/\.0$/, '');

export function stars(value) {
    const node = el('span', 'stbs-starbar', '★★★★★');
    node.style.setProperty('--fill', `${(value || 0) * 20}%`);
    node.setAttribute('aria-hidden', 'true');
    return node;
}
