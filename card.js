import { deleteCharacterChatByName } from '../../../../script.js';
import { deleteGroupChatByName } from '../../../group-chats.js';
import {
    STATUSES, ctx, save, settings, t, bookKey, custom, titleOf, authorOf, genreOf, worldOf, el, button, cover,
    uploadImage, uploadCanvas, fileButton, stars, formatRating,
} from './data.js';
import { cropSpine } from './crop.js';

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

export async function openCard(book, { books, openBook, onChange }) {
    const { Popup, POPUP_TYPE } = ctx();
    const content = el('div', 'stbs-card');
    const popup = new Popup(content, POPUP_TYPE.DISPLAY, '', { allowVerticalScrolling: true });
    const dates = await chatDates(book);
    const close = () => popup.completeCancelled();

    function setValue(name, value) {
        const entry = { ...custom(book) };
        if (value) entry[name] = value;
        else delete entry[name];
        if (Object.keys(entry).length) settings().books[bookKey(book)] = entry;
        else delete settings().books[bookKey(book)];
        save();
        onChange();
    }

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
        const rate = el('button', 'stbs-rate menu_button');
        rate.type = 'button';
        rate.append(stars(data.rating), el('span', '', data.rating ? `${formatRating(data.rating)} / 5` : t('rate')));
        rate.addEventListener('click', rating);
        heading.append(rate);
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

        const views = el('div', 'stbs-actions stbs-views');
        views.append(el('span', '', t('view')));
        for (const [key, icon] of [['cover', 'fa-image'], ['spine', 'fa-grip-lines-vertical'], ['lying', 'fa-grip-lines']]) {
            const choice = button(icon, t(`view_${key}`), () => {
                setValue('view', key === 'cover' ? '' : key);
                view();
            }, true);
            choice.setAttribute('aria-pressed', String((data.view || 'cover') === key));
            views.append(choice);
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
            button('fa-star', t(settings().favorites[bookKey(book)] ? 'unfavorite' : 'favorite'), () => {
                if (settings().favorites[bookKey(book)]) delete settings().favorites[bookKey(book)];
                else settings().favorites[bookKey(book)] = true;
                save();
                onChange();
                view();
            }, true),
            remove,
        );

        content.replaceChildren(head, info, views);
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

    function rating() {
        let value = Number(custom(book).rating) || 0;
        const preview = el('div', 'stbs-bigstars');
        const number = el('div', 'stbs-bignumber');
        const slider = input('range', value);
        slider.className = 'stbs-slider';
        slider.min = '0';
        slider.max = '5';
        slider.step = '0.05';
        slider.value = String(value);
        slider.setAttribute('aria-label', t('myRating'));
        const set = (next) => {
            value = Math.min(5, Math.max(0, Math.round(next * 20) / 20));
            slider.value = String(value);
            preview.replaceChildren(stars(value));
            number.textContent = `${value.toFixed(2)} / 5`;
        };
        slider.addEventListener('input', () => set(Number(slider.value)));
        set(value);

        const fine = el('div', 'stbs-fine');
        fine.append(
            button('fa-minus', '−0.05', () => set(value - .05)),
            el('small', '', t('precise')),
            button('fa-plus', '+0.05', () => set(value + .05)),
        );
        const actions = el('div', 'stbs-actions stbs-center stbs-sticky');
        actions.append(
            button('fa-check', t('save'), () => { setValue('rating', value); view(); }, true),
            button('fa-xmark', t('cancel'), view, true),
            button('fa-trash', t('removeRating'), () => { setValue('rating', 0); view(); }, true),
        );
        content.replaceChildren(el('h3', '', t('myRating')), preview, number, slider, fine, actions);
    }

    function edit() {
        const data = custom(book);
        const cycle = (!book.group && settings().cycles[book.avatar]) || {};
        let newCover = data.cover ?? '';
        let spine = { src: data.spineImage ?? '', ratio: data.spineRatio ?? 0 };
        let height = data.height ?? '';

        const title = input('text', data.title, book.file);
        const author = input('text', data.author, book.author);
        const world = input('text', data.world, book.worlds.join(', '));
        const genre = input('text', data.genre, book.tags.join(', '));
        const series = input('text', data.series);
        const seriesNo = input('number', data.seriesNo);
        const cycleName = input('text', cycle.name);
        const cycleNo = input('number', cycle.no);
        const status = select(STATUSES.map(s => [s, t(s ? `status_${s}` : 'notSet')]), data.status);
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

        const saveButton = button('fa-check', t('save'), () => {
            const entry = {
                // Оценка и вид задаются в самой карточке
                rating: data.rating,
                view: data.view,
                title: title.value.trim(),
                author: author.value.trim(),
                world: world.value.trim(),
                genre: genre.value.trim(),
                series: series.value.trim(),
                seriesNo: seriesNo.value,
                status: status.value,
                // Даты храним только если они отличаются от автоматических
                start: start.value !== dates.start ? start.value : '',
                end: end.value !== dates.end ? end.value : '',
                cover: newCover,
                spineImage: spine.src,
                spineRatio: spine.src ? spine.ratio : 0,
                height,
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

        const guarded = (work) => async (file) => {
            saveButton.disabled = true;
            try {
                await work(file);
            } catch (error) {
                console.error('[Bookshelf] upload', error);
                toastr.error(t('coverError'));
            } finally {
                saveButton.disabled = false;
            }
        };

        const coverButtons = el('div', 'stbs-actions');
        coverButtons.append(
            fileButton(t('uploadCover'), 'image/*', guarded(async (file) => {
                newCover = await uploadImage(file, 'cover');
                toastr.info(t('coverReady'));
            })),
            button('fa-rotate-left', t('resetCover'), () => { newCover = ''; toastr.info(t('coverReady')); }, true),
        );

        const spineButtons = el('div', 'stbs-actions');
        spineButtons.append(
            fileButton(t('uploadSpine'), 'image/*', guarded(async (file) => {
                const cropped = await cropSpine(file);
                if (!cropped) return;
                spine = { src: await uploadCanvas(cropped, 'spine', 500), ratio: cropped.width / cropped.height };
                toastr.info(t('coverReady'));
            })),
            button('fa-trash', t('removeSpine'), () => { spine = { src: '', ratio: 0 }; toastr.info(t('coverReady')); }, true),
        );

        const heights = el('div', 'stbs-actions stbs-segment');
        const refreshHeights = () => heights.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === height)));
        for (const key of ['', 'low', 'medium', 'high']) {
            const choice = button('fa-ruler-vertical', t(`height_${key || 'auto'}`), () => { height = key; refreshHeights(); }, true);
            choice.dataset.value = key;
            heights.append(choice);
        }
        refreshHeights();

        const form = el('div', 'stbs-form');
        form.append(
            field(t('titleLabel'), title), field(t('author'), author),
            field(t('status'), status),
            field(t('world'), world), field(t('genre'), genre),
            field(t('series'), series), field(t('seriesNo'), seriesNo),
        );
        if (!book.group) form.append(field(t('cycle'), cycleName), field(t('cycleNo'), cycleNo));
        form.append(field(t('start'), start), endField);

        const media = el('div', 'stbs-media');
        media.append(
            el('b', '', t('cover')), coverButtons,
            el('b', '', t('spineSection')), spineButtons,
            el('b', '', t('height')), heights, el('small', '', t('heightHint')),
        );

        const actions = el('div', 'stbs-actions stbs-sticky');
        actions.append(saveButton, button('fa-xmark', t('cancel'), view, true));
        content.replaceChildren(form, media, ...lists, actions);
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
            delete settings().favorites[bookKey(book)];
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
