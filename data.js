import { STRINGS } from './i18n.js';

const MODULE = 'ayrissa_bookshelf';

export const STATUSES = ['', 'roleplay', 'planned', 'finished', 'dropped'];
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
        img.draggable = false;
        box.append(img);
    }
    if (!sources.length) box.append(el('i', 'fa-solid fa-users'));
    return box;
}

/** Уменьшает картинку и сохраняет её на сервере таверны */
export async function uploadImage(file, prefix) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 600 / Math.max(bitmap.width, bitmap.height));
    const canvas = el('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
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

export const formatRating = (value) => Number(value).toFixed(2).replace(/0$/, '').replace(/\.0$/, '');

export function stars(value) {
    const node = el('span', 'stbs-starbar', '★★★★★');
    node.style.setProperty('--fill', `${(value || 0) * 20}%`);
    node.setAttribute('aria-hidden', 'true');
    return node;
}
