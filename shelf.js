import { ctx, save, settings, t, bookKey, custom, titleOf, el, cover } from './data.js';
import { decorArt, decorMeta, openDecorMenu } from './decor.js';

const DECOR = 'decor:';
const HEIGHTS = { low: 112, medium: 132, high: 150 };
const colors = new Map();
/** Готовые элементы переиспользуются между перерисовками: так перетаскивание не заставляет браузер заново декодировать обложки */
const cache = new Map();

export const resetShelfCache = () => cache.clear();

export function addDecor(item) {
    const id = DECOR + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    settings().decor[id] = { ...item };
    settings().layout.main.unshift(id);
    save();
}

/** Порядок всех предметов на обеих полках. Новые чаты попадают в начало нижней */
function zones(books) {
    const { layout, favorites, decor } = settings();
    const byKey = new Map(books.map(b => [bookKey(b), b]));
    const zoneOf = (key) => key.startsWith(DECOR) ? null : (favorites[key] ? 'fav' : 'main');
    const result = {};
    const seen = new Set();
    for (const zone of ['fav', 'main']) {
        result[zone] = layout[zone].filter((key) => {
            const fits = key.startsWith(DECOR) ? !!decor[key] : byKey.has(key) && zoneOf(key) === zone;
            if (!fits || seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    }
    for (const zone of ['fav', 'main']) {
        const fresh = [...byKey.keys()].filter(k => !seen.has(k) && zoneOf(k) === zone);
        fresh.forEach(k => seen.add(k));
        result[zone] = zone === 'fav' ? [...result[zone], ...fresh] : [...fresh, ...result[zone]];
    }
    return { order: result, byKey };
}

function move(books, key, zone, target, after) {
    if (key === target) return;
    const { order } = zones(books);
    order.fav = order.fav.filter(k => k !== key);
    order.main = order.main.filter(k => k !== key);
    const index = target ? order[zone].indexOf(target) : -1;
    order[zone].splice(index === -1 ? order[zone].length : index + (after ? 1 : 0), 0, key);
    if (!key.startsWith(DECOR)) {
        if (zone === 'fav') settings().favorites[key] = true;
        else delete settings().favorites[key];
    }
    settings().layout = order;
    save();
}

const hash = (text) => [...text].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) >>> 0, 7);
const thickness = (messages) => Math.min(46, 24 + Math.round(Math.sqrt(messages)));

/** Размер книги на полке по выбранному виду и высоте */
function sizeOf(book) {
    const data = custom(book);
    const view = data.view || 'cover';
    const fixed = HEIGHTS[data.height];
    if (view === 'lying') return { view, w: 134, h: thickness(book.messages) };
    if (view === 'spine') {
        const h = fixed ?? 130 + hash(bookKey(book)) % 21;
        const w = data.spineImage ? Math.round(Math.min(80, Math.max(20, h * (data.spineRatio || 0.15)))) : thickness(book.messages);
        return { view, w, h };
    }
    const h = fixed ?? 150;
    return { view, w: Math.round(h * 2 / 3), h };
}

/** Средний цвет обложки для корешка */
function paintSpine(node, src) {
    if (!src) return;
    if (!colors.has(src)) {
        colors.set(src, new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const canvas = el('canvas');
                canvas.width = canvas.height = 1;
                const context = canvas.getContext('2d');
                context.drawImage(img, 0, 0, 1, 1);
                const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
                resolve(`rgb(${Math.round(r * .65)}, ${Math.round(g * .65)}, ${Math.round(b * .65)})`);
            };
            img.onerror = () => resolve('');
            img.src = src;
        }));
    }
    colors.get(src).then(color => color && node.style.setProperty('--stbs-spine', color));
}

function bookNode(book, handlers) {
    const data = custom(book);
    const { view, w, h } = sizeOf(book);
    const node = el('button', `stbs-item stbs-book stbs-view-${view}`);
    node.type = 'button';
    node.setAttribute('aria-label', titleOf(book));
    node.style.width = `${w}px`;
    node.style.height = `${h}px`;
    // Каждый ряд должен быть высотой 150px, иначе предметы не встанут на доску
    if (view !== 'lying') node.style.marginTop = `${150 - h}px`;
    if (view === 'cover') {
        node.append(cover(book));
    } else {
        if (data.spineImage && view === 'spine') {
            node.style.backgroundImage = `url("${data.spineImage}")`;
            node.classList.add('stbs-hasimage');
        } else if (data.spineImage) {
            const img = el('img', 'stbs-lyingimage');
            img.src = data.spineImage;
            img.alt = '';
            img.draggable = false;
            Object.assign(img.style, { width: `${h}px`, height: `${w}px` });
            node.append(img);
        } else {
            paintSpine(node, data.cover || (book.covers[0] && `/characters/${encodeURIComponent(book.covers[0])}`));
            if (settings().spineTitles) node.append(el('span', 'stbs-spinetext', titleOf(book)));
        }
    }
    if (data.status) node.append(el('span', `stbs-dot stbs-status-${data.status}`));
    node.addEventListener('click', () => handlers.open(book));
    node.addEventListener('contextmenu', (event) => {
        event.preventDefault();
        handlers.card(book);
    });
    return node;
}

function decorNode(key, handlers) {
    const item = settings().decor[key];
    const meta = decorMeta(item) ?? { height: 110, name: '' };
    const height = Math.min(150, Math.round(meta.height * (item.scale ?? 1)));
    const node = el('button', `stbs-item stbs-decor stbs-decor-${item.type}`);
    node.type = 'button';
    node.setAttribute('aria-label', meta.name);
    node.style.height = `${height}px`;
    if (meta.hang) node.classList.add('stbs-hang', ...(meta.thread ? ['stbs-thread'] : []));
    else if (item.type !== 'gap') node.style.marginTop = `${150 - height}px`;
    if (meta.glow) {
        node.classList.add('stbs-glow');
        node.style.setProperty('--glow', meta.glow);
    }
    node.append(decorArt(item));
    const open = (event) => {
        event.preventDefault();
        openDecorMenu(key, () => {
            cache.delete(key);
            handlers.change();
        });
    };
    node.addEventListener('click', open);
    node.addEventListener('contextmenu', open);
    return node;
}

function addDrag(node, key) {
    node.dataset.key = key;
    node.addEventListener('dragstart', (event) => {
        event.dataTransfer.setData('text/stbs', key);
        event.dataTransfer.effectAllowed = 'move';
        node.classList.add('stbs-dragging');
        document.body.classList.add('stbs-drag');
    });
    node.addEventListener('dragend', () => {
        node.classList.remove('stbs-dragging');
        document.body.classList.remove('stbs-drag');
        document.querySelectorAll('.stbs-caret').forEach(c => c.remove());
    });
}

const signature = (book) => JSON.stringify([custom(book), book.messages, book.covers, settings().spineTitles]);

function itemFor(key, byKey, handlers) {
    const book = byKey.get(key);
    const sig = book ? signature(book) : JSON.stringify(settings().decor[key]);
    const hit = cache.get(key);
    if (hit?.sig === sig) return hit.node;
    const node = book ? bookNode(book, handlers) : decorNode(key, handlers);
    addDrag(node, key);
    cache.set(key, { sig, node });
    return node;
}

/** Где окажется предмет, если отпустить его в точке (x, y) */
function locate(shelf, x, y) {
    const items = [...shelf.querySelectorAll('.stbs-item:not(.stbs-dragging)')];
    if (!items.length) return null;
    const entries = items.map(item => ({ item, r: (item.closest('.stbs-pile') ?? item).getBoundingClientRect() }));
    const rows = new Map();
    for (const entry of entries) {
        const bottom = Math.round(entry.r.bottom);
        rows.set(bottom, [...(rows.get(bottom) ?? []), entry]);
    }
    let best = null;
    for (const [bottom, list] of rows) {
        const distance = Math.abs(y - (bottom - 75));
        if (!best || distance < best.distance) best = { distance, list };
    }
    const next = best.list.find(e => x < e.r.left + e.r.width / 2);
    if (next) return { key: next.item.dataset.key, after: false, rect: next.r };
    const last = best.list.at(-1);
    return { key: last.item.dataset.key, after: true, rect: last.r };
}

function dropZone(shelf, zone, books, handlers) {
    let frame = 0;
    shelf.addEventListener('dragover', (event) => {
        if (!event.dataTransfer.types.includes('text/stbs')) return;
        event.preventDefault();
        cancelAnimationFrame(frame);
        const { clientX, clientY } = event;
        frame = requestAnimationFrame(() => {
            const target = locate(shelf, clientX, clientY);
            let caret = shelf.querySelector('.stbs-caret');
            if (!target) return caret?.remove();
            caret ??= shelf.appendChild(el('div', 'stbs-caret'));
            const box = shelf.getBoundingClientRect();
            caret.style.left = `${(target.after ? target.rect.right + 4 : target.rect.left - 5) - box.left}px`;
            caret.style.top = `${target.rect.bottom - 150 - box.top}px`;
        });
    });
    shelf.addEventListener('drop', (event) => {
        const key = event.dataTransfer.getData('text/stbs');
        if (!key) return;
        event.preventDefault();
        cancelAnimationFrame(frame);
        const target = locate(shelf, event.clientX, event.clientY);
        move(books, key, zone, target?.key, target?.after);
        handlers.change();
    });
}

/** Соседние лежащие книги складываются в стопку */
function fill(shelf, keys, byKey, handlers, canDrag) {
    let pile = null;
    let height = 0;
    for (const key of keys) {
        const book = byKey.get(key);
        const node = itemFor(key, byKey, handlers);
        node.draggable = canDrag;
        if (book && custom(book).view === 'lying') {
            const size = sizeOf(book).h;
            if (!pile || height + size > 150) {
                pile = el('div', 'stbs-pile');
                height = 0;
                shelf.append(pile);
            }
            pile.append(node);
            height += size;
        } else {
            pile = null;
            shelf.append(node);
        }
    }
}

function makeShelf(label) {
    const shelf = el('div', 'stbs-shelf');
    shelf.setAttribute('role', 'group');
    shelf.setAttribute('aria-label', label);
    return shelf;
}

/**
 * @param {HTMLElement} root контейнер полок
 * @param {object[]} books все чаты
 * @param {object[]|null} filtered список для поиска и скрытых; null — обычная расстановка
 */
export function drawShelves(root, books, filtered, handlers) {
    const { order, byKey } = zones(books);
    if (filtered) {
        const shelf = makeShelf(t('title'));
        fill(shelf, filtered.map(bookKey), byKey, handlers, false);
        root.replaceChildren(shelf);
        return;
    }
    const visible = (keys) => keys.filter(k => k.startsWith(DECOR) || !settings().hidden[k]);
    const nodes = [];
    for (const [zone, label] of [['fav', t('favorites')], ['main', t('allBooks')]]) {
        const keys = visible(order[zone]);
        const shelf = makeShelf(label);
        fill(shelf, keys, byKey, handlers, true);
        if (zone === 'fav' && !keys.length) shelf.append(el('span', 'stbs-hint', t('favHint')));
        dropZone(shelf, zone, books, handlers);
        nodes.push(el('div', 'stbs-shelflabel', label), shelf);
    }
    root.replaceChildren(...nodes);
}
