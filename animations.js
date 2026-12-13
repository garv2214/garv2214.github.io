/* ===== Animation & aesthetic layer ===== */
(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];
    const el = (tag, cls) => Object.assign(document.createElement(tag), { className: cls });

    /* Preloader — choreographed handoff so G.S. exits completely before hero animates in */
    if (reduce) {
        document.body.classList.add('fx-loaded');
    } else {
        const pre = el('div', 'fx-preloader');
        pre.innerHTML = '<div class="fx-preloader-logo">G.S.</div><div class="fx-preloader-bar"></div>';
        document.body.prepend(pre);

        let finished = false;
        const finish = () => {
            if (finished) return;
            finished = true;

            // Phase 1: Exit the G.S. monogram & bar upward cleanly
            pre.classList.add('exiting');

            // Phase 2: Once G.S. has vanished, lift the dark backdrop curtain
            setTimeout(() => {
                pre.classList.add('done');

                // Phase 3: Trigger hero reveal right as the clean backdrop clears
                setTimeout(() => {
                    document.body.classList.add('fx-loaded');
                }, 140);

                // Clean up preloader node after backdrop fade finishes
                setTimeout(() => pre.remove(), 500);
            }, 260);
        };

        if (document.readyState === 'complete') {
            setTimeout(finish, 450);
        } else {
            window.addEventListener('load', () => setTimeout(finish, 450), { once: true });
        }
        setTimeout(finish, 2600); // safety fallback
    }

    /* Scroll progress */
    const bar = el('div', 'fx-progress');
    document.body.appendChild(bar);
    const onScroll = () => {
        const h = document.documentElement.scrollHeight - innerHeight;
        bar.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`;
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    /* Ambient orbs */
    document.body.append(el('div', 'fx-orb a'), el('div', 'fx-orb b'));

    /* Hero title split into letters */
    const title = $('.hero-title');
    if (title) {
        const text = title.textContent.trim();
        title.classList.add('fx-split');
        title.setAttribute('aria-label', text);
        title.innerHTML = [...text].map((c, i) =>
            `<span class="fx-char" aria-hidden="true" style="animation-delay:${0.08 + i * 0.035}s">${c === ' ' ? '&nbsp;' : c}</span>`
        ).join('');
    }

    /* Typewriter subtitle */
    const sub = $('.hero-subtitle');
    if (false) {
        const roles = ['Software Engineer', 'ML & Vision Builder', 'Full-Stack Developer', 'Open-Source Contributor'];
        const span = document.createElement('span');
        sub.textContent = '';
        sub.append(span, el('span', 'fx-caret'));
        let r = 0, i = 0, del = false;
        const tick = () => {
            const word = roles[r];
            span.textContent = word.slice(0, i);
            if (!del && i === word.length) { del = true; return setTimeout(tick, 1800); }
            if (del && i === 0) { del = false; r = (r + 1) % roles.length; }
            i += del ? -1 : 1;
            setTimeout(tick, del ? 40 : 85);
        };
        setTimeout(tick, 1200);
    }

    /* Scroll reveal with stagger */
    const groups = [
        ['.section-title', 0], ['.about-portrait-card', 0], ['.about-details', 0.15],
        ['.stat', 0.1],
        ['.skill-category', 0.12], ['.project-card', 0.1], ['.resume-banner', 0],
        ['.contact-info', 0], ['.contact-form', 0.15], ['.footer-inner', 0]
    ];
    groups.forEach(([sel, step]) => $$(sel).forEach((n, idx) => {
        n.classList.add('fx-reveal');
        n.style.setProperty('--fx-delay', `${(idx % 3) * step}s`);
    }));
    const io = new IntersectionObserver((entries) => entries.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.classList.add('fx-in');
        $$('.about-heading', e.target).forEach(h => h.classList.add('fx-in'));
        if (e.target.classList.contains('stat')) countUp(e.target.querySelector('h3'));
        io.unobserve(e.target);
    }), { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    $$('.fx-reveal').forEach(n => io.observe(n));

    /* Number count-up */
    function countUp(h) {
        if (!h || reduce) return;
        const m = h.textContent.match(/^(\d+)(.*)$/);
        if (!m) return;
        const target = +m[1], suffix = m[2], t0 = performance.now(), dur = 1600;
        const step = (t) => {
            const p = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
            h.textContent = Math.round(target * e) + suffix;
            if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }

    if (reduce) return;

    /* 3D tilt + glare follow on skill & stat cards */
    $$('.skill-category, .stat').forEach(card => {
        const max = 5;
        card.addEventListener('mousemove', (ev) => {
            const r = card.getBoundingClientRect();
            const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
            card.style.setProperty('--mx', `${x * 100}%`);
            card.style.setProperty('--my', `${y * 100}%`);
            card.style.transform = `perspective(900px) rotateX(${(0.5 - y) * max}deg) rotateY(${(x - 0.5) * max}deg) translateY(-6px)`;
        });
        card.addEventListener('mouseleave', () => { card.style.transform = ''; });
    });

    /* Subtle spotlight follow on widescreen project posters */
    $$('.project-poster').forEach(poster => {
        poster.addEventListener('mousemove', (ev) => {
            const r = poster.getBoundingClientRect();
            const x = ((ev.clientX - r.left) / r.width) * 100;
            const y = ((ev.clientY - r.top) / r.height) * 100;
            poster.style.setProperty('--mx', `${x}%`);
            poster.style.setProperty('--my', `${y}%`);
        });
    });

    /* Magnetic buttons */
    $$('.btn, .social-link, .nav-contact-outline').forEach(b => {
        b.addEventListener('mousemove', (ev) => {
            const r = b.getBoundingClientRect();
            b.style.transform = `translate(${(ev.clientX - r.left - r.width / 2) * 0.25}px, ${(ev.clientY - r.top - r.height / 2) * 0.35}px)`;
        });
        b.addEventListener('mouseleave', () => { b.style.transform = ''; });
    });

    /* Custom cursor */
    if (finePointer) {
        const ring = el('div', 'fx-cursor'), dot = el('div', 'fx-cursor-dot');
        document.body.append(ring, dot);
        let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
        addEventListener('mousemove', (e) => { mx = e.clientX; my = e.clientY;
            dot.style.transform = `translate(${mx - 3}px, ${my - 3}px)`; });
        const loop = () => {
            rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
            ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
            requestAnimationFrame(loop);
        };
        loop();
        dot.style.transform = 'none';
        document.addEventListener('mouseover', (e) => {
            ring.classList.toggle('hover', !!e.target.closest('a, button, .project-card, input, textarea, .skill-item'));
        });
    }

    /* Constellation particle background */
    const cv = el('canvas'); cv.id = 'fxCanvas';
    document.body.prepend(cv);
    const ctx = cv.getContext('2d');
    let W, H, pts = [];
    const mouse = { x: -999, y: -999 };
    const resize = () => {
        const dpr = Math.min(devicePixelRatio || 1, 2);
        W = innerWidth; H = innerHeight;
        cv.width = W * dpr; cv.height = H * dpr;
        cv.style.width = W + 'px'; cv.style.height = H + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const n = Math.min(90, Math.floor(W * H / 18000));
        pts = Array.from({ length: n }, () => ({
            x: Math.random() * W, y: Math.random() * H,
            vx: (Math.random() - .5) * .3, vy: (Math.random() - .5) * .3, r: Math.random() * 1.6 + .4
        }));
    };
    resize();
    addEventListener('resize', resize);
    addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
    const draw = () => {
        ctx.clearRect(0, 0, W, H);
        for (const p of pts) {
            p.x += p.vx; p.y += p.vy;
            if (p.x < 0 || p.x > W) p.vx *= -1;
            if (p.y < 0 || p.y > H) p.vy *= -1;
            const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy);
            if (d < 120) { p.x += dx / d * 1.2; p.y += dy / d * 1.2; }
            ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(234,179,8,.8)'; ctx.fill();
        }
        for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
            const a = pts[i], b = pts[j], d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d < 130) {
                ctx.strokeStyle = `rgba(212,148,17,${(1 - d / 130) * .25})`;
                ctx.lineWidth = .6; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
            }
        }
        requestAnimationFrame(draw);
    };
    draw();
})();
