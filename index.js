import { openGroupById } from '../../../group-chats.js';
import { ctx, save, settings, t, stripExt, bookKey, custom, titleOf, authorOf, genreOf, el, button, cover } from './data.js';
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

function bookElement(book) {
    const cell = el('div', 'stbs-cell');
    const node = el('button', 'stbs-book');
    node.type = 'button';
    node.title = `${titleOf(book)}\n${book.owner}\n${t('pages', book.messages)}`;
    node.append(cover(book), el('span', 'stbs-booktitle', titleOf(book)));
    const { status } = custom(book);
    if (status) node.append(el('span', `stbs-dot stbs-status-${status}`));
    node.addEventListener('click', () => openBook(book));
    node.addEventListener('contextmenu', (event) => {
        event.preventDefault();
        showCard(book);
    });
    cell.append(node, el('span', 'stbs-plate', authorOf(book) || book.owner));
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
        && `${titleOf(b)} ${b.file} ${b.owner} ${authorOf(b)} ${genreOf(b)} ${custom(b).series ?? ''}`.toLocaleLowerCase().includes(needle));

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

    // Скрытие и карточка книги сохраняются после переименования чата или персонажа
    eventSource.on(eventTypes.CHAT_RENAMED, ({ avatarId, groupId, oldFileName, newFileName }) => {
        const make = (name) => bookKey({ group: groupId, avatar: avatarId, file: stripExt(name) });
        for (const store of [settings().hidden, settings().books]) {
            moveKey(store, make(oldFileName), make(newFileName));
        }
        save();
    });
    eventSource.on(eventTypes.CHARACTER_RENAMED, (oldAvatar, newAvatar) => {
        const prefix = `char:${oldAvatar}/`;
        for (const store of [settings().hidden, settings().books]) {
            for (const key of Object.keys(store).filter(k => k.startsWith(prefix))) {
                moveKey(store, key, `char:${newAvatar}/${key.slice(prefix.length)}`);
            }
        }
        moveKey(settings().cycles, oldAvatar, newAvatar);
        save();
    });
});

function moveKey(store, from, to) {
    if (!(from in store) || from === to) return;
    store[to] = store[from];
    delete store[from];
}
