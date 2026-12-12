(() => {
    'use strict';

    // =========================================================
    // 1. Utilidades: escape HTML, vibración háptica y SweetAlert2
    // =========================================================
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

    const swalBaseConfig = {
        background: '#161026',
        color: '#faf7ff',
        buttonsStyling: false,
        customClass: {
            popup: 'kk-swal-popup',
            title: 'kk-swal-title',
            htmlContainer: 'kk-swal-html',
            confirmButton: 'kk-swal-confirm',
            cancelButton: 'kk-swal-cancel',
        },
    };

    async function kkConfirm({ title, text, confirmText = 'Confirmar', cancelText = 'Cancelar', icon = 'warning' }) {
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
                timer: isAchievement ? 4400 : 2800,
                timerProgressBar: true,
                icon: iconType || (isAchievement ? 'success' : 'info'),
                title,
                text: body || '',
                background: '#1a132c',
                color: '#faf7ff',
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
        setTimeout(() => el.remove(), 3200);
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

    // Confirmaciones de formularios con SweetAlert2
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
    // 2. Modal de Cambiar contraseña en Perfil
    // =========================================================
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
            if (window.gsap && card) {
                gsap.fromTo(card, { opacity: 0, y: 18, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.24, ease: 'power2.out' });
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
    // 3. Sintetizador de sonidos (Carga, Poop suave, Pee, Wash, Gelatina, Combo, Logro)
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
        const isWash = logType === 'wash';

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.001, t);
        masterGain.gain.linearRampToValueAtTime(isPoop ? 0.12 : 0.1, t + 0.12);
        masterGain.gain.linearRampToValueAtTime(isPoop ? 0.21 : 0.18, t + dur);

        const mainOsc = ctx.createOscillator();
        const subOsc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();

        if (isPoop) {
            mainOsc.type = 'sawtooth';
            mainOsc.frequency.setValueAtTime(84, t);
            mainOsc.frequency.exponentialRampToValueAtTime(260, t + dur);

            subOsc.type = 'triangle';
            subOsc.frequency.setValueAtTime(42, t);
            subOsc.frequency.exponentialRampToValueAtTime(130, t + dur);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(190, t);
            filter.frequency.exponentialRampToValueAtTime(980, t + dur);
            filter.Q.value = 2.6;
        } else if (isWash) {
            mainOsc.type = 'sine';
            mainOsc.frequency.setValueAtTime(320, t);
            mainOsc.frequency.exponentialRampToValueAtTime(980, t + dur);

            subOsc.type = 'sine';
            subOsc.frequency.setValueAtTime(480, t);
            subOsc.frequency.exponentialRampToValueAtTime(1470, t + dur);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(900, t);
            filter.frequency.exponentialRampToValueAtTime(3400, t + dur);
            filter.Q.value = 1.6;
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
        pulseLfo.frequency.exponentialRampToValueAtTime(17, t + dur);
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

        activeCharge = { ctx, masterGain, oscs, mainOsc };
    }

    // 💩 Poop: pedo grave más redondo y suave (menos estridente) + plop al agua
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

            // Onda redondeada con menos armónicos agresivos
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

        // Filtro pasa-bajos bajo para quitar el zumbido estridente y dejar cuerpo cálido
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

        // Plop limpio al agua al terminar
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
        splash.buffer = createNoiseBuffer(ctx, 0.2);
        const splashFilter = ctx.createBiquadFilter();
        splashFilter.type = 'bandpass';
        splashFilter.frequency.setValueAtTime(1150, plopT);
        splashFilter.frequency.exponentialRampToValueAtTime(1950, plopT + 0.16);
        splashFilter.Q.value = 1.6;
        const splashGain = ctx.createGain();
        splashGain.gain.setValueAtTime(0.001, plopT);
        splashGain.gain.linearRampToValueAtTime(0.18, plopT + 0.025);
        splashGain.gain.exponentialRampToValueAtTime(0.001, plopT + 0.2);
        splash.connect(splashFilter).connect(splashGain).connect(ctx.destination);
        splash.start(plopT);
    }

    // 💧 Pee: chorro de agua + burbujeo líquido
    function playPeeSound() {
        const ctx = unlockAudio();
        if (!ctx) return;
        const t = ctx.currentTime;
        const dur = 0.78;

        const stream = ctx.createBufferSource();
        stream.buffer = createNoiseBuffer(ctx, dur);

        const bandHigh = ctx.createBiquadFilter();
        bandHigh.type = 'bandpass';
        bandHigh.frequency.setValueAtTime(1750, t);
        bandHigh.frequency.linearRampToValueAtTime(2550, t + 0.32);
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
        streamGain.gain.setValueAtTime(0.25, t + 0.52);
        streamGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

        stream.connect(bandHigh).connect(streamGain);
        stream.connect(bandMid).connect(streamGain);
        streamGain.connect(ctx.destination);

        stream.start(t);
        waterLfo.start(t);
        waterLfo.stop(t + dur);

        const bubbles = [0.06, 0.14, 0.23, 0.34, 0.45, 0.56, 0.66];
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

    // 🚿 Wash: spray de ducha fresca + burbujas brillantes de jabón
    function playWashSound() {
        const ctx = unlockAudio();
        if (!ctx) return;
        const t = ctx.currentTime;
        const dur = 0.85;

        const spray = ctx.createBufferSource();
        spray.buffer = createNoiseBuffer(ctx, dur);

        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(1900, t);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(5200, t);
        lp.frequency.linearRampToValueAtTime(3400, t + dur);

        const sprayGain = ctx.createGain();
        sprayGain.gain.setValueAtTime(0.001, t);
        sprayGain.gain.linearRampToValueAtTime(0.18, t + 0.09);
        sprayGain.gain.setValueAtTime(0.16, t + 0.55);
        sprayGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

        spray.connect(hp).connect(lp).connect(sprayGain).connect(ctx.destination);
        spray.start(t);

        // Chispitas limpias de espuma/jabón
        const chimes = [
            { freq: 880, start: 0.08 },
            { freq: 1174.66, start: 0.2 },
            { freq: 1567.98, start: 0.34 },
            { freq: 2093, start: 0.48 },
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

    // 🍮 Sonido gelatina al pulsar bloques (poop / pee / wash)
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

    // 🔥 COMBO: fanfarria limpia (ya NO pisa el sonido del Pee/Poop anterior)
    function playComboSound() {
        const ctx = unlockAudio();
        if (!ctx) return;
        const t = ctx.currentTime;

        // Golpe grave de impacto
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

        // Fanfarria arcade COMBO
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

    // 🏆 Logro desbloqueado (Mario 8-bit pi-pi-pi-puuu!)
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
    // 4. Spotlight, Notificaciones globales y Acciones Toilet Tales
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

    const socialRootEl = document.getElementById('socialRoot');
    const hasSocialLive = Boolean(socialRootEl && socialRootEl.dataset.liveUrl);
    const notifUrl = document.body.dataset.notifUrl;
    const globalCsrf = document.body.dataset.csrf;
    const navNotifBadge = document.getElementById('navNotifBadge');

    function updateNavBadge(count) {
        if (!navNotifBadge) return;
        if (count > 0) {
            navNotifBadge.textContent = count;
            navNotifBadge.classList.remove('hidden');
        } else {
            navNotifBadge.classList.add('hidden');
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

                const currentIds = new Set(data.incoming_requests.map((r) => r.id));

                if (notifInitialized) {
                    data.incoming_requests.forEach((req) => {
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

    // Delegación global de Like, Guardar y Eliminar Toilet Tales (funciona en Perfil y Toilet Tales)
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
                    showToast('Aviso', data.error || 'No se pudo dar like.', false, 'info');
                    return;
                }
                likeBtn.classList.toggle('is-active', Boolean(data.liked));
                const countEl = likeBtn.querySelector('.js-like-count');
                if (countEl) countEl.textContent = String(data.likes_count);

                if (likeBtn.dataset.updateProfileLikes === 'true') {
                    const profLikes = document.getElementById('profileLikesCount');
                    if (profLikes) profLikes.textContent = String(data.author_likes_total);
                }
            } catch (_) {
                showToast('Error', 'No se pudo actualizar el like.', false, 'error');
            }
            return;
        }

        const saveBtn = e.target.closest('.js-tale-save');
        if (saveBtn) {
            const url = saveBtn.dataset.saveUrl;
            if (!url || !globalCsrf) return;
            triggerVibrate(14);
            try {
                const res = await fetch(url, {
                    method: 'POST',
                    headers: { 'X-CSRFToken': globalCsrf },
                });
                const data = await res.json();
                if (!data.ok) return;

                saveBtn.classList.toggle('is-active', Boolean(data.saved));
                const label = saveBtn.querySelector('.js-save-label');
                if (label) label.textContent = data.saved ? '🔖 Guardado' : '🔖 Guardar';

                const savedCountEl = document.getElementById('savedTalesCount');
                if (savedCountEl) {
                    const curr = Number(savedCountEl.textContent) || 0;
                    savedCountEl.textContent = String(Math.max(0, curr + (data.saved ? 1 : -1)));
                }

                if (!data.saved && saveBtn.dataset.removeOnUnsave === 'true') {
                    const card = saveBtn.closest('.tale-card');
                    const grid = document.getElementById('talesSavedGrid');
                    if (card) card.remove();
                    if (grid && !grid.querySelector('.tale-card')) {
                        grid.innerHTML = '<div class="bento-card tales-empty-card" id="savedEmptyNote"><p class="empty-note">Aún no has guardado ningún Toilet Tale.</p></div>';
                    }
                }
            } catch (_) {
                showToast('Error', 'No se pudo guardar la nota.', false, 'error');
            }
            return;
        }

        const delBtn = e.target.closest('.js-delete-tale');
        if (delBtn) {
            const url = delBtn.dataset.deleteUrl;
            if (!url || !globalCsrf) return;
            triggerVibrate(15);

            const ok = await kkConfirm({
                title: 'Eliminar Toilet Tale',
                text: '¿Seguro que quieres borrar esta nota?',
                confirmText: 'Sí, eliminar',
                icon: 'warning',
            });
            if (!ok) return;

            try {
                const res = await fetch(url, {
                    method: 'POST',
                    headers: { 'X-CSRFToken': globalCsrf },
                });
                const data = await res.json();
                if (!data.ok) return;

                const card = delBtn.closest('.tale-card');
                if (card) card.remove();

                const profLikes = document.getElementById('profileLikesCount');
                if (profLikes && data.likes_received_total !== undefined) {
                    profLikes.textContent = String(data.likes_received_total);
                }
                showToast('Toilet Tale eliminado', '', false, 'success');
            } catch (_) {
                showToast('Error', 'No se pudo eliminar la nota.', false, 'error');
            }
        }
    });

    // Pestaña Toilet Tales (Explorar random / Guardados)
    const talesRoot = document.getElementById('talesRoot');
    if (talesRoot) {
        const randomUrl = talesRoot.dataset.randomUrl;
        const explorePanel = document.getElementById('talesExplorePanel');
        const savedPanel = document.getElementById('talesSavedPanel');
        const exploreGrid = document.getElementById('talesExploreGrid');
        const shuffleBtn = document.getElementById('shuffleTalesBtn');

        document.querySelectorAll('[data-tales-tab]').forEach((btn) => {
            btn.addEventListener('click', () => {
                triggerVibrate(10);
                const tab = btn.dataset.talesTab;
                document.querySelectorAll('[data-tales-tab]').forEach((b) => b.classList.toggle('active', b === btn));
                if (explorePanel) explorePanel.classList.toggle('hidden', tab !== 'explore');
                if (savedPanel) savedPanel.classList.toggle('hidden', tab !== 'saved');
                if (shuffleBtn) shuffleBtn.classList.toggle('hidden', tab !== 'explore');
                window.history.replaceState({}, '', `?tab=${tab}`);
            });
        });

        function renderExploreTales(tales) {
            if (!exploreGrid) return;
            if (!tales.length) {
                exploreGrid.innerHTML = '<div class="bento-card tales-empty-card"><p class="empty-note">Todavía no hay Toilet Tales de otros usuarios.</p></div>';
                return;
            }
            exploreGrid.innerHTML = tales.map((tale) => {
                const satHtml = tale.satisfaction_emoji
                    ? `<span class="tale-sat-pill">${escapeHtml(tale.satisfaction_emoji)}</span>`
                    : '';
                const locHtml = tale.location === 'home'
                    ? '<span class="tale-loc-pill">🏠 En casa</span>'
                    : tale.location === 'away'
                        ? '<span class="tale-loc-pill">🌍 Fuera</span>'
                        : '';
                return `
                    <article class="tale-card bento-card spotlight-card" data-tale-id="${tale.id}">
                        <div class="tale-card-top">
                            <div class="tale-badges">
                                <span class="tale-anon-tag">Anónimo</span>
                                ${satHtml}
                                ${locHtml}
                            </div>
                            <span class="mono muted-text tale-date">${escapeHtml(tale.created_label)}</span>
                        </div>
                        <p class="tale-content">${escapeHtml(tale.content)}</p>
                        <div class="tale-card-foot">
                            <button type="button"
                                    class="tale-action-btn js-tale-like ${tale.is_liked ? 'is-active' : ''}"
                                    data-like-url="${escapeHtml(tale.like_url)}">
                                <span>❤️</span>
                                <span class="mono js-like-count">${tale.likes_count}</span>
                            </button>
                            <button type="button"
                                    class="tale-action-btn js-tale-save ${tale.is_saved ? 'is-active' : ''}"
                                    data-save-url="${escapeHtml(tale.save_url)}">
                                <span class="js-save-label">${tale.is_saved ? '🔖 Guardado' : '🔖 Guardar'}</span>
                            </button>
                        </div>
                    </article>
                `;
            }).join('');
        }

        if (shuffleBtn && randomUrl) {
            shuffleBtn.addEventListener('click', async () => {
                triggerVibrate(16);
                shuffleBtn.disabled = true;
                try {
                    const res = await fetch(randomUrl);
                    const data = await res.json();
                    if (data.ok) {
                        renderExploreTales(data.tales || []);
                    }
                } catch (_) {
                    showToast('Error', 'No se pudieron cargar notas aleatorias.', false, 'error');
                } finally {
                    shuffleBtn.disabled = false;
                }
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
    // 5. Efectos visuales reales (Poop, Pee, Wash y COMBO)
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
            } else if (logType === 'wash') {
                p.className = 'fx-wash-bubble';
                const sz = 12 + Math.random() * 18;
                p.style.width = `${sz}px`;
                p.style.height = `${sz}px`;
            } else {
                p.className = i % 2 === 0 ? 'fx-pee-drop' : 'fx-pee-stream';
            }

            p.style.left = `${cx}px`;
            p.style.top = `${cy}px`;
            layer.appendChild(p);

            const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
            const dist = 75 + Math.random() * 115;
            const dx = Math.cos(angle) * dist;
            const dy = Math.sin(angle) * dist - (logType === 'wash' ? 80 : 45);
            const rot = Math.atan2(dy, dx) * (180 / Math.PI) + 90;

            gsap.fromTo(
                p,
                { x: 0, y: 0, scale: 0.5, rotation: logType === 'pee' ? rot : 0, opacity: 1 },
                {
                    x: dx,
                    y: dy + (logType === 'wash' ? -20 : 40),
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

        triggerVibrate([55, 35, 85, 35, 130]);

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
                delay: 1.95,
                onComplete: () => overlay.remove(),
            });
        } else {
            setTimeout(() => overlay.remove(), 2300);
        }
    }

    // =========================================================
    // 6. Pestañas Login / Registro (auth.html)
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
    // 7. Pantalla Principal: 3 botones, Desplegable Poop, Gráfica 24h y Logros
    // =========================================================
    const dashboardRoot = document.getElementById('dashboardRoot');
    if (dashboardRoot) {
        const csrfToken = dashboardRoot.dataset.csrf;
        const logUrl = dashboardRoot.dataset.logUrl;
        let canPublishTale = dashboardRoot.dataset.canPublishTale === 'true';
        let nextTaleDate = dashboardRoot.dataset.nextTaleDate || '';
        let metricsStore = JSON.parse(document.getElementById('metricsData').textContent);
        let currentMode = 'all';
        let selectedHour = null;

        // Estado del desplegable post-Poop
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

        function syncTaleAllowanceUI() {
            if (!taleTextarea || !taleWeeklyHint || !toggleTaleBtn) return;
            if (canPublishTale) {
                taleTextarea.disabled = false;
                taleWeeklyHint.textContent = '1 publicación semanal disponible';
                toggleTaleBtn.textContent = '✍️ Añadir Toilet Tale semanal';
            } else {
                taleTextarea.value = '';
                taleTextarea.disabled = true;
                taleWeeklyHint.textContent = `Ya gastaste tu Toilet Tale esta semana. Disponible el ${nextTaleDate}`;
                toggleTaleBtn.textContent = `🔒 Toilet Tale usado (hasta ${nextTaleDate})`;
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
            if (window.gsap) {
                gsap.fromTo(rateDrawer, { opacity: 0, y: -12 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' });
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

                // Si lleva Toilet Tale -> pedir confirmación con SweetAlert2
                if (taleText.length > 0) {
                    triggerVibrate(15);
                    const ok = await kkConfirm({
                        title: 'Publicar Toilet Tale semanal',
                        text: 'Vas a gastar tu publicación semanal de Toilet Tales. ¿Publicar ahora?',
                        confirmText: 'Sí, publicar',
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
                    nextTaleDate = data.next_tale_date || nextTaleDate;

                    // Actualizar la fila en "Hoy" con casa/fuera y emoji
                    const recentLi = document.querySelector(`#recentLogsList .recent-item[data-log-id="${data.log.id}"] .recent-pill`);
                    if (recentLi) {
                        const locIcon = data.log.location === 'home' ? ' · 🏠' : data.log.location === 'away' ? ' · 🌍' : '';
                        const satEmoji = data.log.satisfaction_emoji ? ` ${data.log.satisfaction_emoji}` : '';
                        recentLi.textContent = `💩 Poop${locIcon}${satEmoji}`;
                    }

                    triggerVibrate([18, 25, 30]);
                    closePoopRateDrawer();
                    showToast(
                        data.published_tale ? 'Toilet Tale publicado' : 'Valoración guardada',
                        data.published_tale ? 'Ya aparece en tu perfil y en el feed anónimo.' : '',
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
            const washCounts = metricsStore.wash?.hourly_counts || Array(24).fill(0);

            const p = Number(poopCounts[hour] || 0);
            const w = Number(peeCounts[hour] || 0);
            const sh = Number(washCounts[hour] || 0);
            const hourTotal = p + w + sh;

            const pPct = hourTotal > 0 ? Math.round((p / hourTotal) * 100) : 0;
            const wPct = hourTotal > 0 ? Math.round((w / hourTotal) * 100) : 0;
            const shPct = hourTotal > 0 ? Math.max(0, 100 - pPct - wPct) : 0;

            if (mode === 'poop') {
                hoverLabel.innerHTML = `
                    <span class="hl-hour">${hh}:00 – ${hh}:59</span>
                    <span class="hl-poop">💩 ${p} <span class="hl-pct">(${pPct}%)</span></span>
                `;
            } else if (mode === 'pee') {
                hoverLabel.innerHTML = `
                    <span class="hl-hour">${hh}:00 – ${hh}:59</span>
                    <span class="hl-pee">💧 ${w} <span class="hl-pct">(${wPct}%)</span></span>
                `;
            } else if (mode === 'wash') {
                hoverLabel.innerHTML = `
                    <span class="hl-hour">${hh}:00 – ${hh}:59</span>
                    <span class="hl-wash">🚿 ${sh} <span class="hl-pct">(${shPct}%)</span></span>
                `;
            } else {
                hoverLabel.innerHTML = `
                    <span class="hl-hour">${hh}:00 – ${hh}:59</span>
                    <span class="hl-poop">💩 ${p} <span class="hl-pct">(${pPct}%)</span></span>
                    <span class="hl-pee">💧 ${w} <span class="hl-pct">(${wPct}%)</span></span>
                    <span class="hl-wash">🚿 ${sh} <span class="hl-pct">(${shPct}%)</span></span>
                `;
            }
        }

        function renderHourlyChart(mode) {
            const container = document.getElementById('hourlyChart');
            if (!container) return;

            const poopCounts = metricsStore.poop?.hourly_counts || Array(24).fill(0);
            const peeCounts = metricsStore.pee?.hourly_counts || Array(24).fill(0);
            const washCounts = metricsStore.wash?.hourly_counts || Array(24).fill(0);

            if (selectedHour === null) {
                const peak = metricsStore[mode]?.peak_hour;
                if (peak !== null && peak !== undefined) selectedHour = peak;
            }

            container.innerHTML = '';

            for (let hour = 0; hour < 24; hour++) {
                const p = Number(poopCounts[hour] || 0);
                const w = Number(peeCounts[hour] || 0);
                const sh = Number(washCounts[hour] || 0);
                const hourTotal = p + w + sh;
                const hh = String(hour).padStart(2, '0');

                const pPct = hourTotal > 0 ? (p / hourTotal) * 100 : 0;
                const wPct = hourTotal > 0 ? (w / hourTotal) * 100 : 0;
                const shPct = hourTotal > 0 ? (sh / hourTotal) * 100 : 0;

                let segsHtml = '';
                if (mode === 'all') {
                    if (p > 0) segsHtml += `<div class="hour-seg hour-seg-poop" style="height: ${pPct.toFixed(2)}%"></div>`;
                    if (w > 0) segsHtml += `<div class="hour-seg hour-seg-pee" style="height: ${wPct.toFixed(2)}%"></div>`;
                    if (sh > 0) segsHtml += `<div class="hour-seg hour-seg-wash" style="height: ${shPct.toFixed(2)}%"></div>`;
                } else if (mode === 'poop') {
                    if (p > 0) segsHtml += `<div class="hour-seg hour-seg-poop" style="height: ${pPct.toFixed(2)}%"></div>`;
                } else if (mode === 'pee') {
                    if (w > 0) segsHtml += `<div class="hour-seg hour-seg-pee" style="height: ${wPct.toFixed(2)}%"></div>`;
                } else {
                    if (sh > 0) segsHtml += `<div class="hour-seg hour-seg-wash" style="height: ${shPct.toFixed(2)}%"></div>`;
                }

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
            renderHourlyChart(mode);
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

        async function submitLog(btn, logType) {
            btn.disabled = true;

            triggerVibrate([40, 30, 70]);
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
                canPublishTale = Boolean(data.can_publish_tale);
                nextTaleDate = data.next_tale_date || nextTaleDate;
                renderMetrics(currentMode);
                prependRecentLog(data.log);

                // 1) Siempre suena limpio el registro recién hecho (Poop, Pee o Wash)
                if (logType === 'poop') {
                    playPoopSound();
                } else if (logType === 'wash') {
                    playWashSound();
                } else {
                    playPeeSound();
                }
                spawnSingleBurst(btn, logType);

                // 2) Si dispara COMBO, esperamos 880ms para que no solape el sonido del Pee/Poop
                if (data.combo) {
                    setTimeout(() => {
                        playComboSound();
                        triggerComboExplosion();
                    }, 880);
                }

                // 3) Si es Poop, desplegamos el panel de valoración justo debajo
                if (logType === 'poop') {
                    const drawerDelay = data.combo ? 2400 : 420;
                    setTimeout(() => openPoopRateDrawer(data.log), drawerDelay);
                }

                const toastTitle = logType === 'poop' ? '💩 Poop' : logType === 'wash' ? '🚿 Wash' : '💧 Pee';
                showToast(toastTitle, `Guardado a las ${data.log.time}`, false, 'success');

                if (data.new_achievements && data.new_achievements.length) {
                    const counterEl = document.getElementById('unlockedCounter');
                    const achDelay = data.combo ? 1950 : 780;
                    setTimeout(() => {
                        triggerVibrate([25, 25, 25, 25, 75]);
                        playAchievementSound();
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

        const HOLD_DURATION_MS = 2000;
        const HAPTIC_MARKS = [0.25, 0.5, 0.72, 0.88];

        document.querySelectorAll('[data-hold-log]').forEach((btn) => {
            const logType = btn.dataset.holdLog;
            let rafId = null;
            let startTime = 0;
            let completed = false;
            let isHolding = false;
            let nextHapticIdx = 0;

            function resetHold(aborted = false) {
                if (rafId) {
                    cancelAnimationFrame(rafId);
                    rafId = null;
                }
                if (isHolding) {
                    stopChargeSound(aborted);
                    isHolding = false;
                }
                nextHapticIdx = 0;
                btn.classList.remove('is-holding');
                btn.style.setProperty('--hold-pct', '0%');
            }

            function step(now) {
                const elapsed = now - startTime;
                const progress = Math.min(elapsed / HOLD_DURATION_MS, 1);
                btn.style.setProperty('--hold-pct', `${(progress * 100).toFixed(1)}%`);

                if (nextHapticIdx < HAPTIC_MARKS.length && progress >= HAPTIC_MARKS[nextHapticIdx]) {
                    triggerVibrate(14 + nextHapticIdx * 6);
                    nextHapticIdx += 1;
                }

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
                nextHapticIdx = 0;
                startTime = performance.now();
                btn.classList.add('is-holding');
                startChargeSound(logType, HOLD_DURATION_MS);
                triggerVibrate(18);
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

            const pillLabel = log.log_type === 'poop'
                ? '💩 Poop'
                : log.log_type === 'wash'
                    ? '🚿 Wash'
                    : '💧 Pee';

            const li = document.createElement('li');
            li.className = 'recent-item';
            li.dataset.logId = log.id;
            li.innerHTML = `
                <span class="recent-pill recent-${log.log_type}">
                    ${pillLabel}
                </span>
                <span class="mono recent-time">${escapeHtml(log.time)}</span>
                <button type="button" class="delete-log-btn" data-delete-url="/api/log/${log.id}/delete/" title="Eliminar registro">×</button>
            `;
            list.prepend(li);
            bindDeleteButton(li.querySelector('.delete-log-btn'));
        }

        function bindDeleteButton(btn) {
            if (!btn) return;
            btn.addEventListener('click', async () => {
                triggerVibrate(12);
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
                    showToast('Error', 'No se pudo eliminar el registro.', false, 'error');
                }
            });
        }

        document.querySelectorAll('.delete-log-btn').forEach(bindDeleteButton);
        renderMetrics('all');
    }

    // =========================================================
    // 8. Pantalla Social: Poop, Pee, Wash semanal, Popup Poop y Auto-refresh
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

        // Ventana cuadrada de detalle al tocar un bloque de Poop
        const poopDetailModal = document.getElementById('poopDetailModal');
        const closePoopDetailBtn = document.getElementById('closePoopDetailModal');
        const poopModalBgEmoji = document.getElementById('poopModalBgEmoji');
        const poopModalUsername = document.getElementById('poopModalUsername');
        const poopModalTime = document.getElementById('poopModalTime');
        const poopModalLocation = document.getElementById('poopModalLocation');
        const poopModalTale = document.getElementById('poopModalTale');

        function openPoopDetailModal(col, blk) {
            if (!poopDetailModal) return;
            if (poopModalBgEmoji) poopModalBgEmoji.textContent = blk.satisfaction_emoji || '💩';
            if (poopModalUsername) poopModalUsername.textContent = col.username;
            if (poopModalTime) poopModalTime.textContent = `${blk.date_short || ''} · ${blk.exact_time || blk.time}`;

            if (poopModalLocation) {
                if (blk.location === 'home') {
                    poopModalLocation.textContent = '🏠 En casa';
                    poopModalLocation.classList.remove('hidden');
                } else if (blk.location === 'away') {
                    poopModalLocation.textContent = '🌍 Fuera de casa';
                    poopModalLocation.classList.remove('hidden');
                } else {
                    poopModalLocation.classList.add('hidden');
                }
            }

            if (poopModalTale) {
                if (blk.tale_text) {
                    poopModalTale.textContent = blk.tale_text;
                    poopModalTale.classList.remove('hidden');
                } else {
                    poopModalTale.classList.add('hidden');
                }
            }

            poopDetailModal.classList.remove('hidden');
            document.body.style.overflow = 'hidden';
            const card = poopDetailModal.querySelector('.poop-square-modal');
            if (window.gsap && card) {
                gsap.fromTo(card, { opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1, duration: 0.28, ease: 'back.out(1.6)' });
            }
        }

        function closePoopDetailModal() {
            if (!poopDetailModal) return;
            poopDetailModal.classList.add('hidden');
            document.body.style.overflow = '';
        }

        if (closePoopDetailBtn) closePoopDetailBtn.addEventListener('click', closePoopDetailModal);
        if (poopDetailModal) {
            poopDetailModal.addEventListener('click', (e) => {
                if (e.target === poopDetailModal) closePoopDetailModal();
            });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && !poopDetailModal.classList.contains('hidden')) closePoopDetailModal();
            });
        }

        const CUBE_SILHOUETTE =
            'M 59 9 L 83 20 Q 92 24 91.5 34 L 90.5 58 Q 90 68 81 73 L 59 85 Q 50 90 41 85 L 19 73 Q 10 68 9.5 58 L 8.5 34 Q 8 24 17 20 L 41 9 Q 50 5 59 9 Z';

        const SHARED_SVG_DEFS = `
            <svg class="squish-svg-defs" aria-hidden="true">
                <defs>
                    <clipPath id="squishCubeClip">
                        <path d="${CUBE_SILHOUETTE}"/>
                    </clipPath>

                    <!-- POOP mate orgánico -->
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

                    <!-- PEE líquido translúcido -->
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

                    <!-- WASH agua limpia con espuma y burbujas -->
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
                    weekLabelEl.textContent = `Sem. ${state.dateLabel}`;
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
                { scaleX: 1.18, scaleY: 0.78, y: 4 },
                { scaleX: 1, scaleY: 1, y: 0, duration: 0.7, ease: 'elastic.out(1.2, 0.34)' }
            );

            stackBlocks.forEach((upper, idx) => {
                if (idx > clickedIndex) {
                    const dist = idx - clickedIndex;
                    gsap.fromTo(
                        upper,
                        { y: 6 / dist, scaleX: 1.07, scaleY: 0.93 },
                        {
                            y: 0,
                            scaleX: 1,
                            scaleY: 1,
                            duration: 0.65,
                            delay: dist * 0.04,
                            ease: 'elastic.out(1.05, 0.36)',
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

            const satBadge = blk.satisfaction_emoji
                ? `<span class="squish-sat-dot" aria-hidden="true">${escapeHtml(blk.satisfaction_emoji)}</span>`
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
                    ${satBadge}
                    <span class="squish-time">${safeTime}</span>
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
                    (c.blocks || []).map((b) => [b.id, b.time, b.location, b.satisfaction, b.tale_text]),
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
                const labelTipo = blockType === 'wash' ? 'Wash (semana)' : blockType === 'pee' ? 'Pee' : 'Poop';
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
                            if (blockType === 'poop') {
                                setTimeout(() => openPoopDetailModal(col, blk), 130);
                            }
                        });

                        if (window.matchMedia('(hover: hover)').matches) {
                            wrap.addEventListener('mouseenter', () => {
                                if (window.gsap) {
                                    gsap.fromTo(
                                        wrap,
                                        { scaleX: 1.08, scaleY: 0.91 },
                                        { scaleX: 1, scaleY: 1, duration: 0.52, ease: 'elastic.out(1.05, 0.38)' }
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

                if (animateEntry && window.gsap && blockWraps.length) {
                    gsap.fromTo(
                        headEl,
                        { opacity: 0, y: -10 },
                        { opacity: 1, y: 0, duration: 0.35, delay: colIdx * 0.06 + blockWraps.length * 0.06 }
                    );

                    blockWraps.forEach((wrap, idx) => {
                        gsap.fromTo(
                            wrap,
                            { opacity: 0, y: -32, scaleX: 0.78, scaleY: 1.2 },
                            {
                                opacity: 1,
                                y: 0,
                                scaleX: 1,
                                scaleY: 1,
                                duration: 0.72,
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

                const currentIds = new Set(data.incoming_requests.map((r) => r.id));
                if (liveInitialized) {
                    data.incoming_requests.forEach((req) => {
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

                renderIncomingList(data.incoming_requests);
                renderOutgoingList(data.outgoing_requests);
                renderFriendsList(data.friends);

                if (data.chart) {
                    applyChartMeta(data.chart);
                    const newChartSig = computeChartSig(data.chart);
                    if (newChartSig !== lastChartSig) {
                        renderSquishyChart(data.chart, { animateEntry: false });
                    }
                }

                renderGroupsAndPills(data.groups);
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