document.addEventListener('DOMContentLoaded', () => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ===================== PHOTOS ===================== */
    // Fixed, curated order (notes/design-report.md, "סדר מוצע לגלריה"):
    // pool & spa → living room & kitchen → bedrooms → yard → "in the evening" last (night photos never open the gallery).
    // To add a photo: add it to tools/build_images.py, run it, then add a line here and its size to DIM.
    // Keep the <noscript> list in index.html and the image list in sitemap.xml in the same order.
    const PHOTOS = [
        // pool & spa
        ['04', 'בריכת השחייה הענקית'],
        ['05', 'הבריכה – כניסה במדרגות'],
        ['06', 'הבריכה המגודרת והמקורה'],
        ['08', 'מתחם הספא המחומם – ג׳קוזי'],
        ['09', 'פינוק בג׳קוזי'],
        // interior
        ['34', 'הסלון עם חלונות אל הנוף'],
        ['35', 'מפינת האוכל אל הסלון'],
        ['36', 'הסלון, הטלוויזיה ופינת האוכל'],
        ['11', 'הסלון ופינת האוכל'],
        ['14', 'המטבח ופינת האוכל'],
        ['15', 'המטבח'],
        ['37', 'המטבח והתקרה הגבוהה'],
        ['38', 'נברשת ומבט אל הגלריה'],
        ['17', 'גרם המדרגות והגלריה'],
        // bedrooms
        ['19', 'חדר שינה'],
        ['20', 'חדר שינה עם מקלחת ושירותים צמודים'],
        ['21', 'חדר שינה'],
        ['22', 'חדר שינה'],
        ['23', 'חדר שינה'],
        ['24', 'חדר רחצה'],
        // yard
        ['25', 'המטבח החיצוני והבר'],
        ['26', 'מרפסת הנוף'],
        ['27', 'הדק עם הנוף לגליל'],
        ['28', 'פינות ישיבה מול הנוף'],
        ['30', 'שולחן פינג־פונג'],
        ['32', 'טרמפולינה'],
        ['31', 'מגרש משחקים'],
        ['10', 'רגע של פינוק'],
        ['33', 'גן שעשועים סמוך'],
        // evening
        ['01', 'הווילה בשעת ערב'],
        ['02', 'החצר עם רדת החשכה'],
        ['03', 'חזית האחוזה'],
        ['07', 'הבריכה המקורה בלילה'],
        ['29', 'החצר'],
    ].map(([n, alt]) => photo(n, alt));

    // Width and height of the largest file (NN.webp) of each photo, from tools/build_images.py.
    // Smaller files exist as NN-900.webp and NN-480.webp, only where they are smaller than NN.webp.
    function photo(n, alt) {
        const DIM = { '01': [1400, 789], '02': [900, 600], '03': [600, 400], '04': [900, 600], '05': [600, 400], '06': [600, 400], '07': [600, 400], '08': [900, 600], '09': [600, 400], '10': [600, 400], '11': [1400, 1050], '14': [1400, 1050], '15': [900, 600], '17': [600, 400], '19': [600, 400], '20': [600, 400], '21': [900, 600], '22': [600, 400], '23': [600, 400], '24': [900, 600], '25': [600, 400], '26': [1400, 788], '27': [900, 600], '28': [600, 400], '29': [1400, 789], '30': [900, 600], '31': [600, 400], '32': [900, 600], '33': [600, 400], '34': [1400, 934], '35': [1400, 934], '36': [1400, 934], '37': [1400, 934], '38': [1400, 934] };
        const [w, h] = DIM[n];
        const base = `assets/gallery/${n}`;
        const srcset = [480, 900].filter(s => s < w).map(s => `${base}-${s}.webp ${s}w`).concat(`${base}.webp ${w}w`).join(', ');
        return { n, alt, w, h, src: `${base}.webp`, srcset, thumb: `assets/gallery/thumbs/${n}.webp` };
    }
    const byNumber = n => PHOTOS.find(p => p.n === n);

    /* ===================== GALLERY ===================== */
    const track = document.getElementById('carouselTrack');
    const trackWrap = track.parentElement;
    const thumbs = document.getElementById('carouselThumbs');
    const caption = document.getElementById('carouselCaption');
    const count = document.getElementById('carouselCount');
    const total = PHOTOS.length;
    const SLIDE_SIZES = '(min-width: 1100px) 1052px, calc(100vw - 40px)';
    let current = 0;

    PHOTOS.forEach((p, i) => {
        const slide = document.createElement('div');
        slide.className = 'carousel-slide';
        slide.setAttribute('role', 'group');
        slide.setAttribute('aria-roledescription', 'שקופית');
        slide.setAttribute('aria-label', `${i + 1} מתוך ${total}`);
        // The photo itself gets its src only when it is the current slide or next to it (see hydrate).
        slide.innerHTML =
            `<img class="slide-bg" src="${p.thumb}" alt="" aria-hidden="true" loading="lazy" width="240" height="160">` +
            `<img class="slide-img" sizes="${SLIDE_SIZES}" width="${p.w}" height="${p.h}" alt="${p.alt}" loading="lazy" decoding="async">`;
        slide.addEventListener('click', () => openLightbox(PHOTOS, i, document.querySelector('.carousel-expand'), true));
        track.appendChild(slide);

        const t = document.createElement('button');
        t.type = 'button';
        t.className = 'thumb';
        t.setAttribute('aria-label', `תמונה ${i + 1}: ${p.alt}`);
        t.innerHTML = `<img src="${p.thumb}" alt="" loading="lazy" decoding="async" width="120" height="80">`;
        t.addEventListener('click', () => goTo(i));
        thumbs.appendChild(t);
    });

    function hydrate(i) {
        const k = (i % total + total) % total, img = track.children[k].querySelector('.slide-img');
        if (!img.getAttribute('src')) { img.srcset = PHOTOS[k].srcset; img.src = PHOTOS[k].src; }
    }

    // No auto-play: the gallery moves only when the visitor asks it to.
    function goTo(i) {
        current = (i % total + total) % total;
        [current - 1, current, current + 1].forEach(hydrate);
        track.style.transform = `translateX(${current * 100}%)`; // RTL: positive X reveals the next slide
        caption.textContent = PHOTOS[current].alt;
        count.textContent = `${current + 1} / ${total}`;
        [...track.children].forEach((s, k) => s.setAttribute('aria-hidden', k === current ? 'false' : 'true'));
        [...thumbs.children].forEach((t, k) => {
            t.classList.toggle('active', k === current);
            if (k === current) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current');
        });
        const active = thumbs.children[current];
        if (active) { // centre the active thumb (works for RTL scroll too, page never scrolls)
            const a = active.getBoundingClientRect(), t = thumbs.getBoundingClientRect();
            thumbs.scrollBy({ left: (a.left + a.width / 2) - (t.left + t.width / 2), behavior: reduceMotion ? 'auto' : 'smooth' });
        }
    }
    const next = () => goTo(current + 1);
    const prev = () => goTo(current - 1);

    document.querySelector('.carousel-btn.next').addEventListener('click', e => { e.stopPropagation(); next(); });
    document.querySelector('.carousel-btn.prev').addEventListener('click', e => { e.stopPropagation(); prev(); });
    document.querySelector('.carousel-expand').addEventListener('click', e => { e.stopPropagation(); openLightbox(PHOTOS, current, e.currentTarget, true); });

    // Swipe (RTL: swiping right moves forward)
    function addSwipe(el, onNext, onPrev) {
        let x0 = null, y0 = null;
        el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
        el.addEventListener('touchend', e => {
            if (x0 === null) return;
            const dx = e.changedTouches[0].clientX - x0;
            const dy = e.changedTouches[0].clientY - y0;
            x0 = null;
            if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy)) return;
            dx > 0 ? onNext() : onPrev();
        }, { passive: true });
    }
    addSwipe(trackWrap, next, prev);

    goTo(0);

    /* ===================== LIGHTBOX ===================== */
    // Shows one list of photos: the whole gallery, or only the photos of one room card.
    const lb = document.getElementById('lightbox');
    const lbImg = document.getElementById('lbImg');
    const lbCap = document.getElementById('lbCaption');
    const lbClose = lb.querySelector('.lb-close');
    const lbNext = lb.querySelector('.lb-next');
    const lbPrev = lb.querySelector('.lb-prev');
    const LB_SIZES = '94vw';
    let lbList = PHOTOS, lbIndex = 0, lbFromGallery = false, lastFocus = null;

    function showLb(i) {
        const n = lbList.length;
        lbIndex = (i % n + n) % n;
        const p = lbList[lbIndex];
        lbImg.removeAttribute('src');
        lbImg.sizes = LB_SIZES;
        lbImg.srcset = p.srcset;
        lbImg.src = p.src;
        lbImg.alt = p.alt;
        lbCap.textContent = `${p.alt} · ${lbIndex + 1} / ${n}`;
        [lbIndex + 1, lbIndex - 1].forEach(k => { // warm up the neighbours
            const q = lbList[(k % n + n) % n], img = new Image();
            img.sizes = LB_SIZES; img.srcset = q.srcset; img.src = q.src;
        });
    }
    function openLightbox(list, i, trigger, fromGallery) {
        lbList = list;
        lbFromGallery = fromGallery;
        lastFocus = trigger || document.activeElement;
        const single = list.length < 2;
        lbNext.hidden = single; lbPrev.hidden = single;
        showLb(i);
        lb.hidden = false;
        document.body.classList.add('no-scroll');
        requestAnimationFrame(() => lb.classList.add('open'));
        lbClose.focus();
    }
    function closeLightbox() {
        if (lb.hidden) return;
        lb.classList.remove('open');
        document.body.classList.remove('no-scroll');
        lb.hidden = true;
        if (lbFromGallery) goTo(lbIndex);
        if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
    }
    lbClose.addEventListener('click', closeLightbox);
    lbNext.addEventListener('click', () => showLb(lbIndex + 1));
    lbPrev.addEventListener('click', () => showLb(lbIndex - 1));
    lb.addEventListener('click', e => { if (e.target === lb || e.target.classList.contains('lb-figure')) closeLightbox(); });
    addSwipe(lb, () => showLb(lbIndex + 1), () => showLb(lbIndex - 1));

    document.addEventListener('keydown', e => {
        if (lb.hidden) return;
        if (e.key === 'Escape') { e.preventDefault(); closeLightbox(); return; }
        // The page is right-to-left, so the next photo is to the left.
        if (e.key === 'ArrowLeft') { e.preventDefault(); showLb(lbIndex + 1); }
        if (e.key === 'ArrowRight') { e.preventDefault(); showLb(lbIndex - 1); }
        if (e.key === 'Tab') { // keep the focus inside the dialog
            const items = [lbClose, lbNext, lbPrev].filter(b => !b.hidden);
            const k = items.indexOf(document.activeElement);
            e.preventDefault();
            const step = e.shiftKey ? -1 : 1;
            items[k < 0 ? 0 : (k + step + items.length) % items.length].focus();
        }
    });

    /* ===================== ROOM CARDS → LIGHTBOX ===================== */
    // Each card has data-group="34,35,36,11" (photo numbers): the lightbox shows only those photos.
    document.querySelectorAll('.card-photos[data-group]').forEach(btn => {
        const group = btn.dataset.group.split(',').map(s => byNumber(s.trim())).filter(Boolean);
        btn.addEventListener('click', () => openLightbox(group, 0, btn, false));
    });

    /* ===================== STICKY CONTACT BAR ===================== */
    const sticky = document.getElementById('stickyContact');
    const heroButtons = document.querySelector('.hero-buttons');
    const footerCta = document.getElementById('availForm').closest('section');
    let heroOut = false, footerIn = false;
    const updateSticky = () => sticky.classList.toggle('show', heroOut && !footerIn);
    new IntersectionObserver(([e]) => { heroOut = !e.isIntersecting; updateSticky(); }).observe(heroButtons);
    new IntersectionObserver(([e]) => { footerIn = e.isIntersecting; updateSticky(); }, { threshold: 0.15 }).observe(footerCta);

    /* ===================== AVAILABILITY → WHATSAPP ===================== */
    const WA = 'https://wa.me/972505555925?text=';
    const form = document.getElementById('availForm');
    const summary = document.getElementById('availSummary');
    const done = document.getElementById('availDone');
    const pad = n => String(n).padStart(2, '0');
    const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; // local date, not UTC
    const parse = v => { const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d); };
    const addDays = (d, k) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + k);
    const thisYear = new Date().getFullYear();
    // "יום חמישי 24.12" (the year only when it is not this year)
    const dayText = d => `${d.toLocaleDateString('he-IL', { weekday: 'long' })} ${d.getDate()}.${d.getMonth() + 1}${d.getFullYear() !== thisYear ? '.' + d.getFullYear() : ''}`;
    const nightsText = n => n === 1 ? 'לילה אחד' : n === 2 ? 'שני לילות' : `${n} לילות`;
    const nightsBetween = (a, b) => Math.round((b - a) / 86400000);

    function setMins() {
        const today = new Date();
        form.from.min = iso(today);
        const from = form.from.value ? parse(form.from.value) : today;
        form.to.min = iso(addDays(from, 1));
    }
    function checkDates() {
        form.to.setCustomValidity('');
        if (form.from.value && form.to.value && form.to.value <= form.from.value) {
            form.to.setCustomValidity('תאריך העזיבה צריך להיות אחרי תאריך ההגעה');
        }
    }
    function updateSummary() {
        setMins();
        checkDates();
        if (!form.from.value || !form.to.value) {
            summary.textContent = form.from.value ? `הגעה ב${dayText(parse(form.from.value))}. בחרו תאריך עזיבה.` : '';
            return;
        }
        const a = parse(form.from.value), b = parse(form.to.value), n = nightsBetween(a, b);
        summary.textContent = n > 0
            ? `${dayText(a)} עד ${dayText(b)} · ${nightsText(n)}`
            : 'תאריך העזיבה צריך להיות אחרי תאריך ההגעה';
    }
    form.from.addEventListener('change', () => {
        if (form.to.value && form.to.value <= form.from.value) form.to.value = '';
        updateSummary();
    });
    form.to.addEventListener('change', updateSummary);
    updateSummary();

    form.addEventListener('submit', e => {
        e.preventDefault();
        updateSummary();
        if (!form.reportValidity()) return;
        const a = parse(form.from.value), b = parse(form.to.value);
        const lines = [
            'שלום, אשמח לבדוק זמינות באחוזת המשכן',
            `הגעה: ${dayText(a)}`,
            `עזיבה: ${dayText(b)} (${nightsText(nightsBetween(a, b))})`,
        ];
        if (form.guests.value) lines.push(`מספר אורחים: ${form.guests.value}`);
        if (form.stay.value) lines.push(`סוג השהייה: ${form.stay.value}`);
        const url = WA + encodeURIComponent(lines.join('\n'));
        done.innerHTML = 'פתחנו לכם וטסאפ עם הפרטים. לא נפתח? ' +
            `<a href="${url}">לפתוח שוב</a> או חייגו <a href="tel:0505555925" dir="ltr" class="nowrap">050-5555925</a>`;
        // Same tab: in-app browsers (Instagram, Facebook) block new windows.
        window.location.href = url;
    });

    /* ===================== TOP BAR (visual only) ===================== */
    // A soft shadow once the page has scrolled, and the nav link of the section in view marked as active.
    const topbar = document.querySelector('.topbar');
    const onScroll = () => topbar.classList.toggle('scrolled', window.scrollY > 4);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    const navLinks = [...document.querySelectorAll('.topbar-nav a[href^="#"]')];
    if ('IntersectionObserver' in window) {
        const spy = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                navLinks.forEach(a => a.classList.toggle('is-active', !!entry.target.id && a.getAttribute('href') === '#' + entry.target.id));
            });
        }, { rootMargin: '-45% 0px -50% 0px' });
        document.querySelectorAll('main > section').forEach(s => spy.observe(s)); // sections without a link clear the mark
    }

    /* ===================== REVEAL ON SCROLL ===================== */
    const revealEls = document.querySelectorAll('.reveal');
    if (reduceMotion || !('IntersectionObserver' in window)) {
        revealEls.forEach(el => el.classList.add('visible'));
    } else {
        const io = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) { entry.target.classList.add('visible'); io.unobserve(entry.target); }
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
        revealEls.forEach(el => io.observe(el));
    }
});
