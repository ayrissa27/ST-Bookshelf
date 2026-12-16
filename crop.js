import { ctx, t, el, button, fileButton, fileToCanvas } from './data.js';

const MIN = 20;
const HANDLES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

/** Редактор обрезки корешка. Возвращает холст с вырезанным фрагментом или null */
export async function cropSpine(file) {
    // Размер подстраивается под экран, чтобы редактор не выходил за края на телефоне
    const VIEW_W = Math.max(160, Math.min(300, window.innerWidth - 48));
    const VIEW_H = Math.max(200, Math.min(380, Math.round(window.innerHeight * 0.42)));
    let source = await fileToCanvas(file);
    let result = null;
    let scale = 1;
    let frame = { x: 0, y: 0, w: 0, h: 0 };

    const { Popup, POPUP_TYPE } = ctx();
    const view = el('canvas', 'stbs-cropview');
    const box = el('div', 'stbs-crop');
    const frameNode = el('div', 'stbs-frame');
    for (const h of HANDLES) {
        const handle = el('span', `stbs-handle stbs-h-${h}`);
        handle.dataset.h = h;
        frameNode.append(handle);
    }
    box.append(view, frameNode);

    function layout() {
        scale = Math.min(VIEW_W / source.width, VIEW_H / source.height);
        view.width = Math.round(source.width * scale);
        view.height = Math.round(source.height * scale);
        view.getContext('2d').drawImage(source, 0, 0, view.width, view.height);
        box.style.width = `${view.width}px`;
        box.style.height = `${view.height}px`;
        const w = Math.max(MIN, view.width * 0.3);
        const h = view.height * 0.8;
        frame = { x: (view.width - w) / 2, y: (view.height - h) / 2, w, h };
        place();
    }

    function place() {
        Object.assign(frameNode.style, {
            left: `${frame.x}px`, top: `${frame.y}px`, width: `${frame.w}px`, height: `${frame.h}px`,
        });
        // Затемнение вне рамки: вырез в наложении по координатам рамки
        const { x, y, w, h } = frame;
        box.style.setProperty('--hole', `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${x}px ${y}px, ${x}px ${y + h}px, ${x + w}px ${y + h}px, ${x + w}px ${y}px, ${x}px ${y}px)`);
    }

    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

    frameNode.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        const mode = event.target.dataset.h ?? 'move';
        const start = { ...frame, px: event.clientX, py: event.clientY };
        frameNode.setPointerCapture(event.pointerId);
        const onMove = (e) => {
            const dx = e.clientX - start.px;
            const dy = e.clientY - start.py;
            const next = { x: start.x, y: start.y, w: start.w, h: start.h };
            if (mode === 'move') {
                next.x = clamp(start.x + dx, 0, view.width - start.w);
                next.y = clamp(start.y + dy, 0, view.height - start.h);
            }
            if (mode.includes('w')) {
                next.x = clamp(start.x + dx, 0, start.x + start.w - MIN);
                next.w = start.x + start.w - next.x;
            }
            if (mode.includes('e')) next.w = clamp(start.w + dx, MIN, view.width - start.x);
            if (mode.includes('n')) {
                next.y = clamp(start.y + dy, 0, start.y + start.h - MIN);
                next.h = start.y + start.h - next.y;
            }
            if (mode.includes('s')) next.h = clamp(start.h + dy, MIN, view.height - start.y);
            frame = next;
            place();
        };
        const onUp = () => {
            frameNode.removeEventListener('pointermove', onMove);
            frameNode.removeEventListener('pointerup', onUp);
            frameNode.removeEventListener('pointercancel', onUp);
        };
        frameNode.addEventListener('pointermove', onMove);
        frameNode.addEventListener('pointerup', onUp);
        frameNode.addEventListener('pointercancel', onUp);
    });

    function rotate() {
        const turned = el('canvas');
        turned.width = source.height;
        turned.height = source.width;
        const context = turned.getContext('2d');
        context.translate(turned.width, 0);
        context.rotate(Math.PI / 2);
        context.drawImage(source, 0, 0);
        source = turned;
        layout();
    }

    const content = el('div', 'stbs-card stbs-cropcard');
    const popup = new Popup(content, POPUP_TYPE.DISPLAY, '', { allowVerticalScrolling: true });
    const done = button('fa-check', t('done'), () => {
        const out = el('canvas');
        out.width = Math.max(1, Math.round(frame.w / scale));
        out.height = Math.max(1, Math.round(frame.h / scale));
        out.getContext('2d').drawImage(source, frame.x / scale, frame.y / scale, out.width, out.height, 0, 0, out.width, out.height);
        result = out;
        popup.completeCancelled();
    }, true);
    const actions = el('div', 'stbs-actions stbs-center');
    actions.append(
        button('fa-rotate-right', t('rotate'), rotate, true),
        fileButton(t('otherPhoto'), 'image/*', async (next) => { source = await fileToCanvas(next); layout(); }),
    );
    const bottom = el('div', 'stbs-actions stbs-center stbs-sticky');
    bottom.append(button('fa-xmark', t('cancel'), () => popup.completeCancelled(), true), done);
    content.append(el('h3', '', t('cropTitle')), box, el('small', 'stbs-center', t('cropHint')), actions, bottom);

    layout();
    await popup.show();
    return result;
}
