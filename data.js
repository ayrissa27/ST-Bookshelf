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
