(() => {
    'use strict';

    // =========================================================
    // 1. Sintetizador de sonidos (Carga, Poop, Pee, Combo, Logro)
    // =========================================================
    let audioCtx = null;
    let activeCharge = null;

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

    function makeDistortionCurve(amount = 28) {
        const samples = 256;
        const curve = new Float32Array(samples);
        for (let i = 0; i < samples; i++) {
            const x = (i * 2) / samples - 1;
            curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
        }
        return curve;
    }

    function stopChargeSound(aborted = false) {
        if (!activeCharge) return;
        const { ctx, masterGain, oscs, mainOsc } = activeCharge;
        activeCharge = null;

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

    function startChargeSound(logType, durationMs = 2000) {
        stopChargeSound(false);
        const ctx = unlockAudio();
        if (!ctx) return;

        const t = ctx.currentTime;
        const dur = durationMs / 1000;
        const isPoop = logType === 'poop';

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.001, t);
        masterGain.gain.linearRampToValueAtTime(isPoop ? 0.14 : 0.11, t + 0.12);
        masterGain.gain.linearRampToValueAtTime(isPoop ? 0.24 : 0.2, t + dur);

        const mainOsc = ctx.createOscillator();
        const subOsc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();

        if (isPoop) {
            mainOsc.type = 'sawtooth';
            mainOsc.frequency.setValueAtTime(88, t);
            mainOsc.frequency.exponentialRampToValueAtTime(295, t + dur);

            subOsc.type = 'triangle';
            subOsc.frequency.setValueAtTime(44, t);
            subOsc.frequency.exponentialRampToValueAtTime(148, t + dur);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(210, t);
            filter.frequency.exponentialRampToValueAtTime(1250, t + dur);
            filter.Q.value = 3.2;
        } else {
            mainOsc.type = 'sine';
            mainOsc.frequency.setValueAtTime(250, t);
            mainOsc.frequency.exponentialRampToValueAtTime(860, t + dur);

            subOsc.type = 'triangle';
            subOsc.frequency.setValueAtTime(375, t);
            subOsc.frequency.exponentialRampToValueAtTime(1290, t + dur);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(750, t);
            filter.frequency.exponentialRampToValueAtTime(3200, t + dur);
            filter.Q.value = 2.0;
        }

        const pulseLfo = ctx.createOscillator();
        const pulseDepth = ctx.createGain();
        pulseLfo.type = 'sine';
        pulseLfo.frequency.setValueAtTime(4, t);
        pulseLfo.frequency.exponentialRampToValueAtTime(18, t + dur);
        pulseDepth.gain.setValueAtTime(0.045, t);

        const subGain = ctx.createGain();
        subGain.gain.setValueAtTime(isPoop ? 0.65 : 0.3, t);

        mainOsc.connect(filter);
        subOsc.connect(subGain).connect(filter);
        filter.connect(masterGain).connect(ctx.destination);
        pulseLfo.connect(pulseDepth).connect(masterGain.gain);

        const oscs = [mainOsc, subOsc, pulseLfo];
        oscs.forEach((o) => {
            o.start(t);
            o.stop(t + dur + 0.15);
        });

        activeCharge = { ctx, masterGain, oscs, mainOsc };
    }

    function playPoopSound() {
        const ctx = unlockAudio();
        if (!ctx) return;
        const t = ctx.currentTime;

        const fartOsc = ctx.createOscillator();
        const fartSub = ctx.createOscillator();
        const flutterLfo = ctx.createOscillator();
        const flutterDepth = ctx.createGain();

        fartOsc.type = 'sawtooth';
        fartOsc.frequency.setValueAtTime(108, t);
        fartOsc.frequency.exponentialRampToValueAtTime(68, t + 0.16);
        fartOsc.frequency.exponentialRampToValueAtTime(48, t + 0.34);

        fartSub.type = 'triangle';
        fartSub.frequency.setValueAtTime(62, t);
        fartSub.frequency.exponentialRampToValueAtTime(38, t + 0.34);

        flutterLfo.type = 'sine';
        flutterLfo.frequency.setValueAtTime(29, t);
        flutterLfo.frequency.linearRampToValueAtTime(19, t + 0.34);
        flutterDepth.gain.setValueAtTime(26, t);
        flutterLfo.connect(flutterDepth);
        flutterDepth.connect(fartOsc.frequency);

        const fartFilter = ctx.createBiquadFilter();
        fartFilter.type = 'lowpass';
        fartFilter.frequency.setValueAtTime(460, t);
        fartFilter.frequency.exponentialRampToValueAtTime(210, t + 0.34);
        fartFilter.Q.value = 4.2;

        const shaper = ctx.createWaveShaper();
        shaper.curve = makeDistortionCurve(24);

        const fartGain = ctx.createGain();
        fartGain.gain.setValueAtTime(0.001, t);
        fartGain.gain.linearRampToValueAtTime(0.38, t + 0.03);
        fartGain.gain.setValueAtTime(0.32, t + 0.2);
        fartGain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);

        fartOsc.connect(fartFilter);
        fartSub.connect(fartFilter);
        fartFilter.connect(shaper).connect(fartGain).connect(ctx.destination);

        fartOsc.start(t);
        fartSub.start(t);
        flutterLfo.start(t);
        fartOsc.stop(t + 0.37);
        fartSub.stop(t + 0.37);
        flutterLfo.stop(t + 0.37);

        const puff = ctx.createBufferSource();
        puff.buffer = createNoiseBuffer(ctx, 0.3);
        const puffFilter = ctx.createBiquadFilter();
        puffFilter.type = 'bandpass';
        puffFilter.frequency.setValueAtTime(340, t);
        puffFilter.Q.value = 1.6;
        const puffGain = ctx.createGain();
        puffGain.gain.setValueAtTime(0.16, t + 0.02);
        puffGain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        puff.connect(puffFilter).connect(puffGain).connect(ctx.destination);
        puff.start(t + 0.01);

        const plopT = t + 0.3;
        const plopOsc = ctx.createOscillator();
        const plopGain = ctx.createGain();
        plopOsc.type = 'sine';
        plopOsc.frequency.setValueAtTime(165, plopT);
        plopOsc.frequency.exponentialRampToValueAtTime(640, plopT + 0.11);
        plopGain.gain.setValueAtTime(0.001, plopT);
        plopGain.gain.linearRampToValueAtTime(0.42, plopT + 0.02);
        plopGain.gain.exponentialRampToValueAtTime(0.001, plopT + 0.16);
        plopOsc.connect(plopGain).connect(ctx.destination);
        plopOsc.start(plopT);
        plopOsc.stop(plopT + 0.17);

        const splash = ctx.createBufferSource();
        splash.buffer = createNoiseBuffer(ctx, 0.28);
        const splashFilter = ctx.createBiquadFilter();
        splashFilter.type = 'bandpass';
        splashFilter.frequency.setValueAtTime(1100, plopT + 0.02);
        splashFilter.frequency.exponentialRampToValueAtTime(2200, plopT + 0.22);
        splashFilter.Q.value = 1.3;
        const splashGain = ctx.createGain();
        splashGain.gain.setValueAtTime(0.001, plopT + 0.01);
        splashGain.gain.linearRampToValueAtTime(0.24, plopT + 0.04);
        splashGain.gain.exponentialRampToValueAtTime(0.001, plopT + 0.29);
        splash.connect(splashFilter).connect(splashGain).connect(ctx.destination);
        splash.start(plopT + 0.01);
    }

    function playPeeSound() {
        const ctx = unlockAudio();
        if (!ctx) return;
        const t = ctx.currentTime;
        const dur = 0.82;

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
        streamGain.gain.linearRampToValueAtTime(0.26, t + 0.08);
        streamGain.gain.setValueAtTime(0.24, t + 0.56);
        streamGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

        stream.connect(bandHigh).connect(streamGain);
        stream.connect(bandMid).connect(streamGain);
        streamGain.connect(ctx.destination);

        stream.start(t);
        waterLfo.start(t);
        waterLfo.stop(t + dur);

        const bubbles = [0.06, 0.14, 0.23, 0.34, 0.45, 0.57, 0.69];
        bubbles.forEach((offset, idx) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            const base = 760 + ((idx * 173) % 480);
            osc.frequency.setValueAtTime(base, t + offset);
            osc.frequency.exponentialRampToValueAtTime(base * 1.48, t + offset + 0.055);
            g.gain.setValueAtTime(0.001, t + offset);
            g.gain.linearRampToValueAtTime(0.11, t + offset + 0.012);
            g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.07);
            osc.connect(g).connect(ctx.destination);
            osc.start(t + offset);
            osc.stop(t + offset + 0.075);
        });
    }

    function playComboSound() {
        const ctx = unlockAudio();
        if (!ctx) return;
        const t = ctx.currentTime;

        playPoopSound();

        const splash = ctx.createBufferSource();
        splash.buffer = createNoiseBuffer(ctx, 0.5);
        const sFilter = ctx.createBiquadFilter();
        sFilter.type = 'bandpass';
        sFilter.frequency.setValueAtTime(1900, t + 0.15);
        sFilter.Q.value = 2.1;
        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(0.001, t + 0.15);
        sGain.gain.linearRampToValueAtTime(0.22, t + 0.22);
        sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
        splash.connect(sFilter).connect(sGain).connect(ctx.destination);
        splash.start(t + 0.15);

        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const start = t + 0.28 + idx * 0.08;
            const dur = idx === notes.length - 1 ? 0.45 : 0.14;
            osc.type = 'square';
            osc.frequency.setValueAtTime(freq, start);

            const lpf = ctx.createBiquadFilter();
            lpf.type = 'lowpass';
            lpf.frequency.value = 3400;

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
    // 2. Spotlight, Toasts y Auto-refresh de notificaciones
    // =========================================================
    if (window.matchMedia('(hover: hover)').matches) {
        document.querySelectorAll('.spotlight-card').forEach((card) => {
            card.addEventListener('pointermove', (e) => {
                const rect = card.getBoundingClientRect();
                card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
                card.style.setProperty('--my', `${e.clientY - rect.top}px`);
            });
        });
    }

    const flashStack = document.getElementById('flashStack');
    if (flashStack) {
        setTimeout(() => {
            if (window.gsap) {
                gsap.to(flashStack, {
                    opacity: 0,
                    y: -10,
                    duration: 0.35,
                    onComplete: () => flashStack.remove(),
                });
            } else {
                flashStack.remove();
            }
        }, 4000);
    }

    function showToast(title, body, isAchievement = false) {
        const stack = document.getElementById('toastStack');
        if (!stack) return;

        const el = document.createElement('div');
        el.className = `toast-card ${isAchievement ? 'toast-achievement' : ''}`;
        el.innerHTML = `<strong>${title}</strong><span>${body}</span>`;
        stack.appendChild(el);

        if (window.gsap) {
            gsap.fromTo(
                el,
                { opacity: 0, y: 18, scale: 0.95 },
                { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: 'back.out(1.4)' }
            );
            setTimeout(() => {
                gsap.to(el, { opacity: 0, y: 10, duration: 0.25, onComplete: () => el.remove() });
            }, isAchievement ? 4800 : 3000);
        } else {
            setTimeout(() => el.remove(), 3400);
        }
    }

    // Auto-refresh de solicitudes de amistad (en todas las pantallas)
    const notifUrl = document.body.dataset.notifUrl;
    const globalCsrf = document.body.dataset.csrf;
    if (notifUrl) {
        const badgeEl = document.getElementById('navNotifBadge');
        const incomingListEl = document.getElementById('incomingRequestsList');
        const friendsCountEl = document.getElementById('friendsCountValue');

        let notifInitialized = false;
        let knownReqIds = new Set();
        let lastFriendsCount = friendsCountEl ? Number(friendsCountEl.textContent) : null;

        function renderIncomingList(requests) {
            if (!incomingListEl) return;
            if (!requests.length) {
                incomingListEl.innerHTML = '';
                incomingListEl.classList.add('hidden');
                return;
            }

            incomingListEl.classList.remove('hidden');
            incomingListEl.innerHTML = requests.map((req) => {
                const avatarHtml = req.avatar_url
                    ? `<img src="${req.avatar_url}" alt="${req.username}" class="mini-avatar">`
                    : `<span class="mini-avatar mini-avatar-fallback">${req.username.slice(0, 1).toUpperCase()}</span>`;

                return `
                    <li class="entity-row incoming-row" data-req-id="${req.id}">
                        <a href="${req.profile_url}" class="entity-user entity-link">
                            ${avatarHtml}
                            <strong>${req.username}</strong>
                        </a>
                        <div class="row-actions">
                            <form action="${req.accept_url}" method="post">
                                <input type="hidden" name="csrfmiddlewaretoken" value="${globalCsrf}">
                                <button type="submit" class="btn-primary btn-xs">Aceptar</button>
                            </form>
                            <form action="${req.reject_url}" method="post">
                                <input type="hidden" name="csrfmiddlewaretoken" value="${globalCsrf}">
                                <button type="submit" class="btn-ghost btn-xs">Rechazar</button>
                            </form>
                        </div>
                    </li>
                `;
            }).join('');
        }

        async function pollNotifications() {
            if (document.visibilityState === 'hidden') return;
            try {
                const res = await fetch(notifUrl, { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
                if (!res.ok) return;
                const data = await res.json();

                // Actualizar badge del menú superior
                if (badgeEl) {
                    if (data.pending_count > 0) {
                        badgeEl.textContent = data.pending_count;
                        badgeEl.classList.remove('hidden');
                    } else {
                        badgeEl.classList.add('hidden');
                    }
                }

                const currentIds = new Set(data.incoming_requests.map((r) => r.id));

                if (notifInitialized) {
                    data.incoming_requests.forEach((req) => {
                        if (!knownReqIds.has(req.id)) {
                            showToast('Nueva solicitud de amistad', `${req.username} quiere añadirte.`, true);
                        }
                    });

                    if (lastFriendsCount !== null && data.friends_count > lastFriendsCount) {
                        showToast('Nuevo amigo', 'Han aceptado tu solicitud de amistad.', true);
                        if (friendsCountEl) friendsCountEl.textContent = data.friends_count;
                    }
                }

                const changedList =
                    currentIds.size !== knownReqIds.size ||
                    [...currentIds].some((id) => !knownReqIds.has(id));

                if (incomingListEl && (changedList || !notifInitialized)) {
                    renderIncomingList(data.incoming_requests);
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
    // 3. Efectos visuales reales de Caca, Meado y COMBO
    // =========================================================
    function spawnSingleBurst(btn, logType) {
        if (!window.gsap) return;
        const rect = btn.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;

        const layer = document.createElement('div');
        layer.className = 'fx-layer';
        document.body.appendChild(layer);

        const count = 14;
        for (let i = 0; i < count; i++) {
            const p = document.createElement('div');
            if (logType === 'poop') {
                if (i % 2 === 0) {
                    p.className = 'fx-poop';
                    p.textContent = '💩';
                    p.style.fontSize = `${1.4 + Math.random() * 1}rem`;
                } else {
                    p.className = 'fx-poop-splat';
                    const sz = 12 + Math.random() * 14;
                    p.style.width = `${sz}px`;
                    p.style.height = `${sz}px`;
                }
            } else {
                p.className = i % 2 === 0 ? 'fx-pee-drop' : 'fx-pee-stream';
            }

            p.style.left = `${cx}px`;
            p.style.top = `${cy}px`;
            layer.appendChild(p);

            const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
            const dist = 75 + Math.random() * 115;
            const dx = Math.cos(angle) * dist;
            const dy = Math.sin(angle) * dist - 45;
            const rot = Math.atan2(dy, dx) * (180 / Math.PI) + 90;

            gsap.fromTo(
                p,
                { x: 0, y: 0, scale: 0.5, rotation: logType === 'pee' ? rot : 0, opacity: 1 },
                {
                    x: dx,
                    y: dy + 40,
                    scale: 1.05,
                    rotation: logType === 'pee' ? rot : (Math.random() > 0.5 ? 240 : -240),
                    opacity: 0,
                    duration: 0.85 + Math.random() * 0.35,
                    ease: 'power2.out',
                }
            );
        }

        setTimeout(() => layer.remove(), 1300);
    }

    function triggerComboExplosion() {
        const old = document.getElementById('comboOverlay');
        if (old) old.remove();

        const overlay = document.createElement('div');
        overlay.id = 'comboOverlay';
        overlay.className = 'combo-overlay';
        overlay.innerHTML = `
            <div class="combo-banner">
                <div class="combo-title">COMBO!</div>
                <div class="combo-sub">💩 + 💧</div>
            </div>
        `;
        document.body.appendChild(overlay);

        if (navigator.vibrate) {
            navigator.vibrate([45, 35, 70, 35, 100]);
        }

        const banner = overlay.querySelector('.combo-banner');
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const cx = vw / 2;
        const cy = vh / 2;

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

        if (window.gsap) {
            gsap.fromTo(
                banner,
                { scale: 0.25, rotation: -10, opacity: 0 },
                { scale: 1, rotation: 0, opacity: 1, duration: 0.65, ease: 'elastic.out(1.2, 0.42)' }
            );
            gsap.to(overlay, {
                opacity: 0,
                duration: 0.45,
                delay: 2.0,
                onComplete: () => overlay.remove(),
            });
        } else {
            setTimeout(() => overlay.remove(), 2400);
        }
    }

    // =========================================================
    // 4. Pestañas Login / Registro (auth.html)
    // =========================================================
    const authButtons = document.querySelectorAll('[data-auth-tab]');
    if (authButtons.length) {
        const loginForm = document.getElementById('loginForm');
        const registerForm = document.getElementById('registerForm');

        authButtons.forEach((btn) => {
            btn.addEventListener('click', () => {
                const target = btn.dataset.authTab;
                authButtons.forEach((b) => b.classList.toggle('active', b === btn));
                loginForm.classList.toggle('hidden', target !== 'login');
                registerForm.classList.toggle('hidden', target !== 'register');
            });
        });
    }

    // =========================================================
    // 5. Pantalla Principal: Mantener 2s, Sonidos, Bento y Logros
    // =========================================================
    const dashboardRoot = document.getElementById('dashboardRoot');
    if (dashboardRoot) {
        const csrfToken = dashboardRoot.dataset.csrf;
        const logUrl = dashboardRoot.dataset.logUrl;
        let metricsStore = JSON.parse(document.getElementById('metricsData').textContent);
        let currentMode = 'all';

        function animateNumber(el, targetVal, decimals = 0) {
            const currentVal = parseFloat(el.textContent.replace(',', '.')) || 0;
            if (!window.gsap) {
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

            const poopNum = document.getElementById('poopStreakNum');
            const peeNum = document.getElementById('peeStreakNum');
            const poopPill = document.getElementById('poopStreakPill');
            const peePill = document.getElementById('peeStreakPill');

            if (poopNum) poopNum.textContent = poopStreak;
            if (peeNum) peeNum.textContent = peeStreak;
            if (poopPill) poopPill.classList.toggle('is-lit', poopStreak > 0);
            if (peePill) peePill.classList.toggle('is-lit', peeStreak > 0);
        }

        // Todas las 24 horas con su etiqueta debajo alineada
        function renderHourlyChart(hourlyCounts, mode) {
            const container = document.getElementById('hourlyChart');
            const hoverLabel = document.getElementById('hourlyHoverLabel');
            if (!container) return;

            const maxVal = Math.max(...hourlyCounts, 1);
            container.innerHTML = '';

            hourlyCounts.forEach((count, hour) => {
                const pct = count === 0 ? 4 : Math.max(10, Math.round((count / maxVal) * 100));
                const hh = String(hour).padStart(2, '0');
                const col = document.createElement('div');
                const modeClass = mode === 'pee' ? 'is-pee' : mode === 'poop' ? 'is-poop' : '';
                col.className = `hour-col ${modeClass}`;
                col.innerHTML = `
                    <div class="hour-bar-track">
                        <div class="hour-bar-fill" style="height: ${pct}%"></div>
                    </div>
                    <span class="hour-label">${hh}</span>
                `;
                col.addEventListener('pointerenter', () => {
                    hoverLabel.textContent = `${hh}:00 – ${hh}:59 · ${count}`;
                });
                col.addEventListener('click', () => {
                    hoverLabel.textContent = `${hh}:00 – ${hh}:59 · ${count}`;
                });
                container.appendChild(col);
            });
        }

        function renderMetrics(mode) {
            currentMode = mode;
            const data = metricsStore[mode];
            if (!data) return;

            document.querySelectorAll('[data-metric-key]').forEach((el) => {
                const key = el.dataset.metricKey;
                const val = Number(data[key] ?? 0);
                animateNumber(el, val, key === 'daily_avg' ? 2 : 0);
            });

            const peakEl = document.getElementById('peakHourValue');
            if (peakEl) {
                peakEl.textContent = data.peak_hour !== null && data.peak_hour !== undefined
                    ? `${String(data.peak_hour).padStart(2, '0')}:00`
                    : '—';
            }

            updateStreakUI();
            renderHourlyChart(data.hourly_counts || Array(24).fill(0), mode);
        }

        document.querySelectorAll('[data-metric-mode]').forEach((btn) => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('[data-metric-mode]').forEach((b) => b.classList.remove('active'));
                btn.classList.add('active');
                renderMetrics(btn.dataset.metricMode);
            });
        });

        document.querySelectorAll('[data-ach-tab]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const tab = btn.dataset.achTab;
                document.querySelectorAll('[data-ach-tab]').forEach((b) => b.classList.remove('active'));
                btn.classList.add('active');
                document.querySelectorAll('[data-ach-panel]').forEach((panel) => {
                    panel.classList.toggle('hidden', panel.dataset.achPanel !== tab);
                });
            });
        });

        async function submitLog(btn, logType) {
            btn.disabled = true;

            if (navigator.vibrate) navigator.vibrate([25, 30, 45]);
            if (window.gsap) {
                gsap.fromTo(btn, { scale: 0.92 }, { scale: 1, duration: 0.5, ease: 'elastic.out(1.15, 0.35)' });
            }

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
                renderMetrics(currentMode);
                prependRecentLog(data.log);

                if (data.combo) {
                    playComboSound();
                    triggerComboExplosion();
                } else {
                    if (logType === 'poop') {
                        playPoopSound();
                    } else {
                        playPeeSound();
                    }
                    spawnSingleBurst(btn, logType);
                }

                showToast(
                    `${logType === 'poop' ? '💩 Poop' : '💧 Pee'}`,
                    `Guardado a las ${data.log.time}`,
                    false
                );

                if (data.new_achievements && data.new_achievements.length) {
                    const counterEl = document.getElementById('unlockedCounter');
                    const achDelay = data.combo ? 950 : 620;
                    setTimeout(() => playAchievementSound(), achDelay);

                    data.new_achievements.forEach((ach) => {
                        const card = document.querySelector(`[data-ach-id="${ach.id}"]`);
                        if (card) {
                            card.classList.remove('locked');
                            card.classList.add('unlocked');
                        }
                        showToast('Insignia desbloqueada', ach.title, true);
                    });
                    if (counterEl) {
                        counterEl.textContent = Number(counterEl.textContent) + data.new_achievements.length;
                    }
                }
            } catch (err) {
                showToast('Error', 'No se pudo guardar el registro.');
            } finally {
                btn.disabled = false;
            }
        }

        const HOLD_DURATION_MS = 2000;
        document.querySelectorAll('[data-hold-log]').forEach((btn) => {
            const logType = btn.dataset.holdLog;
            let rafId = null;
            let startTime = 0;
            let completed = false;
            let isHolding = false;

            function resetHold(aborted = false) {
                if (rafId) {
                    cancelAnimationFrame(rafId);
                    rafId = null;
                }
                if (isHolding) {
                    stopChargeSound(aborted);
                    isHolding = false;
                }
                btn.classList.remove('is-holding');
                btn.style.setProperty('--hold-pct', '0%');
            }

            function step(now) {
                const elapsed = now - startTime;
                const progress = Math.min(elapsed / HOLD_DURATION_MS, 1);
                btn.style.setProperty('--hold-pct', `${(progress * 100).toFixed(1)}%`);

                if (progress >= 1) {
                    completed = true;
                    resetHold(false);
                    submitLog(btn, logType);
                    return;
                }
                rafId = requestAnimationFrame(step);
            }

            function startHold(e) {
                if (btn.disabled) return;
                if (e.button !== undefined && e.button !== 0) return;
                unlockAudio();
                completed = false;
                isHolding = true;
                startTime = performance.now();
                btn.classList.add('is-holding');
                startChargeSound(logType, HOLD_DURATION_MS);
                if (navigator.vibrate) navigator.vibrate(12);
                rafId = requestAnimationFrame(step);
            }

            function cancelHold() {
                if (!completed && isHolding) resetHold(true);
            }

            btn.addEventListener('pointerdown', startHold);
            btn.addEventListener('pointerup', cancelHold);
            btn.addEventListener('pointerleave', cancelHold);
            btn.addEventListener('pointercancel', cancelHold);
            btn.addEventListener('contextmenu', (e) => e.preventDefault());
        });

        window.addEventListener('blur', () => stopChargeSound(true));

        function prependRecentLog(log) {
            const list = document.getElementById('recentLogsList');
            if (!list) return;
            const emptyNote = document.getElementById('emptyRecentNote');
            if (emptyNote) emptyNote.remove();

            const li = document.createElement('li');
            li.className = 'recent-item';
            li.dataset.logId = log.id;
            li.innerHTML = `
                <span class="recent-pill recent-${log.log_type}">
                    ${log.log_type === 'poop' ? '💩 Poop' : '💧 Pee'}
                </span>
                <span class="mono recent-time">${log.time}</span>
                <button type="button" class="delete-log-btn" data-delete-url="/api/log/${log.id}/delete/" title="Eliminar registro">×</button>
            `;
            list.prepend(li);
            bindDeleteButton(li.querySelector('.delete-log-btn'));
        }

        function bindDeleteButton(btn) {
            if (!btn) return;
            btn.addEventListener('click', async () => {
                const url = btn.dataset.deleteUrl;
                const li = btn.closest('.recent-item');
                try {
                    const res = await fetch(url, {
                        method: 'POST',
                        headers: { 'X-CSRFToken': csrfToken },
                    });
                    const data = await res.json();
                    if (data.ok) {
                        metricsStore = data.metrics;
                        renderMetrics(currentMode);
                        li.remove();
                    }
                } catch (e) {
                    showToast('Error', 'No se pudo eliminar el registro.');
                }
            });
        }

        document.querySelectorAll('.delete-log-btn').forEach(bindDeleteButton);
        renderMetrics('all');
    }

    // =========================================================
    // 6. Pantalla Social: Cubos 3D y límites de fecha por grupo
    // =========================================================
    const socialRoot = document.getElementById('socialRoot');
    if (socialRoot) {
        const apiUrl = socialRoot.dataset.apiUrl;
        const maxDate = socialRoot.dataset.today;
        const state = {
            scope: socialRoot.dataset.scope,
            type: socialRoot.dataset.type,
            minDate: socialRoot.dataset.minDate || '',
            date: socialRoot.dataset.date > maxDate ? maxDate : socialRoot.dataset.date,
        };

        const arena = document.getElementById('slimeArena');
        const legendEl = document.getElementById('slimeLegend');
        const dateLabelEl = document.getElementById('slimeDateLabel');
        const scopeTitleEl = document.getElementById('slimeScopeTitle');
        const dateInput = document.getElementById('socialDateInput');
        const prevDayBtn = document.getElementById('prevDayBtn');
        const nextDayBtn = document.getElementById('nextDayBtn');
        const groupCodeBadge = document.getElementById('groupCodeBadge');
        const groupCodeValue = document.getElementById('groupCodeValue');

        function clampStateDate() {
            if (state.date > maxDate) state.date = maxDate;
            if (state.minDate && state.date < state.minDate) state.date = state.minDate;
        }

        function syncDateLimitUI() {
            clampStateDate();
            if (dateInput) {
                dateInput.max = maxDate;
                if (state.minDate) {
                    dateInput.min = state.minDate;
                } else {
                    dateInput.removeAttribute('min');
                }
                dateInput.value = state.date;
            }
            if (prevDayBtn) {
                prevDayBtn.disabled = Boolean(state.minDate && state.date <= state.minDate);
            }
            if (nextDayBtn) {
                nextDayBtn.disabled = state.date >= maxDate;
            }
        }

        function tapCube(blockWrap, stackBlocks, clickedIndex) {
            if (!window.gsap) return;
            if (navigator.vibrate) navigator.vibrate(10);

            gsap.fromTo(
                blockWrap,
                { y: 0, scale: 0.9, rotation: -3 },
                { y: 0, scale: 1, rotation: 0, duration: 0.55, ease: 'elastic.out(1.2, 0.42)' }
            );

            stackBlocks.forEach((upper, idx) => {
                if (idx > clickedIndex) {
                    const dist = idx - clickedIndex;
                    gsap.fromTo(
                        upper,
                        { y: -5 / dist },
                        { y: 0, duration: 0.48, delay: dist * 0.035, ease: 'back.out(2)' }
                    );
                }
            });
        }

        function renderMinecraftChart(data) {
            arena.innerHTML = '';
            legendEl.innerHTML = '';

            const isPee = data.log_type === 'pee';
            const blockTypeClass = isPee ? 'is-pee' : 'is-poop';

            if (dateLabelEl) {
                dateLabelEl.textContent = `${isPee ? 'Pee' : 'Poop'} · ${data.date_label}`;
            }

            if (!data.columns || !data.columns.length) {
                arena.innerHTML = '<div class="empty-note">No hay usuarios en esta vista todavía.</div>';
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
                    <span class="slime-col-name">${col.username}</span>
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
                        wrap.className = `mc-block-wrap ${blockTypeClass}`;
                        wrap.style.zIndex = String(blkIdx + 1);
                        wrap.title = `${col.username} · ${blk.time}`;
                        wrap.innerHTML = `
                            <div class="mc-cube">
                                <div class="mc-face mc-top"></div>
                                <div class="mc-face mc-right"></div>
                                <div class="mc-face mc-left"></div>
                                <div class="mc-face mc-front">
                                    <span class="mc-time">${blk.time}</span>
                                </div>
                            </div>
                        `;

                        wrap.addEventListener('click', () => tapCube(wrap, blockWraps, blkIdx));
                        stackEl.appendChild(wrap);
                        blockWraps.push(wrap);
                    });
                }

                colEl.appendChild(headEl);
                colEl.appendChild(stackEl);
                arena.appendChild(colEl);

                if (window.gsap && blockWraps.length) {
                    gsap.fromTo(
                        headEl,
                        { opacity: 0, y: -10 },
                        { opacity: 1, y: 0, duration: 0.35, delay: colIdx * 0.06 + blockWraps.length * 0.06 }
                    );

                    blockWraps.forEach((wrap, idx) => {
                        gsap.fromTo(
                            wrap,
                            { opacity: 0, y: -36, scale: 0.85 },
                            {
                                opacity: 1,
                                y: 0,
                                scale: 1,
                                duration: 0.45,
                                delay: colIdx * 0.06 + idx * 0.06,
                                ease: 'back.out(1.4)',
                            }
                        );
                    });
                }
            });

            data.legend.forEach((item) => {
                const pill = document.createElement('a');
                pill.className = 'legend-item';
                pill.href = item.profile_url || '#';

                const avatarHtml = item.avatar_url
                    ? `<img src="${item.avatar_url}" alt="${item.username}" class="mini-avatar">`
                    : `<span class="mini-avatar mini-avatar-fallback">${item.username.slice(0, 1).toUpperCase()}</span>`;

                pill.innerHTML = `
                    ${avatarHtml}
                    <span class="legend-user">${item.username}</span>
                    <span class="legend-count mono">(${item.count})</span>
                `;
                legendEl.appendChild(pill);
            });
        }

        async function fetchAndRenderSocial() {
            const params = new URLSearchParams({
                scope: state.scope,
                type: state.type,
                date: state.date,
            });

            try {
                const res = await fetch(`${apiUrl}?${params.toString()}`);
                const data = await res.json();

                state.minDate = data.min_date || '';
                if (data.date) state.date = data.date;
                syncDateLimitUI();

                const cleanParams = new URLSearchParams({
                    scope: state.scope,
                    type: state.type,
                    date: state.date,
                });
                window.history.replaceState({}, '', `?${cleanParams.toString()}`);

                if (scopeTitleEl && data.scope_title) {
                    scopeTitleEl.textContent = data.scope_title;
                }
                if (groupCodeBadge && groupCodeValue) {
                    if (data.group_code) {
                        groupCodeValue.textContent = data.group_code;
                        groupCodeBadge.classList.remove('hidden');
                    } else {
                        groupCodeBadge.classList.add('hidden');
                    }
                }
                renderMinecraftChart(data);
            } catch (err) {
                showToast('Error', 'No se pudo cargar la gráfica.');
            }
        }

        document.querySelectorAll('#scopePills .scope-pill').forEach((btn) => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('#scopePills .scope-pill').forEach((b) => b.classList.remove('active'));
                btn.classList.add('active');
                state.scope = btn.dataset.scope;
                fetchAndRenderSocial();
            });
        });

        document.querySelectorAll('[data-social-type]').forEach((btn) => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('[data-social-type]').forEach((b) => b.classList.remove('active'));
                btn.classList.add('active');
                state.type = btn.dataset.socialType;
                fetchAndRenderSocial();
            });
        });

        function shiftDate(deltaDays) {
            const parts = state.date.split('-').map(Number);
            const dt = new Date(parts[0], parts[1] - 1, parts[2]);
            dt.setDate(dt.getDate() + deltaDays);
            const yyyy = dt.getFullYear();
            const mm = String(dt.getMonth() + 1).padStart(2, '0');
            const dd = String(dt.getDate()).padStart(2, '0');
            const nextStr = `${yyyy}-${mm}-${dd}`;
            if (nextStr > maxDate) return;
            if (state.minDate && nextStr < state.minDate) return;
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
                const code = groupCodeValue.textContent.trim();
                if (!code) return;
                try {
                    await navigator.clipboard.writeText(code);
                    showToast('Código copiado', `Comparte "${code}" con tus amigos.`);
                } catch (e) {
                    showToast('Código del grupo', code);
                }
            });
        }

        syncDateLimitUI();
        const initialData = JSON.parse(document.getElementById('initialChartData').textContent);
        renderMinecraftChart(initialData);
    }
})();   