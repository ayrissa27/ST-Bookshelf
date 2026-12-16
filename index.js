import { openGroupById } from '../../../group-chats.js';
import { ctx, save, settings, t, stripExt, bookKey, custom, titleOf, authorOf, genreOf, el, button } from './data.js';
import { drawShelves, resetShelfCache } from './shelf.js';
import { openDecorPicker, openStylePicker, loadPack } from './decor.js';
import { openCard } from './card.js';

const ACTIVE = 'stbs-active';

let books = [];
let loadToken = 0;
let classicView = false;
let showHidden = false;
let query = '';
let opening = false;

async function fetchBooks() {
    const { getRequestHeaders, characters, groups } = ctx();
    // Без параметра max сервер отдаёт все чаты
    const response = await fetch('/api/chats/recent', {
        method: 'POST',
        headers: getRequestHeaders(),
        body: JSON.stringify({ metadata: true }),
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
        const members = group ? characters.filter(c => group.members?.includes(c.avatar)) : [character];
        const tagIds = ctx().tagMap[group?.id ?? character.avatar] ?? [];
        return {
            file,
            tags: tagIds.map(id => ctx().tags.find(tag => tag.id === id)?.name).filter(Boolean),
            worlds: [...new Set([item.chat_metadata?.world_info, ...members.map(c => c.data?.extensions?.world)].filter(Boolean))],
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

function showCard(book) {
    openCard(book, {
        books,
        openBook,
        onChange(deleted) {
            if (deleted) books.splice(books.indexOf(deleted), 1);
            render();
        },
    });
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
        && `${titleOf(b)} ${b.file} ${b.owner} ${authorOf(b)} ${genreOf(b)} ${custom(b).series ?? ''}`.toLocaleLowerCase().includes(needle));

    root.querySelector('.stbs-count').textContent = t('count', books.length - hiddenCount);
    const toggle = root.querySelector('.stbs-hidden-toggle');
    toggle.hidden = !hiddenCount;
    toggle.querySelector('span').textContent = showHidden ? t('backToShelf') : t('showHidden', hiddenCount);

    drawShelves(root.querySelector('.stbs-shelves'), books, needle || showHidden ? list : null,
        { open: openBook, card: showCard, change: render });
    const message = root.querySelector('.stbs-message');
    message.textContent = list.length ? '' : t(needle ? 'notFound' : showHidden ? 'noHidden' : 'empty');
}

async function mount(chat) {
    const root = el('div', 'stbs');
    root.lang = settings().lang;
    root.dataset.style = settings().shelfStyle;
    resetShelfCache();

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
        button('fa-palette', t('shelfStyle'), () => openStylePicker(applyStyle)),
        button('fa-chess-knight', t('decor'), () => openDecorPicker(render)),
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

function applyStyle() {
    const root = document.querySelector('.stbs');
    if (root) root.dataset.style = settings().shelfStyle;
}

function unmount() {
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

    const spineLabel = el('label', 'checkbox_label');
    const spineBox = el('input');
    spineBox.type = 'checkbox';
    spineBox.checked = settings().spineTitles;
    spineBox.addEventListener('change', () => { settings().spineTitles = spineBox.checked; save(); render(); });
    spineLabel.append(spineBox, el('span', '', t('spineTitles')));

    body.append(enabledLabel, spineLabel, langLabel);
    panel.append(head, body);
    document.getElementById('extensions_settings2')?.append(panel);
}

jQuery(async () => {
    const { eventSource, eventTypes } = ctx();
    addSettingsPanel();
    await loadPack();

    const chat = document.getElementById('chat');
    new MutationObserver(sync).observe(chat, { childList: true });
    sync();

    // Скрытие и карточка книги сохраняются после переименования чата или персонажа
    eventSource.on(eventTypes.CHAT_RENAMED, ({ avatarId, groupId, oldFileName, newFileName }) => {
        const make = (name) => bookKey({ group: groupId, avatar: avatarId, file: stripExt(name) });
        for (const store of [settings().hidden, settings().books, settings().favorites]) {
            moveKey(store, make(oldFileName), make(newFileName));
        }
        renameInLayout(key => key === make(oldFileName) ? make(newFileName) : key);
        save();
    });
    eventSource.on(eventTypes.CHARACTER_RENAMED, (oldAvatar, newAvatar) => {
        const prefix = `char:${oldAvatar}/`;
        for (const store of [settings().hidden, settings().books, settings().favorites]) {
            for (const key of Object.keys(store).filter(k => k.startsWith(prefix))) {
                moveKey(store, key, `char:${newAvatar}/${key.slice(prefix.length)}`);
            }
        }
        moveKey(settings().cycles, oldAvatar, newAvatar);
        renameInLayout(key => key.startsWith(prefix) ? `char:${newAvatar}/${key.slice(prefix.length)}` : key);
        save();
    });
});

function moveKey(store, from, to) {
    if (!(from in store) || from === to) return;
    store[to] = store[from];
    delete store[from];
}

function renameInLayout(rename) {
    const { layout } = settings();
    layout.fav = layout.fav.map(rename);
    layout.main = layout.main.map(rename);
}
