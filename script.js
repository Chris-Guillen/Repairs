const navToggle = document.querySelector('.nav-toggle');
const navMenu = document.querySelector('#site-nav');

function setNavOpen(isOpen) {
    if (!navToggle || !navMenu) return;
    navMenu.classList.toggle('is-open', isOpen);
    navToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    navToggle.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
}

if (navToggle && navMenu) {
    navToggle.addEventListener('click', () => {
        setNavOpen(navToggle.getAttribute('aria-expanded') !== 'true');
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            setNavOpen(false);
        }
    });

    window.addEventListener('resize', () => {
        if (window.innerWidth > 768) {
            setNavOpen(false);
        }
    });
}

document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
        if (navMenu && navMenu.contains(this)) {
            setNavOpen(false);
        }
    });
});

const navbar = document.querySelector('.navbar');

window.addEventListener('scroll', () => {
    if (!navbar) return;
    navbar.style.boxShadow = window.pageYOffset > 80
        ? '0 16px 40px rgba(90, 58, 36, 0.14)'
        : '';
});

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.style.opacity = '1';
            entry.target.style.transform = 'translateY(0)';
        }
    });
}, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.service-card, .contact-card').forEach(card => {
        card.style.opacity = '0';
        card.style.transform = 'translateY(24px)';
        card.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
        observer.observe(card);
    });
});

const canvas = document.getElementById('hammer-canvas');
const hint = document.getElementById('hammer-hint');
const resetBtn = document.getElementById('hammer-reset');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (canvas) {
    const ctx = canvas.getContext('2d', { alpha: true });
    const CELL = 28;
    const RADIUS = 34;
    let particles = [];
    let sparks = [];
    let buckets = new Map();
    let width = 0;
    let height = 0;
    let dpr = 1;
    let dragging = false;
    let lastPoint = null;
    let reforming = false;
    let released = 0;
    let pointer = null;

    function roundRect(context, x, y, w, h, r) {
        context.beginPath();
        context.moveTo(x + r, y);
        context.arcTo(x + w, y, x + w, y + h, r);
        context.arcTo(x + w, y + h, x, y + h, r);
        context.arcTo(x, y + h, x, y, r);
        context.arcTo(x, y, x + w, y, r);
        context.closePath();
    }

    function paintHammer(buffer, w, h) {
        const bctx = buffer.getContext('2d');
        bctx.clearRect(0, 0, w, h);
        const scale = Math.min(w / 460, h / 560);
        bctx.save();
        bctx.translate(w * 0.5, h * 0.48);
        bctx.scale(scale, scale);

        bctx.translate(0, 8);

        const wood = bctx.createLinearGradient(-24, 0, 26, 0);
        wood.addColorStop(0, '#5a3218');
        wood.addColorStop(0.3, '#e0a15d');
        wood.addColorStop(0.62, '#a86b38');
        wood.addColorStop(1, '#3d2412');
        bctx.fillStyle = wood;
        roundRect(bctx, -16, -36, 32, 236, 12);
        bctx.fill();

        bctx.strokeStyle = 'rgba(62, 32, 14, 0.55)';
        bctx.lineWidth = 2;
        for (let y = 20; y < 180; y += 16) {
            bctx.beginPath();
            bctx.moveTo(-12, y);
            bctx.quadraticCurveTo(0, y + 2, 12, y);
            bctx.stroke();
        }

        const steel = bctx.createLinearGradient(0, -150, 0, -40);
        steel.addColorStop(0, '#f7f9fc');
        steel.addColorStop(0.45, '#c5ced8');
        steel.addColorStop(1, '#6e7886');
        bctx.fillStyle = steel;
        roundRect(bctx, -108, -92, 196, 78, 8);
        bctx.fill();

        const face = bctx.createLinearGradient(80, -110, 140, -20);
        face.addColorStop(0, '#ffffff');
        face.addColorStop(0.5, '#d5dce6');
        face.addColorStop(1, '#7d8794');
        bctx.fillStyle = face;
        roundRect(bctx, 72, -100, 52, 94, 7);
        bctx.fill();

        bctx.fillStyle = '#e7edf4';
        bctx.beginPath();
        bctx.moveTo(-96, -84);
        bctx.bezierCurveTo(-150, -96, -186, -128, -172, -162);
        bctx.bezierCurveTo(-148, -128, -112, -96, -72, -68);
        bctx.closePath();
        bctx.fill();

        bctx.fillStyle = '#b7c1cd';
        bctx.beginPath();
        bctx.moveTo(-96, -12);
        bctx.bezierCurveTo(-150, 0, -184, 28, -168, 64);
        bctx.bezierCurveTo(-144, 28, -112, 4, -72, -24);
        bctx.closePath();
        bctx.fill();

        bctx.fillStyle = 'rgba(255,255,255,0.5)';
        roundRect(bctx, -36, -86, 90, 7, 3);
        bctx.fill();

        bctx.restore();
    }

    function sampleHammer() {
        const buffer = document.createElement('canvas');
        buffer.width = width;
        buffer.height = height;
        paintHammer(buffer, width, height);
        const data = buffer.getContext('2d').getImageData(0, 0, width, height).data;
        const next = [];
        const gap = width < 420 ? 4 : 3;
        for (let y = 0; y < height; y += gap) {
            for (let x = 0; x < width; x += gap) {
                const i = (y * width + x) * 4;
                if (data[i + 3] < 140) continue;
                const jitter = (Math.random() - 0.5) * 16;
                next.push({
                    x: x,
                    y: y,
                    hx: x,
                    hy: y,
                    vx: 0,
                    vy: 0,
                    size: gap * (0.82 + Math.random() * 0.28),
                    color: `rgb(${clamp(data[i] + jitter)},${clamp(data[i + 1] + jitter * 0.7)},${clamp(data[i + 2] + jitter * 0.4)})`,
                    free: false,
                    life: 1,
                    seed: Math.random() * Math.PI * 2
                });
            }
        }
        particles = next;
        sparks = [];
        released = 0;
        reforming = false;
        if (resetBtn) resetBtn.hidden = true;
        rebuildBuckets();
    }

    function clamp(value) {
        return Math.max(0, Math.min(255, value | 0));
    }

    function rebuildBuckets() {
        buckets = new Map();
        particles.forEach(particle => {
            if (particle.free) return;
            const key = ((particle.hx / CELL) | 0) + ':' + ((particle.hy / CELL) | 0);
            let list = buckets.get(key);
            if (!list) {
                list = [];
                buckets.set(key, list);
            }
            list.push(particle);
        });
    }

    function release(particle, dx, dy, distance, power) {
        particle.free = true;
        const nx = distance < 0.01 ? Math.random() - 0.5 : dx / distance;
        const ny = distance < 0.01 ? -0.4 : dy / distance;
        const force = (1 - distance / RADIUS) * (8 + power);
        particle.vx = nx * force + (Math.random() - 0.5) * 3;
        particle.vy = ny * force - Math.random() * 3.2;
        particle.life = 1;
        released += 1;

        for (let i = 0; i < 3; i++) {
            sparks.push({
                x: particle.hx + (Math.random() - 0.5) * 4,
                y: particle.hy + (Math.random() - 0.5) * 4,
                vx: particle.vx * (0.8 + Math.random()) + (Math.random() - 0.5) * 5,
                vy: particle.vy * (0.8 + Math.random()) - Math.random() * 4,
                life: 0.85 + Math.random() * 0.4,
                size: 1.1 + Math.random() * 1.6,
                color: Math.random() > 0.35 ? '#f4d7a4' : '#ffffff'
            });
        }
        if (sparks.length > 1200) sparks.splice(0, sparks.length - 1200);
        if (resetBtn && released > 24) resetBtn.hidden = false;
        if (hint) hint.hidden = true;
    }

    function disintegrateAt(x, y, power) {
        if (reforming) return;
        const cx = (x / CELL) | 0;
        const cy = (y / CELL) | 0;
        const reach = Math.ceil(RADIUS / CELL);
        for (let row = cy - reach; row <= cy + reach; row++) {
            for (let col = cx - reach; col <= cx + reach; col++) {
                const list = buckets.get(col + ':' + row);
                if (!list) continue;
                for (let i = list.length - 1; i >= 0; i--) {
                    const particle = list[i];
                    const dx = particle.hx - x;
                    const dy = particle.hy - y;
                    const distance = Math.hypot(dx, dy);
                    if (distance < RADIUS) {
                        release(particle, dx, dy, distance, power);
                        list.splice(i, 1);
                    }
                }
            }
        }
    }

    function disintegrateSegment(from, to) {
        const distance = Math.hypot(to.x - from.x, to.y - from.y);
        const steps = Math.max(1, Math.ceil(distance / 8));
        const power = Math.min(16, distance * 0.45);
        for (let step = 0; step <= steps; step++) {
            const t = step / steps;
            disintegrateAt(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, power);
        }
    }

    function localPoint(event) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: (event.clientX - rect.left) * (width / rect.width),
            y: (event.clientY - rect.top) * (height / rect.height)
        };
    }

    function resize() {
        const rect = canvas.getBoundingClientRect();
        if (rect.width < 20 || rect.height < 20) return;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = Math.max(1, Math.round(rect.width));
        height = Math.max(1, Math.round(rect.height));
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const mostlyIntact = particles.length === 0 || released < particles.length * 0.08;
        if (mostlyIntact) sampleHammer();
    }

    function reform() {
        reforming = true;
        sparks = [];
        released = 0;
        if (resetBtn) resetBtn.hidden = true;
        if (hint) hint.hidden = false;
        particles.forEach(particle => {
            particle.free = false;
            particle.life = 1;
            particle.vx = 0;
            particle.vy = 0;
        });
    }

    function step() {
        particles.forEach(particle => {
            if (reforming) {
                particle.x += (particle.hx - particle.x) * 0.14;
                particle.y += (particle.hy - particle.y) * 0.14;
                return;
            }
            if (!particle.free) return;
            particle.vy += 0.16;
            particle.vx *= 0.988;
            particle.vy *= 0.988;
            particle.x += particle.vx;
            particle.y += particle.vy;
            particle.life -= 0.008;
        });

        if (reforming) {
            const settled = particles.every(particle => Math.hypot(particle.hx - particle.x, particle.hy - particle.y) < 0.8);
            if (settled) {
                reforming = false;
                particles.forEach(particle => {
                    particle.x = particle.hx;
                    particle.y = particle.hy;
                });
                rebuildBuckets();
            }
        }

        for (let i = sparks.length - 1; i >= 0; i--) {
            const spark = sparks[i];
            spark.vy += 0.08;
            spark.x += spark.vx;
            spark.y += spark.vy;
            spark.vx *= 0.98;
            spark.vy *= 0.98;
            spark.life -= 0.02;
            if (spark.life <= 0) sparks.splice(i, 1);
        }
    }

    function draw(time) {
        ctx.clearRect(0, 0, width, height);
        const wobble = reduceMotion ? 0 : 1;

        particles.forEach(particle => {
            if (particle.free && particle.life <= 0) return;
            const drift = !particle.free && !reforming
                ? Math.sin(time * 0.002 + particle.seed) * 0.8 * wobble
                : 0;
            ctx.globalAlpha = particle.free ? Math.max(particle.life, 0) : 0.95;
            ctx.fillStyle = particle.color;
            const size = particle.size * (particle.free ? Math.max(particle.life, 0.25) : 1);
            ctx.fillRect(particle.x + drift, particle.y, size, size);
        });

        sparks.forEach(spark => {
            ctx.globalAlpha = Math.max(spark.life, 0);
            ctx.fillStyle = spark.color;
            ctx.fillRect(spark.x, spark.y, spark.size, spark.size);
        });

        if (pointer && !reforming) {
            ctx.globalAlpha = 0.85;
            ctx.strokeStyle = 'rgba(244, 215, 164, 0.9)';
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.arc(pointer.x, pointer.y, RADIUS * 0.45, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
    }

    function frame(time) {
        step();
        draw(time);
        requestAnimationFrame(frame);
    }

    canvas.addEventListener('pointerdown', event => {
        dragging = true;
        canvas.setPointerCapture(event.pointerId);
        lastPoint = localPoint(event);
        pointer = lastPoint;
        disintegrateAt(lastPoint.x, lastPoint.y, 6);
    });

    canvas.addEventListener('pointermove', event => {
        const point = localPoint(event);
        pointer = point;
        if (!dragging || !lastPoint) return;
        disintegrateSegment(lastPoint, point);
        lastPoint = point;
    });

    function endDrag() {
        dragging = false;
        lastPoint = null;
    }

    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('pointerleave', () => {
        if (!dragging) pointer = null;
    });

    canvas.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            disintegrateSegment({ x: width * 0.35, y: height * 0.42 }, { x: width * 0.72, y: height * 0.58 });
        }
        if (event.key === 'r' || event.key === 'R') reform();
    });

    if (resetBtn) resetBtn.addEventListener('click', reform);

    resize();
    window.addEventListener('resize', resize);
    if (window.ResizeObserver) {
        new ResizeObserver(resize).observe(canvas);
    }
    requestAnimationFrame(frame);
}
