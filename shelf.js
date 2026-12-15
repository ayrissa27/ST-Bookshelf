import { ctx, save, settings, t, bookKey, custom, titleOf, el, cover } from './data.js';
import { decorArt } from './decor.js';

const DECOR = 'decor:';
const colors = new Map();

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
    // Ключи скрытых чатов тоже остаются на своих местах
    settings().layout = order;
    save();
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

const thickness = (messages) => Math.min(46, 24 + Math.round(Math.sqrt(messages)));

function bookNode(book, handlers) {
    const view = custom(book).view || 'cover';
    const node = el('button', `stbs-item stbs-book stbs-view-${view}`);
    node.type = 'button';
    node.setAttribute('aria-label', titleOf(book));
    if (view === 'cover') {
        node.append(cover(book));
    } else {
        if (view === 'spine') node.style.width = `${thickness(book.messages)}px`;
        else node.style.height = `${thickness(book.messages)}px`;
        paintSpine(node, custom(book).cover || (book.covers[0] && `/characters/${encodeURIComponent(book.covers[0])}`));
        if (settings().spineTitles) node.append(el('span', 'stbs-spinetext', titleOf(book)));
    }
    const { status } = custom(book);
    if (status) node.append(el('span', `stbs-dot stbs-status-${status}`));
    node.addEventListener('click', () => handlers.open(book));
    node.addEventListener('contextmenu', (event) => {
        event.preventDefault();
        handlers.card(book);
    });
    return node;
}

function decorNode(key, handlers) {
    const item = settings().decor[key];
    const node = el('button', `stbs-item stbs-decor stbs-decor-${item.type}`);
    node.type = 'button';
    node.setAttribute('aria-label', t(`decor_${item.type}`));
    node.append(decorArt(item));
    const remove = async (event) => {
        event.preventDefault();
        if (!await ctx().Popup.show.confirm(t('removeDecor'), t(`decor_${item.type}`))) return;
        delete settings().decor[key];
        save();
        handlers.change();
    };
    node.addEventListener('click', remove);
    node.addEventListener('contextmenu', remove);
    return node;
}

function draggable(node, key, books, handlers) {
    node.draggable = true;
    node.dataset.key = key;
    node.addEventListener('dragstart', (event) => {
        event.dataTransfer.setData('text/stbs', key);
        event.dataTransfer.effectAllowed = 'move';
        node.classList.add('stbs-dragging');
    });
    node.addEventListener('dragend', () => node.classList.remove('stbs-dragging'));
}

function dropZone(shelf, zone, books, handlers) {
    shelf.addEventListener('dragover', (event) => {
        if (event.dataTransfer.types.includes('text/stbs')) event.preventDefault();
    });
    shelf.addEventListener('drop', (event) => {
        const key = event.dataTransfer.getData('text/stbs');
        if (!key) return;
        event.preventDefault();
        event.stopPropagation();
        // Ищем первый предмет, перед которым оказался курсор (по строкам, затем слева направо)
        const items = [...shelf.querySelectorAll('.stbs-item')];
        const next = items.find((item) => {
            const r = item.getBoundingClientRect();
            const slot = (item.closest('.stbs-pile') ?? item).getBoundingClientRect();
            return event.clientY < slot.bottom + 40 && event.clientX < r.left + r.width / 2;
        });
        const last = items.filter(i => i.getBoundingClientRect().top < event.clientY).at(-1);
        const rowEnded = next && last && next.getBoundingClientRect().top > event.clientY;
        if (rowEnded) move(books, key, zone, last.dataset.key, true);
        else move(books, key, zone, next?.dataset.key, false);
        handlers.change();
    });
}

/** Соседние лежащие книги складываются в стопку */
function fill(shelf, keys, byKey, books, handlers, canDrag) {
    let pile = null;
    let height = 0;
    for (const key of keys) {
        const book = byKey.get(key);
        const node = book ? bookNode(book, handlers) : decorNode(key, handlers);
        if (canDrag) draggable(node, key, books, handlers);
        if (book && custom(book).view === 'lying') {
            const size = thickness(book.messages);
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
        fill(shelf, filtered.map(bookKey), byKey, books, handlers, false);
        root.replaceChildren(shelf);
        return;
    }
    const visible = (keys) => keys.filter(k => k.startsWith(DECOR) || !settings().hidden[k]);
    const nodes = [];
    for (const [zone, label] of [['fav', t('favorites')], ['main', t('allBooks')]]) {
        const keys = visible(order[zone]);
        const shelf = makeShelf(label);
        fill(shelf, keys, byKey, books, handlers, true);
        if (zone === 'fav' && !keys.length) shelf.append(el('span', 'stbs-hint', t('favHint')));
        dropZone(shelf, zone, books, handlers);
        nodes.push(el('div', 'stbs-shelflabel', label), shelf);
    }
    root.replaceChildren(...nodes);
}
