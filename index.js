// Side Menu (liquid glass sidebar)
// - Computer: a glass rail on the left. Click ">" to expand and show labels.
// - Phone (iPhone): a glass button at the top-left. Tap it and the rail slides in.
// - Magnify: icons near the pointer zoom in (like the macOS Dock) + a small label pops up.
//   On a phone: hold a finger on the icons and slide up/down, let go to open.
// - Liquid capsule: the selected item sits in a glass capsule. When you pick another item,
//   the capsule stretches to cover both, then springs back around the new one.
(function () {
    const body = document.body;
    const holder = document.getElementById('top-settings-holder');
    if (!holder) return;

    // ===== Settings you can change =====
    const ITEMS = {
        'ai-config-button':           { label: 'AI Settings',  group: 'ai',   order: 11 },
        'sys-settings-button':        { label: 'API',          group: 'ai',   order: 12 },
        'advanced-formatting-button': { label: 'Formatting',   group: 'ai',   order: 13 },
        'WI-SP-button':               { label: 'World Info',   group: 'ai',   order: 14 },
        'rightNavHolder':             { label: 'Characters',   group: 'chat', order: 21 },
        'persona-management-button':  { label: 'Persona',      group: 'chat', order: 22 },
        'user-settings-button':       { label: 'Settings',     group: 'app',  order: 31 },
        'backgrounds-button':         { label: 'Background',   group: 'app',  order: 32 },
        'extensions-settings-button': { label: 'Extensions',   group: 'app',  order: 33 },
    };
    const GROUPS = { ai: { title: 'AI', order: 10 }, chat: { title: 'Chat', order: 20 }, app: { title: 'App', order: 30 } };

    const MAGNIFY = {
        max: 1.45,    // biggest zoom, right under the pointer
        reach: 80,    // how far (px) the zoom spreads to nearby icons
    };
    const SPRING = {
        lead:  { stiffness: 700, damping: 40 },  // edge that moves first (fast)
        trail: { stiffness: 300, damping: 20 },  // edge that follows (slower, bouncy)
        delay: 200,                              // ms before the trailing edge starts = how long it wraps both
        squeeze: 0.06,                           // capsule gets thinner when stretched
        minHeight: 0.8,                          // bounce can squash the capsule to 80% height, not more
    };
    const PHONE_WIDTH = 1000;   // same as SillyTavern's own phone layout
    // ====================================

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const phoneQuery = window.matchMedia(`(max-width: ${PHONE_WIDTH}px)`);

    body.classList.add('sm-enabled');
    if (localStorage.getItem('sm-expanded') === '1') body.classList.add('sm-expanded');

    // Glass layers live outside the menu, so the panels inside the menu are not affected
    const glass = el('div', 'sm-glass');
    const pill = el('div', 'sm-pill');
    const tip = el('div', 'sm-tip');
    const shade = el('div', 'sm-shade');          // phone: dark background behind the open rail
    const fab = el('div', 'sm-fab');              // phone: the round button at the top-left
    fab.innerHTML = '<i class="fa-solid fa-bars"></i>';
    fab.setAttribute('role', 'button');
    fab.setAttribute('aria-label', 'Menu');
    body.append(shade, tip, fab);
    // The glass and the capsule live inside the menu box, under the icons and over the settings
    // panels (the panels are inside the menu box too). So an open rail floats over a panel as real glass.
    holder.prepend(glass, pill);

    // Header: logo + title
    const header = el('div', null, 'sm-header');
    header.innerHTML = `
        <div class="sm-logo"><i class="fa-solid fa-mug-hot"></i></div>
        <div class="sm-brand sm-text"><b>SillyTavern</b><small>Side menu</small></div>`;
    holder.prepend(header);

    // Expand button: outside the menu, so it is not cut off at the edge
    const expand = el('div', 'sm-expand');
    expand.innerHTML = '<i class="fa-solid fa-chevron-right"></i>';
    expand.setAttribute('role', 'button');
    expand.setAttribute('aria-label', 'Expand menu');
    body.append(expand);
    expand.addEventListener('click', toggleExpand);
    expand.addEventListener('mouseenter', () =>
        showTip(expand, body.classList.contains('sm-expanded') ? 'Collapse' : 'Expand', true));
    expand.addEventListener('mouseleave', hideTip);

    // Group titles
    for (const [key, g] of Object.entries(GROUPS)) {
        const t = el('div', null, 'sm-group');
        t.textContent = g.title;
        t.style.order = g.order;
        t.dataset.group = key;
        holder.append(t);
    }

    // Rows
    const rows = [];
    function syncIcon(native, icon) {
        if (!native) { icon.className = 'sm-icon fa-solid fa-circle fa-fw'; return; }
        const fa = [...native.classList].filter((c) => /^fa-|^fa$/.test(c));
        icon.className = ['sm-icon', ...fa, native.classList.contains('openIcon') ? 'sm-open' : ''].join(' ').trim();
    }
    holder.querySelectorAll(':scope > .drawer').forEach((drawer) => {
        const info = ITEMS[drawer.id];
        const toggle = drawer.querySelector(':scope > .drawer-toggle');
        if (!toggle) return;
        drawer.style.order = info ? info.order : 40;
        const label = el('span', null, 'sm-label sm-text');
        label.textContent = info ? info.label : (toggle.querySelector('.drawer-icon')?.title || '');
        // Our own icon: themes restyle .drawer-icon (custom SVG masks, sizes, transform),
        // so we copy only its Font Awesome classes and draw this one instead.
        const native = toggle.querySelector('.drawer-icon');
        const icon = el('i', null, 'sm-icon');
        icon.setAttribute('aria-hidden', 'true');
        syncIcon(native, icon);
        toggle.prepend(icon);
        toggle.append(label);
        toggle.classList.add('sm-row');
        toggle.dataset.smLabel = label.textContent;
        rows.push(toggle);

        toggle.addEventListener('mouseenter', () => { if (!isPhone()) showTip(toggle, label.textContent); });
        toggle.addEventListener('click', () => {
            select(toggle);
            // SillyTavern opens/closes the panel after the click; check which state it is in
            setTimeout(updateIdle, 60);
            // phone: the rail stays open, floating over the full-screen panel
            // (it closes when you tap anywhere outside it).
        });
    });

    // ---------- Phone mode ----------
    function isPhone() { return body.classList.contains('sm-phone'); }
    // Layout: rail on big screens, button on small screens.
    // (setMode is only used by the design mockup; it is not saved and there is no setting for it.)
    let mode = 'auto';
    function setPhone() {
        const button = mode === 'button' || (mode === 'auto' && phoneQuery.matches);
        body.classList.toggle('sm-phone', button);
        if (!button) body.classList.remove('sm-rail-open');
        followLayout();
    }
    // Can be called from outside: window.SideMenu.setMode('button')
    window.SideMenu = {
        setMode(m) {
            mode = ['auto', 'button', 'rail'].includes(m) ? m : 'auto';
            setPhone();
        },
        getMode: () => mode,
    };
    phoneQuery.addEventListener('change', setPhone);

    function openRail() { body.classList.add('sm-rail-open'); followLayout(); }
    function closeRail() {
        body.classList.remove('sm-rail-open');
        hideTip();
        resetMagnify();
        followLayout();
    }
    fab.addEventListener('click', () => (body.classList.contains('sm-rail-open') ? closeRail() : openRail()));
    shade.addEventListener('click', closeRail);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isPhone()) closeRail(); });

    // ---------- 1. Magnify ----------
    const magTargets = [...rows];   // the menu rows + our own rows (added later)
    function magnifyAt(y) {
        if (reduceMotion) return;
        for (const row of magTargets) {
            const icon = row.querySelector('.sm-icon');
            const r = row.getBoundingClientRect();
            const d = Math.abs(y - (r.top + r.height / 2));
            // smooth bell curve: 1 at the pointer, 0 at "reach" px away
            const k = d >= MAGNIFY.reach ? 0 : (Math.cos((d / MAGNIFY.reach) * Math.PI) + 1) / 2;
            icon.style.setProperty('--sm-mag', (1 + (MAGNIFY.max - 1) * k).toFixed(3));
        }
    }
    function resetMagnify() {
        magTargets.forEach((r) => r.querySelector('.sm-icon').style.setProperty('--sm-mag', 1));
    }
    function rowAt(x, y) {
        const hit = document.elementFromPoint(x, y);
        return hit ? magTargets.find((r) => r.contains(hit)) : null;
    }

    // Mouse: magnify while moving over the menu
    holder.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'mouse') magnifyAt(e.clientY);
    });
    holder.addEventListener('mouseleave', () => { hideTip(); resetMagnify(); });

    // Finger: hold on an icon and slide up/down; let go to open that item
    let drag = null;
    holder.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse') return;
        const row = e.target.closest('.sm-row');
        if (!row) return;
        drag = { x: e.clientX, y: e.clientY, moved: false, row };
        magnifyAt(e.clientY);
        showTip(row, row.dataset.smLabel, true);
    });
    holder.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerType === 'mouse') return;
        if (Math.abs(e.clientY - drag.y) > 8) drag.moved = true;
        magnifyAt(e.clientY);
        const row = rowAt(e.clientX, e.clientY);
        if (row && row !== drag.row) {
            drag.row = row;
            showTip(row, row.dataset.smLabel, true);
            if (navigator.vibrate) navigator.vibrate(5);
        }
    });
    const endDrag = (e, cancel) => {
        if (!drag) return;
        const d = drag;
        drag = null;
        if (!cancel && d.moved) {
            const row = rowAt(e.clientX, e.clientY);
            if (row) row.click();
        }
        if (!cancel && !d.moved) {
            // a normal tap: the browser sends the click itself; keep the label a moment
            setTimeout(() => { hideTip(); resetMagnify(); }, 250);
            return;
        }
        hideTip();
        resetMagnify();
    };
    holder.addEventListener('pointerup', (e) => endDrag(e, false));
    holder.addEventListener('pointercancel', (e) => endDrag(e, true));

    // Label next to the icon (when collapsed; when expanded the labels are already visible)
    function showTip(target, text, always) {
        if ((!always && body.classList.contains('sm-expanded')) || !text) return hideTip();
        if (isPhone() && body.classList.contains('sm-expanded') && target !== expand) return hideTip();
        const r = target.getBoundingClientRect();
        tip.textContent = text;
        tip.style.top = (r.top + r.height / 2) + 'px';
        tip.style.left = (Math.max(r.right, holder.getBoundingClientRect().right) + 12) + 'px';
        tip.classList.remove('sm-show');
        void tip.offsetWidth; // restart the pop animation
        tip.classList.add('sm-show');
    }
    function hideTip() { tip.classList.remove('sm-show'); }

    // ---------- 2. Liquid capsule ----------
    // The capsule has a top edge and a bottom edge. Each one is a spring.
    let selected = null;
    const top = { x: 0, v: 0, target: 0, start: 0, cfg: SPRING.lead };
    const bot = { x: 0, v: 0, target: 0, start: 0, cfg: SPRING.lead };
    let trailEdge = top;
    let running = false;
    let last = 0;

    function rowBox(row) {
        const r = row.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, height: r.height };
    }

    function select(row) {
        const box = rowBox(row);
        const now = performance.now();

        if (!selected || reduceMotion || !pill.classList.contains('sm-show')) {
            // first time: just appear there
            selected = row;
            top.x = top.target = box.top; bot.x = bot.target = box.bottom;
            top.v = bot.v = 0;
            draw();
            pill.classList.add('sm-show', 'sm-pop');
            setTimeout(() => pill.classList.remove('sm-pop'), 450);
            return;
        }
        if (row === selected) return;

        const goingDown = box.top > top.target;
        selected = row;
        top.target = box.top;
        bot.target = box.bottom;
        // The edge in the moving direction leads, the other edge waits a moment, then follows
        const lead = goingDown ? bot : top;
        const trail = goingDown ? top : bot;
        lead.cfg = SPRING.lead; lead.start = now;
        trail.cfg = SPRING.trail; trail.start = now + SPRING.delay;
        trailEdge = trail;
        start();
    }

    function start() {
        if (running) return;
        running = true;
        last = performance.now();
        requestAnimationFrame(tick);
    }

    function tick(now) {
        // Use the real time since the last frame, cut into small steps.
        // So the animation looks the same on fast and slow devices (no slow motion when frames are late).
        let elapsed = Math.min(150, Math.max(0, now - last));
        let t = last;
        last = now;
        while (elapsed > 0) {
            const ms = Math.min(4, elapsed);
            t += ms;
            elapsed -= ms;
            step(top, t, ms / 1000);
            step(bot, t, ms / 1000);
        }
        // the bounce may squash the capsule a little, but not too much
        const minH = (selected ? selected.getBoundingClientRect().height : 42) * SPRING.minHeight;
        if (bot.x - top.x < minH) {
            if (trailEdge === top) { top.x = bot.x - minH; top.v = Math.min(top.v, bot.v); }
            else { bot.x = top.x + minH; bot.v = Math.max(bot.v, top.v); }
        }
        draw();
        const settled = [top, bot].every((s) => Math.abs(s.target - s.x) < 0.3 && Math.abs(s.v) < 0.3);
        if (settled) {
            top.x = top.target; bot.x = bot.target; top.v = bot.v = 0;
            draw();
            running = false;
            return;
        }
        requestAnimationFrame(tick);
    }

    function step(s, now, dt) {
        if (now < s.start) return;
        const force = s.cfg.stiffness * (s.target - s.x) - s.cfg.damping * s.v;
        s.v += force * dt;
        s.x += s.v * dt;
    }

    // Put the capsule on screen
    function draw() {
        const h = holder.getBoundingClientRect();
        const base = selected ? selected.getBoundingClientRect().height : 42;
        const height = bot.x - top.x;
        const stretch = Math.max(0, height - base);
        // stretched liquid gets thinner (but not too thin)
        const inset = 8 + Math.min(7, stretch * SPRING.squeeze);
        pill.style.top = top.x + 'px';
        pill.style.height = height + 'px';
        pill.style.left = (h.left + inset) + 'px';
        pill.style.width = Math.max(20, h.width - inset * 2) + 'px';
        pill.style.setProperty('--sm-stretch', Math.min(1, stretch / 80).toFixed(3));
    }

    // Snap the capsule to its row (no animation): used when the menu resizes, slides or scrolls
    function snap() {
        if (!selected) return;
        const box = rowBox(selected);
        top.x = top.target = box.top; bot.x = bot.target = box.bottom;
        top.v = bot.v = 0;
        draw();
    }
    // Keep the capsule on its row while the menu is moving (expand / slide in / slide out)
    function followLayout() {
        const end = performance.now() + 500;
        (function follow() {
            if (!running) snap();
            if (performance.now() < end) requestAnimationFrame(follow);
            else checkScroll();
        })();
    }
    // If the menu is too tall for the screen (for example a phone turned sideways),
    // a finger on the icons should scroll the menu instead of the magnify slide.
    function checkScroll() {
        holder.classList.toggle('sm-scroll', holder.scrollHeight > holder.clientHeight + 1);
    }

    // Dim the capsule when its panel is closed
    function updateIdle() {
        const open = selected && selected.querySelector('.drawer-icon.openIcon');
        pill.classList.toggle('sm-idle', !open);
    }

    holder.addEventListener('scroll', snap, { passive: true });
    window.addEventListener('resize', followLayout);

    // Panels can also be opened from other places (for example the buttons on the welcome screen).
    // Watch the icons, so the capsule always shows the open panel.
    const watcher = new MutationObserver(() => {
        rows.forEach((r) => syncIcon(r.querySelector('.drawer-icon'), r.querySelector('.sm-icon')));
        const open = rows.find((r) => r.querySelector('.drawer-icon.openIcon'));
        if (open && open !== selected) select(open);
        updateIdle();
    });
    rows.forEach((r) => watcher.observe(r.querySelector('.drawer-icon'), { attributes: true, attributeFilter: ['class'] }));

    function toggleExpand() {
        body.classList.toggle('sm-expanded');
        localStorage.setItem('sm-expanded', body.classList.contains('sm-expanded') ? '1' : '0');
        expand.setAttribute('aria-label', body.classList.contains('sm-expanded') ? 'Collapse menu' : 'Expand menu');
        hideTip();
        followLayout();
    }

    // ---------- 3. Light or dark behind the glass? ----------
    // The glass is almost colorless, so the icons need to be dark on a bright page and white on a dark page.
    // We look at what is behind the glass (page colors and the background picture) and switch between
    // our own two fixed color sets. Theme colors are never used for the menu itself.
    const TONE = { light: 0.62, dark: 0.5 };   // brightness 0..1: above "light" = bright, below "dark" = dark
    const ours = (e) => e.id && e.id.startsWith('sm-') || holder.contains(e);
    const imageCache = new Map();               // picture url -> brightness of its left part (or null while loading)

    function parseColor(c) {
        const m = c && c.match(/rgba?\(([^)]+)\)/);
        if (!m) return null;
        const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
        return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 };
    }
    function lum(c) { return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255; }

    function imageBrightness(url) {
        if (imageCache.has(url)) return imageCache.get(url);
        imageCache.set(url, null);
        const img = new Image();
        img.onload = () => {
            try {
                const cv = document.createElement('canvas');
                cv.width = 24; cv.height = 24;
                const cx = cv.getContext('2d', { willReadFrequently: true });
                cx.drawImage(img, 0, 0, 24, 24);
                const d = cx.getImageData(0, 0, 8, 24).data;   // left third of the picture
                let sum = 0;
                for (let i = 0; i < d.length; i += 4) sum += lum({ r: d[i], g: d[i + 1], b: d[i + 2] });
                imageCache.set(url, sum / (d.length / 4));
            } catch (e) { imageCache.set(url, 0.3); }      // picture from another site: assume dark
            scheduleTone();
        };
        img.onerror = () => { imageCache.set(url, 0.3); };
        img.src = url;
        return null;
    }

    // brightness at one point of the screen, ignoring the menu itself
    function brightnessAt(x, y) {
        for (const e of document.elementsFromPoint(x, y)) {
            if (ours(e)) continue;
            const cs = getComputedStyle(e);
            const bg = parseColor(cs.backgroundColor);
            if (bg && bg.a >= 0.5) return lum(bg);
            const url = cs.backgroundImage.match(/url\(["']?([^"')]+)["']?\)/);
            if (url) return imageBrightness(url[1]);
        }
        return null;
    }

    function toneOf(rect, current) {
        const vals = [];
        for (let i = 0; i < 6; i++) {
            const x = rect.left + rect.width / 2;
            const y = rect.top + (rect.height * (i + 0.5)) / 6;
            if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
            const v = brightnessAt(x, y);
            if (v !== null) vals.push(v);
        }
        if (!vals.length) return current;
        const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
        if (avg > TONE.light) return true;
        if (avg < TONE.dark) return false;
        return current;   // in between: keep the last choice, so it does not flicker
    }

    function updateTone() {
        // rail: where the rail is (or will be, when it slides in on a phone)
        const g = glass.getBoundingClientRect();
        const railRect = { left: Math.max(0, g.left) + (g.left < 0 ? 12 : 0), top: g.top, width: Math.max(g.width, 40), height: g.height };
        body.classList.toggle('sm-on-light', toneOf(railRect, body.classList.contains('sm-on-light')));
        if (isPhone()) body.classList.toggle('sm-fab-light', toneOf(fab.getBoundingClientRect(), body.classList.contains('sm-fab-light')));
    }
    let toneTimer = 0;
    function scheduleTone() {
        clearTimeout(toneTimer);
        toneTimer = setTimeout(updateTone, 120);
        if (typeof scheduleTint === 'function') scheduleTint();
    }
    // check again when the theme, the background picture, the layout or an open panel changes
    const toneWatcher = new MutationObserver(scheduleTone);
    toneWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] });
    toneWatcher.observe(body, { attributes: true, attributeFilter: ['class', 'style'] });
    ['bg1', 'bg_custom'].forEach((id) => { const e = document.getElementById(id); if (e) toneWatcher.observe(e, { attributes: true }); });
    window.addEventListener('resize', scheduleTone);
    document.getElementById('chat')?.addEventListener('scroll', scheduleTone, { passive: true });
    setInterval(() => { if (!document.hidden) updateTone(); }, 3000);   // safety net


    // ---------- Browser bar color (iPhone Safari) ----------
    // Auto: look at the page at the very top and very bottom and tint the browser bars with those colors.
    // Custom: the user picks the two colors. Saved in localStorage.
    // iPhone Safari (iOS 26) colors its top / bottom bars from a fixed, opaque element that
    // touches the top / bottom edge of the screen (theme-color and the page color are ignored there).
    // So we add two full-width fixed "edge" strips in the bar colors. Most of each strip hangs
    // outside the screen; only a few px are inside, under Safari's own bars.
    // TEST build: the popover lets you pick how many px are visible and whether the strips sit
    // in front of or behind the page, to find the smallest setting Safari still reads.
    // theme-color is still set for older iOS and other browsers. #send_form is never styled.
    // Home Screen app (PWA): there is no Safari URL bar. The status bar on top is not tinted by
    // the edge strip there; reports say it follows the page (body / html) background and maybe
    // theme-color. So in a PWA: no bottom strip, and the page background gets the top color.
    const isPWA = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
    if (isPWA) { document.documentElement.classList.add('sm-pwa'); body.classList.add('sm-pwa'); }
    const TINT_KEY = 'sm-tint';
    let tint = { mode: 'auto', top: '#1c1c22', bottom: '#1c1c22', edge: '5', layer: 'front' };
    try { Object.assign(tint, JSON.parse(localStorage.getItem(TINT_KEY) || '{}')); } catch (e) { /* keep defaults */ }
    const saveTint = () => localStorage.setItem(TINT_KEY, JSON.stringify(tint));

    let meta = document.querySelector('meta[name="theme-color"]:not([media])');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.append(meta); }
    // remove light/dark variants (media="...") so ours is the one used
    document.querySelectorAll('meta[name="theme-color"][media]').forEach((m) => m.remove());
    const edgeTop = el('div', 'sm-edge-top');
    const edgeBottom = el('div', 'sm-edge-bottom');
    [edgeTop, edgeBottom].forEach((e) => e.setAttribute('aria-hidden', 'true'));
    // Safari reads a fixed element when it appears, so put fresh copies in after every change
    function refreshEdges() {
        edgeTop.remove(); edgeBottom.remove();
        body.append(edgeTop, edgeBottom);
    }
    const hex = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
    const imageColorCache = new Map();          // url|part -> {r,g,b} average of the top or bottom band
    function imageColor(url, part) {
        const key = url + '|' + part;
        if (imageColorCache.has(key)) return imageColorCache.get(key);
        imageColorCache.set(key, null);
        const img = new Image();
        img.onload = () => {
            let c = { r: 40, g: 40, b: 46 };
            try {
                const cv = document.createElement('canvas');
                cv.width = 24; cv.height = 24;
                const cx = cv.getContext('2d', { willReadFrequently: true });
                cx.drawImage(img, 0, 0, 24, 24);
                const d = cx.getImageData(0, part === 'top' ? 0 : 21, 24, 3).data;
                let r = 0, g = 0, b = 0;
                for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
                const n = d.length / 4;
                c = { r: r / n, g: g / n, b: b / n };
            } catch (e) { /* picture from another site: keep the dark default */ }
            imageColorCache.set(key, c);
            scheduleTint();
        };
        img.onerror = () => imageColorCache.set(key, { r: 40, g: 40, b: 46 });
        img.src = url;
        return null;
    }
    // the color you see at one point: mix the see-through layers over the picture or color below
    function colorAt(x, y, part) {
        let r = 0, g = 0, b = 0, a = 0;
        const add = (c, alpha) => { const k = (1 - a) * alpha; r += c.r * k; g += c.g * k; b += c.b * k; a += k; };
        for (const e of document.elementsFromPoint(x, y)) {
            if (ours(e)) continue;   // body/html carry our own color
            const cs = getComputedStyle(e);
            const bg = parseColor(cs.backgroundColor);
            if (bg && bg.a > 0) add(bg, bg.a);
            if (a > 0.98) break;
            const url = cs.backgroundImage.match(/url\(["']?([^"')]+)["']?\)/);
            if (url) {
                const c = imageColor(url[1], part);
                if (!c) return null;                 // picture still loading: try again later
                add(c, 1);
                break;
            }
        }
        if (a < 0.98) add(parseColor(getComputedStyle(document.documentElement).getPropertyValue('--SmartThemeBlurTintColor')) || { r: 36, g: 36, b: 37 }, 1);   // the theme's own page color
        if (a < 0.98) add({ r: 0, g: 0, b: 0 }, 1);
        return { r, g, b };
    }
    function edgeColor(part) {
        const y = part === 'top' ? 1 : innerHeight - 2;
        const cs = [0.2, 0.5, 0.8].map((f) => colorAt(innerWidth * f, y, part)).filter(Boolean);
        if (!cs.length) return null;
        const avg = (k) => cs.reduce((s, c) => s + c[k], 0) / cs.length;
        return hex({ r: avg('r'), g: avg('g'), b: avg('b') });
    }
    let shownTint = '';
    function applyTint() {
        let top = tint.top, bottom = tint.bottom;
        if (tint.mode === 'auto') {
            top = edgeColor('top');
            bottom = edgeColor('bottom');
            if (!top || !bottom) return;            // pictures still loading
        }
        // SillyTavern also writes theme-color when the theme changes: write ours again
        if (meta.getAttribute('content') !== top) meta.setAttribute('content', top);
        const now = top + bottom;
        if (now === shownTint) return;
        shownTint = now;
        if (isPWA) {
            document.documentElement.style.setProperty('--sm-pwa-top', top);
            // a brand-new theme-color tag, in case iOS only reads it when the tag appears
            const fresh = document.createElement('meta');
            fresh.name = 'theme-color';
            fresh.content = top;
            meta.replaceWith(fresh);
            meta = fresh;
        }
        edgeTop.style.backgroundColor = top;
        edgeBottom.style.backgroundColor = bottom;
        refreshEdges();
        if (pop) { topInput.value = top; bottomInput.value = bottom; }
    }
    let tintTimer = 0;
    function scheduleTint() { clearTimeout(tintTimer); tintTimer = setTimeout(applyTint, 250); }

    // small button at the bottom of the rail + glass popover
    // a row at the end of the menu (it scrolls with the other rows)
    const tintBtn = el('div', 'sm-tint-btn', 'sm-row sm-tint-row');
    tintBtn.innerHTML = '<i class="sm-icon fa-solid fa-palette fa-fw" aria-hidden="true"></i><span class="sm-label sm-text">Bar color</span>';
    tintBtn.dataset.smLabel = 'Browser bar color';
    tintBtn.setAttribute('role', 'button');
    tintBtn.setAttribute('aria-label', 'Browser bar color');
    tintBtn.tabIndex = 0;
    const pop = el('div', 'sm-tint-pop');
    pop.innerHTML = `
        <div class="sm-tint-title">Browser bar color</div>
        <div class="sm-tint-seg" role="radiogroup">
            <button type="button" data-mode="auto">Auto</button>
            <button type="button" data-mode="custom">Custom</button>
        </div>
        <label class="sm-tint-line"><span>Top</span><input type="color" data-part="top"></label>
        <label class="sm-tint-line"><span>Bottom</span><input type="color" data-part="bottom"></label>
        <div class="sm-tint-hint">Test: edge strip size and layer</div>
        <select class="sm-tint-edge" aria-label="Edge strip size">
            <option value="3">3px visible</option>
            <option value="5">5px visible</option>
            <option value="12">12px visible</option>
            <option value="40">40px visible</option>
        </select>
        <select class="sm-tint-layer" aria-label="Edge strip layer">
            <option value="front">In front of the page</option>
            <option value="behind">Behind the page</option>
        </select>
        <button type="button" class="sm-tint-reset">Reset to Auto</button>`;
    holder.append(tintBtn);
    body.append(pop);
    magTargets.push(tintBtn);
    const topInput = pop.querySelector('[data-part="top"]');
    const bottomInput = pop.querySelector('[data-part="bottom"]');
    const edgeSel = pop.querySelector('.sm-tint-edge');
    const layerSel = pop.querySelector('.sm-tint-layer');
    function applyEdgeSettings() {
        const px = ['3', '5', '12', '40'].includes(String(tint.edge)) ? String(tint.edge) : '5';
        const layer = tint.layer === 'behind' ? 'behind' : 'front';
        body.style.setProperty('--sm-edge-px', px + 'px');
        body.classList.toggle('sm-edge-behind', layer === 'behind');
        edgeSel.value = px;
        layerSel.value = layer;
        refreshEdges();
    }
    edgeSel.addEventListener('change', () => { tint.edge = edgeSel.value; saveTint(); applyEdgeSettings(); });
    layerSel.addEventListener('change', () => { tint.layer = layerSel.value; saveTint(); applyEdgeSettings(); });
    applyEdgeSettings();
    function showMode() {
        pop.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('sm-on', b.dataset.mode === tint.mode));
        pop.classList.toggle('sm-custom', tint.mode === 'custom');
    }
    function setTintMode(m) {
        if (m === 'custom' && tint.mode === 'auto') { tint.top = topInput.value || tint.top; tint.bottom = bottomInput.value || tint.bottom; }
        tint.mode = m; saveTint(); showMode(); shownTint = ''; applyTint();
    }
    pop.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => setTintMode(b.dataset.mode)));
    pop.querySelector('.sm-tint-reset').addEventListener('click', () => setTintMode('auto'));
    [topInput, bottomInput].forEach((inp) => inp.addEventListener('input', () => {
        tint.mode = 'custom';
        tint[inp.dataset.part] = inp.value;
        saveTint(); showMode(); applyTint();
    }));
    function togglePop(open) {
        const on = open ?? !pop.classList.contains('sm-show');
        if (on) {
            // next to the button, but never below the screen
            const r = tintBtn.getBoundingClientRect();
            const bottomGap = parseFloat(getComputedStyle(body).getPropertyValue('--sm-gap')) || 12;
            pop.style.top = Math.max(8, Math.min(r.top + r.height / 2 - pop.offsetHeight / 2, innerHeight - bottomGap - pop.offsetHeight)) + 'px';
        }
        pop.classList.toggle('sm-show', on);
        tintBtn.classList.toggle('sm-on', on);
    }
    tintBtn.addEventListener('click', (e) => { e.stopPropagation(); hideTip(); togglePop(); });
    tintBtn.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); togglePop(); } });
    tintBtn.addEventListener('mouseenter', () => { if (!isPhone() && !pop.classList.contains('sm-show')) showTip(tintBtn, 'Browser bar color'); });
    tintBtn.addEventListener('mouseleave', hideTip);
    document.addEventListener('pointerdown', (e) => {
        if (pop.classList.contains('sm-show') && !pop.contains(e.target) && !tintBtn.contains(e.target)) togglePop(false);
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') togglePop(false); });
    shade.addEventListener('click', () => togglePop(false));
    // The menu stays as it is until you tap or click anywhere outside it:
    //  - phone: the open rail closes;
    //  - computer: the wide rail (with labels) folds back to icons.
    // A settings panel counts as "outside" (it is not part of the rail), the tap still works there.
    function inMenu(t) {
        if (t.closest && t.closest('.drawer-content')) return false;
        return holder.contains(t) || expand.contains(t) || fab.contains(t) || pop.contains(t);
    }
    document.addEventListener('pointerdown', (e) => {
        if (inMenu(e.target)) return;
        if (isPhone()) {
            if (body.classList.contains('sm-rail-open')) closeRail();
        } else if (body.classList.contains('sm-expanded')) {
            toggleExpand();
        }
    }, true);
    // SillyTavern closes an open panel when you tap anywhere that is not the panel.
    // Our own buttons are not part of the page: tapping them must not close the panel.
    [expand, fab, pop].forEach((b) => ['mousedown', 'touchstart'].forEach((t) =>
        b.addEventListener(t, (e) => e.stopPropagation(), { passive: true })));
    showMode();

    // Start (after everything above is ready)
    setPhone();
    updateTone();
    applyTint();

    // If a panel is already open when the page loads, start the capsule there
    setTimeout(() => {
        const open = rows.find((r) => r.querySelector('.drawer-icon.openIcon'));
        if (open) select(open);
        updateIdle();
    }, 500);

    function el(tag, id, cls) {
        const e = document.createElement(tag);
        if (id) e.id = id;
        if (cls) e.className = cls;
        return e;
    }
})();
