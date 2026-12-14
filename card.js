import { deleteCharacterChatByName } from '../../../../script.js';
import { deleteGroupChatByName } from '../../../group-chats.js';
import {
    STATUSES, ctx, save, settings, t, bookKey, custom, titleOf, authorOf, genreOf, worldOf, el, button, cover,
} from './data.js';

/** Даты первого и последнего сообщения (YYYY-MM-DD) */
async function chatDates(book) {
    try {
        const response = await fetch(book.group ? '/api/chats/group/get' : '/api/chats/get', {
            method: 'POST',
            headers: ctx().getRequestHeaders(),
            body: JSON.stringify(book.group ? { id: book.file } : { avatar_url: book.avatar, file_name: book.file }),
        });
        if (!response.ok) return {};
        const messages = (await response.json()).filter?.(m => m.send_date) ?? [];
        const day = (message) => {
            const moment = message && ctx().timestampToMoment(message.send_date);
            return moment?.isValid() ? moment.format('YYYY-MM-DD') : '';
        };
        return { start: day(messages[0]), end: day(messages.at(-1)) };
    } catch (error) {
        console.warn('[Bookshelf] dates', error);
        return {};
    }
}

const showDate = (iso) => iso ? new Date(`${iso}T00:00:00`).toLocaleDateString(settings().lang) : '';
const stars = (rating) => rating ? '★'.repeat(rating) + '☆'.repeat(5 - rating) : '';

/** Другие книги той же серии или цикла, по порядку номеров */
function related(book, books) {
    const series = custom(book).series;
    const cycle = !book.group && settings().cycles[book.avatar]?.name;
    const groups = [];
    if (series) {
        groups.push([`${t('series')}: ${series}`, books
            .filter(b => custom(b).series === series)
            .map(b => [Number(custom(b).seriesNo) || 0, b])]);
    }
    if (cycle) {
        groups.push([`${t('cycle')}: ${cycle}`, books
            .filter(b => !b.group && settings().cycles[b.avatar]?.name === cycle)
            // В цикле один персонаж — одна книга: открытая или самая свежая
            .filter((b, i, all) => b.avatar === book.avatar
                ? bookKey(b) === bookKey(book)
                : all.findIndex(o => o.avatar === b.avatar) === i)
            .map(b => [Number(settings().cycles[b.avatar].no) || 0, b])]);
    }
    return groups.map(([label, list]) => [label, list.sort((a, b) => a[0] - b[0])]);
}

function input(type, value, placeholder = '') {
    const node = el('input', 'text_pole');
    node.type = type;
    node.value = value ?? '';
    node.placeholder = placeholder;
    return node;
}

function select(options, value) {
    const node = el('select', 'text_pole');
    node.append(...options.map(([key, label]) => new Option(label, key)));
    node.value = value ?? '';
    return node;
}

function field(label, control) {
    const node = el('label', 'stbs-field');
    node.append(el('span', '', label), control);
    return node;
}

/** Уменьшает картинку и сохраняет её на сервере таверны */
async function uploadCover(file) {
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
        body: JSON.stringify({ image, format, ch_name: 'bookshelf', filename: `cover_${Date.now()}` }),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const { path } = await response.json();
    return '/' + path.replace(/\\/g, '/').replace(/^\//, '').split('/').map(encodeURIComponent).join('/');
}

export async function openCard(book, { books, openBook, onChange }) {
    const { Popup, POPUP_TYPE } = ctx();
    const content = el('div', 'stbs-card');
    const popup = new Popup(content, POPUP_TYPE.DISPLAY, '', { allowVerticalScrolling: true });
    const dates = await chatDates(book);
    const close = () => popup.completeCancelled();

    function view() {
        const data = custom(book);
        const cycle = !book.group && settings().cycles[book.avatar];
        const hidden = !!settings().hidden[bookKey(book)];

        const head = el('div', 'stbs-cardhead');
        const art = el('div', 'stbs-cardcover');
        art.append(cover(book));
        const heading = el('div');
        heading.append(el('h3', '', titleOf(book)), el('div', '', authorOf(book)), el('small', '', book.owner));
        if (data.status) heading.append(el('div', `stbs-status stbs-status-${data.status}`, t(`status_${data.status}`)));
        if (data.rating) heading.append(el('div', 'stbs-stars', stars(data.rating)));
        head.append(art, heading);

        const info = el('dl', 'stbs-info');
        const rows = [
            ['pagesLabel', String(book.messages)],
            ['world', worldOf(book)],
            ['genre', genreOf(book)],
            ['series', data.series && [data.series, data.seriesNo && `№${data.seriesNo}`].filter(Boolean).join(' ')],
            ['cycle', cycle?.name && [cycle.name, cycle.no && `№${cycle.no}`].filter(Boolean).join(' ')],
            ['start', showDate(data.start || dates.start)],
            ['end', data.status === 'finished' && showDate(data.end || dates.end)],
        ];
        for (const [key, value] of rows) {
            if (value) info.append(el('dt', '', t(key)), el('dd', '', value));
        }

        const actions = el('div', 'stbs-actions');
        const remove = button('fa-trash', t('delete'), removeChat, true);
        remove.classList.add('stbs-danger');
        actions.append(
            button('fa-book-open', t('open'), async () => { await close(); openBook(book); }, true),
            button('fa-pen', t('edit'), edit, true),
            button(hidden ? 'fa-eye' : 'fa-eye-slash', t(hidden ? 'unhide' : 'hide'), () => {
                if (hidden) delete settings().hidden[bookKey(book)];
                else settings().hidden[bookKey(book)] = true;
                save();
                onChange();
                view();
            }, true),
            remove,
        );

        content.replaceChildren(head, info);
        for (const [label, list] of related(book, books)) {
            const row = el('div', 'stbs-related');
            for (const [no, other] of list) {
                const item = el('button', 'stbs-mini');
                item.type = 'button';
                item.title = titleOf(other);
                if (bookKey(other) === bookKey(book)) item.setAttribute('aria-current', 'true');
                item.append(cover(other), el('span', '', no ? `№${no}` : ''));
                item.addEventListener('click', async () => {
                    await close();
                    openCard(other, { books, openBook, onChange });
                });
                row.append(item);
            }
            content.append(el('b', '', label), row);
        }
        content.append(actions);
    }

    function edit() {
        const data = custom(book);
        const cycle = (!book.group && settings().cycles[book.avatar]) || {};
        let newCover = data.cover ?? '';

        const title = input('text', data.title, book.file);
        const author = input('text', data.author, book.author);
        const world = input('text', data.world, book.worlds.join(', '));
        const genre = input('text', data.genre, book.tags.join(', '));
        const series = input('text', data.series);
        const seriesNo = input('number', data.seriesNo);
        const cycleName = input('text', cycle.name);
        const cycleNo = input('number', cycle.no);
        const status = select(STATUSES.map(s => [s, t(s ? `status_${s}` : 'notSet')]), data.status);
        const rating = select([0, 1, 2, 3, 4, 5].map(n => [String(n || ''), n ? stars(n) : t('notSet')]), data.rating ? String(data.rating) : '');
        const start = input('date', data.start || dates.start);
        const end = input('date', data.end || dates.end);

        // Подсказки с уже существующими сериями и циклами
        const lists = [
            [series, books.map(b => custom(b).series)],
            [cycleName, Object.values(settings().cycles).map(c => c.name)],
        ].map(([control, names], i) => {
            const list = el('datalist');
            list.id = `stbs-list-${i}`;
            list.append(...[...new Set(names.filter(Boolean))].map(n => new Option(n)));
            control.setAttribute('list', list.id);
            return list;
        });

        const endField = field(t('end'), end);
        const toggleEnd = () => { endField.hidden = status.value !== 'finished'; };
        status.addEventListener('change', toggleEnd);
        toggleEnd();

        const file = input('file', '');
        file.accept = 'image/*';
        const saveButton = button('fa-check', t('save'), () => {
            const entry = {
                title: title.value.trim(),
                author: author.value.trim(),
                world: world.value.trim(),
                genre: genre.value.trim(),
                series: series.value.trim(),
                seriesNo: seriesNo.value,
                status: status.value,
                rating: Number(rating.value) || 0,
                // Даты храним только если они отличаются от автоматических
                start: start.value !== dates.start ? start.value : '',
                end: end.value !== dates.end ? end.value : '',
                cover: newCover,
            };
            const filled = Object.fromEntries(Object.entries(entry).filter(([, v]) => v));
            if (Object.keys(filled).length) settings().books[bookKey(book)] = filled;
            else delete settings().books[bookKey(book)];

            if (!book.group) {
                const name = cycleName.value.trim();
                if (name) settings().cycles[book.avatar] = { name, no: cycleNo.value };
                else delete settings().cycles[book.avatar];
            }
            save();
            onChange();
            view();
        }, true);

        file.addEventListener('change', async () => {
            if (!file.files[0]) return;
            saveButton.disabled = true;
            try {
                newCover = await uploadCover(file.files[0]);
                toastr.info(t('coverReady'));
            } catch (error) {
                console.error('[Bookshelf] cover', error);
                toastr.error(t('coverError'));
            } finally {
                saveButton.disabled = false;
            }
        });
        const resetCover = button('fa-rotate-left', t('resetCover'), () => {
            newCover = '';
            file.value = '';
            toastr.info(t('coverReady'));
        }, true);

        const form = el('div', 'stbs-form');
        form.append(
            field(t('titleLabel'), title), field(t('author'), author),
            field(t('status'), status), field(t('rating'), rating),
            field(t('world'), world), field(t('genre'), genre),
            field(t('series'), series), field(t('seriesNo'), seriesNo),
        );
        if (!book.group) form.append(field(t('cycle'), cycleName), field(t('cycleNo'), cycleNo));
        form.append(field(t('start'), start), endField, field(t('cover'), file), resetCover);

        const actions = el('div', 'stbs-actions');
        actions.append(saveButton, button('fa-xmark', t('cancel'), view, true));
        content.replaceChildren(form, ...lists, actions);
    }

    async function removeChat() {
        const confirmed = await Popup.show.confirm(t('deleteTitle'), t('deleteText'));
        if (!confirmed) return;
        try {
            if (book.group) {
                await deleteGroupChatByName(book.group, book.file);
            } else {
                const id = ctx().characters.findIndex(c => c.avatar === book.avatar);
                if (id === -1) throw new Error('Character not found');
                await deleteCharacterChatByName(String(id), book.file);
            }
            delete settings().books[bookKey(book)];
            delete settings().hidden[bookKey(book)];
            save();
            await close();
            onChange(book);
        } catch (error) {
            console.error('[Bookshelf] delete', error);
            toastr.error(t('deleteError'));
        }
    }

    view();
    popup.show();
}
