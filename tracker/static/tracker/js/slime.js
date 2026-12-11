(() => {
    'use strict';

    // =========================================================
    // 1. Sintetizador de sonidos (Carga, Pedo fuerte, Pee, Gelatina, Combo, Logro)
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

    // 💩 Poop: pedo fuerte y húmedo por tren de pulsos + plop al agua
    function playPoopSound() {
        const ctx = unlockAudio();
        if (!ctx) return;
        const t = ctx.currentTime;

        const dur = 0.64;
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

            // Frecuencia de aleteo: arranca explosiva y va frenando al final (PBRRRRRRT-pt!)
            const flapFreq = 76 * Math.pow(0.32, p) + Math.sin(sec * 21) * 6;
            phase += flapFreq / sr;
            if (phase >= 1) {
                phase -= 1;
                cycleAmp = 0.72 + Math.random() * 0.52;
            }

            // Pulso asimétrico tipo trombón / pedorreta
            const pulse =
                Math.exp(-5.2 * phase) * Math.sin(phase * Math.PI * 2.4) +
                0.38 * Math.sin(phase * Math.PI * 2);

            // Aire húmedo sincronizado a cada golpe
            const white = Math.random() * 2 - 1;
            noiseLp = noiseLp * 0.78 + white * 0.22;
            const wetAir = noiseLp * 0.65 * Math.exp(-3.2 * phase);

            const attack = sec < 0.018 ? sec / 0.018 : 1;
            const release = p > 0.72 ? Math.pow(1 - (p - 0.72) / 0.28, 1.35) : 1;
            const sputter = p > 0.58 ? (Math.sin(sec * 52) > -0.15 ? 1 : 0.22) : 1;

            data[i] = Math.tanh((pulse * 3.1 * cycleAmp + wetAir) * attack * release * sputter);
        }

        const src = ctx.createBufferSource();
        src.buffer = buf;

        // Formantes resonantes (cuerpo grave + barrido húmedo)
        const f1 = ctx.createBiquadFilter();
        f1.type = 'peaking';
        f1.frequency.setValueAtTime(220, t);
        f1.frequency.exponentialRampToValueAtTime(135, t + dur);
        f1.Q.value = 2.0;
        f1.gain.value = 11;

        const f2 = ctx.createBiquadFilter();
        f2.type = 'peaking';
        f2.frequency.setValueAtTime(860, t);
        f2.frequency.exponentialRampToValueAtTime(290, t + dur);
        f2.Q.value = 2.8;
        f2.gain.value = 8;

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1850, t);
        lp.frequency.exponentialRampToValueAtTime(680, t + dur);

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.9, t);

        src.connect(f1).connect(f2).connect(lp).connect(masterGain).connect(ctx.destination);
        src.start(t);

        // Plop cayendo al agua justo al rematar el pedo
        const plopT = t + 0.52;
        const plopOsc = ctx.createOscillator();
        const plopGain = ctx.createGain();
        plopOsc.type = 'sine';
        plopOsc.frequency.setValueAtTime(160, plopT);
        plopOsc.frequency.exponentialRampToValueAtTime(620, plopT + 0.095);
        plopGain.gain.setValueAtTime(0.001, plopT);
        plopGain.gain.linearRampToValueAtTime(0.45, plopT + 0.015);
        plopGain.gain.exponentialRampToValueAtTime(0.001, plopT + 0.14);
        plopOsc.connect(plopGain).connect(ctx.destination);
        plopOsc.start(plopT);
        plopOsc.stop(plopT + 0.15);

        const splash = ctx.createBufferSource();
        splash.buffer = createNoiseBuffer(ctx, 0.22);
        const splashFilter = ctx.createBiquadFilter();
        splashFilter.type = 'bandpass';
        splashFilter.frequency.setValueAtTime(1250, plopT);
        splashFilter.frequency.exponentialRampToValueAtTime(2300, plopT + 0.18);
        splashFilter.Q.value = 1.4;
        const splashGain = ctx.createGain();
        splashGain.gain.setValueAtTime(0.001, plopT);
        splashGain.gain.linearRampToValueAtTime(0.24, plopT + 0.025);
        splashGain.gain.exponentialRampToValueAtTime(0.001, plopT + 0.22);
        splash.connect(splashFilter).connect(splashGain).connect(ctx.destination);
        splash.start(plopT);
    }

    // 💧 Pee: chorro de agua continuo + burbujeo líquido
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

    // 🍮 Gelatina elástica al pulsar los bloques en Social (boioioing / squish)
    function playJellySound(isPee = false) {
        const ctx = unlockAudio();
        if (!ctx) return;
        const t = ctx.currentTime;
        const dur = 0.36;
        const pitchVar = 0.92 + Math.random() * 0.18;

        const baseFreq = (isPee ? 320 : 215) * pitchVar;
        const peakFreq = (isPee ? 540 : 375) * pitchVar;
        const settleFreq = (isPee ? 380 : 255) * pitchVar;

        // Oscilador principal blando con vibración de gelatina
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, t);
        osc.frequency.exponentialRampToValueAtTime(peakFreq, t + 0.065);
        osc.frequency.exponentialRampToValueAtTime(settleFreq, t + dur);

        // LFO que hace el "woob-woob-woob" elástico amortiguándose
        const lfo = ctx.createOscillator();
        const lfoDepth = ctx.createGain();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(isPee ? 24 : 18, t);
        lfoDepth.gain.setValueAtTime(isPee ? 68 : 48, t);
        lfoDepth.gain.exponentialRampToValueAtTime(4, t + dur);
        lfo.connect(lfoDepth).connect(osc.frequency);

        // Armónico suave para dar cuerpo gelatinoso
        const overtone = ctx.createOscillator();
        const overGain = ctx.createGain();
        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(baseFreq * 1.5, t);
        overtone.frequency.exponentialRampToValueAtTime(peakFreq * 1.35, t + 0.07);
        overtone.frequency.exponentialRampToValueAtTime(settleFreq * 1.25, t + dur);
        overGain.gain.setValueAtTime(0.09, t);
        overGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

        const mainGain = ctx.createGain();
        mainGain.gain.setValueAtTime(0.001, t);
        mainGain.gain.linearRampToValueAtTime(0.32, t + 0.015);
        mainGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

        const lpf = ctx.createBiquadFilter();
        lpf.type = 'lowpass';
        lpf.frequency.setValueAtTime(isPee ? 1900 : 1200, t);

        osc.connect(mainGain).connect(lpf).connect(ctx.destination);
        overtone.connect(overGain).connect(lpf);

        // Pequeño "squish" húmedo al apretar
        const squish = ctx.createBufferSource();
        squish.buffer = createNoiseBuffer(ctx, 0.075);
        const sqFilter = ctx.createBiquadFilter();
        sqFilter.type = 'bandpass';
        sqFilter.frequency.setValueAtTime(isPee ? 1600 : 920, t);
        sqFilter.frequency.exponentialRampToValueAtTime(isPee ? 2600 : 1500, t + 0.07);
        sqFilter.Q.value = 3.2;
        const sqGain = ctx.createGain();
        sqGain.gain.setValueAtTime(0.14, t);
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

    function playComboSound() {
        const ctx = unlockAudio();
        if (!ctx) return;
        const t = ctx.currentTime;

        playPoopSound();

        const splash = ctx.createBufferSource();
        splash.buffer = createNoiseBuffer(ctx, 0.5);
        const sFilter = ctx.createBiquadFilter();
        sFilter.type = 'bandpass';
        sFilter.frequency.setValueAtTime(1900, t + 0.2);
        sFilter.Q.value = 2.1;
        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(0.001, t + 0.2);
        sGain.gain.linearRampToValueAtTime(0.24, t + 0.26);
        sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
        splash.connect(sFilter).connect(sGain).connect(ctx.destination);
        splash.start(t + 0.2);

        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const start = t + 0.36 + idx * 0.08;
            const dur = idx === notes.length - 1 ? 0.45 : 0.14;
            osc.type = 'square';
            osc.frequency.setValueAtTime(freq, start);

            const lpf = ctx.createBiquadFilter();
            lpf.type = 'lowpass';
            lpf.frequency.value = 3400;

            g.gain.setValueAtTime(0.16, start);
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

    // Auto-refresh de solicitudes de amistad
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
    // 5. Pantalla Principal: Mantener 2s, Gráfica 100% por hora y Logros
    // =========================================================
    const dashboardRoot = document.getElementById('dashboardRoot');
    if (dashboardRoot) {
        const csrfToken = dashboardRoot.dataset.csrf;
        const logUrl = dashboardRoot.dataset.logUrl;
        let metricsStore = JSON.parse(document.getElementById('metricsData').textContent);
        let currentMode = 'all';
        let selectedHour = null;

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

        function updateHourlyReadout(hour, mode) {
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

            const pPctInt = hourTotal > 0 ? Math.round((p / hourTotal) * 100) : 0;
            const wPctInt = hourTotal > 0 ? 100 - pPctInt : 0;

            if (mode === 'poop') {
                hoverLabel.innerHTML = `
                    <span class="hl-hour">${hh}:00 – ${hh}:59</span>
                    <span class="hl-poop">💩 ${p} <span class="hl-pct">(${pPctInt}%)</span></span>
                `;
            } else if (mode === 'pee') {
                hoverLabel.innerHTML = `
                    <span class="hl-hour">${hh}:00 – ${hh}:59</span>
                    <span class="hl-pee">💧 ${w} <span class="hl-pct">(${wPctInt}%)</span></span>
                `;
            } else {
                hoverLabel.innerHTML = `
                    <span class="hl-hour">${hh}:00 – ${hh}:59</span>
                    <span class="hl-poop">💩 ${p} <span class="hl-pct">(${pPctInt}%)</span></span>
                    <span class="hl-pee">💧 ${w} <span class="hl-pct">(${wPctInt}%)</span></span>
                `;
            }
        }

        // Gráfica 24h: barra llena al 100% con el reparto Poop vs Pee de ESA misma hora
        function renderHourlyChart(mode) {
            const container = document.getElementById('hourlyChart');
            if (!container) return;

            const poopCounts = metricsStore.poop?.hourly_counts || Array(24).fill(0);
            const peeCounts = metricsStore.pee?.hourly_counts || Array(24).fill(0);

            if (selectedHour === null) {
                const peak = metricsStore[mode]?.peak_hour;
                if (peak !== null && peak !== undefined) selectedHour = peak;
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
                if (mode === 'all') {
                    if (p > 0) {
                        segsHtml += `<div class="hour-seg hour-seg-poop ${w === 0 ? 'is-top' : ''}" style="height: ${pPct.toFixed(2)}%"></div>`;
                    }
                    if (w > 0) {
                        segsHtml += `<div class="hour-seg hour-seg-pee ${p === 0 ? 'is-only' : ''}" style="height: ${wPct.toFixed(2)}%"></div>`;
                    }
                } else if (mode === 'poop') {
                    if (p > 0) {
                        segsHtml += `<div class="hour-seg hour-seg-poop is-top" style="height: ${pPct.toFixed(2)}%"></div>`;
                    }
                } else {
                    if (w > 0) {
                        segsHtml += `<div class="hour-seg hour-seg-pee is-only" style="height: ${wPct.toFixed(2)}%"></div>`;
                    }
                }

                const col = document.createElement('div');
                col.className = `hour-col ${selectedHour === hour ? 'is-selected' : ''}`;
                col.innerHTML = `
                    <div class="hour-bar-track">${segsHtml}</div>
                    <span class="hour-label">${hh}</span>
                `;

                const selectThisHour = () => {
                    selectedHour = hour;
                    container.querySelectorAll('.hour-col.is-selected').forEach((c) => c.classList.remove('is-selected'));
                    col.classList.add('is-selected');
                    updateHourlyReadout(hour, mode);
                };

                col.addEventListener('pointerenter', () => updateHourlyReadout(hour, mode));
                col.addEventListener('click', selectThisHour);
                container.appendChild(col);
            }

            updateHourlyReadout(selectedHour, mode);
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
            renderHourlyChart(mode);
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
                    const achDelay = data.combo ? 1050 : 720;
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
    // 6. Pantalla Social: Bloques 3D redondeados con sonido gelatina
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

        const CUBE_SILHOUETTE =
            'M 59 9 L 83 20 Q 92 24 91.5 34 L 90.5 58 Q 90 68 81 73 L 59 85 Q 50 90 41 85 L 19 73 Q 10 68 9.5 58 L 8.5 34 Q 8 24 17 20 L 41 9 Q 50 5 59 9 Z';

        const SHARED_SVG_DEFS = `
            <svg class="squish-svg-defs" aria-hidden="true">
                <defs>
                    <clipPath id="squishCubeClip">
                        <path d="${CUBE_SILHOUETTE}"/>
                    </clipPath>

                    <linearGradient id="poopTopGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#9e5928"/>
                        <stop offset="55%" stop-color="#7c3e16"/>
                        <stop offset="100%" stop-color="#5d2b0d"/>
                    </linearGradient>
                    <linearGradient id="poopLeftGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#87451a"/>
                        <stop offset="65%" stop-color="#5d2c0e"/>
                        <stop offset="100%" stop-color="#3f1b06"/>
                    </linearGradient>
                    <linearGradient id="poopRightGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#57270a"/>
                        <stop offset="65%" stop-color="#3d1905"/>
                        <stop offset="100%" stop-color="#270e02"/>
                    </linearGradient>

                    <pattern id="poopTex" width="32" height="32" patternUnits="userSpaceOnUse">
                        <ellipse cx="7" cy="8" rx="6.5" ry="4.5" transform="rotate(-18 7 8)" fill="#421c07" opacity="0.55"/>
                        <ellipse cx="22" cy="7" rx="7" ry="4.2" transform="rotate(14 22 7)" fill="#9e5624" opacity="0.45"/>
                        <ellipse cx="15" cy="17" rx="7.5" ry="5" transform="rotate(-10 15 17)" fill="#361504" opacity="0.5"/>
                        <ellipse cx="28" cy="21" rx="6" ry="4.5" transform="rotate(20 28 21)" fill="#8c481c" opacity="0.45"/>
                        <ellipse cx="6" cy="25" rx="6.2" ry="4" transform="rotate(12 6 25)" fill="#a85e2a" opacity="0.42"/>
                        <ellipse cx="19" cy="28" rx="5.5" ry="3.6" transform="rotate(-22 19 28)" fill="#2e1103" opacity="0.52"/>
                        <circle cx="11" cy="11" r="2.2" fill="#54250a" opacity="0.6"/>
                        <circle cx="25" cy="14" r="2.6" fill="#3a1705" opacity="0.55"/>
                        <circle cx="13" cy="24" r="2.1" fill="#7c3d15" opacity="0.55"/>
                        <ellipse cx="6" cy="6.5" rx="2.3" ry="1.0" transform="rotate(-20 6 6.5)" fill="#fff3e2" opacity="0.55"/>
                        <ellipse cx="21" cy="5.8" rx="2.6" ry="1.1" transform="rotate(12 21 5.8)" fill="#fff3e2" opacity="0.48"/>
                        <ellipse cx="14" cy="15.2" rx="2.1" ry="0.9" transform="rotate(-12 14 15.2)" fill="#fff3e2" opacity="0.44"/>
                        <ellipse cx="27" cy="19.5" rx="2.2" ry="0.95" transform="rotate(18 27 19.5)" fill="#fff3e2" opacity="0.5"/>
                        <ellipse cx="5.5" cy="23.5" rx="2.0" ry="0.85" transform="rotate(10 5.5 23.5)" fill="#fff3e2" opacity="0.42"/>
                    </pattern>

                    <linearGradient id="peeTopGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#fff9a8"/>
                        <stop offset="55%" stop-color="#f7df2c"/>
                        <stop offset="100%" stop-color="#e3bd07"/>
                    </linearGradient>
                    <linearGradient id="peeLeftGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#fae43c"/>
                        <stop offset="65%" stop-color="#e3be09"/>
                        <stop offset="100%" stop-color="#bd9600"/>
                    </linearGradient>
                    <linearGradient id="peeRightGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#d6ae00"/>
                        <stop offset="65%" stop-color="#b08a00"/>
                        <stop offset="100%" stop-color="#876600"/>
                    </linearGradient>

                    <pattern id="peeTex" width="38" height="38" patternUnits="userSpaceOnUse">
                        <ellipse cx="10" cy="10" rx="8" ry="4.5" transform="rotate(-18 10 10)" fill="#fffde0" opacity="0.32"/>
                        <ellipse cx="28" cy="26" rx="9" ry="5" transform="rotate(15 28 26)" fill="#b88f00" opacity="0.22"/>
                        <circle cx="9" cy="26" r="3.4" fill="#fff9b3" fill-opacity="0.35" stroke="#ffffff" stroke-opacity="0.55" stroke-width="0.9"/>
                        <circle cx="8" cy="24.8" r="1.1" fill="#ffffff" opacity="0.85"/>
                        <circle cx="27" cy="11" r="2.6" fill="#fff9b3" fill-opacity="0.3" stroke="#ffffff" stroke-opacity="0.5" stroke-width="0.8"/>
                        <circle cx="26.2" cy="10.2" r="0.8" fill="#ffffff" opacity="0.8"/>
                        <circle cx="19" cy="18" r="1.9" fill="#ffffff" opacity="0.45"/>
                        <circle cx="33" cy="31" r="1.5" fill="#ffffff" opacity="0.4"/>
                    </pattern>

                    <linearGradient id="bevelTop" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.05"/>
                        <stop offset="50%" stop-color="#ffffff" stop-opacity="0.45"/>
                        <stop offset="100%" stop-color="#ffffff" stop-opacity="0.08"/>
                    </linearGradient>
                    <linearGradient id="bevelCenter" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.42"/>
                        <stop offset="45%" stop-color="#ffffff" stop-opacity="0.14"/>
                        <stop offset="100%" stop-color="#000000" stop-opacity="0.22"/>
                    </linearGradient>
                </defs>
            </svg>
        `;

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

        function squishBlock(blockWrap, stackBlocks, clickedIndex, isPee) {
            playJellySound(isPee);
            if (navigator.vibrate) navigator.vibrate(12);
            if (!window.gsap) return;

            gsap.fromTo(
                blockWrap,
                { scaleX: 1.2, scaleY: 0.74, y: 6 },
                { scaleX: 1, scaleY: 1, y: 0, duration: 0.72, ease: 'elastic.out(1.2, 0.34)' }
            );

            stackBlocks.forEach((upper, idx) => {
                if (idx > clickedIndex) {
                    const dist = idx - clickedIndex;
                    gsap.fromTo(
                        upper,
                        { y: 8 / dist, scaleX: 1.09, scaleY: 0.91 },
                        {
                            y: 0,
                            scaleX: 1,
                            scaleY: 1,
                            duration: 0.68,
                            delay: dist * 0.04,
                            ease: 'elastic.out(1.05, 0.36)',
                        }
                    );
                }
            });
        }

        function buildSquishyBlockHtml(isPee, timeText) {
            const prefix = isPee ? 'pee' : 'poop';
            const texOpacity = isPee ? '0.78' : '0.92';
            const shine1 = isPee ? '0.48' : '0.28';
            const shine2 = isPee ? '0.42' : '0.34';
            const rimStroke = isPee ? 'rgba(255,252,190,0.68)' : 'rgba(255,214,174,0.28)';

            return `
                <div class="squish-body">
                    <svg class="squish-svg" viewBox="0 0 100 96" aria-hidden="true">
                        <ellipse class="squish-contact-shadow" cx="50" cy="87" rx="34" ry="7.5"/>
                        <g clip-path="url(#squishCubeClip)">
                            <path d="M50 3 L95 24 L50 45 L5 24 Z" fill="url(#${prefix}TopGrad)"/>
                            <path d="M5 24 L50 45 L50 93 L7 70 Z" fill="url(#${prefix}LeftGrad)"/>
                            <path d="M95 24 L93 70 L50 93 L50 45 Z" fill="url(#${prefix}RightGrad)"/>
                            <rect x="0" y="0" width="100" height="96" fill="url(#${prefix}Tex)" opacity="${texOpacity}"/>
                            <path d="M16 26 Q50 43 84 26" fill="none" stroke="url(#bevelTop)" stroke-width="5.5" stroke-linecap="round"/>
                            <path d="M50 44 L50 84" fill="none" stroke="url(#bevelCenter)" stroke-width="4.5" stroke-linecap="round"/>
                            <ellipse cx="43" cy="20" rx="16" ry="5.2" transform="rotate(-14 43 20)" fill="rgba(255,255,255,${shine1})"/>
                            <ellipse cx="25" cy="40" rx="5.5" ry="2.4" transform="rotate(26 25 40)" fill="rgba(255,255,255,${shine2})"/>
                            <path d="${CUBE_SILHOUETTE}" fill="none" stroke="${rimStroke}" stroke-width="2.4"/>
                        </g>
                    </svg>
                    <span class="squish-time">${timeText}</span>
                </div>
            `;
        }

        function renderSquishyChart(data) {
            arena.innerHTML = SHARED_SVG_DEFS;
            legendEl.innerHTML = '';

            const isPee = data.log_type === 'pee';
            const blockTypeClass = isPee ? 'is-pee' : 'is-poop';

            if (dateLabelEl) {
                dateLabelEl.textContent = `${isPee ? 'Pee' : 'Poop'} · ${data.date_label}`;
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
                        wrap.className = `squish-block-wrap ${blockTypeClass}`;
                        wrap.style.setProperty('--i', String(blkIdx + colIdx * 0.7));
                        wrap.style.zIndex = String(blkIdx + 1);
                        wrap.title = `${col.username} · ${blk.time}`;
                        wrap.innerHTML = buildSquishyBlockHtml(isPee, blk.time);

                        wrap.addEventListener('click', () => squishBlock(wrap, blockWraps, blkIdx, isPee));
                        if (window.matchMedia('(hover: hover)').matches) {
                            wrap.addEventListener('mouseenter', () => {
                                if (window.gsap) {
                                    gsap.fromTo(
                                        wrap,
                                        { scaleX: 1.1, scaleY: 0.89 },
                                        { scaleX: 1, scaleY: 1, duration: 0.55, ease: 'elastic.out(1.05, 0.38)' }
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

                if (window.gsap && blockWraps.length) {
                    gsap.fromTo(
                        headEl,
                        { opacity: 0, y: -10 },
                        { opacity: 1, y: 0, duration: 0.35, delay: colIdx * 0.06 + blockWraps.length * 0.06 }
                    );

                    blockWraps.forEach((wrap, idx) => {
                        gsap.fromTo(
                            wrap,
                            { opacity: 0, y: -38, scaleX: 0.76, scaleY: 1.24 },
                            {
                                opacity: 1,
                                y: 0,
                                scaleX: 1,
                                scaleY: 1,
                                duration: 0.75,
                                delay: colIdx * 0.06 + idx * 0.07,
                                ease: 'elastic.out(1.05, 0.38)',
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
                renderSquishyChart(data);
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
        renderSquishyChart(initialData);
    }
})();