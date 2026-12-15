(() => {
    'use strict';

    // =========================================================
    // 1. Utilidades: escape HTML, vibración, confeti y SweetAlert2
    // =========================================================
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function triggerVibrate(pattern) {
        try {
            if (navigator && typeof navigator.vibrate === 'function') {
                navigator.vibrate(pattern);
            }
        } catch (_) {}
    }

    function fireConfetti(options = {}) {
        if (prefersReducedMotion || typeof window.confetti !== 'function') return;
        try {
            window.confetti({
                particleCount: 44,
                spread: 68,
                origin: { y: 0.62 },
                disableForReducedMotion: true,
                ...options,
            });
        } catch (_) {}
    }

    const swalBaseConfig = {
        buttonsStyling: false,
        customClass: {
            popup: 'kk-swal-popup',
            title: 'kk-swal-title',
            htmlContainer: 'kk-swal-html',
            actions: 'kk-swal-actions',
            confirmButton: 'kk-swal-confirm',
            cancelButton: 'kk-swal-cancel',
        },
    };

    async function kkConfirm({
        title,
        text = '',
        confirmText = 'Confirmar',
        cancelText = 'Cancelar',
        icon = 'warning',
    }) {
        if (!window.Swal) {
            return window.confirm(text || title);
        }
        const result = await window.Swal.fire({
            ...swalBaseConfig,
            title,
            text,
            icon,
            showCancelButton: true,
            confirmButtonText: confirmText,
            cancelButtonText: cancelText,
            reverseButtons: true,
        });
        return Boolean(result.isConfirmed);
    }

    function showToast(title, body, isAchievement = false, iconType = null) {
        if (window.Swal) {
            window.Swal.fire({
                toast: true,
                position: 'bottom-end',
                showConfirmButton: false,
                timer: isAchievement ? 4400 : 2600,
                timerProgressBar: true,
                icon: iconType || (isAchievement ? 'success' : 'info'),
                title,
                text: body || '',
                customClass: {
                    popup: 'kk-swal-toast',
                    title: 'kk-swal-title',
                },
            });
            return;
        }

        const stack = document.getElementById('toastStack');
        if (!stack) return;

        const el = document.createElement('div');
        el.className = `toast-card ${isAchievement ? 'toast-achievement' : ''}`;
        el.innerHTML = `<strong>${escapeHtml(title)}</strong><span>${escapeHtml(body)}</span>`;
        stack.appendChild(el);
        setTimeout(() => el.remove(), 3000);
    }

    window.kkConfirm = kkConfirm;
    window.kkToast = showToast;
    window.kkVibrate = triggerVibrate;

    // Mensajes flash de Django -> SweetAlert2
    const flashStack = document.getElementById('flashStack');
    if (flashStack) {
        const msgs = Array.from(flashStack.querySelectorAll('.flash-msg'));
        msgs.forEach((node, idx) => {
            const rawTag = node.dataset.flashTag || 'info';
            const icon = rawTag.includes('error')
                ? 'error'
                : rawTag.includes('success')
                    ? 'success'
                    : rawTag.includes('warning')
                        ? 'warning'
                        : 'info';
            setTimeout(() => {
                showToast(node.textContent.trim(), '', icon === 'success', icon);
            }, idx * 450);
        });
        flashStack.remove();
    }

    // Confirmaciones de formularios (salir de grupo, eliminar amigo, cerrar sesión)
    document.addEventListener('submit', async (e) => {
        const form = e.target;
        if (!(form instanceof HTMLFormElement) || !form.classList.contains('js-confirm-form')) return;
        if (form.dataset.confirmed === 'true') return;

        e.preventDefault();
        triggerVibrate(15);

        const ok = await kkConfirm({
            title: form.dataset.confirmTitle || '¿Estás seguro?',
            text: form.dataset.confirmText || '',
            confirmText: form.dataset.confirmBtn || 'Confirmar',
            icon: form.dataset.confirmIcon || 'warning',
        });

        if (ok) {
            triggerVibrate([18, 25, 25]);
            form.dataset.confirmed = 'true';
            form.submit();
        }
    });

    // =========================================================
    // 2. Switch Modo Blanco/Negro + Puntero arcoíris + Cubos 3D
    // =========================================================
    const bgThemeToggleBtn = document.getElementById('bgThemeToggleBtn');
    if (bgThemeToggleBtn) {
        bgThemeToggleBtn.addEventListener('click', () => {
            triggerVibrate(10);
            const isLight = document.documentElement.getAttribute('data-bg-theme') === 'light';
            if (isLight) {
                document.documentElement.removeAttribute('data-bg-theme');
                try { localStorage.setItem('kk_bg_theme', 'dark'); } catch (_) {}
            } else {
                document.documentElement.setAttribute('data-bg-theme', 'light');
                try { localStorage.setItem('kk_bg_theme', 'light'); } catch (_) {}
            }
        });
    }

    function initRainbowCursor() {
        const cursor = document.getElementById('kkCursor');
        if (!cursor || !isFinePointer || prefersReducedMotion) return;

        document.body.classList.add('has-kk-cursor');

        const moveX = window.gsap
            ? gsap.quickTo(cursor, 'x', { duration: 0.1, ease: 'power3.out' })
            : (v) => { cursor.style.left = `${v}px`; };
        const moveY = window.gsap
            ? gsap.quickTo(cursor, 'y', { duration: 0.1, ease: 'power3.out' })
            : (v) => { cursor.style.top = `${v}px`; };

        if (window.gsap) {
            gsap.set(cursor, { x: -120, y: -120 });
        }

        const HOVER_SELECTOR = [
            'a',
            'button',
            '.quick-log-btn',
            '.squish-block-wrap',
            '.hour-col',
            '.sat-box',
            '.loc-opt',
            '.group-code-chip',
            '.scope-pill',
            '.seg-btn',
            '.ach-card.unlocked',
            '.notif-item',
            '.random-fact-card',
            '.footer-social-btn',
            '.delete-log-btn',
            'label.upload-trigger',
        ].join(',');

        const TEXT_SELECTOR = 'input, textarea, .tale-content:not(.rf-text)';

        window.addEventListener('pointermove', (e) => {
            cursor.classList.add('is-visible');
            moveX(e.clientX);
            moveY(e.clientY);

            const target = e.target;
            if (target instanceof Element) {
                const isText = Boolean(target.closest(TEXT_SELECTOR));
                cursor.classList.toggle('is-text', isText);
                if (!isText) {
                    cursor.classList.toggle('is-hover', Boolean(target.closest(HOVER_SELECTOR)));
                } else {
                    cursor.classList.remove('is-hover');
                }
            }
        }, { passive: true });

        window.addEventListener('pointerdown', () => cursor.classList.add('is-down'), { passive: true });
        window.addEventListener('pointerup', () => cursor.classList.remove('is-down'), { passive: true });
        document.addEventListener('pointerleave', () => {
            cursor.classList.remove('is-visible', 'is-hover', 'is-down', 'is-text');
        });
    }

    const INTERACTIVE_DESCENDANT_SELECTOR = [
        'a',
        'button',
        'input',
        'textarea',
        'select',
        'form',
        'label',
        '.hour-col',
        '.squish-block-wrap',
        '.delete-log-btn',
        '.seg-btn',
        '.ach-card',
        '.sat-box',
        '.loc-opt',
    ].join(',');

    function bindAll3DCards(scope = document) {
        if (prefersReducedMotion) return;

        const cards = scope.querySelectorAll('.bento-card:not(.kk-modal-card), .quick-log-btn');
        cards.forEach((card, idx) => {
            if (card.dataset.tiltBound === '1') return;
            card.dataset.tiltBound = '1';

            const isHoldBtn = card.hasAttribute('data-hold-log');
            const rect0 = card.getBoundingClientRect();
            const initDim = Math.max(rect0.width, rect0.height, 140);

            const dur = isHoldBtn || initDim < 260 ? 2.5 : initDim < 580 ? 2.9 : 3.4;
            card.style.setProperty('--breath-dur', `${dur}s`);
            card.style.setProperty('--breath-delay', `${-(idx * 0.37).toFixed(2)}s`);

            if (!window.gsap) return;

            const hasInteractiveInside = Boolean(
                isHoldBtn ||
                card.classList.contains('random-fact-card') ||
                card.classList.contains('hourly-card') ||
                card.classList.contains('recent-card') ||
                card.classList.contains('slime-stage-card') ||
                card.classList.contains('achievements-section') ||
                card.classList.contains('poop-rate-drawer') ||
                card.querySelector(INTERACTIVE_DESCENDANT_SELECTOR)
            );

            if (!hasInteractiveInside) {
                let isPressed = false;
                card.addEventListener('pointerdown', (e) => {
                    if (e.button !== undefined && e.button !== 0) return;
                    isPressed = true;
                    gsap.to(card, {
                        x: 4,
                        y: 4,
                        duration: 0.12,
                        ease: 'power2.out',
                        overwrite: 'auto',
                    });
                }, { passive: true });

                const releasePress = () => {
                    if (!isPressed) return;
                    isPressed = false;
                    gsap.to(card, {
                        x: 0,
                        y: 0,
                        duration: 0.55,
                        ease: 'elastic.out(1.15, 0.38)',
                        overwrite: 'auto',
                    });
                };

                card.addEventListener('pointerup', releasePress, { passive: true });
                card.addEventListener('pointercancel', releasePress, { passive: true });
            }

            if (!isFinePointer) return;

            card.addEventListener('pointermove', (e) => {
                if (card.classList.contains('is-holding')) return;
                const rect = card.getBoundingClientRect();
                const nx = (e.clientX - rect.left) / rect.width - 0.5;
                const ny = (e.clientY - rect.top) / rect.height - 0.5;

                const area = rect.width * rect.height;
                const maxDim = Math.max(rect.width, rect.height, 140);

                let tiltStrength;
                let shiftStrength;
                if (area > 220000 || maxDim > 780) {
                    tiltStrength = Math.max(0.9, Math.min(2.2, 1300 / maxDim));
                    shiftStrength = 2.2;
                } else if (area > 95000 || maxDim > 460) {
                    tiltStrength = Math.max(2.4, Math.min(5.2, 2300 / maxDim));
                    shiftStrength = 4;
                } else {
                    tiltStrength = Math.max(7.5, Math.min(15.5, 3200 / maxDim));
                    shiftStrength = Math.max(4.5, Math.min(9.5, 1900 / maxDim));
                }

                gsap.to(card, {
                    x: nx * shiftStrength + 1,
                    y: ny * shiftStrength + 2,
                    rotateX: -ny * tiltStrength,
                    rotateY: nx * tiltStrength,
                    transformPerspective: 920,
                    duration: 0.24,
                    ease: 'power2.out',
                    overwrite: 'auto',
                });
            }, { passive: true });

            card.addEventListener('pointerleave', () => {
                if (card.classList.contains('is-holding')) return;
                gsap.to(card, {
                    x: 0,
                    y: 0,
                    rotateX: 0,
                    rotateY: 0,
                    duration: 0.72,
                    ease: 'elastic.out(1.12, 0.4)',
                    overwrite: 'auto',
                });
            });
        });
    }

    function initKineticEngine() {
        initRainbowCursor();
        if (prefersReducedMotion || !window.gsap) return;

        bindAll3DCards(document);

        const entranceTargets = document.querySelectorAll('.page-shell .quick-log-btn, .page-shell .bento-card:not(.hidden)');
        if (entranceTargets.length) {
            gsap.fromTo(
                entranceTargets,
                { opacity: 0, y: 18 },
                {
                    opacity: 1,
                    y: 0,
                    duration: 0.42,
                    stagger: 0.035,
                    ease: 'power2.out',
                    clearProps: 'transform,opacity',
                }
            );
        }
    }

    initKineticEngine();

    // =========================================================
    // 3. Sintetizador de sonidos (Carga 1,5s, Poop, Pee, Wash, Gelatina, Combos, Logro)
    // =========================================================
    let audioCtx = null;
    const activeCharges = new Map();

    function unlockAudio() {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        if (!audioCtx) audioCtx = new Ctx();
        if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
        return audioCtx;
    }

    function createNoiseBuffer(ctx, durationSec) {
        const len = Math.floor(ctx.sampleRate * durationSec);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        return buf;
    }

    function stopChargeSound(key, aborted = false) {
        if (!key) {
            Array.from(activeCharges.keys()).forEach((k) => stopChargeSound(k, aborted));
            return;
        }
        const entry = activeCharges.get(key);
        if (!entry) return;
        activeCharges.delete(key);

        const { ctx, masterGain, oscs, mainOsc } = entry;
        try {
            const now = ctx.currentTime;
            masterGain.gain.cancelScheduledValues(now);
            masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.001), now);

            if (aborted && mainOsc) {
                mainOsc.frequency.cancelScheduledValues(now);
                mainOsc.frequency.setValueAtTime(Math.max(mainOsc.frequency.value, 60), now);
                mainOsc.frequency.exponentialRampToValueAtTime(45, now + 0.09);
                masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
            } else {
                masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
            }

            oscs.forEach((o) => {
                try {
                    o.stop(now + 0.11);
                } catch (_) {}
            });
        } catch (_) {}
    }

    function startChargeSound(logType, durationMs = 1500) {
        stopChargeSound(logType, false);
        const ctx = unlockAudio();
        if (!ctx) return;

        const t = ctx.currentTime;
        const dur = durationMs / 1000;
        const isPoop = logType === 'poop';
        const isWash = logType === 'wash';

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.001, t);
        masterGain.gain.linearRampToValueAtTime(isPoop ? 0.11 : 0.09, t + 0.1);
        masterGain.gain.linearRampToValueAtTime(isPoop ? 0.19 : 0.16, t + dur);

        const mainOsc = ctx.createOscillator();
        const subOsc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();

        if (isPoop) {
            mainOsc.type = 'sawtooth';
            mainOsc.frequency.setValueAtTime(84, t);
            mainOsc.frequency.exponentialRampToValueAtTime(280, t + dur);

            subOsc.type = 'triangle';
            subOsc.frequency.setValueAtTime(42, t);
            subOsc.frequency.exponentialRampToValueAtTime(140, t + dur);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(190, t);
            filter.frequency.exponentialRampToValueAtTime(1050, t + dur);
            filter.Q.value = 2.6;
        } else if (isWash) {
            mainOsc.type = 'sine';
            mainOsc.frequency.setValueAtTime(320, t);
            mainOsc.frequency.exponentialRampToValueAtTime(1020, t + dur);

            subOsc.type = 'sine';
            subOsc.frequency.setValueAtTime(480, t);
            subOsc.frequency.exponentialRampToValueAtTime(1520, t + dur);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(900, t);
            filter.frequency.exponentialRampToValueAtTime(3600, t + dur);
            filter.Q.value = 1.6;
        } else {
            mainOsc.type = 'sine';
            mainOsc.frequency.setValueAtTime(250, t);
            mainOsc.frequency.exponentialRampToValueAtTime(900, t + dur);

            subOsc.type = 'triangle';
            subOsc.frequency.setValueAtTime(375, t);
            subOsc.frequency.exponentialRampToValueAtTime(1350, t + dur);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(750, t);
            filter.frequency.exponentialRampToValueAtTime(3300, t + dur);
            filter.Q.value = 2.0;
        }

        const pulseLfo = ctx.createOscillator();
        const pulseDepth = ctx.createGain();
        pulseLfo.type = 'sine';
        pulseLfo.frequency.setValueAtTime(5, t);
        pulseLfo.frequency.exponentialRampToValueAtTime(20, t + dur);
        pulseDepth.gain.setValueAtTime(0.04, t);

        const subGain = ctx.createGain();
        subGain.gain.setValueAtTime(isPoop ? 0.6 : 0.3, t);

        mainOsc.connect(filter);
        subOsc.connect(subGain).connect(filter);
        filter.connect(masterGain).connect(ctx.destination);
        pulseLfo.connect(pulseDepth).connect(masterGain.gain);

        const oscs = [mainOsc, subOsc, pulseLfo];
        oscs.forEach((o) => {
            o.start(t);
            o.stop(t + dur + 0.15);
        });

        activeCharges.set(logType, { ctx, masterGain, oscs, mainOsc });
    }

    function playPoopSound() {
        const ctx = unlockAudio();
        if (!ctx) return;
        const t = ctx.currentTime;

        const dur = 0.56;
        const sr = ctx.sampleRate;
        const len = Math.floor(sr * dur);
        const buf = ctx.createBuffer(1, len, sr);
        const data = buf.getChannelData(0);

        let phase = 0;
        let cycleAmp = 1;
        let noiseLp = 0;

        for (let i = 0; i < len; i++) {
            const sec = i / sr;
            const p = sec / dur;

            const flapFreq = 58 * Math.pow(0.42, p) + Math.sin(sec * 16) * 3.5;
            phase += flapFreq / sr;
            if (phase >= 1) {
                phase -= 1;
                cycleAmp = 0.8 + Math.random() * 0.34;
            }

            const pulse =
                Math.exp(-3.6 * phase) * Math.sin(phase * Math.PI * 2) +
                0.35 * Math.sin(phase * Math.PI * 2);

            const white = Math.random() * 2 - 1;
            noiseLp = noiseLp * 0.88 + white * 0.12;
            const softAir = noiseLp * 0.38 * Math.exp(-2.8 * phase);

            const attack = sec < 0.025 ? sec / 0.025 : 1;
            const release = p > 0.68 ? Math.pow(1 - (p - 0.68) / 0.32, 1.5) : 1;

            data[i] = Math.tanh((pulse * 1.45 * cycleAmp + softAir) * attack * release);
        }

        const src = ctx.createBufferSource();
        src.buffer = buf;

        const warmBass = ctx.createBiquadFilter();
        warmBass.type = 'peaking';
        warmBass.frequency.setValueAtTime(145, t);
        warmBass.frequency.exponentialRampToValueAtTime(95, t + dur);
        warmBass.Q.value = 1.6;
        warmBass.gain.value = 5.5;

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(640, t);
        lp.frequency.exponentialRampToValueAtTime(250, t + dur);
        lp.Q.value = 1.2;

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.54, t);

        src.connect(warmBass).connect(lp).connect(masterGain).connect(ctx.destination);
        src.start(t);

        const plopT = t + 0.45;
        const plopOsc = ctx.createOscillator();
        const plopGain = ctx.createGain();
        plopOsc.type = 'sine';
        plopOsc.frequency.setValueAtTime(170, plopT);
        plopOsc.frequency.exponentialRampToValueAtTime(590, plopT + 0.09);
        plopGain.gain.setValueAtTime(0.001, plopT);
        plopGain.gain.linearRampToValueAtTime(0.36, plopT + 0.015);
        plopGain.gain.exponentialRampToValueAtTime(0.001, plopT + 0.14);
        plopOsc.connect(plopGain).connect(ctx.destination);
        plopOsc.start(plopT);
        plopOsc.stop(plopT + 0.15);

        const splash = ctx.createBufferSource();
        splash.buffer = createNoiseBuffer(ctx, 0.24);
        const splashFilter = ctx.createBiquadFilter();
        splashFilter.type = 'bandpass';
        splashFilter.frequency.setValueAtTime(1150, plopT);
        splashFilter.frequency.exponentialRampToValueAtTime(1950, plopT + 0.18);
        splashFilter.Q.value = 1.6;
        const splashGain = ctx.createGain();
        splashGain.gain.setValueAtTime(0.001, plopT);
        splashGain.gain.linearRampToValueAtTime(0.2, plopT + 0.025);
        splashGain.gain.exponentialRampToValueAtTime(0.001, plopT + 0.24);
        splash.connect(splashFilter).connect(splashGain).connect(ctx.destination);
        splash.start(plopT);
    }

    function playPeeSound() {
        const ctx = unlockAudio();
        if (!ctx) return;
        const t = ctx.currentTime;
        const dur = 0.85;

        const stream = ctx.createBufferSource();
        stream.buffer = createNoiseBuffer(ctx, dur);

        const bandHigh = ctx.createBiquadFilter();
        bandHigh.type = 'bandpass';
        bandHigh.frequency.setValueAtTime(1750, t);
        bandHigh.frequency.linearRampToValueAtTime(2550, t + 0.35);
        bandHigh.frequency.linearRampToValueAtTime(1650, t + dur);
        bandHigh.Q.value = 2.8;

        const bandMid = ctx.createBiquadFilter();
        bandMid.type = 'bandpass';
        bandMid.frequency.setValueAtTime(820, t);
        bandMid.Q.value = 4.2;

        const waterLfo = ctx.createOscillator();
        const waterLfoGain = ctx.createGain();
        waterLfo.frequency.setValueAtTime(14, t);
        waterLfoGain.gain.setValueAtTime(240, t);
        waterLfo.connect(waterLfoGain).connect(bandMid.frequency);

        const streamGain = ctx.createGain();
        streamGain.gain.setValueAtTime(0.001, t);
        streamGain.gain.linearRampToValueAtTime(0.28, t + 0.08);
        streamGain.gain.setValueAtTime(0.25, t + 0.58);
        streamGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

        stream.connect(bandHigh).connect(streamGain);
        stream.connect(bandMid).connect(streamGain);
        streamGain.connect(ctx.destination);

        stream.start(t);
        waterLfo.start(t);
        waterLfo.stop(t + dur);

        const bubbles = [0.06, 0.14, 0.23, 0.34, 0.45, 0.56, 0.68];
        bubbles.forEach((offset, idx) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            const base = 760 + ((idx * 173) % 480);
            osc.frequency.setValueAtTime(base, t + offset);
            osc.frequency.exponentialRampToValueAtTime(base * 1.48, t + offset + 0.055);
            g.gain.setValueAtTime(0.001, t + offset);
            g.gain.linearRampToValueAtTime(0.12, t + offset + 0.012);
            g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.07);
            osc.connect(g).connect(ctx.destination);
            osc.start(t + offset);
            osc.stop(t + offset + 0.075);
        });
    }

    function playWashSound() {
        const ctx = unlockAudio();
        if (!ctx) return;
        const t = ctx.currentTime;
        const dur = 1.15;

        const spray = ctx.createBufferSource();
        spray.buffer = createNoiseBuffer(ctx, dur);

        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(1900, t);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(5200, t);
        lp.frequency.linearRampToValueAtTime(3200, t + dur);

        const sprayGain = ctx.createGain();
        sprayGain.gain.setValueAtTime(0.001, t);
        sprayGain.gain.linearRampToValueAtTime(0.2, t + 0.1);
        sprayGain.gain.setValueAtTime(0.17, t + 0.78);
        sprayGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

        spray.connect(hp).connect(lp).connect(sprayGain).connect(ctx.destination);
        spray.start(t);

        const chimes = [
            { freq: 880, start: 0.08 },
            { freq: 1174.66, start: 0.22 },
            { freq: 1567.98, start: 0.38 },
            { freq: 2093, start: 0.56 },
        ];
        chimes.forEach((c) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(c.freq, t + c.start);
            osc.frequency.exponentialRampToValueAtTime(c.freq * 1.18, t + c.start + 0.09);
            g.gain.setValueAtTime(0.001, t + c.start);
            g.gain.linearRampToValueAtTime(0.11, t + c.start + 0.015);
            g.gain.exponentialRampToValueAtTime(0.001, t + c.start + 0.14);
            osc.connect(g).connect(ctx.destination);
            osc.start(t + c.start);
            osc.stop(t + c.start + 0.16);
        });
    }

    function playJellySound(blockType = 'poop') {
        const ctx = unlockAudio();
        if (!ctx) return;
        const t = ctx.currentTime;
        const dur = 0.36;
        const pitchVar = 0.92 + Math.random() * 0.18;

        const isWash = blockType === 'wash';
        const isPee = blockType === 'pee';

        const baseFreq = (isWash ? 380 : isPee ? 320 : 215) * pitchVar;
        const peakFreq = (isWash ? 640 : isPee ? 540 : 375) * pitchVar;
        const settleFreq = (isWash ? 440 : isPee ? 380 : 255) * pitchVar;

        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, t);
        osc.frequency.exponentialRampToValueAtTime(peakFreq, t + 0.065);
        osc.frequency.exponentialRampToValueAtTime(settleFreq, t + dur);

        const lfo = ctx.createOscillator();
        const lfoDepth = ctx.createGain();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(isPee || isWash ? 24 : 18, t);
        lfoDepth.gain.setValueAtTime(isPee || isWash ? 62 : 46, t);
        lfoDepth.gain.exponentialRampToValueAtTime(4, t + dur);
        lfo.connect(lfoDepth).connect(osc.frequency);

        const overtone = ctx.createOscillator();
        const overGain = ctx.createGain();
        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(baseFreq * 1.5, t);
        overtone.frequency.exponentialRampToValueAtTime(peakFreq * 1.35, t + 0.07);
        overtone.frequency.exponentialRampToValueAtTime(settleFreq * 1.25, t + dur);
        overGain.gain.setValueAtTime(0.08, t);
        overGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

        const mainGain = ctx.createGain();
        mainGain.gain.setValueAtTime(0.001, t);
        mainGain.gain.linearRampToValueAtTime(0.28, t + 0.015);
        mainGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

        const lpf = ctx.createBiquadFilter();
        lpf.type = 'lowpass';
        lpf.frequency.setValueAtTime(isWash ? 2200 : isPee ? 1900 : 1200, t);

        osc.connect(mainGain).connect(lpf).connect(ctx.destination);
        overtone.connect(overGain).connect(lpf);

        const squish = ctx.createBufferSource();
        squish.buffer = createNoiseBuffer(ctx, 0.075);
        const sqFilter = ctx.createBiquadFilter();
        sqFilter.type = 'bandpass';
        sqFilter.frequency.setValueAtTime(isPee || isWash ? 1600 : 920, t);
        sqFilter.frequency.exponentialRampToValueAtTime(isPee || isWash ? 2600 : 1500, t + 0.07);
        sqFilter.Q.value = 3.2;
        const sqGain = ctx.createGain();
        sqGain.gain.setValueAtTime(0.12, t);
        sqGain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
        squish.connect(sqFilter).connect(sqGain).connect(ctx.destination);

        osc.start(t);
        lfo.start(t);
        overtone.start(t);
        squish.start(t);

        osc.stop(t + dur + 0.02);
        lfo.stop(t + dur + 0.02);
        overtone.stop(t + 0.24);
    }

    function playComboSound(comboType = 'poop_pee') {
        const ctx = unlockAudio();
        if (!ctx) return;
        const t = ctx.currentTime;

        if (comboType === 'pee_wash') {
            const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
            notes.forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                const start = t + idx * 0.07;
                const dur = idx === notes.length - 1 ? 0.5 : 0.14;
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, start);
                osc.frequency.exponentialRampToValueAtTime(freq * 1.05, start + dur);

                g.gain.setValueAtTime(0.001, start);
                g.gain.linearRampToValueAtTime(0.2, start + 0.015);
                g.gain.exponentialRampToValueAtTime(0.001, start + dur);
                osc.connect(g).connect(ctx.destination);
                osc.start(start);
                osc.stop(start + dur + 0.02);
            });
            return;
        }

        const boom = ctx.createOscillator();
        const boomG = ctx.createGain();
        boom.type = 'sine';
        boom.frequency.setValueAtTime(140, t);
        boom.frequency.exponentialRampToValueAtTime(42, t + 0.28);
        boomG.gain.setValueAtTime(0.38, t);
        boomG.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        boom.connect(boomG).connect(ctx.destination);
        boom.start(t);
        boom.stop(t + 0.32);

        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const start = t + 0.05 + idx * 0.08;
            const dur = idx === notes.length - 1 ? 0.46 : 0.14;
            osc.type = 'square';
            osc.frequency.setValueAtTime(freq, start);

            const lpf = ctx.createBiquadFilter();
            lpf.type = 'lowpass';
            lpf.frequency.value = 3200;

            g.gain.setValueAtTime(0.15, start);
            g.gain.exponentialRampToValueAtTime(0.001, start + dur);
            osc.connect(lpf).connect(g).connect(ctx.destination);
            osc.start(start);
            osc.stop(start + dur + 0.02);
        });
    }

    function playAchievementSound() {
        const ctx = unlockAudio();
        if (!ctx) return;
        const t = ctx.currentTime;

        const melody = [
            { freq: 783.99, start: 0.0, dur: 0.085, vol: 0.18 },
            { freq: 987.77, start: 0.09, dur: 0.085, vol: 0.18 },
            { freq: 1174.66, start: 0.18, dur: 0.085, vol: 0.19 },
            { freq: 1567.98, start: 0.27, dur: 0.48, vol: 0.21 },
        ];

        const masterFilter = ctx.createBiquadFilter();
        masterFilter.type = 'lowpass';
        masterFilter.frequency.value = 4600;
        masterFilter.connect(ctx.destination);

        melody.forEach((n, idx) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(n.freq, t + n.start);

            g.gain.setValueAtTime(0.001, t + n.start);
            g.gain.linearRampToValueAtTime(n.vol, t + n.start + 0.01);
            if (idx === melody.length - 1) {
                g.gain.setValueAtTime(n.vol, t + n.start + 0.16);
                g.gain.exponentialRampToValueAtTime(0.001, t + n.start + n.dur);
            } else {
                g.gain.exponentialRampToValueAtTime(0.001, t + n.start + n.dur);
            }

            osc.connect(g).connect(masterFilter);
            osc.start(t + n.start);
            osc.stop(t + n.start + n.dur + 0.02);

            if (idx === melody.length - 1) {
                const sub = ctx.createOscillator();
                const subG = ctx.createGain();
                sub.type = 'triangle';
                sub.frequency.setValueAtTime(n.freq / 2, t + n.start);
                subG.gain.setValueAtTime(0.14, t + n.start);
                subG.gain.exponentialRampToValueAtTime(0.001, t + n.start + n.dur);
                sub.connect(subG).connect(masterFilter);
                sub.start(t + n.start);
                sub.stop(t + n.start + n.dur + 0.02);
            }
        });
    }

    // =========================================================
    // 4. Panel lateral de Notificaciones full derecha + Modal contraseña
    // =========================================================
    const socialRootEl = document.getElementById('socialRoot');
    const hasSocialLive = Boolean(socialRootEl && socialRootEl.dataset.liveUrl);
    const notifUrl = document.body.dataset.notifUrl;
    const notifReadUrl = document.body.dataset.notifReadUrl;
    const notifClearUrl = document.body.dataset.notifClearUrl;
    const globalCsrf = document.body.dataset.csrf;

    const navNotifBadge = document.getElementById('navNotifBadge');
    const notifBellBtn = document.getElementById('notifBellBtn');
    const notifBellBadge = document.getElementById('notifBellBadge');
    const notifPopover = document.getElementById('notifPopover');
    const closeNotifDrawerBtn = document.getElementById('closeNotifDrawerBtn');
    const notifHistoryList = document.getElementById('notifHistoryList');
    const clearNotifsBtn = document.getElementById('clearNotifsBtn');

    let currentUnreadCount = notifBellBadge ? Number(notifBellBadge.textContent) || 0 : 0;
    let lastNotifsSig = '';

    function updateNavBadge(count) {
        if (!navNotifBadge) return;
        if (count > 0) {
            navNotifBadge.textContent = count;
            navNotifBadge.classList.remove('hidden');
        } else {
            navNotifBadge.classList.add('hidden');
        }
    }

    function updateBellBadge(count, { ringIfIncreased = false } = {}) {
        const nextCount = Number(count) || 0;
        if (ringIfIncreased && nextCount > currentUnreadCount && notifBellBtn) {
            notifBellBtn.classList.remove('has-ring');
            void notifBellBtn.offsetWidth;
            notifBellBtn.classList.add('has-ring');
        }
        currentUnreadCount = nextCount;
        if (!notifBellBadge) return;
        if (nextCount > 0) {
            notifBellBadge.textContent = nextCount > 99 ? '99+' : String(nextCount);
            notifBellBadge.classList.remove('hidden');
        } else {
            notifBellBadge.classList.add('hidden');
        }
    }

    function renderNotificationHistory(items) {
        if (!notifHistoryList || !Array.isArray(items)) return;
        const sig = JSON.stringify(items);
        if (sig === lastNotifsSig) return;
        lastNotifsSig = sig;

        if (!items.length) {
            notifHistoryList.innerHTML = '<li class="empty-note">Sin notificaciones todavía.</li>';
            return;
        }

        notifHistoryList.innerHTML = items.map((n) => {
            const unreadClass = n.is_read ? '' : 'is-unread';
            const tag = n.url ? 'a' : 'div';
            const hrefAttr = n.url ? `href="${escapeHtml(n.url)}"` : '';
            const msgHtml = n.message ? `<span class="notif-item-msg">${escapeHtml(n.message)}</span>` : '';
            return `
                <li>
                    <${tag} class="notif-item ${unreadClass}" ${hrefAttr}>
                        <span class="notif-item-emoji" aria-hidden="true">${escapeHtml(n.emoji || '🔔')}</span>
                        <span class="notif-item-body">
                            <span class="notif-item-top">
                                <span class="notif-item-title">${escapeHtml(n.title)}</span>
                                <span class="notif-item-time mono">${escapeHtml(n.time_label || '')}</span>
                            </span>
                            ${msgHtml}
                        </span>
                    </${tag}>
                </li>
            `;
        }).join('');
    }

    const initNotifsEl = document.getElementById('initialNotificationsData');
    if (initNotifsEl) {
        try {
            const parsed = JSON.parse(initNotifsEl.textContent || '[]');
            renderNotificationHistory(parsed);
        } catch (_) {}
    }

    if (notifBellBtn && notifPopover) {
        function closeNotifPopover() {
            notifPopover.classList.add('hidden');
            notifBellBtn.classList.remove('is-open');
            notifBellBtn.setAttribute('aria-expanded', 'false');
        }

        async function openNotifPopover() {
            triggerVibrate(10);
            notifPopover.classList.remove('hidden');
            notifBellBtn.classList.add('is-open');
            notifBellBtn.setAttribute('aria-expanded', 'true');

            if (window.gsap && !prefersReducedMotion) {
                gsap.fromTo(
                    notifPopover,
                    { opacity: 0, x: 40, scale: 0.96 },
                    { opacity: 1, x: 0, scale: 1, duration: 0.28, ease: 'back.out(1.4)' }
                );
            }

            if (currentUnreadCount > 0 && notifReadUrl && globalCsrf) {
                updateBellBadge(0);
                notifPopover.querySelectorAll('.notif-item.is-unread').forEach((el) => el.classList.remove('is-unread'));
                try {
                    await fetch(notifReadUrl, {
                        method: 'POST',
                        headers: { 'X-CSRFToken': globalCsrf },
                    });
                } catch (_) {}
            }
        }

        notifBellBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (notifPopover.classList.contains('hidden')) {
                openNotifPopover();
            } else {
                closeNotifPopover();
            }
        });

        if (closeNotifDrawerBtn) {
            closeNotifDrawerBtn.addEventListener('click', closeNotifPopover);
        }

        document.addEventListener('click', (e) => {
            if (
                !notifPopover.classList.contains('hidden') &&
                !notifPopover.contains(e.target) &&
                !notifBellBtn.contains(e.target)
            ) {
                closeNotifPopover();
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !notifPopover.classList.contains('hidden')) {
                closeNotifPopover();
            }
        });

        if (clearNotifsBtn && notifClearUrl && globalCsrf) {
            clearNotifsBtn.addEventListener('click', async () => {
                triggerVibrate(12);
                try {
                    const res = await fetch(notifClearUrl, {
                        method: 'POST',
                        headers: { 'X-CSRFToken': globalCsrf },
                    });
                    if (res.ok) {
                        lastNotifsSig = '';
                        renderNotificationHistory([]);
                        updateBellBadge(0);
                    }
                } catch (_) {}
            });
        }
    }

    if (notifUrl && !hasSocialLive) {
        let notifInitialized = false;
        let knownReqIds = new Set();
        let lastFriendsCount = null;

        async function pollNotifications() {
            if (document.visibilityState === 'hidden') return;
            try {
                const res = await fetch(notifUrl, { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
                if (!res.ok) return;
                const data = await res.json();

                updateNavBadge(data.pending_count);
                updateBellBadge(data.unread_count, { ringIfIncreased: notifInitialized });
                if (Array.isArray(data.notifications)) {
                    renderNotificationHistory(data.notifications);
                }

                const currentIds = new Set((data.incoming_requests || []).map((r) => r.id));

                if (notifInitialized) {
                    (data.incoming_requests || []).forEach((req) => {
                        if (!knownReqIds.has(req.id)) {
                            triggerVibrate([30, 40, 30]);
                            showToast('Nueva solicitud de amistad', `${req.username} quiere añadirte.`, true, 'info');
                        }
                    });

                    if (lastFriendsCount !== null && data.friends_count > lastFriendsCount) {
                        triggerVibrate([25, 30, 40]);
                        showToast('Nuevo amigo', 'Han aceptado tu solicitud de amistad.', true, 'success');
                    }
                }

                knownReqIds = currentIds;
                lastFriendsCount = data.friends_count;
                notifInitialized = true;
            } catch (_) {}
        }

        pollNotifications();
        setInterval(pollNotifications, 12000);
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') pollNotifications();
        });
    }

    // Modal Cambiar contraseña en Perfil
    const passwordModal = document.getElementById('passwordModal');
    const openPasswordBtn = document.getElementById('openPasswordModalBtn');
    if (passwordModal && openPasswordBtn) {
        const closeBtn = document.getElementById('closePasswordModalBtn');
        const cancelBtn = document.getElementById('cancelPasswordModalBtn');

        function openModal() {
            triggerVibrate(12);
            passwordModal.classList.remove('hidden');
            document.body.style.overflow = 'hidden';
            const card = passwordModal.querySelector('.kk-modal-card');
            if (window.gsap && card && !prefersReducedMotion) {
                gsap.fromTo(card, { opacity: 0, y: 18, scale: 0.95 }, { opacity: 1, y: 0, scale: 1, duration: 0.26, ease: 'back.out(1.4)' });
            }
        }

        function closeModal() {
            passwordModal.classList.add('hidden');
            document.body.style.overflow = '';
        }

        openPasswordBtn.addEventListener('click', openModal);
        if (closeBtn) closeBtn.addEventListener('click', closeModal);
        if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
        passwordModal.addEventListener('click', (e) => {
            if (e.target === passwordModal) closeModal();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !passwordModal.classList.contains('hidden')) closeModal();
        });
    }

    // =========================================================
    // 5. Historias corrientes + Card fija de Datos Curiosos Random (15s)
    // =========================================================
    function syncLikedTabCard(sourceCard, liked) {
        const likedGrid = document.getElementById('talesLikedGrid');
        if (!likedGrid || !sourceCard) return;
        const taleId = sourceCard.dataset.taleId;
        if (!taleId) return;

        const existingInLiked = likedGrid.querySelector(`.tale-card[data-tale-id="${taleId}"]`);
        if (liked) {
            if (existingInLiked) return;
            const emptyNote = document.getElementById('likedEmptyNote');
            if (emptyNote) emptyNote.remove();

            const clone = sourceCard.cloneNode(true);
            delete clone.dataset.tiltBound;
            const likeBtn = clone.querySelector('.js-tale-like');
            if (likeBtn) {
                likeBtn.classList.add('is-active');
                likeBtn.dataset.removeOnUnlike = 'true';
                likeBtn.setAttribute('aria-label', 'Quitar Me gusta');
            }
            likedGrid.prepend(clone);
            bindAll3DCards(likedGrid);
        } else if (existingInLiked) {
            existingInLiked.remove();
            if (!likedGrid.querySelector('.tale-card')) {
                likedGrid.innerHTML = '<div class="bento-card tales-empty-card" id="likedEmptyNote"><p class="empty-note">Aún no le has dado Me gusta a ninguna Historia corriente.</p></div>';
            }
        }
    }

    document.addEventListener('click', async (e) => {
        const likeBtn = e.target.closest('.js-tale-like');
        if (likeBtn) {
            const url = likeBtn.dataset.likeUrl;
            if (!url || !globalCsrf) return;
            triggerVibrate(14);

            try {
                const res = await fetch(url, {
                    method: 'POST',
                    headers: { 'X-CSRFToken': globalCsrf },
                });
                const data = await res.json();
                if (!data.ok) {
                    showToast('Aviso', data.error || 'No se pudo dar Me gusta.', false, 'info');
                    return;
                }

                const card = likeBtn.closest('.tale-card');
                const taleId = card ? card.dataset.taleId : null;

                const targets = taleId
                    ? document.querySelectorAll(`.tale-card[data-tale-id="${taleId}"] .js-tale-like`)
                    : [likeBtn];

                targets.forEach((btn) => {
                    btn.classList.toggle('is-active', Boolean(data.liked));
                    const countEl = btn.querySelector('.js-like-count');
                    if (countEl) countEl.textContent = String(data.likes_count);
                });

                if (data.liked) {
                    const rect = likeBtn.getBoundingClientRect();
                    fireConfetti({
                        particleCount: 18,
                        spread: 52,
                        startVelocity: 24,
                        scalar: 0.72,
                        colors: ['#ff2e88', '#ffd43b', '#ff7b1c'],
                        origin: {
                            x: (rect.left + rect.width / 2) / window.innerWidth,
                            y: (rect.top + rect.height / 2) / window.innerHeight,
                        },
                    });
                }

                const likedCountEl = document.getElementById('likedTalesCount');
                if (likedCountEl && data.user_liked_total !== undefined) {
                    likedCountEl.textContent = String(data.user_liked_total);
                }

                if (!data.liked && likeBtn.dataset.removeOnUnlike === 'true') {
                    const grid = document.getElementById('talesLikedGrid');
                    if (card) {
                        if (window.gsap && !prefersReducedMotion) {
                            gsap.to(card, {
                                opacity: 0,
                                scale: 0.9,
                                duration: 0.22,
                                onComplete: () => {
                                    card.remove();
                                    if (grid && !grid.querySelector('.tale-card')) {
                                        grid.innerHTML = '<div class="bento-card tales-empty-card" id="likedEmptyNote"><p class="empty-note">Aún no le has dado Me gusta a ninguna Historia corriente.</p></div>';
                                    }
                                },
                            });
                        } else {
                            card.remove();
                            if (grid && !grid.querySelector('.tale-card')) {
                                grid.innerHTML = '<div class="bento-card tales-empty-card" id="likedEmptyNote"><p class="empty-note">Aún no le has dado Me gusta a ninguna Historia corriente.</p></div>';
                            }
                        }
                    }
                } else if (card && !likeBtn.dataset.removeOnUnlike) {
                    syncLikedTabCard(card, Boolean(data.liked));
                }
            } catch (_) {
                showToast('Error', 'No se pudo actualizar el Me gusta.', false, 'error');
            }
            return;
        }

        const shareBtn = e.target.closest('.js-tale-share');
        if (shareBtn) {
            const relUrl = shareBtn.dataset.shareUrl;
            if (!relUrl) return;
            triggerVibrate(14);

            const fullUrl = new URL(relUrl, window.location.origin).href;
            const isTouch = window.matchMedia('(pointer: coarse)').matches;

            if (isTouch && navigator.share) {
                try {
                    await navigator.share({
                        title: 'Historia corriente · KKππ',
                        url: fullUrl,
                    });
                    return;
                } catch (err) {
                    if (err && err.name === 'AbortError') return;
                }
            }

            try {
                await navigator.clipboard.writeText(fullUrl);
                showToast('Enlace copiado', 'Compártelo para que abran esta Historia corriente.', false, 'success');
            } catch (_) {
                showToast('Enlace de la historia', fullUrl, false, 'info');
            }
        }
    });

    // Generador de imagen PNG 1080x1080 para compartir un Dato Random con el logo KKππ
    function drawRoundedRectPath(ctx, x, y, w, h, r) {
        const radius = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.arcTo(x + w, y, x + w, y + h, radius);
        ctx.arcTo(x + w, y + h, x, y + h, radius);
        ctx.arcTo(x, y + h, x, y, radius);
        ctx.arcTo(x, y, x + w, y, radius);
        ctx.closePath();
    }

    function wrapCanvasLines(ctx, text, maxWidth) {
        const words = String(text || '').split(/\s+/);
        const lines = [];
        let current = '';
        for (const word of words) {
            const candidate = current ? `${current} ${word}` : word;
            if (ctx.measureText(candidate).width <= maxWidth) {
                current = candidate;
            } else {
                if (current) lines.push(current);
                current = word;
            }
        }
        if (current) lines.push(current);
        return lines;
    }

    function loadImgSafe(url) {
        return new Promise((resolve) => {
            if (!url) {
                resolve(null);
                return;
            }
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = url;
        });
    }

    async function shareRandomFactAsImage(fact) {
        if (!fact) return;
        triggerVibrate(14);

        const isLight = document.documentElement.getAttribute('data-bg-theme') === 'light';
        const bgColor = isLight ? '#ffffff' : '#070709';
        const cardColor = isLight ? '#ffffff' : '#0d0d11';
        const sideColor = isLight ? '#c2c2cf' : '#23232e';
        const borderColor = isLight ? '#0a0a0c' : '#ffffff';
        const textColor = isLight ? '#0a0a0c' : '#ffffff';
        const mutedColor = isLight ? '#52525c' : '#b0b0bc';
        const orange = '#ff7b1c';

        const size = 1080;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Fondo sólido + patrón sutil de emojis
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, size, size);

        ctx.save();
        ctx.globalAlpha = isLight ? 0.14 : 0.12;
        ctx.font = '56px system-ui, sans-serif';
        const bgEmojis = ['🌈', '💩', '🧻', '💧', '🚿'];
        let ei = 0;
        for (let y = 74; y < size; y += 220) {
            for (let x = 52; x < size; x += 220) {
                ctx.fillText(bgEmojis[ei % bgEmojis.length], x + ((y / 220) % 2 ? 40 : 0), y);
                ei += 1;
            }
        }
        ctx.restore();

        // Cubo 3D mate centrado
        const cx = 105;
        const cy = 125;
        const cw = size - 210;
        const ch = size - 250;
        const cr = 36;

        // Extrusión 3D sólida
        for (let step = 22; step >= 1; step--) {
            drawRoundedRectPath(ctx, cx + step, cy + step, cw, ch, cr);
            ctx.fillStyle = step === 22 ? borderColor : sideColor;
            ctx.fill();
        }

        // Cara principal de la card
        drawRoundedRectPath(ctx, cx, cy, cw, ch, cr);
        ctx.fillStyle = cardColor;
        ctx.fill();
        ctx.lineWidth = 7;
        ctx.strokeStyle = orange;
        ctx.stroke();

        // Cabecera: emoji + etiqueta "DATO RANDOM"
        ctx.textBaseline = 'middle';
        ctx.font = '68px system-ui, sans-serif';
        ctx.fillText(fact.emoji || '💡', cx + 62, cy + 92);

        const pillX = cx + 152;
        const pillY = cy + 62;
        drawRoundedRectPath(ctx, pillX, pillY, 248, 58, 29);
        ctx.fillStyle = isLight ? '#f4f4f8' : '#14141a';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = orange;
        ctx.stroke();

        ctx.fillStyle = orange;
        ctx.font = '700 30px "Paquito", system-ui, sans-serif';
        ctx.fillText('Dato random', pillX + 34, pillY + 30);

        // Texto central del dato (tamaño dinámico según longitud)
        const textMaxW = cw - 128;
        const fontSize = fact.text.length > 145 ? 42 : fact.text.length > 95 ? 48 : 54;
        const lineHeight = Math.round(fontSize * 1.38);
        ctx.font = `700 ${fontSize}px "Paquito", system-ui, sans-serif`;
        ctx.fillStyle = textColor;

        const lines = wrapCanvasLines(ctx, fact.text, textMaxW);
        const totalTextH = lines.length * lineHeight;
        const textCenterY = cy + ch * 0.49;
        let cursorY = textCenterY - totalTextH / 2 + lineHeight / 2;

        lines.forEach((line) => {
            ctx.fillText(line, cx + 64, cursorY);
            cursorY += lineHeight;
        });

        // Separador inferior
        const footY = cy + ch - 132;
        ctx.beginPath();
        ctx.moveTo(cx + 64, footY);
        ctx.lineTo(cx + cw - 64, footY);
        ctx.lineWidth = 3;
        ctx.strokeStyle = isLight ? 'rgba(10,10,12,0.22)' : 'rgba(255,255,255,0.22)';
        ctx.stroke();

        // Pie: Logo circular + KKππ + firma
        const logoImg = await loadImgSafe(document.body.dataset.logoUrl);
        const logoR = 34;
        const logoCx = cx + 64 + logoR;
        const logoCy = footY + 66;

        if (logoImg) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(logoCx, logoCy, logoR, 0, Math.PI * 2);
            ctx.closePath();
            ctx.clip();
            ctx.drawImage(logoImg, logoCx - logoR, logoCy - logoR, logoR * 2, logoR * 2);
            ctx.restore();
        } else {
            ctx.beginPath();
            ctx.arc(logoCx, logoCy, logoR, 0, Math.PI * 2);
            ctx.fillStyle = orange;
            ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(logoCx, logoCy, logoR, 0, Math.PI * 2);
        ctx.lineWidth = 5;
        ctx.strokeStyle = borderColor;
        ctx.stroke();

        const brandX = logoCx + logoR + 22;
        ctx.font = '700 44px "Paquito", system-ui, sans-serif';
        ctx.fillStyle = textColor;
        ctx.fillText('KK', brandX, logoCy + 2);
        const kkWidth = ctx.measureText('KK').width;
        ctx.fillStyle = orange;
        ctx.fillText('ππ', brandX + kkWidth + 2, logoCy + 2);

        ctx.font = '600 28px "Paquito", system-ui, sans-serif';
        ctx.fillStyle = mutedColor;
        const tagRight = 'Datos random · KKππ';
        const tagW = ctx.measureText(tagRight).width;
        ctx.fillText(tagRight, cx + cw - 64 - tagW, logoCy + 2);

        const shareText = `${fact.emoji || '💡'} ${fact.text} — KKππ`;

        canvas.toBlob(async (blob) => {
            if (!blob) {
                try {
                    await navigator.clipboard.writeText(shareText);
                    showToast('Dato copiado', 'Listo para pegar y compartir.', false, 'success');
                } catch (_) {}
                return;
            }

            const file = new File([blob], `kkpipi-dato-${fact.id}.png`, { type: 'image/png' });

            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                try {
                    await navigator.share({
                        title: 'Dato random · KKππ',
                        text: shareText,
                        files: [file],
                    });
                    return;
                } catch (err) {
                    if (err && err.name === 'AbortError') return;
                }
            }

            // Descarga instantánea de la imagen PNG + copia del texto
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `kkpipi-dato-${fact.id}.png`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 4000);

            try {
                await navigator.clipboard.writeText(shareText);
            } catch (_) {}
            showToast('Imagen generada', 'Descargada en PNG y texto copiado al portapapeles.', false, 'success');
        }, 'image/png');
    }

    const talesRoot = document.getElementById('talesRoot');
    if (talesRoot) {
        const explorePanel = document.getElementById('talesExplorePanel');
        const likedPanel = document.getElementById('talesLikedPanel');
        const factsPanel = document.getElementById('talesFactsPanel');
        const exploreGrid = document.getElementById('talesExploreGrid');
        const savedFactsGrid = document.getElementById('talesFactsGrid');
        const savedFactsCountEl = document.getElementById('savedFactsCount');
        const saveTemplate = talesRoot.dataset.factSaveTemplate || '/api/facts/__ID__/save/';

        const factCard = document.getElementById('randomFactCard');
        const rfEmoji = document.getElementById('rfEmoji');
        const rfText = document.getElementById('rfText');
        const rfPausedBadge = document.getElementById('rfPausedBadge');
        const rfSaveBtn = document.getElementById('rfSaveBtn');
        const rfSaveLabel = document.getElementById('rfSaveLabel');
        const rfShareBtn = document.getElementById('rfShareBtn');
        const rfTimerBar = document.getElementById('rfTimerBar');
        const rfTapOverlay = document.getElementById('rfTapOverlay');
        const rfTapRipple = document.getElementById('rfTapRipple');
        const rfTapState = document.getElementById('rfTapState');
        const rfTapFinger = document.getElementById('rfTapFinger');
        const rfIconPause = rfTapState ? rfTapState.querySelector('.rf-icon-pause') : null;
        const rfIconPlay = rfTapState ? rfTapState.querySelector('.rf-icon-play') : null;

        let allFacts = [];
        try {
            allFacts = JSON.parse(document.getElementById('randomFactsData')?.textContent || '[]');
        } catch (_) {}
        const factsById = new Map(allFacts.map((f) => [Number(f.id), f]));

        const savedFactIds = new Set();
        try {
            const parsedIds = JSON.parse(document.getElementById('savedFactIdsData')?.textContent || '[]');
            parsedIds.forEach((id) => savedFactIds.add(Number(id)));
        } catch (_) {}

        // Cambio entre las 3 pestañas: Explorar · Me gusta · Datos guardados
        document.querySelectorAll('[data-tales-tab]').forEach((btn) => {
            btn.addEventListener('click', () => {
                triggerVibrate(10);
                const tab = btn.dataset.talesTab;
                document.querySelectorAll('[data-tales-tab]').forEach((b) => b.classList.toggle('active', b === btn));
                if (explorePanel) explorePanel.classList.toggle('hidden', tab !== 'explore');
                if (likedPanel) likedPanel.classList.toggle('hidden', tab !== 'liked');
                if (factsPanel) factsPanel.classList.toggle('hidden', tab !== 'facts');
                window.history.replaceState({}, '', `?tab=${tab}`);
                if (tab === 'explore') {
                    scheduleFactGridPlacement();
                }
            });
        });

        // Motor de Datos Curiosos Random (15 segundos + pausa con dedo e icono II/Play)
        const FACT_DURATION_MS = 15000;
        let factBag = [];
        let currentFact = null;
        let isPaused = false;
        let remainingMs = FACT_DURATION_MS;
        let lastTickTime = performance.now();
        let tapTl = null;

        function refillFactBag(excludeId = null) {
            factBag = allFacts.slice();
            for (let i = factBag.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [factBag[i], factBag[j]] = [factBag[j], factBag[i]];
            }
            if (excludeId !== null && factBag.length > 1 && factBag[factBag.length - 1].id === excludeId) {
                const last = factBag.pop();
                factBag.unshift(last);
            }
        }

        function syncFactSaveButton() {
            if (!rfSaveBtn || !currentFact) return;
            const isSaved = savedFactIds.has(Number(currentFact.id));
            rfSaveBtn.classList.toggle('is-saved', isSaved);
            rfSaveBtn.setAttribute('aria-label', isSaved ? 'Quitar de guardados' : 'Guardar dato');
            if (rfSaveLabel) rfSaveLabel.textContent = isSaved ? 'Guardado' : 'Guardar';
        }

        function showNextFact({ animate = true } = {}) {
            if (!allFacts.length || !rfText || !rfEmoji) return;
            if (!factBag.length) refillFactBag(currentFact ? currentFact.id : null);
            currentFact = factBag.pop();
            remainingMs = FACT_DURATION_MS;

            const applyContent = () => {
                rfEmoji.textContent = currentFact.emoji || '💡';
                rfText.textContent = currentFact.text;
                syncFactSaveButton();
                if (rfTimerBar) rfTimerBar.style.transform = 'scaleX(1)';
            };

            if (animate && window.gsap && !prefersReducedMotion) {
                gsap.to([rfText, rfEmoji], {
                    opacity: 0,
                    y: -8,
                    duration: 0.16,
                    ease: 'power2.in',
                    onComplete: () => {
                        applyContent();
                        gsap.fromTo(
                            [rfText, rfEmoji],
                            { opacity: 0, y: 10 },
                            { opacity: 1, y: 0, duration: 0.26, ease: 'power2.out' }
                        );
                    },
                });
            } else {
                applyContent();
            }
        }

        function playFactTapAnimation(pausedNow) {
            if (!rfTapOverlay || !rfTapState || !rfTapFinger || !rfTapRipple) return;

            if (rfIconPause) rfIconPause.classList.toggle('hidden', !pausedNow);
            if (rfIconPlay) rfIconPlay.classList.toggle('hidden', pausedNow);

            if (window.gsap && !prefersReducedMotion) {
                if (tapTl) tapTl.kill();
                gsap.killTweensOf([rfTapOverlay, rfTapState, rfTapFinger, rfTapRipple]);

                tapTl = gsap.timeline();
                tapTl
                    .set(rfTapOverlay, { opacity: 1 })
                    .set(rfTapState, { scale: 0.45, opacity: 0 })
                    .set(rfTapRipple, { scale: 0.35, opacity: 0 })
                    .fromTo(
                        rfTapFinger,
                        { x: 26, y: 28, rotation: 16, scale: 1.15, opacity: 0 },
                        { x: 0, y: 0, rotation: -6, scale: 0.9, opacity: 1, duration: 0.18, ease: 'power3.out' }
                    )
                    .to(
                        rfTapRipple,
                        { scale: 1.85, opacity: 0.95, duration: 0.14, ease: 'power2.out' },
                        '-=0.05'
                    )
                    .to(
                        rfTapRipple,
                        { scale: 2.3, opacity: 0, duration: 0.28, ease: 'power2.out' }
                    )
                    .to(
                        rfTapState,
                        { scale: 1.06, opacity: 1, duration: 0.2, ease: 'back.out(1.8)' },
                        '-=0.38'
                    )
                    .to(
                        rfTapState,
                        { scale: 1, duration: 0.12, ease: 'power1.out' },
                        '-=0.18'
                    )
                    .to(
                        rfTapFinger,
                        { x: 18, y: 22, rotation: 10, scale: 1.05, opacity: 0, duration: 0.24, ease: 'power2.in' },
                        '-=0.14'
                    )
                    .to(
                        rfTapOverlay,
                        { opacity: 0, duration: 0.3, delay: 0.22, ease: 'power2.in' }
                    );
            } else {
                rfTapOverlay.style.opacity = '1';
                setTimeout(() => { rfTapOverlay.style.opacity = '0'; }, 650);
            }
        }

        function toggleFactPause() {
            isPaused = !isPaused;
            triggerVibrate(isPaused ? [12, 18, 12] : 14);
            if (factCard) factCard.classList.toggle('is-paused', isPaused);
            if (rfPausedBadge) rfPausedBadge.classList.toggle('hidden', !isPaused);
            lastTickTime = performance.now();
            playFactTapAnimation(isPaused);
        }

        function factTimerLoop(now) {
            const dt = Math.min(now - lastTickTime, 250);
            lastTickTime = now;

            const isExploreVisible = explorePanel && !explorePanel.classList.contains('hidden');
            if (currentFact && !isPaused && isExploreVisible && document.visibilityState === 'visible') {
                remainingMs -= dt;
                if (remainingMs <= 0) {
                    showNextFact({ animate: true });
                } else if (rfTimerBar) {
                    const ratio = Math.max(0, Math.min(1, remainingMs / FACT_DURATION_MS));
                    rfTimerBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
                }
            }

            requestAnimationFrame(factTimerLoop);
        }

        function buildSavedFactCardElement(fact) {
            const saveUrl = fact.save_url || saveTemplate.replace('__ID__', String(fact.id));
            const article = document.createElement('article');
            article.className = 'tale-card bento-card saved-fact-card';
            article.dataset.factId = String(fact.id);
            article.innerHTML = `
                <div class="tale-card-top rf-head">
                    <div class="rf-head-left">
                        <span class="tale-emoji-icon" aria-hidden="true">${escapeHtml(fact.emoji || '💡')}</span>
                        <span class="rf-tag">Dato random</span>
                    </div>
                </div>
                <p class="tale-content">${escapeHtml(fact.text)}</p>
                <div class="tale-card-foot tale-x-foot">
                    <button type="button"
                            class="tale-x-btn rf-save-btn is-saved js-saved-fact-toggle"
                            data-fact-id="${fact.id}"
                            data-save-url="${escapeHtml(saveUrl)}"
                            aria-label="Quitar de guardados">
                        <svg class="tale-x-icon" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
                        </svg>
                        <span>Guardado</span>
                    </button>
                    <button type="button"
                            class="tale-x-btn tale-x-share js-saved-fact-share"
                            data-fact-id="${fact.id}"
                            aria-label="Compartir dato como imagen"
                            title="Compartir imagen del dato">
                        <svg class="tale-x-icon" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/>
                            <polyline points="16 6 12 2 8 6"/>
                            <line x1="12" y1="2" x2="12" y2="15"/>
                        </svg>
                    </button>
                </div>
            `;
            return article;
        }

        function syncSavedFactsGrid(fact, saved) {
            if (!savedFactsGrid || !fact) return;
            const existing = savedFactsGrid.querySelector(`.saved-fact-card[data-fact-id="${fact.id}"]`);

            if (saved) {
                if (existing) return;
                const emptyNote = document.getElementById('savedFactsEmptyNote');
                if (emptyNote) emptyNote.remove();
                const el = buildSavedFactCardElement(fact);
                savedFactsGrid.prepend(el);
                bindAll3DCards(savedFactsGrid);
            } else if (existing) {
                existing.remove();
                if (!savedFactsGrid.querySelector('.saved-fact-card')) {
                    savedFactsGrid.innerHTML = '<div class="bento-card tales-empty-card" id="savedFactsEmptyNote"><p class="empty-note">Todavía no has guardado ningún Dato random.</p></div>';
                }
            }
        }

        async function toggleFactSave(factId, triggerBtn = null) {
            if (!factId || !globalCsrf) return;
            triggerVibrate(14);
            const url = saveTemplate.replace('__ID__', String(factId));

            try {
                const res = await fetch(url, {
                    method: 'POST',
                    headers: { 'X-CSRFToken': globalCsrf },
                });
                const data = await res.json();
                if (!data.ok) {
                    showToast('Error', data.error || 'No se pudo guardar el dato.', false, 'error');
                    return;
                }

                if (data.saved) {
                    savedFactIds.add(Number(factId));
                    if (triggerBtn) {
                        const rect = triggerBtn.getBoundingClientRect();
                        fireConfetti({
                            particleCount: 18,
                            spread: 52,
                            startVelocity: 24,
                            scalar: 0.72,
                            colors: ['#ff7b1c', '#ffd43b', '#ffffff'],
                            origin: {
                                x: (rect.left + rect.width / 2) / window.innerWidth,
                                y: (rect.top + rect.height / 2) / window.innerHeight,
                            },
                        });
                    }
                    showToast('Dato guardado', 'Disponible en la pestaña Datos guardados.', false, 'success');
                } else {
                    savedFactIds.delete(Number(factId));
                    showToast('Quitado de guardados', '', false, 'info');
                }

                if (savedFactsCountEl && data.saved_total !== undefined) {
                    savedFactsCountEl.textContent = String(data.saved_total);
                }

                syncFactSaveButton();
                syncSavedFactsGrid(data.fact || factsById.get(Number(factId)), Boolean(data.saved));
            } catch (_) {
                showToast('Error', 'No se pudo actualizar el guardado.', false, 'error');
            }
        }

        // Eventos de la card de Datos Random
        if (factCard) {
            factCard.addEventListener('click', (e) => {
                if (e.target instanceof Element && e.target.closest('button, a')) return;
                toggleFactPause();
            });

            factCard.addEventListener('keydown', (e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                    if (e.target instanceof Element && e.target.closest('button, a')) return;
                    e.preventDefault();
                    toggleFactPause();
                }
            });

            if (rfSaveBtn) {
                rfSaveBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (currentFact) toggleFactSave(currentFact.id, rfSaveBtn);
                });
            }

            if (rfShareBtn) {
                rfShareBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (currentFact) shareRandomFactAsImage(currentFact);
                });
            }

            if (allFacts.length) {
                showNextFact({ animate: false });
                lastTickTime = performance.now();
                requestAnimationFrame(factTimerLoop);
            }
        }

        // Botones de guardar / compartir dentro de la pestaña "Datos guardados"
        if (savedFactsGrid) {
            savedFactsGrid.addEventListener('click', (e) => {
                const target = e.target;
                if (!(target instanceof Element)) return;

                const toggleBtn = target.closest('.js-saved-fact-toggle');
                if (toggleBtn) {
                    const fid = Number(toggleBtn.dataset.factId);
                    if (fid) toggleFactSave(fid, toggleBtn);
                    return;
                }

                const shareFactBtn = target.closest('.js-saved-fact-share');
                if (shareFactBtn) {
                    const fid = Number(shareFactBtn.dataset.factId);
                    const factObj = factsById.get(fid);
                    if (factObj) shareRandomFactAsImage(factObj);
                }
            });
        }

        // =====================================================
        // Reordenación en el grid de 3 columnas al hacer scroll
        // para mantener siempre la card de Datos Random arriba a la derecha
        // =====================================================
        let currentFactRow = -1;
        let reorderRaf = null;

        function getExploreGridColumns() {
            if (!exploreGrid) return 1;
            const colsDef = window.getComputedStyle(exploreGrid).gridTemplateColumns || '';
            const count = colsDef.split(' ').filter((s) => s && s !== 'none').length;
            return Math.max(1, count);
        }

        function placeFactCardAtRow(targetRow, cols, { animateShift = false } = {}) {
            if (!exploreGrid || !factCard) return;
            const storyCards = Array.from(exploreGrid.children).filter(
                (el) => el !== factCard && el.classList.contains('tale-card')
            );
            if (!storyCards.length) return;

            const maxRow = Math.floor(storyCards.length / cols);
            const clampedRow = Math.max(0, Math.min(targetRow, maxRow));
            const desiredIndex = Math.min(clampedRow * cols + (cols - 1), storyCards.length);

            if (clampedRow === currentFactRow) {
                const currentIdx = Array.from(exploreGrid.children).indexOf(factCard);
                if (currentIdx === desiredIndex) return;
            }

            const refNode = storyCards[desiredIndex] || null;
            if (refNode) {
                exploreGrid.insertBefore(factCard, refNode);
            } else {
                exploreGrid.appendChild(factCard);
            }

            currentFactRow = clampedRow;

            if (animateShift && window.gsap && !prefersReducedMotion) {
                gsap.fromTo(
                    factCard,
                    { opacity: 0.72, y: -10 },
                    { opacity: 1, y: 0, duration: 0.26, ease: 'power2.out', clearProps: 'opacity,transform' }
                );
            }
        }

        function updateFactCardRowOnScroll() {
            reorderRaf = null;
            if (!exploreGrid || !factCard || !explorePanel || explorePanel.classList.contains('hidden')) return;

            const cols = getExploreGridColumns();
            if (cols <= 1) {
                currentFactRow = 0;
                return;
            }

            const children = Array.from(exploreGrid.children);
            const storyCards = children.filter((el) => el !== factCard && el.classList.contains('tale-card'));
            if (!storyCards.length) return;

            if (currentFactRow < 0) {
                placeFactCardAtRow(0, cols, { animateShift: false });
                return;
            }

            const topbar = document.querySelector('.topbar');
            const stickyTop = (topbar ? topbar.getBoundingClientRect().bottom : 86) + 12;
            const totalRows = Math.ceil((storyCards.length + 1) / cols);
            let nextRow = currentFactRow;

            // Avanzar hacia abajo si la fila actual ya salió por arriba de la barra
            while (nextRow < totalRows - 1) {
                const rowAnchor = exploreGrid.children[nextRow * cols];
                if (!rowAnchor) break;
                if (rowAnchor.getBoundingClientRect().bottom < stickyTop - 16) {
                    nextRow += 1;
                } else {
                    break;
                }
            }

            // Retroceder hacia arriba si la fila anterior vuelve a quedar visible bajo la barra
            while (nextRow > 0) {
                const prevAnchor = exploreGrid.children[(nextRow - 1) * cols];
                if (!prevAnchor) break;
                if (prevAnchor.getBoundingClientRect().bottom > stickyTop + 44) {
                    nextRow -= 1;
                } else {
                    break;
                }
            }

            if (nextRow !== currentFactRow) {
                placeFactCardAtRow(nextRow, cols, { animateShift: true });
            }
        }

        function scheduleFactGridPlacement() {
            if (reorderRaf) return;
            reorderRaf = requestAnimationFrame(updateFactCardRowOnScroll);
        }

        if (exploreGrid && factCard) {
            placeFactCardAtRow(0, getExploreGridColumns(), { animateShift: false });
            window.addEventListener('scroll', scheduleFactGridPlacement, { passive: true });
            window.addEventListener('resize', () => {
                currentFactRow = -1;
                scheduleFactGridPlacement();
            });
        }
    }

    // Vista previa de foto sin nombre de archivo
    document.querySelectorAll('.file-input-hidden').forEach((input) => {
        input.addEventListener('change', () => {
            const file = input.files && input.files[0];
            if (!file) return;
            const url = URL.createObjectURL(file);

            const regPreview = document.getElementById('registerAvatarPreview');
            if (regPreview) {
                regPreview.src = url;
                regPreview.classList.remove('hidden');
            }

            const heroImg = document.getElementById('profileHeroAvatar');
            const heroFallback = document.getElementById('profileHeroFallback');
            if (heroImg) {
                heroImg.src = url;
            } else if (heroFallback && heroFallback.parentElement) {
                const img = document.createElement('img');
                img.src = url;
                img.className = 'avatar-img';
                img.id = 'profileHeroAvatar';
                heroFallback.replaceWith(img);
            }

            const statusEl = document.getElementById('profileAvatarStatus');
            if (statusEl) statusEl.classList.remove('hidden');
        });
    });

    // =========================================================
    // 6. Animaciones a pantalla completa (Váter, Chorro, Ducha y Combos)
    // =========================================================
    const SPLAT_PATHS = [
        'M50 10 C60 6 66 18 76 16 C86 14 94 26 86 38 C98 46 96 60 84 62 C88 74 78 86 68 78 C64 92 48 94 44 80 C34 90 20 82 24 68 C10 66 8 50 20 44 C10 34 18 20 32 24 C36 10 44 12 50 10 Z',
        'M48 8 C58 14 70 6 78 18 C92 22 92 38 82 46 C94 56 88 72 74 72 C76 86 60 94 52 82 C42 94 26 86 28 72 C14 72 8 56 20 48 C12 34 22 18 36 22 C38 10 44 6 48 8 Z',
        'M52 12 C64 4 78 14 74 28 C90 28 96 44 84 54 C92 66 80 82 66 76 C60 92 42 90 38 76 C24 84 12 70 22 58 C8 48 14 30 30 32 C28 16 42 6 52 12 Z',
    ];

    function triggerPoopScreenFx() {
        if (!window.gsap || prefersReducedMotion) return 0;

        const layer = document.createElement('div');
        layer.className = 'fx-layer';
        document.body.appendChild(layer);

        const toilet = document.createElement('div');
        toilet.className = 'fx-toilet-wrap';
        toilet.innerHTML = `
            <svg viewBox="0 0 200 210" aria-hidden="true">
                <rect x="48" y="16" width="104" height="72" rx="14" fill="#f4f6fa" stroke="#18181f" stroke-width="5"/>
                <rect x="42" y="10" width="116" height="16" rx="8" fill="#ffffff" stroke="#18181f" stroke-width="5"/>
                <rect x="86" y="4" width="28" height="9" rx="4" fill="#cbd5e1" stroke="#18181f" stroke-width="3.5"/>
                <ellipse cx="100" cy="84" rx="52" ry="18" fill="#e2e8f0" stroke="#18181f" stroke-width="4.5"/>
                <path d="M36 92 C36 142 58 166 72 174 L68 202 L132 202 L128 174 C142 166 164 142 164 92 Z"
                      fill="#ffffff" stroke="#18181f" stroke-width="5" stroke-linejoin="round"/>
                <ellipse cx="100" cy="96" rx="58" ry="20" fill="#cbd5e1" stroke="#18181f" stroke-width="5"/>
                <ellipse cx="100" cy="98" rx="45" ry="13" fill="#6e3914"/>
                <ellipse cx="100" cy="96" rx="34" ry="8" fill="#9e5825"/>
            </svg>
        `;
        layer.appendChild(toilet);

        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const originX = vw / 2;
        const originY = vh - 110;

        const tl = gsap.timeline();
        tl.fromTo(
            toilet,
            { y: 240, scale: 0.78, opacity: 0 },
            { y: 0, scale: 1, opacity: 1, duration: 0.34, ease: 'back.out(1.5)' }
        )
        .to(toilet, { scaleX: 1.14, scaleY: 0.84, duration: 0.1, ease: 'power2.in' })
        .to(toilet, { scaleX: 0.92, scaleY: 1.1, y: -12, duration: 0.14, ease: 'power2.out' })
        .to(toilet, { scaleX: 1, scaleY: 1, y: 0, duration: 0.24, ease: 'elastic.out(1, 0.4)' })
        .to(toilet, { y: 240, opacity: 0, duration: 0.38, delay: 1.15, ease: 'power2.in' });

        const splatColors = ['#6e3914', '#7f4319', '#5a2d0e', '#8c4b1e', '#4c240a'];
        const splatCount = 19;

        for (let i = 0; i < splatCount; i++) {
            const splat = document.createElement('div');
            splat.className = 'fx-poop-wall-splat';
            const size = 66 + Math.random() * 88;
            const targetX = vw * (0.06 + Math.random() * 0.88);
            const targetY = vh * (0.08 + Math.random() * 0.72);
            const color = splatColors[i % splatColors.length];
            const pathD = SPLAT_PATHS[i % SPLAT_PATHS.length];

            splat.style.width = `${size}px`;
            splat.style.height = `${size}px`;
            splat.style.left = `${originX - size / 2}px`;
            splat.style.top = `${originY - size / 2}px`;

            splat.innerHTML = `
                <svg viewBox="0 0 100 115" aria-hidden="true">
                    <path d="${pathD}" fill="${color}" stroke="#2b1204" stroke-width="2.6"/>
                    <circle cx="16" cy="18" r="5" fill="${color}"/>
                    <circle cx="88" cy="20" r="4.5" fill="${color}"/>
                    <circle cx="84" cy="88" r="5.5" fill="${color}"/>
                    <ellipse cx="42" cy="36" rx="10" ry="4" transform="rotate(-18 42 36)" fill="rgba(255,220,185,0.22)"/>
                    <path d="M46 80 L46 104 C46 109 53 109 53 104 L53 80 Z" fill="${color}"/>
                </svg>
            `;
            layer.appendChild(splat);

            const dx = targetX - originX;
            const dy = targetY - originY;
            const delay = 0.28 + Math.random() * 0.16;
            const rot = (Math.random() - 0.5) * 80;

            const sTl = gsap.timeline({ delay });
            sTl.fromTo(
                splat,
                { x: 0, y: 0, scale: 0.16, rotation: 0, opacity: 0.95 },
                {
                    x: dx,
                    y: dy,
                    scale: 1.05 + Math.random() * 0.2,
                    rotation: rot,
                    opacity: 1,
                    duration: 0.32 + Math.random() * 0.14,
                    ease: 'power3.out',
                }
            )
            .to(splat, { scaleX: 1.16, scaleY: 0.9, duration: 0.08, ease: 'power1.out' })
            .to(splat, { scaleX: 1, scaleY: 1, y: dy + 28 + Math.random() * 34, duration: 0.95, ease: 'sine.in' })
            .to(splat, { y: dy + 85, opacity: 0, duration: 0.42, ease: 'power2.in' });
        }

        setTimeout(() => layer.remove(), 2500);
        return 2150;
    }

    function triggerPeeScreenFx() {
        if (!window.gsap || prefersReducedMotion) return 0;

        const layer = document.createElement('div');
        layer.className = 'fx-layer';
        document.body.appendChild(layer);

        const vw = window.innerWidth;
        const vh = window.innerHeight;

        const beam = document.createElement('div');
        beam.className = 'fx-pee-jet-beam';
        layer.appendChild(beam);

        const splash = document.createElement('div');
        splash.className = 'fx-pee-hit-splash';
        splash.innerHTML = `
            <svg viewBox="0 0 200 200" aria-hidden="true">
                <defs>
                    <radialGradient id="peeGlassGrad" cx="50%" cy="45%" r="55%">
                        <stop offset="0%" stop-color="#fff9b0" stop-opacity="0.95"/>
                        <stop offset="55%" stop-color="#f5d418" stop-opacity="0.82"/>
                        <stop offset="100%" stop-color="#eab308" stop-opacity="0.15"/>
                    </radialGradient>
                </defs>
                <path d="M100 18 C118 28 138 14 148 38 C176 42 182 72 162 92 C188 112 174 146 144 142 C142 172 112 184 96 162 C76 184 44 170 48 142 C18 144 10 108 36 92 C16 68 30 38 56 44 C64 16 86 12 100 18 Z"
                      fill="url(#peeGlassGrad)"/>
                <circle cx="30" cy="34" r="9" fill="#facc15" opacity="0.85"/>
                <circle cx="174" cy="40" r="8" fill="#fef08a" opacity="0.9"/>
                <circle cx="170" cy="164" r="10" fill="#eab308" opacity="0.82"/>
                <circle cx="28" cy="160" r="7" fill="#fde047" opacity="0.85"/>
            </svg>
        `;
        layer.appendChild(splash);

        const beamTl = gsap.timeline();
        beamTl
            .fromTo(beam, { scaleY: 0.05, opacity: 0.95 }, { scaleY: 1, opacity: 1, duration: 0.22, ease: 'power3.out' })
            .to(beam, { scaleX: 1.2, duration: 0.12, repeat: 3, yoyo: true, ease: 'sine.inOut' })
            .to(beam, { scaleY: 0.05, opacity: 0, duration: 0.22, ease: 'power2.in' });

        const splashTl = gsap.timeline({ delay: 0.18 });
        splashTl
            .fromTo(splash, { scale: 0.15, opacity: 0 }, { scale: 1.12, opacity: 0.96, duration: 0.24, ease: 'back.out(1.6)' })
            .to(splash, { y: vh * 0.28, scaleY: 1.38, scaleX: 0.92, opacity: 0.72, duration: 1.05, ease: 'sine.in' })
            .to(splash, { y: vh * 0.56, opacity: 0, duration: 0.55, ease: 'power2.in' });

        const dripCount = 30;
        for (let i = 0; i < dripCount; i++) {
            const drip = document.createElement('div');
            drip.className = 'fx-pee-drip';
            const w = 10 + Math.random() * 18;
            const h = 28 + Math.random() * 68;
            const spreadX = vw * 0.5 + (Math.random() - 0.5) * vw * 0.78;
            const startY = vh * (0.24 + Math.random() * 0.26);

            drip.style.width = `${w}px`;
            drip.style.height = `${h}px`;
            drip.style.left = `${spreadX}px`;
            drip.style.top = `${startY}px`;
            layer.appendChild(drip);

            const fallDist = vh - startY + 120;
            const delay = 0.2 + Math.random() * 0.28;

            gsap.fromTo(
                drip,
                { scale: 0.2, y: 0, opacity: 0 },
                {
                    scale: 1,
                    opacity: 0.92,
                    duration: 0.18,
                    delay,
                    ease: 'power2.out',
                    onComplete: () => {
                        gsap.to(drip, {
                            y: fallDist,
                            scaleY: 1.45,
                            opacity: 0,
                            duration: 1.15 + Math.random() * 0.65,
                            ease: 'power1.in',
                        });
                    },
                }
            );
        }

        setTimeout(() => layer.remove(), 2500);
        return 2200;
    }

    function triggerWashScreenFx() {
        if (!window.gsap || prefersReducedMotion) return 0;

        const layer = document.createElement('div');
        layer.className = 'fx-layer';
        document.body.appendChild(layer);

        const shower = document.createElement('div');
        shower.className = 'fx-shower-top';
        shower.innerHTML = `
            <svg viewBox="0 0 220 140" aria-hidden="true">
                <defs>
                    <linearGradient id="topShowerMetal" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stop-color="#94a3b8"/>
                        <stop offset="50%" stop-color="#f8fafc"/>
                        <stop offset="100%" stop-color="#64748b"/>
                    </linearGradient>
                </defs>
                <rect x="98" y="0" width="24" height="48" fill="url(#topShowerMetal)" stroke="#18181f" stroke-width="4.5"/>
                <path d="M84 44 L136 44 L182 96 C188 103 182 114 170 114 L50 114 C38 114 32 103 38 96 Z"
                      fill="url(#topShowerMetal)" stroke="#18181f" stroke-width="5" stroke-linejoin="round"/>
                <ellipse cx="110" cy="114" rx="68" ry="12" fill="#0d9488" stroke="#18181f" stroke-width="4.5"/>
                <circle cx="62" cy="114" r="3.2" fill="#ccfbf1"/>
                <circle cx="80" cy="117" r="3.2" fill="#ccfbf1"/>
                <circle cx="98" cy="118" r="3.2" fill="#ccfbf1"/>
                <circle cx="116" cy="118" r="3.2" fill="#ccfbf1"/>
                <circle cx="134" cy="117" r="3.2" fill="#ccfbf1"/>
                <circle cx="152" cy="114" r="3.2" fill="#ccfbf1"/>
            </svg>
        `;
        layer.appendChild(shower);

        const vw = window.innerWidth;
        const vh = window.innerHeight;

        const shTl = gsap.timeline();
        shTl.fromTo(
            shower,
            { y: -170, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.34, ease: 'back.out(1.4)' }
        )
        .to(shower, { y: -170, opacity: 0, duration: 0.38, delay: 1.45, ease: 'power2.in' });

        const dropCount = 72;
        for (let i = 0; i < dropCount; i++) {
            const drop = document.createElement('div');
            drop.className = 'fx-rain-drop';
            const w = 3 + Math.random() * 4.5;
            const h = 34 + Math.random() * 58;
            const fromCenter = i < 24;
            const xPos = fromCenter
                ? vw * 0.5 + (Math.random() - 0.5) * Math.min(260, vw * 0.65)
                : Math.random() * vw;
            const startY = fromCenter ? 84 : -50 - Math.random() * 80;

            drop.style.width = `${w}px`;
            drop.style.height = `${h}px`;
            drop.style.left = `${xPos}px`;
            drop.style.top = `${startY}px`;
            layer.appendChild(drop);

            const driftX = fromCenter ? (xPos - vw * 0.5) * 1.4 : (Math.random() - 0.5) * 40;
            const delay = 0.16 + Math.random() * 1.05;

            gsap.fromTo(
                drop,
                { x: 0, y: 0, opacity: 0 },
                {
                    x: driftX,
                    y: vh + 140,
                    opacity: 0.92,
                    duration: 0.68 + Math.random() * 0.36,
                    delay,
                    ease: 'none',
                    onComplete: () => { drop.style.opacity = '0'; },
                }
            );
        }

        for (let b = 0; b < 14; b++) {
            const bub = document.createElement('div');
            bub.className = 'fx-wash-bubble';
            const sz = 14 + Math.random() * 22;
            bub.style.width = `${sz}px`;
            bub.style.height = `${sz}px`;
            bub.style.left = `${Math.random() * vw}px`;
            bub.style.top = `${vh * (0.65 + Math.random() * 0.3)}px`;
            layer.appendChild(bub);

            gsap.fromTo(
                bub,
                { y: 0, scale: 0.4, opacity: 0.85 },
                {
                    y: -(180 + Math.random() * 260),
                    x: (Math.random() - 0.5) * 70,
                    scale: 1.2,
                    opacity: 0,
                    duration: 1.1 + Math.random() * 0.5,
                    delay: 0.45 + Math.random() * 0.6,
                    ease: 'power1.out',
                }
            );
        }

        setTimeout(() => layer.remove(), 2650);
        return 2300;
    }

    function triggerSingleLogFx(logType) {
        if (logType === 'poop') return triggerPoopScreenFx();
        if (logType === 'wash') return triggerWashScreenFx();
        return triggerPeeScreenFx();
    }

    function triggerComboExplosion(comboType = 'poop_pee') {
        const old = document.getElementById('comboOverlay');
        if (old) old.remove();

        const isShower = comboType === 'pee_wash';
        const overlay = document.createElement('div');
        overlay.id = 'comboOverlay';
        overlay.className = `combo-overlay ${isShower ? 'is-shower' : ''}`;
        overlay.innerHTML = `
            <div class="combo-banner">
                <div class="combo-title">COMBO!</div>
                <div class="combo-sub">${isShower ? '💧 + 🚿' : '💩 + 💧'}</div>
            </div>
        `;
        document.body.appendChild(overlay);

        triggerVibrate([55, 35, 85, 35, 130]);

        fireConfetti({
            particleCount: 80,
            spread: 100,
            startVelocity: 44,
            colors: isShower
                ? ['#2dd4bf', '#38bdf8', '#ffd43b', '#ffffff']
                : ['#ff7b1c', '#ffd43b', '#9e5825', '#38bdf8'],
            origin: { y: 0.52 },
        });

        const banner = overlay.querySelector('.combo-banner');
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const cx = vw / 2;
        const cy = vh / 2;

        if (isShower) {
            for (let i = 0; i < 28; i++) {
                const p = document.createElement('div');
                p.className = i % 2 === 0 ? 'fx-wash-bubble' : 'fx-pee-drop';
                if (i % 2 === 0) {
                    const sz = 16 + Math.random() * 24;
                    p.style.width = `${sz}px`;
                    p.style.height = `${sz}px`;
                }
                p.style.left = `${cx}px`;
                p.style.top = `${cy}px`;
                overlay.appendChild(p);

                if (window.gsap) {
                    const angle = (Math.PI * 2 * i) / 28 + (Math.random() - 0.5) * 0.3;
                    const dist = Math.min(vw, vh) * (0.34 + Math.random() * 0.5);
                    gsap.fromTo(
                        p,
                        { x: 0, y: 0, scale: 0.3, opacity: 1 },
                        {
                            x: Math.cos(angle) * dist,
                            y: Math.sin(angle) * dist - 40,
                            scale: 1.2 + Math.random() * 0.4,
                            opacity: 0,
                            duration: 1.25 + Math.random() * 0.6,
                            delay: Math.random() * 0.16,
                            ease: 'power2.out',
                        }
                    );
                }
            }
        } else {
            for (let i = 0; i < 22; i++) {
                const isEmoji = i < 14;
                const p = document.createElement('div');
                if (isEmoji) {
                    p.className = 'fx-poop';
                    p.textContent = '💩';
                    p.style.fontSize = `${2 + Math.random() * 2}rem`;
                } else {
                    p.className = 'fx-poop-splat';
                    const sz = 18 + Math.random() * 20;
                    p.style.width = `${sz}px`;
                    p.style.height = `${sz}px`;
                }

                p.style.left = `${cx}px`;
                p.style.top = `${cy}px`;
                overlay.appendChild(p);

                if (window.gsap) {
                    const angle = (Math.PI * 2 * i) / 22 + (Math.random() - 0.5) * 0.3;
                    const dist = Math.min(vw, vh) * (0.35 + Math.random() * 0.5);
                    gsap.fromTo(
                        p,
                        { x: 0, y: 0, scale: 0.25, rotation: 0, opacity: 1 },
                        {
                            x: Math.cos(angle) * dist,
                            y: Math.sin(angle) * dist + 70,
                            scale: 1 + Math.random() * 0.5,
                            rotation: (Math.random() > 0.5 ? 1 : -1) * (320 + Math.random() * 420),
                            opacity: 0,
                            duration: 1.3 + Math.random() * 0.7,
                            delay: Math.random() * 0.18,
                            ease: 'power2.out',
                        }
                    );
                }
            }

            for (let j = 0; j < 26; j++) {
                const stream = document.createElement('div');
                stream.className = j % 3 === 0 ? 'fx-pee-drop' : 'fx-pee-stream';
                const fromLeft = j % 2 === 0;
                stream.style.left = `${fromLeft ? -16 : vw + 16}px`;
                stream.style.top = `${vh * (0.45 + Math.random() * 0.52)}px`;
                overlay.appendChild(stream);

                if (window.gsap) {
                    const vx = fromLeft ? vw * (0.42 + Math.random() * 0.65) : -vw * (0.42 + Math.random() * 0.65);
                    const vy = -(vh * (0.28 + Math.random() * 0.62));
                    const angle = Math.atan2(vy, vx) * (180 / Math.PI) + 90;
                    gsap.fromTo(
                        stream,
                        { rotation: angle, scale: 0.8, opacity: 1 },
                        {
                            x: vx,
                            y: vy,
                            scale: 1.5,
                            opacity: 0,
                            duration: 1.05 + Math.random() * 0.6,
                            delay: Math.random() * 0.28,
                            ease: 'power2.out',
                        }
                    );
                }
            }
        }

        if (window.gsap) {
            gsap.fromTo(
                banner,
                { scale: 0.25, rotation: -10, opacity: 0 },
                { scale: 1, rotation: 0, opacity: 1, duration: 0.65, ease: 'elastic.out(1.2, 0.42)' }
            );
            gsap.to(overlay, {
                opacity: 0,
                duration: 0.45,
                delay: 1.95,
                onComplete: () => overlay.remove(),
            });
        } else {
            setTimeout(() => overlay.remove(), 2300);
        }
    }

    // =========================================================
    // 7. Pestañas Login / Registro (auth.html)
    // =========================================================
    const authButtons = document.querySelectorAll('[data-auth-tab]');
    if (authButtons.length) {
        const loginForm = document.getElementById('loginForm');
        const registerForm = document.getElementById('registerForm');

        authButtons.forEach((btn) => {
            btn.addEventListener('click', () => {
                triggerVibrate(10);
                const target = btn.dataset.authTab;
                authButtons.forEach((b) => b.classList.toggle('active', b === btn));
                loginForm.classList.toggle('hidden', target !== 'login');
                registerForm.classList.toggle('hidden', target !== 'register');
            });
        });
    }

    // =========================================================
    // 8. Pantalla Principal (Trono): Hold limpio 1,5s + Combo multitouch + Hold 1s borrar
    // =========================================================
    const dashboardRoot = document.getElementById('dashboardRoot');
    if (dashboardRoot) {
        const csrfToken = dashboardRoot.dataset.csrf;
        const logUrl = dashboardRoot.dataset.logUrl;
        let canPublishTale = dashboardRoot.dataset.canPublishTale === 'true';
        let metricsStore = JSON.parse(document.getElementById('metricsData').textContent);
        let currentMode = 'poop';
        let selectedHour = null;

        const rateDrawer = document.getElementById('poopRateDrawer');
        const ratePoopTimeEl = document.getElementById('ratePoopTime');
        const closeRateBtn = document.getElementById('closeRateDrawerBtn');
        const locationBtns = document.querySelectorAll('#locationSwitch .loc-opt');
        const satBtns = document.querySelectorAll('#satisfactionPicker .sat-box');
        const toggleTaleBtn = document.getElementById('toggleTaleBoxBtn');
        const taleInputWrap = document.getElementById('taleInputWrap');
        const taleTextarea = document.getElementById('taleTextarea');
        const taleCharCount = document.getElementById('taleCharCount');
        const taleWeeklyHint = document.getElementById('taleWeeklyHint');
        const savePoopDetailsBtn = document.getElementById('savePoopDetailsBtn');

        const rateState = {
            logId: null,
            detailsUrl: '',
            location: 'home',
            satisfaction: null,
        };

        function getCountdownToNextMonday() {
            const now = new Date();
            const day = now.getDay();
            const daysUntilMonday = day === 0 ? 1 : (8 - day);
            const nextMonday = new Date(
                now.getFullYear(),
                now.getMonth(),
                now.getDate() + daysUntilMonday,
                0, 0, 0, 0
            );
            const diffMs = Math.max(nextMonday - now, 0);
            const totalHours = Math.floor(diffMs / 3600000);
            const remMins = Math.floor((diffMs % 3600000) / 60000);
            return totalHours > 0 ? `${totalHours}h ${String(remMins).padStart(2, '0')}m` : `${remMins}m`;
        }

        function syncTaleAllowanceUI() {
            if (!taleTextarea || !taleWeeklyHint || !toggleTaleBtn) return;
            if (canPublishTale) {
                taleTextarea.disabled = false;
                taleWeeklyHint.textContent = '1 publicación semanal disponible';
                toggleTaleBtn.textContent = '✍️ Añadir Historia corriente';
            } else {
                const countdown = getCountdownToNextMonday();
                taleTextarea.value = '';
                taleTextarea.disabled = true;
                taleWeeklyHint.textContent = `Próxima Historia corriente en ${countdown}`;
                toggleTaleBtn.textContent = `⏳ Próxima Historia corriente en ${countdown}`;
            }
            syncSaveDetailsButton();
        }

        function syncSaveDetailsButton() {
            if (!savePoopDetailsBtn) return;
            const text = taleTextarea ? taleTextarea.value.trim() : '';
            if (taleCharCount && taleTextarea) {
                taleCharCount.textContent = `${taleTextarea.value.length} / 280`;
            }
            const wantsPublish = canPublishTale && text.length > 0;
            savePoopDetailsBtn.textContent = wantsPublish ? 'Publicar' : 'Guardar';
            savePoopDetailsBtn.disabled = !rateState.satisfaction;
        }

        function openPoopRateDrawer(log) {
            if (!rateDrawer) return;
            rateState.logId = log.id;
            rateState.detailsUrl = log.details_url || `/api/log/${log.id}/details/`;
            rateState.location = 'home';
            rateState.satisfaction = null;

            if (ratePoopTimeEl) ratePoopTimeEl.textContent = log.time || '';

            locationBtns.forEach((b) => {
                const isHome = b.dataset.location === 'home';
                b.classList.toggle('active', isHome);
                b.setAttribute('aria-pressed', isHome ? 'true' : 'false');
            });
            satBtns.forEach((b) => b.classList.remove('active'));
            if (taleTextarea) taleTextarea.value = '';
            if (taleInputWrap) taleInputWrap.classList.add('hidden');
            syncTaleAllowanceUI();

            rateDrawer.classList.remove('hidden');
            if (window.gsap && !prefersReducedMotion) {
                gsap.fromTo(
                    rateDrawer,
                    { opacity: 0, y: -14, scale: 0.98 },
                    { opacity: 1, y: 0, scale: 1, duration: 0.36, ease: 'back.out(1.4)' }
                );
            }
        }

        function closePoopRateDrawer() {
            if (!rateDrawer) return;
            rateDrawer.classList.add('hidden');
            rateState.logId = null;
            rateState.detailsUrl = '';
        }

        locationBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                triggerVibrate(10);
                rateState.location = btn.dataset.location;
                locationBtns.forEach((b) => {
                    const active = b === btn;
                    b.classList.toggle('active', active);
                    b.setAttribute('aria-pressed', active ? 'true' : 'false');
                });
            });
        });

        satBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                triggerVibrate(12);
                rateState.satisfaction = Number(btn.dataset.sat);
                satBtns.forEach((b) => b.classList.toggle('active', b === btn));
                syncSaveDetailsButton();
            });
        });

        if (toggleTaleBtn && taleInputWrap) {
            toggleTaleBtn.addEventListener('click', () => {
                triggerVibrate(10);
                taleInputWrap.classList.toggle('hidden');
                if (!taleInputWrap.classList.contains('hidden') && taleTextarea && !taleTextarea.disabled) {
                    taleTextarea.focus();
                }
            });
        }

        if (taleTextarea) {
            taleTextarea.addEventListener('input', syncSaveDetailsButton);
        }

        if (closeRateBtn) {
            closeRateBtn.addEventListener('click', () => {
                triggerVibrate(8);
                closePoopRateDrawer();
            });
        }

        if (savePoopDetailsBtn) {
            savePoopDetailsBtn.addEventListener('click', async () => {
                if (!rateState.detailsUrl || !rateState.satisfaction) return;
                const taleText = canPublishTale && taleTextarea ? taleTextarea.value.trim() : '';

                if (taleText.length > 0) {
                    triggerVibrate(15);
                    const ok = await kkConfirm({
                        title: 'Publicar Historia corriente',
                        text: 'Vas a usar tu publicación semanal de Historias corrientes. ¿Publicar ahora?',
                        confirmText: 'Publicar',
                        cancelText: 'Cancelar',
                        icon: 'question',
                    });
                    if (!ok) return;
                }

                savePoopDetailsBtn.disabled = true;
                try {
                    const res = await fetch(rateState.detailsUrl, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-CSRFToken': csrfToken,
                        },
                        body: JSON.stringify({
                            location: rateState.location,
                            satisfaction: rateState.satisfaction,
                            tale_text: taleText,
                        }),
                    });
                    const data = await res.json();
                    if (!data.ok) {
                        showToast('Aviso', data.error || 'No se pudo guardar.', false, 'error');
                        savePoopDetailsBtn.disabled = false;
                        return;
                    }

                    canPublishTale = Boolean(data.can_publish_tale);

                    const recentLi = document.querySelector(`#recentLogsList .recent-item[data-log-id="${data.log.id}"] .recent-pill`);
                    if (recentLi) {
                        const locIcon = data.log.location === 'home' ? ' · 🏠' : data.log.location === 'away' ? ' · 🌍' : '';
                        const satEmoji = data.log.satisfaction_emoji ? ` ${data.log.satisfaction_emoji}` : '';
                        recentLi.textContent = `💩 Poop${locIcon}${satEmoji}`;
                    }

                    triggerVibrate([18, 25, 30]);
                    if (data.published_tale) {
                        fireConfetti({ particleCount: 55, spread: 80, origin: { y: 0.55 } });
                    }
                    closePoopRateDrawer();
                    showToast(
                        data.published_tale ? 'Historia corriente publicada' : 'Valoración guardada',
                        data.published_tale ? 'Ya aparece de forma anónima en Historias corrientes.' : '',
                        Boolean(data.published_tale),
                        'success'
                    );
                } catch (_) {
                    showToast('Error', 'No se pudo guardar la valoración.', false, 'error');
                    savePoopDetailsBtn.disabled = false;
                }
            });
        }

        function animateNumber(el, targetVal, decimals = 0) {
            const currentVal = parseFloat(el.textContent.replace(',', '.')) || 0;
            if (!window.gsap || prefersReducedMotion) {
                el.textContent = decimals ? targetVal.toFixed(decimals) : Math.round(targetVal);
                return;
            }
            const proxy = { val: currentVal };
            gsap.to(proxy, {
                val: targetVal,
                duration: 0.45,
                ease: 'power2.out',
                onUpdate: () => {
                    el.textContent = decimals ? proxy.val.toFixed(decimals) : Math.round(proxy.val);
                },
            });
        }

        function updateStreakUI() {
            const poopStreak = Number(metricsStore.poop?.streak ?? 0);
            const peeStreak = Number(metricsStore.pee?.streak ?? 0);
            const washStreak = Number(metricsStore.wash?.streak ?? 0);

            const poopNum = document.getElementById('poopStreakNum');
            const peeNum = document.getElementById('peeStreakNum');
            const washNum = document.getElementById('washStreakNum');
            const poopPill = document.getElementById('poopStreakPill');
            const peePill = document.getElementById('peeStreakPill');
            const washPill = document.getElementById('washStreakPill');

            if (poopNum) poopNum.textContent = poopStreak;
            if (peeNum) peeNum.textContent = peeStreak;
            if (washNum) washNum.textContent = washStreak;
            if (poopPill) poopPill.classList.toggle('is-lit', poopStreak > 0);
            if (peePill) peePill.classList.toggle('is-lit', peeStreak > 0);
            if (washPill) washPill.classList.toggle('is-lit', washStreak > 0);
        }

        function updateHourlyReadout(hour) {
            const hoverLabel = document.getElementById('hourlyHoverLabel');
            if (!hoverLabel) return;

            if (hour === null || hour === undefined) {
                hoverLabel.textContent = '24h';
                return;
            }

            const hh = String(hour).padStart(2, '0');
            const poopCounts = metricsStore.poop?.hourly_counts || Array(24).fill(0);
            const peeCounts = metricsStore.pee?.hourly_counts || Array(24).fill(0);

            const p = Number(poopCounts[hour] || 0);
            const w = Number(peeCounts[hour] || 0);
            const hourTotal = p + w;

            const pPct = hourTotal > 0 ? Math.round((p / hourTotal) * 100) : 0;
            const wPct = hourTotal > 0 ? 100 - pPct : 0;

            hoverLabel.innerHTML = `
                <span class="hl-hour">${hh}:00 – ${hh}:59</span>
                <span class="hl-poop">💩 ${p} <span class="hl-pct">(${pPct}%)</span></span>
                <span class="hl-pee">💧 ${w} <span class="hl-pct">(${wPct}%)</span></span>
            `;
        }

        function renderHourlyChart() {
            const container = document.getElementById('hourlyChart');
            if (!container) return;

            const poopCounts = metricsStore.poop?.hourly_counts || Array(24).fill(0);
            const peeCounts = metricsStore.pee?.hourly_counts || Array(24).fill(0);

            if (selectedHour === null) {
                let peak = null;
                let maxSum = 0;
                for (let h = 0; h < 24; h++) {
                    const val = Number(poopCounts[h] || 0) + Number(peeCounts[h] || 0);
                    if (val > maxSum) {
                        maxSum = val;
                        peak = h;
                    }
                }
                if (peak !== null) selectedHour = peak;
            }

            container.innerHTML = '';

            for (let hour = 0; hour < 24; hour++) {
                const p = Number(poopCounts[hour] || 0);
                const w = Number(peeCounts[hour] || 0);
                const hourTotal = p + w;
                const hh = String(hour).padStart(2, '0');

                const pPct = hourTotal > 0 ? (p / hourTotal) * 100 : 0;
                const wPct = hourTotal > 0 ? (w / hourTotal) * 100 : 0;

                let segsHtml = '';
                if (p > 0) segsHtml += `<div class="hour-seg hour-seg-poop" style="height: ${pPct.toFixed(2)}%"></div>`;
                if (w > 0) segsHtml += `<div class="hour-seg hour-seg-pee" style="height: ${wPct.toFixed(2)}%"></div>`;

                const col = document.createElement('div');
                col.className = `hour-col ${selectedHour === hour ? 'is-selected' : ''}`;
                col.innerHTML = `
                    <div class="hour-bar-track">${segsHtml}</div>
                    <span class="hour-label">${hh}</span>
                `;

                const selectThisHour = () => {
                    triggerVibrate(8);
                    selectedHour = hour;
                    container.querySelectorAll('.hour-col.is-selected').forEach((c) => c.classList.remove('is-selected'));
                    col.classList.add('is-selected');
                    updateHourlyReadout(hour);
                };

                col.addEventListener('pointerenter', () => updateHourlyReadout(hour));
                col.addEventListener('click', selectThisHour);
                container.appendChild(col);
            }

            updateHourlyReadout(selectedHour);
        }

        function renderMetrics(mode) {
            currentMode = mode;
            const data = metricsStore[mode];
            if (!data) return;

            const avgLabelEl = document.getElementById('avgMetricLabel');
            const avgValEl = document.getElementById('avgMetricValue');
            if (avgLabelEl && avgValEl) {
                if (mode === 'wash') {
                    avgLabelEl.textContent = 'Media semanal';
                    avgValEl.dataset.metricKey = 'weekly_avg';
                } else {
                    avgLabelEl.textContent = 'Media diaria';
                    avgValEl.dataset.metricKey = 'daily_avg';
                }
            }

            document.querySelectorAll('[data-metric-key]').forEach((el) => {
                const key = el.dataset.metricKey;
                const val = Number(data[key] ?? 0);
                animateNumber(el, val, (key === 'daily_avg' || key === 'weekly_avg') ? 2 : 0);
            });

            const peakEl = document.getElementById('peakHourValue');
            if (peakEl) {
                peakEl.textContent = data.peak_hour !== null && data.peak_hour !== undefined
                    ? `${String(data.peak_hour).padStart(2, '0')}:00`
                    : '—';
            }

            updateStreakUI();
        }

        document.querySelectorAll('[data-metric-mode]').forEach((btn) => {
            btn.addEventListener('click', () => {
                triggerVibrate(10);
                document.querySelectorAll('[data-metric-mode]').forEach((b) => b.classList.remove('active'));
                btn.classList.add('active');
                renderMetrics(btn.dataset.metricMode);
            });
        });

        document.querySelectorAll('[data-ach-tab]').forEach((btn) => {
            btn.addEventListener('click', () => {
                triggerVibrate(10);
                const tab = btn.dataset.achTab;
                document.querySelectorAll('[data-ach-tab]').forEach((b) => b.classList.remove('active'));
                btn.classList.add('active');
                document.querySelectorAll('[data-ach-panel]').forEach((panel) => {
                    panel.classList.toggle('hidden', panel.dataset.achPanel !== tab);
                });
            });
        });

        let logSubmitQueue = Promise.resolve();

        function enqueueSubmitLog(btn, logType, options = {}) {
            logSubmitQueue = logSubmitQueue.then(() => submitLog(btn, logType, options)).catch(() => {});
            return logSubmitQueue;
        }

        async function submitLog(btn, logType, { suppressSingleFx = false } = {}) {
            btn.disabled = true;
            triggerVibrate([40, 25, 70]);

            try {
                const res = await fetch(logUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRFToken': csrfToken,
                    },
                    body: JSON.stringify({ log_type: logType }),
                });
                const data = await res.json();
                if (!data.ok) throw new Error(data.error || 'Error');

                metricsStore = data.metrics;
                canPublishTale = Boolean(data.can_publish_tale);
                renderMetrics(currentMode);
                if (logType === 'poop' || logType === 'pee') {
                    renderHourlyChart();
                }
                prependRecentLog(data.log);

                if (Array.isArray(data.notifications)) {
                    renderNotificationHistory(data.notifications);
                }
                if (data.unread_notifications_count !== undefined) {
                    updateBellBadge(data.unread_notifications_count, { ringIfIncreased: true });
                }

                let singleFxDuration = 0;
                if (!suppressSingleFx) {
                    if (logType === 'poop') {
                        playPoopSound();
                    } else if (logType === 'wash') {
                        playWashSound();
                    } else {
                        playPeeSound();
                    }
                    singleFxDuration = triggerSingleLogFx(logType);
                }

                if (data.combo) {
                    const comboKind = data.combo_type || 'poop_pee';
                    const comboDelay = suppressSingleFx ? 120 : Math.max(2100, singleFxDuration - 50);
                    setTimeout(() => {
                        playComboSound(comboKind);
                        triggerComboExplosion(comboKind);
                    }, comboDelay);
                }

                if (logType === 'poop') {
                    const drawerDelay = data.combo
                        ? (suppressSingleFx ? 2350 : singleFxDuration + 2350)
                        : Math.max(500, singleFxDuration + 120);
                    setTimeout(() => openPoopRateDrawer(data.log), drawerDelay);
                }

                const toastTitle = logType === 'poop' ? '💩 Poop' : logType === 'wash' ? '🚿 Wash' : '💧 Pee';
                showToast(toastTitle, `Guardado a las ${data.log.time}`, false, 'success');

                if (data.new_achievements && data.new_achievements.length) {
                    const counterEl = document.getElementById('unlockedCounter');
                    const achDelay = data.combo
                        ? (suppressSingleFx ? 2000 : singleFxDuration + 2000)
                        : Math.max(900, singleFxDuration - 100);

                    setTimeout(() => {
                        triggerVibrate([25, 25, 25, 25, 75]);
                        playAchievementSound();
                        fireConfetti({ particleCount: 60, spread: 88, origin: { y: 0.65 } });
                    }, achDelay);

                    data.new_achievements.forEach((ach) => {
                        const card = document.querySelector(`[data-ach-id="${ach.id}"]`);
                        if (card) {
                            card.classList.remove('locked');
                            card.classList.add('unlocked');
                        }
                        showToast('Insignia desbloqueada', ach.title, true, 'success');
                    });
                    if (counterEl) {
                        counterEl.textContent = Number(counterEl.textContent) + data.new_achievements.length;
                    }
                }
            } catch (err) {
                showToast('Error', 'No se pudo guardar el registro.', false, 'error');
            } finally {
                btn.disabled = false;
            }
        }

        const HOLD_DURATION_MS = 1500;
        const HAPTIC_MARKS = [0.28, 0.58, 0.85];
        const holdButtons = Array.from(document.querySelectorAll('[data-hold-log]'));
        const activeHolds = new Map();
        let lastDualFinish = { type: null, time: 0 };

        function canStartSimultaneousHold(logType) {
            if (activeHolds.has(logType)) return false;
            if (activeHolds.size === 0) return true;
            if (activeHolds.size >= 2) return false;
            const heldType = Array.from(activeHolds.keys())[0];
            return (
                (heldType === 'poop' && logType === 'pee') ||
                (heldType === 'pee' && logType === 'poop') ||
                (heldType === 'pee' && logType === 'wash') ||
                (heldType === 'wash' && logType === 'pee')
            );
        }

        function syncHoldBlockVisuals() {
            holdButtons.forEach((b) => {
                const t = b.dataset.holdLog;
                if (activeHolds.has(t)) {
                    b.classList.remove('is-hold-blocked');
                } else {
                    b.classList.toggle('is-hold-blocked', !canStartSimultaneousHold(t));
                }
            });
        }

        holdButtons.forEach((btn) => {
            const logType = btn.dataset.holdLog;
            let rafId = null;
            let startTime = 0;
            let completed = false;
            let isHolding = false;
            let activePointerId = null;
            let nextHapticIdx = 0;

            function resetHold(aborted = false) {
                if (rafId) {
                    cancelAnimationFrame(rafId);
                    rafId = null;
                }
                if (isHolding) {
                    stopChargeSound(logType, aborted);
                    isHolding = false;
                }
                activePointerId = null;
                nextHapticIdx = 0;
                activeHolds.delete(logType);
                btn.classList.remove('is-holding');
                btn.style.setProperty('--hold-pct', '0%');
                syncHoldBlockVisuals();
            }

            function step(now) {
                if (!isHolding) return;

                const elapsed = now - startTime;
                const progress = Math.min(elapsed / HOLD_DURATION_MS, 1);
                btn.style.setProperty('--hold-pct', `${(progress * 100).toFixed(1)}%`);

                if (nextHapticIdx < HAPTIC_MARKS.length && progress >= HAPTIC_MARKS[nextHapticIdx]) {
                    triggerVibrate(14 + nextHapticIdx * 6);
                    nextHapticIdx += 1;
                }

                if (progress >= 1) {
                    const holdState = activeHolds.get(logType);
                    const wasDualCombo = Boolean(
                        (holdState && holdState.dualCombo) ||
                        activeHolds.size > 1 ||
                        (now - lastDualFinish.time < 900 && lastDualFinish.type && lastDualFinish.type !== logType)
                    );

                    if (wasDualCombo) {
                        lastDualFinish = { type: logType, time: now };
                    }

                    completed = true;
                    resetHold(false);
                    enqueueSubmitLog(btn, logType, { suppressSingleFx: wasDualCombo });
                    return;
                }
                rafId = requestAnimationFrame(step);
            }

            function startHold(e) {
                if (btn.disabled) return;
                if (e.button !== undefined && e.button !== 0) return;
                if (!canStartSimultaneousHold(logType)) {
                    triggerVibrate(8);
                    return;
                }

                unlockAudio();
                if (window.gsap) {
                    gsap.killTweensOf(btn);
                    gsap.set(btn, { x: 0, y: 0, rotateX: 0, rotateY: 0 });
                }

                completed = false;
                isHolding = true;
                activePointerId = e.pointerId;
                nextHapticIdx = 0;
                startTime = performance.now();

                const isSecondInPair = activeHolds.size === 1;
                activeHolds.set(logType, { dualCombo: isSecondInPair });
                if (isSecondInPair) {
                    activeHolds.forEach((st) => { st.dualCombo = true; });
                }

                btn.classList.add('is-holding');
                syncHoldBlockVisuals();
                startChargeSound(logType, HOLD_DURATION_MS);
                triggerVibrate(18);
                rafId = requestAnimationFrame(step);
            }

            function cancelHold(e) {
                if (e && activePointerId !== null && e.pointerId !== undefined && e.pointerId !== activePointerId) {
                    return;
                }
                if (!completed && isHolding) resetHold(true);
            }

            btn.addEventListener('pointerdown', startHold);
            btn.addEventListener('pointerup', cancelHold);
            btn.addEventListener('pointerleave', cancelHold);
            btn.addEventListener('pointercancel', cancelHold);
            btn.addEventListener('contextmenu', (e) => e.preventDefault());
        });

        window.addEventListener('blur', () => {
            stopChargeSound(null, true);
            activeHolds.clear();
            holdButtons.forEach((b) => {
                b.classList.remove('is-holding', 'is-hold-blocked');
                b.style.setProperty('--hold-pct', '0%');
            });
        });

        function prependRecentLog(log) {
            const list = document.getElementById('recentLogsList');
            if (!list) return;
            const emptyNote = document.getElementById('emptyRecentNote');
            if (emptyNote) emptyNote.remove();

            const pillLabel = log.log_type === 'poop'
                ? '💩 Poop'
                : log.log_type === 'wash'
                    ? '🚿 Wash'
                    : '💧 Pee';

            const li = document.createElement('li');
            li.className = 'recent-item';
            li.dataset.logId = log.id;
            li.dataset.logType = log.log_type;
            li.innerHTML = `
                <span class="recent-pill recent-${log.log_type}">
                    ${pillLabel}
                </span>
                <span class="mono recent-time">${escapeHtml(log.time)}</span>
                <button type="button" class="delete-log-btn" data-delete-url="/api/log/${log.id}/delete/" data-log-type="${log.log_type}" title="Mantén 1s para eliminar"><span>×</span></button>
            `;
            list.prepend(li);
            if (window.gsap && !prefersReducedMotion) {
                gsap.fromTo(li, { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out' });
            }
            bindDeleteButton(li.querySelector('.delete-log-btn'));
        }

        const DELETE_HOLD_MS = 1000;

        async function executeLogDelete(btn) {
            const url = btn.dataset.deleteUrl;
            const li = btn.closest('.recent-item');
            const logType = btn.dataset.logType || (li && li.dataset.logType) || 'poop';
            const typeTitle = logType === 'wash' ? 'Wash' : logType === 'pee' ? 'Pee' : 'Poop';

            btn.disabled = true;
            triggerVibrate([25, 25, 50]);

            try {
                const res = await fetch(url, {
                    method: 'POST',
                    headers: { 'X-CSRFToken': csrfToken },
                });
                const data = await res.json();
                if (data.ok) {
                    metricsStore = data.metrics;
                    renderMetrics(currentMode);
                    renderHourlyChart();

                    const removeRow = () => {
                        if (li) li.remove();
                        const list = document.getElementById('recentLogsList');
                        if (list && !list.querySelector('.recent-item')) {
                            list.innerHTML = '<li class="empty-note" id="emptyRecentNote">Sin registros hoy.</li>';
                        }
                    };

                    if (li && window.gsap && !prefersReducedMotion) {
                        gsap.to(li, {
                            opacity: 0,
                            x: 24,
                            height: 0,
                            paddingTop: 0,
                            paddingBottom: 0,
                            marginBottom: 0,
                            duration: 0.24,
                            ease: 'power2.in',
                            onComplete: removeRow,
                        });
                    } else {
                        removeRow();
                    }

                    showToast(`${typeTitle} eliminado`, '', false, 'success');
                } else {
                    btn.disabled = false;
                }
            } catch (_) {
                btn.disabled = false;
                showToast('Error', 'No se pudo eliminar el registro.', false, 'error');
            }
        }

        function bindDeleteButton(btn) {
            if (!btn || btn.dataset.holdDelBound === '1') return;
            btn.dataset.holdDelBound = '1';
            btn.title = 'Mantén 1s para eliminar';
            if (!btn.querySelector('span')) {
                btn.innerHTML = '<span>×</span>';
            }

            let rafId = null;
            let startTime = 0;
            let isHolding = false;
            let completed = false;

            function resetDeleteHold() {
                if (rafId) {
                    cancelAnimationFrame(rafId);
                    rafId = null;
                }
                isHolding = false;
                btn.classList.remove('is-deleting');
                btn.style.setProperty('--del-pct', '0%');
            }

            function step(now) {
                const elapsed = now - startTime;
                const progress = Math.min(elapsed / DELETE_HOLD_MS, 1);
                btn.style.setProperty('--del-pct', `${(progress * 100).toFixed(1)}%`);

                if (progress >= 1) {
                    completed = true;
                    resetDeleteHold();
                    executeLogDelete(btn);
                    return;
                }
                rafId = requestAnimationFrame(step);
            }

            function startDeleteHold(e) {
                if (btn.disabled) return;
                if (e.button !== undefined && e.button !== 0) return;
                completed = false;
                isHolding = true;
                startTime = performance.now();
                btn.classList.add('is-deleting');
                triggerVibrate(12);
                rafId = requestAnimationFrame(step);
            }

            function cancelDeleteHold() {
                if (!completed && isHolding) resetDeleteHold();
            }

            btn.addEventListener('pointerdown', startDeleteHold);
            btn.addEventListener('pointerup', cancelDeleteHold);
            btn.addEventListener('pointerleave', cancelDeleteHold);
            btn.addEventListener('pointercancel', cancelDeleteHold);
            btn.addEventListener('contextmenu', (e) => e.preventDefault());
        }

        document.querySelectorAll('.delete-log-btn').forEach(bindDeleteButton);
        renderMetrics('poop');
        renderHourlyChart();
    }

    // =========================================================
    // 9. Baño Público (Social): Bloques 3D + Gelatina con sonido + Auto-refresh
    // =========================================================
    if (socialRootEl) {
        const apiUrl = socialRootEl.dataset.apiUrl;
        const liveUrl = socialRootEl.dataset.liveUrl;
        let maxDate = socialRootEl.dataset.today;
        const state = {
            scope: socialRootEl.dataset.scope,
            type: socialRootEl.dataset.type,
            minDate: socialRootEl.dataset.minDate || '',
            minWeekStart: socialRootEl.dataset.minWeekStart || '',
            date: socialRootEl.dataset.date > maxDate ? maxDate : socialRootEl.dataset.date,
            weekStart: '',
            weekEnd: '',
            dateLabel: '',
        };

        const scopePillsEl = document.getElementById('scopePills');
        const arena = document.getElementById('slimeArena');
        const legendEl = document.getElementById('slimeLegend');
        const dateLabelEl = document.getElementById('slimeDateLabel');
        const scopeTitleEl = document.getElementById('slimeScopeTitle');
        const dateInput = document.getElementById('socialDateInput');
        const weekLabelEl = document.getElementById('socialWeekLabel');
        const prevDayBtn = document.getElementById('prevDayBtn');
        const nextDayBtn = document.getElementById('nextDayBtn');
        const groupCodeBadge = document.getElementById('groupCodeBadge');
        const groupCodeValue = document.getElementById('groupCodeValue');

        const incomingListEl = document.getElementById('incomingRequestsList');
        const outgoingListEl = document.getElementById('outgoingRequestsList');
        const friendsListEl = document.getElementById('friendsList');
        const friendsCountEl = document.getElementById('friendsCountValue');
        const groupsListEl = document.getElementById('groupsList');
        const groupsCountEl = document.getElementById('groupsCountValue');

        const CUBE_SILHOUETTE =
            'M 59 9 L 83 20 Q 92 24 91.5 34 L 90.5 58 Q 90 68 81 73 L 59 85 Q 50 90 41 85 L 19 73 Q 10 68 9.5 58 L 8.5 34 Q 8 24 17 20 L 41 9 Q 50 5 59 9 Z';

        const SHARED_SVG_DEFS = `
            <svg class="squish-svg-defs" aria-hidden="true">
                <defs>
                    <clipPath id="squishCubeClip">
                        <path d="${CUBE_SILHOUETTE}"/>
                    </clipPath>

                    <linearGradient id="poopTopGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#6f4120"/>
                        <stop offset="55%" stop-color="#5b3216"/>
                        <stop offset="100%" stop-color="#48250e"/>
                    </linearGradient>
                    <linearGradient id="poopLeftGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#5a3115"/>
                        <stop offset="65%" stop-color="#45230d"/>
                        <stop offset="100%" stop-color="#331807"/>
                    </linearGradient>
                    <linearGradient id="poopRightGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#3f1f0b"/>
                        <stop offset="65%" stop-color="#2e1506"/>
                        <stop offset="100%" stop-color="#200d03"/>
                    </linearGradient>

                    <pattern id="poopTex" width="32" height="32" patternUnits="userSpaceOnUse">
                        <ellipse cx="7" cy="8" rx="6.5" ry="4.4" transform="rotate(-18 7 8)" fill="#2b1305" opacity="0.58"/>
                        <ellipse cx="22" cy="7" rx="7" ry="4.1" transform="rotate(14 22 7)" fill="#734523" opacity="0.34"/>
                        <ellipse cx="15" cy="17" rx="7.6" ry="5" transform="rotate(-10 15 17)" fill="#240f04" opacity="0.54"/>
                        <ellipse cx="28" cy="21" rx="6" ry="4.4" transform="rotate(20 28 21)" fill="#693b1b" opacity="0.32"/>
                        <ellipse cx="6" cy="25" rx="6.2" ry="4" transform="rotate(12 6 25)" fill="#754624" opacity="0.3"/>
                        <ellipse cx="19" cy="28" rx="5.5" ry="3.6" transform="rotate(-22 19 28)" fill="#1f0c03" opacity="0.56"/>
                        <circle cx="11" cy="11" r="2.2" fill="#351807" opacity="0.65"/>
                        <circle cx="25" cy="14" r="2.6" fill="#261004" opacity="0.6"/>
                        <circle cx="13" cy="24" r="2.1" fill="#5d3316" opacity="0.5"/>
                        <circle cx="4" cy="16" r="1.4" fill="#230e03" opacity="0.5"/>
                        <circle cx="29" cy="9" r="1.5" fill="#2a1205" opacity="0.5"/>
                        <circle cx="20" cy="21" r="1.3" fill="#7c4d29" opacity="0.3"/>
                    </pattern>

                    <radialGradient id="peeCoreGlow" cx="50%" cy="55%" r="55%">
                        <stop offset="0%" stop-color="#fff8a6" stop-opacity="0.34"/>
                        <stop offset="70%" stop-color="#ebd123" stop-opacity="0.22"/>
                        <stop offset="100%" stop-color="#c4a100" stop-opacity="0.1"/>
                    </radialGradient>
                    <linearGradient id="peeTopGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#fffcc4" stop-opacity="0.56"/>
                        <stop offset="55%" stop-color="#f7e34a" stop-opacity="0.42"/>
                        <stop offset="100%" stop-color="#e3c214" stop-opacity="0.34"/>
                    </linearGradient>
                    <linearGradient id="peeLeftGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#f7e552" stop-opacity="0.44"/>
                        <stop offset="65%" stop-color="#dec012" stop-opacity="0.34"/>
                        <stop offset="100%" stop-color="#bfa004" stop-opacity="0.3"/>
                    </linearGradient>
                    <linearGradient id="peeRightGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#cfb008" stop-opacity="0.38"/>
                        <stop offset="65%" stop-color="#a88c00" stop-opacity="0.3"/>
                        <stop offset="100%" stop-color="#876e00" stop-opacity="0.26"/>
                    </linearGradient>

                    <pattern id="peeTex" width="38" height="38" patternUnits="userSpaceOnUse">
                        <ellipse cx="11" cy="11" rx="8" ry="4" transform="rotate(-18 11 11)" fill="#ffffff" opacity="0.24"/>
                        <circle cx="9" cy="26" r="3.4" fill="#fffde0" fill-opacity="0.22" stroke="#ffffff" stroke-opacity="0.55" stroke-width="0.9"/>
                        <circle cx="8" cy="24.8" r="1.0" fill="#ffffff" opacity="0.8"/>
                        <circle cx="27" cy="12" r="2.5" fill="#fffde0" fill-opacity="0.18" stroke="#ffffff" stroke-opacity="0.5" stroke-width="0.8"/>
                        <circle cx="26.2" cy="11.2" r="0.8" fill="#ffffff" opacity="0.75"/>
                        <circle cx="19" cy="19" r="1.8" fill="#ffffff" opacity="0.42"/>
                        <circle cx="32" cy="30" r="1.4" fill="#ffffff" opacity="0.38"/>
                    </pattern>

                    <radialGradient id="washCoreGlow" cx="50%" cy="55%" r="55%">
                        <stop offset="0%" stop-color="#ccfbf1" stop-opacity="0.42"/>
                        <stop offset="70%" stop-color="#2dd4bf" stop-opacity="0.24"/>
                        <stop offset="100%" stop-color="#0d9488" stop-opacity="0.12"/>
                    </radialGradient>
                    <linearGradient id="washTopGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#e6fffa" stop-opacity="0.62"/>
                        <stop offset="55%" stop-color="#5eead4" stop-opacity="0.44"/>
                        <stop offset="100%" stop-color="#14b8a6" stop-opacity="0.36"/>
                    </linearGradient>
                    <linearGradient id="washLeftGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#5eead4" stop-opacity="0.46"/>
                        <stop offset="65%" stop-color="#14b8a6" stop-opacity="0.36"/>
                        <stop offset="100%" stop-color="#0f766e" stop-opacity="0.32"/>
                    </linearGradient>
                    <linearGradient id="washRightGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#14b8a6" stop-opacity="0.4"/>
                        <stop offset="65%" stop-color="#0f766e" stop-opacity="0.32"/>
                        <stop offset="100%" stop-color="#115e59" stop-opacity="0.28"/>
                    </linearGradient>

                    <pattern id="washTex" width="36" height="36" patternUnits="userSpaceOnUse">
                        <circle cx="9" cy="10" r="4.2" fill="#ffffff" fill-opacity="0.24" stroke="#ffffff" stroke-opacity="0.65" stroke-width="0.9"/>
                        <circle cx="7.6" cy="8.5" r="1.2" fill="#ffffff" opacity="0.9"/>
                        <circle cx="26" cy="14" r="3" fill="#ffffff" fill-opacity="0.22" stroke="#ffffff" stroke-opacity="0.6" stroke-width="0.8"/>
                        <circle cx="17" cy="25" r="3.6" fill="#ffffff" fill-opacity="0.22" stroke="#ffffff" stroke-opacity="0.6" stroke-width="0.9"/>
                        <circle cx="30" cy="29" r="2.1" fill="#ffffff" opacity="0.5"/>
                    </pattern>

                    <linearGradient id="peeEdgeShine" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.08"/>
                        <stop offset="50%" stop-color="#fffee0" stop-opacity="0.55"/>
                        <stop offset="100%" stop-color="#ffffff" stop-opacity="0.1"/>
                    </linearGradient>
                </defs>
            </svg>
        `;

        let activeRequestSeq = 0;
        let lastChartSig = '';
        let lastIncomingSig = '';
        let lastOutgoingSig = '';
        let lastFriendsSig = '';
        let lastGroupsSig = '';
        let liveInitialized = false;
        let knownReqIds = new Set();
        let lastFriendsCount = friendsCountEl ? Number(friendsCountEl.textContent) : null;

        function clampStateDate() {
            if (state.date > maxDate) state.date = maxDate;
            if (state.minDate && state.date < state.minDate) state.date = state.minDate;
        }

        function syncDateLimitUI() {
            clampStateDate();
            const isWeekly = state.type === 'wash';

            if (dateInput) {
                dateInput.classList.toggle('hidden', isWeekly);
                dateInput.max = maxDate;
                if (state.minDate) {
                    dateInput.min = state.minDate;
                } else {
                    dateInput.removeAttribute('min');
                }
                dateInput.value = state.date;
            }

            if (weekLabelEl) {
                weekLabelEl.classList.toggle('hidden', !isWeekly);
                if (isWeekly && state.dateLabel) {
                    weekLabelEl.textContent = state.dateLabel;
                }
            }

            if (prevDayBtn) {
                if (isWeekly) {
                    prevDayBtn.disabled = Boolean(state.minWeekStart && state.weekStart && state.weekStart <= state.minWeekStart);
                } else {
                    prevDayBtn.disabled = Boolean(state.minDate && state.date <= state.minDate);
                }
            }

            if (nextDayBtn) {
                if (isWeekly) {
                    nextDayBtn.disabled = Boolean(state.weekEnd && state.weekEnd >= maxDate);
                } else {
                    nextDayBtn.disabled = state.date >= maxDate;
                }
            }
        }

        function squishBlock(blockWrap, stackBlocks, clickedIndex, blockType) {
            playJellySound(blockType);
            triggerVibrate([18, 22, 12]);
            if (!window.gsap) return;

            gsap.fromTo(
                blockWrap,
                { scaleX: 1.22, scaleY: 0.74, y: 5 },
                { scaleX: 1, scaleY: 1, y: 0, duration: 0.72, ease: 'elastic.out(1.25, 0.32)' }
            );

            stackBlocks.forEach((upper, idx) => {
                if (idx > clickedIndex) {
                    const dist = idx - clickedIndex;
                    gsap.fromTo(
                        upper,
                        { y: 7 / dist, scaleX: 1.09, scaleY: 0.91 },
                        {
                            y: 0,
                            scaleX: 1,
                            scaleY: 1,
                            duration: 0.68,
                            delay: dist * 0.04,
                            ease: 'elastic.out(1.08, 0.34)',
                        }
                    );
                }
            });
        }

        function buildSquishyBlockHtml(blockType, blk) {
            const safeTime = escapeHtml(blk.time);

            if (blockType === 'pee' || blockType === 'wash') {
                const isWash = blockType === 'wash';
                const pfx = isWash ? 'wash' : 'pee';
                const innerLine = isWash ? 'rgba(204, 251, 241, 0.28)' : 'rgba(255, 250, 175, 0.24)';
                const rim = isWash ? 'rgba(153, 246, 228, 0.78)' : 'rgba(255, 252, 195, 0.72)';
                return `
                    <div class="squish-body">
                        <svg class="squish-svg" viewBox="0 0 100 96" aria-hidden="true">
                            <ellipse class="squish-contact-shadow" cx="50" cy="88" rx="34" ry="7"/>
                            <g clip-path="url(#squishCubeClip)">
                                <rect x="0" y="0" width="100" height="96" fill="url(#${pfx}CoreGlow)"/>
                                <path d="M50 7 L50 48 M50 48 L12 67 M50 48 L88 67" fill="none" stroke="${innerLine}" stroke-width="1.6"/>
                                <path d="M50 3 L95 24 L50 45 L5 24 Z" fill="url(#${pfx}TopGrad)"/>
                                <path d="M5 24 L50 45 L50 93 L7 70 Z" fill="url(#${pfx}LeftGrad)"/>
                                <path d="M95 24 L93 70 L50 93 L50 45 Z" fill="url(#${pfx}RightGrad)"/>
                                <rect x="0" y="0" width="100" height="96" fill="url(#${pfx}Tex)" opacity="0.88"/>
                                <path d="M16 26 Q50 43 84 26" fill="none" stroke="url(#peeEdgeShine)" stroke-width="4" stroke-linecap="round"/>
                                <path d="M50 45 L50 84" fill="none" stroke="rgba(255, 255, 255, 0.35)" stroke-width="2.5" stroke-linecap="round"/>
                                <ellipse cx="44" cy="19" rx="15" ry="4.4" transform="rotate(-14 44 19)" fill="rgba(255,255,255,0.42)"/>
                                <path d="${CUBE_SILHOUETTE}" fill="none" stroke="${rim}" stroke-width="2"/>
                            </g>
                        </svg>
                        <span class="squish-time">${safeTime}</span>
                    </div>
                `;
            }

            const satEmoji = blk.satisfaction_emoji || '';
            const locEmoji = blk.location === 'home' ? '🏠' : blk.location === 'away' ? '🌍' : '';
            const poopBadgeHtml = (satEmoji || locEmoji)
                ? `<span class="squish-poop-badge" aria-hidden="true">${satEmoji ? `<span>${escapeHtml(satEmoji)}</span>` : ''}${locEmoji ? `<span>${locEmoji}</span>` : ''}</span>`
                : '';

            return `
                <div class="squish-body">
                    <svg class="squish-svg" viewBox="0 0 100 96" aria-hidden="true">
                        <ellipse class="squish-contact-shadow" cx="50" cy="88" rx="34" ry="7"/>
                        <g clip-path="url(#squishCubeClip)">
                            <path d="M50 3 L95 24 L50 45 L5 24 Z" fill="url(#poopTopGrad)"/>
                            <path d="M5 24 L50 45 L50 93 L7 70 Z" fill="url(#poopLeftGrad)"/>
                            <path d="M95 24 L93 70 L50 93 L50 45 Z" fill="url(#poopRightGrad)"/>
                            <rect x="0" y="0" width="100" height="96" fill="url(#poopTex)" opacity="0.95"/>
                            <path d="M16 26 Q50 43 84 26" fill="none" stroke="rgba(120, 74, 38, 0.42)" stroke-width="3.5" stroke-linecap="round"/>
                            <path d="M50 45 L50 85" fill="none" stroke="rgba(24, 10, 3, 0.48)" stroke-width="3" stroke-linecap="round"/>
                            <path d="${CUBE_SILHOUETTE}" fill="none" stroke="rgba(26, 11, 3, 0.78)" stroke-width="2.2"/>
                        </g>
                    </svg>
                    <span class="squish-time">${safeTime}</span>
                    ${poopBadgeHtml}
                </div>
            `;
        }

        function computeChartSig(data) {
            return JSON.stringify({
                date: data.date,
                date_label: data.date_label,
                log_type: data.log_type,
                scope: data.scope || state.scope,
                columns: (data.columns || []).map((c) => [
                    c.user_id,
                    c.username,
                    c.avatar_url,
                    (c.blocks || []).map((b) => [b.id, b.time, b.location, b.satisfaction]),
                ]),
            });
        }

        function renderSquishyChart(data, { animateEntry = true } = {}) {
            lastChartSig = computeChartSig(data);
            arena.innerHTML = SHARED_SVG_DEFS;
            legendEl.innerHTML = '';

            const blockType = data.log_type || 'poop';
            const blockTypeClass = `is-${blockType}`;

            if (dateLabelEl) {
                const labelTipo = blockType === 'wash' ? 'Wash' : blockType === 'pee' ? 'Pee' : 'Poop';
                dateLabelEl.textContent = `${labelTipo} · ${data.date_label}`;
            }

            if (!data.columns || !data.columns.length) {
                arena.insertAdjacentHTML('beforeend', '<div class="empty-note">No hay usuarios en esta vista todavía.</div>');
                return;
            }

            data.columns.forEach((col, colIdx) => {
                const colEl = document.createElement('div');
                colEl.className = 'slime-column';

                const headEl = document.createElement('a');
                headEl.className = 'slime-col-head';
                headEl.href = col.profile_url || '#';
                headEl.title = `Ver perfil de ${col.username}`;
                headEl.innerHTML = `
                    <span class="slime-col-name">${escapeHtml(col.username)}</span>
                    <span class="slime-col-count mono">${col.count}</span>
                `;

                const stackEl = document.createElement('div');
                stackEl.className = 'slime-stack';

                const blockWraps = [];

                if (col.blocks.length === 0) {
                    const zeroPad = document.createElement('div');
                    zeroPad.className = 'slime-zero-pad';
                    stackEl.appendChild(zeroPad);
                } else {
                    col.blocks.forEach((blk, blkIdx) => {
                        const wrap = document.createElement('div');
                        wrap.className = `squish-block-wrap ${blockTypeClass}`;
                        wrap.style.setProperty('--i', String(blkIdx + colIdx * 0.7));
                        wrap.style.zIndex = String(blkIdx + 1);
                        wrap.title = blockType === 'wash'
                            ? `${col.username} · ${blk.time} ${blk.date_short} (${blk.exact_time})`
                            : `${col.username} · ${blk.time}`;
                        wrap.innerHTML = buildSquishyBlockHtml(blockType, blk);

                        wrap.addEventListener('click', () => {
                            squishBlock(wrap, blockWraps, blkIdx, blockType);
                        });

                        if (isFinePointer) {
                            wrap.addEventListener('mouseenter', () => {
                                if (window.gsap && !prefersReducedMotion) {
                                    gsap.fromTo(
                                        wrap,
                                        { scaleX: 1.09, scaleY: 0.9 },
                                        { scaleX: 1, scaleY: 1, duration: 0.52, ease: 'elastic.out(1.08, 0.36)' }
                                    );
                                }
                            });
                        }

                        stackEl.appendChild(wrap);
                        blockWraps.push(wrap);
                    });
                }

                colEl.appendChild(headEl);
                colEl.appendChild(stackEl);
                arena.appendChild(colEl);

                if (animateEntry && window.gsap && !prefersReducedMotion && blockWraps.length) {
                    gsap.fromTo(
                        headEl,
                        { opacity: 0, y: -10 },
                        { opacity: 1, y: 0, duration: 0.35, delay: colIdx * 0.06 + blockWraps.length * 0.06 }
                    );

                    blockWraps.forEach((wrap, idx) => {
                        gsap.fromTo(
                            wrap,
                            { opacity: 0, y: -36, scaleX: 0.76, scaleY: 1.24 },
                            {
                                opacity: 1,
                                y: 0,
                                scaleX: 1,
                                scaleY: 1,
                                duration: 0.74,
                                delay: colIdx * 0.06 + idx * 0.07,
                                ease: 'elastic.out(1.08, 0.36)',
                            }
                        );
                    });
                }
            });

            data.legend.forEach((item) => {
                const pill = document.createElement('a');
                pill.className = 'legend-item';
                pill.href = item.profile_url || '#';

                const safeName = escapeHtml(item.username);
                const avatarHtml = item.avatar_url
                    ? `<img src="${escapeHtml(item.avatar_url)}" alt="${safeName}" class="mini-avatar">`
                    : `<span class="mini-avatar mini-avatar-fallback">${safeName.slice(0, 1).toUpperCase()}</span>`;

                pill.innerHTML = `
                    ${avatarHtml}
                    <span class="legend-user">${safeName}</span>
                    <span class="legend-count mono">(${item.count})</span>
                `;
                legendEl.appendChild(pill);
            });
        }

        function applyChartMeta(chartData) {
            if (chartData.today) maxDate = chartData.today;
            if (chartData.scope) state.scope = chartData.scope;
            state.minDate = chartData.min_date || '';
            state.minWeekStart = chartData.min_week_start || '';
            state.weekStart = chartData.week_start || '';
            state.weekEnd = chartData.week_end || '';
            state.dateLabel = chartData.date_label || '';
            if (chartData.date) state.date = chartData.date;
            syncDateLimitUI();

            const cleanParams = new URLSearchParams({
                scope: state.scope,
                type: state.type,
                date: state.date,
            });
            window.history.replaceState({}, '', `?${cleanParams.toString()}`);

            if (scopeTitleEl && chartData.scope_title) {
                scopeTitleEl.textContent = chartData.scope_title;
            }
            if (groupCodeBadge && groupCodeValue) {
                if (chartData.group_code) {
                    groupCodeValue.textContent = chartData.group_code;
                    groupCodeBadge.classList.remove('hidden');
                } else {
                    groupCodeBadge.classList.add('hidden');
                }
            }
        }

        function renderIncomingList(requests) {
            if (!incomingListEl) return;
            const sig = JSON.stringify(requests);
            if (sig === lastIncomingSig) return;
            lastIncomingSig = sig;

            if (!requests.length) {
                incomingListEl.innerHTML = '';
                incomingListEl.classList.add('hidden');
                return;
            }

            incomingListEl.classList.remove('hidden');
            incomingListEl.innerHTML = requests.map((req) => {
                const safeUser = escapeHtml(req.username);
                const avatarHtml = req.avatar_url
                    ? `<img src="${escapeHtml(req.avatar_url)}" alt="${safeUser}" class="mini-avatar">`
                    : `<span class="mini-avatar mini-avatar-fallback">${safeUser.slice(0, 1).toUpperCase()}</span>`;

                return `
                    <li class="entity-row incoming-row" data-req-id="${req.id}">
                        <a href="${escapeHtml(req.profile_url)}" class="entity-user entity-link">
                            ${avatarHtml}
                            <strong>${safeUser}</strong>
                        </a>
                        <div class="row-actions">
                            <form action="${escapeHtml(req.accept_url)}" method="post">
                                <input type="hidden" name="csrfmiddlewaretoken" value="${escapeHtml(globalCsrf)}">
                                <button type="submit" class="btn-primary btn-xs">Aceptar</button>
                            </form>
                            <form action="${escapeHtml(req.reject_url)}" method="post">
                                <input type="hidden" name="csrfmiddlewaretoken" value="${escapeHtml(globalCsrf)}">
                                <button type="submit" class="btn-ghost btn-xs">Rechazar</button>
                            </form>
                        </div>
                    </li>
                `;
            }).join('');
        }

        function renderOutgoingList(requests) {
            if (!outgoingListEl) return;
            const sig = JSON.stringify(requests);
            if (sig === lastOutgoingSig) return;
            lastOutgoingSig = sig;

            if (!requests.length) {
                outgoingListEl.innerHTML = '';
                outgoingListEl.classList.add('hidden');
                return;
            }

            outgoingListEl.classList.remove('hidden');
            outgoingListEl.innerHTML = requests.map((req) => {
                const safeUser = escapeHtml(req.username);
                return `
                    <li class="entity-row" data-out-id="${req.id}">
                        <a href="${escapeHtml(req.profile_url)}" class="entity-user entity-link">
                            <span>${safeUser} <small class="muted-text">(pendiente)</small></span>
                        </a>
                        <form action="${escapeHtml(req.cancel_url)}" method="post">
                            <input type="hidden" name="csrfmiddlewaretoken" value="${escapeHtml(globalCsrf)}">
                            <button type="submit" class="btn-ghost btn-xs">Cancelar</button>
                        </form>
                    </li>
                `;
            }).join('');
        }

        function renderFriendsList(friends) {
            if (friendsCountEl) friendsCountEl.textContent = String(friends.length);
            if (!friendsListEl) return;
            const sig = JSON.stringify(friends);
            if (sig === lastFriendsSig) return;
            lastFriendsSig = sig;

            if (!friends.length) {
                friendsListEl.innerHTML = '<li class="empty-note">Aún no tienes amigos añadidos.</li>';
                return;
            }

            friendsListEl.innerHTML = friends.map((friend) => {
                const safeUser = escapeHtml(friend.username);
                const avatarHtml = friend.avatar_url
                    ? `<img src="${escapeHtml(friend.avatar_url)}" alt="${safeUser}" class="mini-avatar">`
                    : `<span class="mini-avatar mini-avatar-fallback">${safeUser.slice(0, 1).toUpperCase()}</span>`;

                return `
                    <li class="entity-row">
                        <a href="${escapeHtml(friend.profile_url)}" class="entity-user entity-link">
                            ${avatarHtml}
                            <span>${safeUser}</span>
                        </a>
                        <div class="row-actions">
                            <a href="${escapeHtml(friend.profile_url)}" class="btn-ghost btn-xs">Ver perfil</a>
                            <form action="${escapeHtml(friend.remove_url)}"
                                  method="post"
                                  class="js-confirm-form"
                                  data-confirm-title="Eliminar amigo"
                                  data-confirm-text="¿Eliminar a ${safeUser} de tus amigos?"
                                  data-confirm-btn="Sí, eliminar"
                                  data-confirm-icon="warning">
                                <input type="hidden" name="csrfmiddlewaretoken" value="${escapeHtml(globalCsrf)}">
                                <button type="submit" class="btn-danger-ghost btn-xs" title="Eliminar amigo">Eliminar</button>
                            </form>
                        </div>
                    </li>
                `;
            }).join('');
        }

        function renderGroupsAndPills(groups) {
            if (groupsCountEl) groupsCountEl.textContent = String(groups.length);
            const sig = JSON.stringify({ groups, scope: state.scope });
            if (sig === lastGroupsSig) return;
            lastGroupsSig = sig;

            if (scopePillsEl) {
                const friendsActive = state.scope === 'friends' ? 'active' : '';
                const pillsHtml = [
                    `<button type="button" class="scope-pill ${friendsActive}" data-scope="friends">Todos mis amigos</button>`,
                    ...groups.map((grp) => {
                        const scopeVal = `group:${grp.id}`;
                        const isActive = state.scope === scopeVal ? 'active' : '';
                        return `
                            <button type="button"
                                    class="scope-pill ${isActive}"
                                    data-scope="${scopeVal}"
                                    data-group-code="${escapeHtml(grp.code)}"
                                    data-group-id="${grp.id}">
                                ${escapeHtml(grp.name)}
                                <span class="scope-count mono">${grp.members_count}</span>
                            </button>
                        `;
                    }),
                ].join('');
                scopePillsEl.innerHTML = pillsHtml;
            }

            if (groupsListEl) {
                if (!groups.length) {
                    groupsListEl.innerHTML = '<li class="empty-note">Crea un grupo o únete con un código.</li>';
                } else {
                    groupsListEl.innerHTML = groups.map((grp) => {
                        const safeName = escapeHtml(grp.name);
                        const safeCode = escapeHtml(grp.code);
                        return `
                            <li class="entity-row">
                                <div class="entity-user">
                                    <strong>${safeName}</strong>
                                    <span class="code-pill mono">${safeCode}</span>
                                </div>
                                <form action="${escapeHtml(grp.leave_url)}"
                                      method="post"
                                      class="js-confirm-form"
                                      data-confirm-title="Salir del grupo"
                                      data-confirm-text="¿Seguro que quieres salir de ${safeName}?"
                                      data-confirm-btn="Salir"
                                      data-confirm-icon="warning">
                                    <input type="hidden" name="csrfmiddlewaretoken" value="${escapeHtml(globalCsrf)}">
                                    <button type="submit" class="btn-ghost btn-xs">Salir</button>
                                </form>
                            </li>
                        `;
                    }).join('');
                }
            }
        }

        async function fetchAndRenderSocial() {
            const reqId = ++activeRequestSeq;
            const params = new URLSearchParams({
                scope: state.scope,
                type: state.type,
                date: state.date,
            });

            try {
                const res = await fetch(`${apiUrl}?${params.toString()}`);
                if (!res.ok || reqId !== activeRequestSeq) return;
                const data = await res.json();

                applyChartMeta(data);
                renderSquishyChart(data, { animateEntry: true });
            } catch (err) {
                showToast('Error', 'No se pudo cargar la gráfica.', false, 'error');
            }
        }

        async function pollSocialLive() {
            if (!liveUrl || document.visibilityState === 'hidden') return;
            const reqId = ++activeRequestSeq;
            const params = new URLSearchParams({
                scope: state.scope,
                type: state.type,
                date: state.date,
            });

            try {
                const res = await fetch(`${liveUrl}?${params.toString()}`, {
                    headers: { 'X-Requested-With': 'XMLHttpRequest' },
                });
                if (!res.ok || reqId !== activeRequestSeq) return;
                const data = await res.json();

                updateNavBadge(data.pending_count);
                updateBellBadge(data.unread_count, { ringIfIncreased: liveInitialized });
                if (Array.isArray(data.notifications)) {
                    renderNotificationHistory(data.notifications);
                }

                const currentIds = new Set((data.incoming_requests || []).map((r) => r.id));
                if (liveInitialized) {
                    (data.incoming_requests || []).forEach((req) => {
                        if (!knownReqIds.has(req.id)) {
                            triggerVibrate([30, 40, 30]);
                            showToast('Nueva solicitud de amistad', `${req.username} quiere añadirte.`, true, 'info');
                        }
                    });

                    if (lastFriendsCount !== null && data.friends_count > lastFriendsCount) {
                        triggerVibrate([25, 30, 40]);
                        showToast('Nuevo amigo', 'Han aceptado tu solicitud de amistad.', true, 'success');
                    }
                }
                knownReqIds = currentIds;
                lastFriendsCount = data.friends_count;

                renderIncomingList(data.incoming_requests || []);
                renderOutgoingList(data.outgoing_requests || []);
                renderFriendsList(data.friends || []);

                if (data.chart) {
                    applyChartMeta(data.chart);
                    const newChartSig = computeChartSig(data.chart);
                    if (newChartSig !== lastChartSig) {
                        renderSquishyChart(data.chart, { animateEntry: false });
                    }
                }

                renderGroupsAndPills(data.groups || []);
                liveInitialized = true;
            } catch (_) {}
        }

        if (scopePillsEl) {
            scopePillsEl.addEventListener('click', (e) => {
                const btn = e.target.closest('.scope-pill');
                if (!btn) return;
                triggerVibrate(10);
                scopePillsEl.querySelectorAll('.scope-pill').forEach((b) => b.classList.remove('active'));
                btn.classList.add('active');
                state.scope = btn.dataset.scope;
                lastGroupsSig = '';
                fetchAndRenderSocial();
            });
        }

        document.querySelectorAll('[data-social-type]').forEach((btn) => {
            btn.addEventListener('click', () => {
                triggerVibrate(10);
                document.querySelectorAll('[data-social-type]').forEach((b) => b.classList.remove('active'));
                btn.classList.add('active');
                state.type = btn.dataset.socialType;
                fetchAndRenderSocial();
            });
        });

        function shiftDate(stepSign) {
            triggerVibrate(8);
            const deltaDays = (state.type === 'wash' ? 7 : 1) * stepSign;
            const parts = state.date.split('-').map(Number);
            const dt = new Date(parts[0], parts[1] - 1, parts[2]);
            dt.setDate(dt.getDate() + deltaDays);
            const yyyy = dt.getFullYear();
            const mm = String(dt.getMonth() + 1).padStart(2, '0');
            const dd = String(dt.getDate()).padStart(2, '0');
            let nextStr = `${yyyy}-${mm}-${dd}`;

            if (nextStr > maxDate) nextStr = maxDate;
            if (state.minDate && nextStr < state.minDate) nextStr = state.minDate;

            if (nextStr === state.date) return;
            state.date = nextStr;
            fetchAndRenderSocial();
        }

        dateInput.addEventListener('change', () => {
            if (!dateInput.value) return;
            state.date = dateInput.value;
            clampStateDate();
            fetchAndRenderSocial();
        });
        prevDayBtn.addEventListener('click', () => shiftDate(-1));
        nextDayBtn.addEventListener('click', () => shiftDate(1));

        if (groupCodeBadge) {
            groupCodeBadge.addEventListener('click', async () => {
                triggerVibrate(14);
                const code = groupCodeValue.textContent.trim();
                if (!code) return;
                try {
                    await navigator.clipboard.writeText(code);
                    showToast('Código copiado', `Comparte "${code}" con tus amigos.`, false, 'success');
                } catch (e) {
                    showToast('Código del grupo', code, false, 'info');
                }
            });
        }

        const initialData = JSON.parse(document.getElementById('initialChartData').textContent);
        applyChartMeta(initialData);
        renderSquishyChart(initialData, { animateEntry: true });

        if (liveUrl) {
            pollSocialLive();
            setInterval(pollSocialLive, 8000);
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') pollSocialLive();
            });
        }
    }
})();