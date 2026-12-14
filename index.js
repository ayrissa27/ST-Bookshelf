import { openGroupById } from '../../../group-chats.js';
import { STRINGS } from './i18n.js';

const MODULE = 'ayrissa_bookshelf';
const ACTIVE = 'stbs-active';

let books = [];
let loadToken = 0;
let classicView = false;
let showHidden = false;
let query = '';
let opening = false;

const ctx = () => SillyTavern.getContext();

function settings() {
    const store = ctx().extensionSettings;
    store[MODULE] ??= {};
    store[MODULE].enabled ??= true;
    store[MODULE].lang ??= 'ru';
    store[MODULE].hidden ??= {};
    return store[MODULE];
}

const save = () => ctx().saveSettingsDebounced();

function t(key, n) {
    const text = (STRINGS[settings().lang] ?? STRINGS.ru)[key] ?? key;
    return text.replace('{n}', n);
}

const stripExt = (name) => String(name ?? '').replace(/\.jsonl$/, '');
const bookKey = ({ group, avatar, file }) => `${group ? 'group:' + group : 'char:' + avatar}/${file}`;

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function button(icon, label, onClick, showLabel = false) {
    const node = el('button', 'stbs-btn menu_button');
    node.type = 'button';
    node.title = label;
    node.setAttribute('aria-label', label);
    node.append(el('i', `fa-solid ${icon}`));
    if (showLabel) node.append(el('span', '', label));
    node.addEventListener('click', onClick);
    return node;
}

async function fetchBooks() {
    const { getRequestHeaders, characters, groups } = ctx();
    // Без параметра max сервер отдаёт все чаты
    const response = await fetch('/api/chats/recent', {
        method: 'POST',
        headers: getRequestHeaders(),
        body: JSON.stringify({}),
        cache: 'no-cache',
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();

    return data.map((item) => {
        const group = item.group ? groups.find(g => g.id === item.group) : null;
        const character = item.avatar ? characters.find(c => c.avatar === item.avatar) : null;
        if (!group && !character) return null;
        const file = stripExt(item.file_name);
        const covers = group
            ? (group.members ?? []).slice(0, 4).filter(a => characters.some(c => c.avatar === a))
            : [character.avatar];
        return {
            file,
            group: group?.id ?? '',
            avatar: character?.avatar ?? '',
            owner: group?.name ?? character.name,
            author: character?.data?.creator ?? '',
            messages: item.chat_items ?? 0,
            date: ctx().timestampToMoment?.(item.last_mes)?.valueOf() ?? (Date.parse(item.last_mes) || Number(item.last_mes) || 0),
            covers,
        };
    }).filter(Boolean).sort((a, b) => b.date - a.date);
}

function cover(book) {
    const box = el('span', 'stbs-cover');
    if (book.covers.length > 1) box.classList.add('stbs-collage');
    for (const avatar of book.covers) {
        const img = el('img');
        img.src = `/characters/${encodeURIComponent(avatar)}`;
        img.alt = '';
        img.loading = 'lazy';
        img.draggable = false;
        box.append(img);
    }
    if (!book.covers.length) box.append(el('i', 'fa-solid fa-users'));
    return box;
}

async function openBook(book) {
    if (opening) return;
    opening = true;
    try {
        if (book.group) {
            await openGroupById(book.group);
            if (ctx().getCurrentChatId() !== book.file) await ctx().openGroupChat(book.group, book.file);
        } else {
            const id = ctx().characters.findIndex(c => c.avatar === book.avatar);
            if (id === -1) throw new Error('Character not found');
            await ctx().selectCharacterById(id);
            if (ctx().getCurrentChatId() !== book.file) await ctx().openCharacterChat(book.file);
        }
    } catch (error) {
        console.error('[Bookshelf]', error);
        toastr.error(`${t('openError')}: ${error.message}`);
    } finally {
        opening = false;
    }
}

function closeMenu() {
    document.querySelector('.stbs-menu')?.remove();
}

function openMenu(book, x, y) {
    closeMenu();
    const menu = el('div', 'stbs-menu');
    const hidden = !!settings().hidden[bookKey(book)];
    menu.append(el('b', '', book.file));
    menu.append(el('small', '', [book.owner, book.author, t('pages', book.messages)].filter(Boolean).join(', ')));
    menu.append(button('fa-book-open', t('open'), () => { closeMenu(); openBook(book); }, true));
    menu.append(button(hidden ? 'fa-eye' : 'fa-eye-slash', t(hidden ? 'unhide' : 'hide'), () => {
        if (hidden) delete settings().hidden[bookKey(book)];
        else settings().hidden[bookKey(book)] = true;
        save();
        closeMenu();
        render();
    }, true));
    menu.addEventListener('click', e => e.stopPropagation());
    document.body.append(menu);
    const rect = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(x, window.innerWidth - rect.width - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(y, window.innerHeight - rect.height - 8))}px`;
}

function bookElement(book) {
    const cell = el('div', 'stbs-cell');
    const node = el('button', 'stbs-book');
    node.type = 'button';
    node.title = `${book.file}\n${book.owner}\n${t('pages', book.messages)}`;
    node.append(cover(book), el('span', 'stbs-booktitle', book.file));
    node.addEventListener('click', () => openBook(book));
    node.addEventListener('contextmenu', (event) => {
        event.preventDefault();
        const rect = node.getBoundingClientRect();
        // С клавиатуры (Shift+F10) координат мыши нет
        openMenu(book, event.clientX || rect.right, event.clientY || rect.top);
    });
    cell.append(node, el('span', 'stbs-plate', book.owner));
    return cell;
}

/** Перерисовывает только книги и счётчики, не трогая поле поиска */
function render() {
    const root = document.querySelector('.stbs');
    if (!root || root.dataset.state !== 'ready') return;
    const { hidden } = settings();
    const hiddenCount = books.filter(b => hidden[bookKey(b)]).length;
    if (!hiddenCount) showHidden = false;
    const needle = query.trim().toLocaleLowerCase();
    const list = books.filter(b => !!hidden[bookKey(b)] === showHidden
        && `${b.file} ${b.owner} ${b.author}`.toLocaleLowerCase().includes(needle));

    root.querySelector('.stbs-count').textContent = t('count', books.length - hiddenCount);
    const toggle = root.querySelector('.stbs-hidden-toggle');
    toggle.hidden = !hiddenCount;
    toggle.querySelector('span').textContent = showHidden ? t('backToShelf') : t('showHidden', hiddenCount);

    const shelves = root.querySelector('.stbs-shelves');
    shelves.replaceChildren(...list.map(bookElement));
    const message = root.querySelector('.stbs-message');
    message.textContent = list.length ? '' : t(needle ? 'notFound' : showHidden ? 'noHidden' : 'empty');
}

async function mount(chat) {
    const root = el('div', 'stbs');
    root.lang = settings().lang;

    const header = el('div', 'stbs-header');
    const heading = el('div', 'stbs-heading');
    heading.append(el('h2', '', t('title')), el('small', 'stbs-count'));
    const search = el('input', 'stbs-search text_pole');
    search.type = 'search';
    search.placeholder = t('search');
    search.setAttribute('aria-label', t('search'));
    search.value = query;
    search.addEventListener('input', () => { query = search.value; render(); });
    const hiddenToggle = button('fa-eye-slash', t('showHidden', 0), () => { showHidden = !showHidden; render(); }, true);
    hiddenToggle.classList.add('stbs-hidden-toggle');
    hiddenToggle.hidden = true;
    header.append(
        heading,
        search,
        hiddenToggle,
        button('fa-comment-dots', t('temporary'), () => {
            // Нажимаем родную кнопку таверны на скрытом стартовом экране
            chat.querySelector('.welcomePanel .openTemporaryChat')?.click();
        }),
        button('fa-rotate', t('refresh'), () => remount()),
        button('fa-list', t('classic'), () => { classicView = true; sync(); }),
    );

    const message = el('div', 'stbs-message', t('loading'));
    message.setAttribute('role', 'status');
    root.append(header, message, el('div', 'stbs-shelves'));
    chat.classList.add(ACTIVE);
    chat.prepend(root);
    chat.scrollTop = 0;

    const token = ++loadToken;
    try {
        const result = await fetchBooks();
        if (token !== loadToken) return;
        books = result;
        root.dataset.state = 'ready';
        render();
    } catch (error) {
        console.error('[Bookshelf]', error);
        message.textContent = t('loadError');
    }
}

function unmount() {
    closeMenu();
    document.querySelector('.stbs')?.remove();
    document.getElementById('chat')?.classList.remove(ACTIVE);
}

function remount() {
    unmount();
    sync();
}

/** Приводит экран в соответствие: полка есть только на стартовом экране */
function sync() {
    const chat = document.getElementById('chat');
    if (!chat) return;
    const panel = chat.querySelector(':scope > .welcomePanel');
    const shelf = chat.querySelector(':scope > .stbs');
    const reopen = chat.querySelector(':scope > .stbs-reopen');

    if (!panel || !settings().enabled) {
        if (shelf || chat.classList.contains(ACTIVE)) unmount();
        reopen?.remove();
        if (!panel) classicView = false;
        return;
    }
    if (classicView) {
        if (shelf) unmount();
        if (!reopen) {
            const back = button('fa-book', t('toShelf'), () => { classicView = false; sync(); }, true);
            back.classList.add('stbs-reopen');
            chat.prepend(back);
        }
        return;
    }
    reopen?.remove();
    if (!shelf) mount(chat);
}

function addSettingsPanel() {
    document.getElementById('stbs-settings')?.remove();
    const panel = el('div', 'inline-drawer');
    panel.id = 'stbs-settings';
    const head = el('div', 'inline-drawer-toggle inline-drawer-header');
    head.append(el('b', '', t('settings')), el('div', 'inline-drawer-icon fa-solid fa-circle-chevron-down down'));
    const body = el('div', 'inline-drawer-content');

    const enabledLabel = el('label', 'checkbox_label');
    const checkbox = el('input');
    checkbox.type = 'checkbox';
    checkbox.checked = settings().enabled;
    checkbox.addEventListener('change', () => { settings().enabled = checkbox.checked; save(); sync(); });
    enabledLabel.append(checkbox, el('span', '', t('enabled')));

    const langLabel = el('label', '', t('language'));
    const select = el('select', 'text_pole');
    select.append(new Option('Русский', 'ru'), new Option('English', 'en'));
    select.value = settings().lang;
    select.addEventListener('change', () => {
        settings().lang = select.value;
        save();
        addSettingsPanel();
        document.querySelector('.stbs-reopen')?.remove();
        remount();
    });
    langLabel.append(select);

    body.append(enabledLabel, langLabel);
    panel.append(head, body);
    document.getElementById('extensions_settings2')?.append(panel);
}

jQuery(() => {
    const { eventSource, eventTypes } = ctx();
    addSettingsPanel();

    const chat = document.getElementById('chat');
    new MutationObserver(sync).observe(chat, { childList: true });
    sync();

    // Скрытый чат остаётся скрытым после переименования
    eventSource.on(eventTypes.CHAT_RENAMED, ({ avatarId, groupId, oldFileName, newFileName }) => {
        const make = (name) => bookKey({ group: groupId, avatar: avatarId, file: stripExt(name) });
        const { hidden } = settings();
        if (!hidden[make(oldFileName)]) return;
        delete hidden[make(oldFileName)];
        hidden[make(newFileName)] = true;
        save();
    });

    document.addEventListener('click', closeMenu);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
    chat.addEventListener('scroll', closeMenu);
});
