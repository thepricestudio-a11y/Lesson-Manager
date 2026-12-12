(function () {
    const THEME_STORAGE_PREFIX = 'studio_theme_v1_';
    const MUTE_STORAGE_KEY = 'studio_christmas_muted';

    const PRESET_THEMES = {
        tuxedo_woodland: {
            id: 'tuxedo_woodland',
            label: 'Tuxedo & Woodland',
            primary: '#1a1a1a',
            secondary: '#4a7c59',
            accent: '#8b5a2b',
            bg: '#f0f2f0',
            text: '#2c362c',
            fontHeading: 'Merriweather',
            fontBody: 'Nunito',
            emojis: ['🎹', '🐈‍⬛', '🌿', '🎷']
        },
        carnegie_gold: {
            id: 'carnegie_gold',
            label: 'Carnegie Hall & Gold',
            primary: '#1c1917',
            secondary: '#b45309',
            accent: '#7f1d1d',
            bg: '#faf8f5',
            text: '#1c1917',
            fontHeading: 'Playfair Display',
            fontBody: 'Lora',
            emojis: ['🎻', '🎼', '🏛️', '✨']
        },
        swiss_bauhaus: {
            id: 'swiss_bauhaus',
            label: 'Swiss Bauhaus',
            primary: '#111827',
            secondary: '#dc2626',
            accent: '#2563eb',
            bg: '#ffffff',
            text: '#111827',
            fontHeading: 'Space Grotesk',
            fontBody: 'Inter',
            emojis: ['🥁', '🎺', '🟥', '⭐']
        },
        bubblegum_lavender: {
            id: 'bubblegum_lavender',
            label: 'Bubblegum & Lavender',
            primary: '#4c1d95',
            secondary: '#db2777',
            accent: '#0891b2',
            bg: '#fdf4ff',
            text: '#2e1065',
            fontHeading: 'Nunito',
            fontBody: 'Plus Jakarta Sans',
            emojis: ['🎤', '🌈', '🦄', '🎶']
        },
        vinyl_retro: {
            id: 'vinyl_retro',
            label: 'Vinyl & Retro Diner',
            primary: '#1e293b',
            secondary: '#e11d48',
            accent: '#0d9488',
            bg: '#fffbeb',
            text: '#1e293b',
            fontHeading: 'Fraunces',
            fontBody: 'DM Sans',
            emojis: ['🎸', '💿', '🕶️', '⚡']
        },
        royal_opera: {
            id: 'royal_opera',
            label: 'Royal Opera & Crimson',
            primary: '#450a0a',
            secondary: '#be123c',
            accent: '#ca8a04',
            bg: '#fff5f5',
            text: '#2a0a0a',
            fontHeading: 'Cormorant Garamond',
            fontBody: 'Lato',
            emojis: ['🎭', '👑', '🎻', '🕯️']
        },
        cobalt_blueprint: {
            id: 'cobalt_blueprint',
            label: 'Cobalt Blueprint',
            primary: '#0f172a',
            secondary: '#0284c7',
            accent: '#4f46e5',
            bg: '#f1f5f9',
            text: '#0f172a',
            fontHeading: 'Space Grotesk',
            fontBody: 'Inter',
            emojis: ['🎹', '🎧', '📐', '🚀']
        },
        espresso_parchment: {
            id: 'espresso_parchment',
            label: 'Espresso & Parchment',
            primary: '#3e2723',
            secondary: '#8d6e63',
            accent: '#d84315',
            bg: '#f5efe6',
            text: '#2b1b17',
            fontHeading: 'Libre Baskerville',
            fontBody: 'Work Sans',
            emojis: ['📚', '☕', '🖋️', '🎼']
        },
        mint_tangerine: {
            id: 'mint_tangerine',
            label: 'Mint & Tangerine',
            primary: '#134e4a',
            secondary: '#f97316',
            accent: '#0d9488',
            bg: '#f0fdfa',
            text: '#113835',
            fontHeading: 'Plus Jakarta Sans',
            fontBody: 'DM Sans',
            emojis: ['🎷', '🍊', '🎵', '🎉']
        },
        pure_monochrome: {
            id: 'pure_monochrome',
            label: 'Pure Monochrome',
            primary: '#000000',
            secondary: '#404040',
            accent: '#737373',
            bg: '#fafafa',
            text: '#171717',
            fontHeading: 'Inter',
            fontBody: 'Inter',
            emojis: ['🎹', '🖤', '⬜', '🎵']
        },
        festive_holly: {
            id: 'festive_holly',
            label: 'Festive Holly & Gold 🎄',
            primary: '#14532d',
            secondary: '#b91c1c',
            accent: '#d97706',
            bg: '#f4f9f6',
            text: '#14291d',
            fontHeading: 'Playfair Display',
            fontBody: 'Nunito',
            emojis: ['🎄', '🎅', '🔔', '❄️', '🦌', '✨']
        }
    };

    const FONT_GROUPS = {
        Merriweather: "'Merriweather', Georgia, serif",
        Lora: "'Lora', Georgia, serif",
        Fraunces: "'Fraunces', Georgia, serif",
        'Playfair Display': "'Playfair Display', Georgia, serif",
        'Libre Baskerville': "'Libre Baskerville', Georgia, serif",
        'Cormorant Garamond': "'Cormorant Garamond', Georgia, serif",
        'Space Grotesk': "'Space Grotesk', sans-serif",
        Nunito: "'Nunito', system-ui, sans-serif",
        Inter: "'Inter', system-ui, sans-serif",
        'Plus Jakarta Sans': "'Plus Jakarta Sans', system-ui, sans-serif",
        'Work Sans': "'Work Sans', system-ui, sans-serif",
        'DM Sans': "'DM Sans', system-ui, sans-serif",
        Lato: "'Lato', system-ui, sans-serif"
    };

    /* =========================================================================
       OVER-THE-TOP CHRISTMAS ENGINE (Snow, Flying Sleigh, Lights & Jingle Bells)
       ========================================================================= */
    let christmasActive = false;
    let audioCtx = null;
    let phraseIndex = 0;

    // Multi-note phrases from Jingle Bells so every click plays a mini-jingle!
    const JINGLE_PHRASES = [
        // Phrase 1: "Jin-gle bells, jin-gle bells" (E5, E5, E5 - - E5, E5, E5)
        [
            { freq: 659.25, delay: 0.00, dur: 0.14 },
            { freq: 659.25, delay: 0.15, dur: 0.14 },
            { freq: 659.25, delay: 0.30, dur: 0.24 },
            { freq: 659.25, delay: 0.58, dur: 0.14 },
            { freq: 659.25, delay: 0.73, dur: 0.14 },
            { freq: 659.25, delay: 0.88, dur: 0.26 }
        ],
        // Phrase 2: "Jin-gle all the way!" (E5, G5, C5, D5, E5)
        [
            { freq: 659.25, delay: 0.00, dur: 0.14 },
            { freq: 783.99, delay: 0.15, dur: 0.14 },
            { freq: 523.25, delay: 0.30, dur: 0.14 },
            { freq: 587.33, delay: 0.45, dur: 0.14 },
            { freq: 659.25, delay: 0.60, dur: 0.36 }
        ],
        // Phrase 3: "Oh what fun it is to ride" (F5, F5, F5, F5, F5, E5, E5)
        [
            { freq: 698.46, delay: 0.00, dur: 0.14 },
            { freq: 698.46, delay: 0.15, dur: 0.14 },
            { freq: 698.46, delay: 0.30, dur: 0.16 },
            { freq: 698.46, delay: 0.48, dur: 0.13 },
            { freq: 698.46, delay: 0.62, dur: 0.14 },
            { freq: 659.25, delay: 0.78, dur: 0.14 },
            { freq: 659.25, delay: 0.93, dur: 0.24 }
        ],
        // Phrase 4: "In a one-horse o-pen sleigh!" (E5, D5, D5, E5, D5, G5)
        [
            { freq: 659.25, delay: 0.00, dur: 0.14 },
            { freq: 587.33, delay: 0.15, dur: 0.14 },
            { freq: 587.33, delay: 0.30, dur: 0.14 },
            { freq: 659.25, delay: 0.45, dur: 0.14 },
            { freq: 587.33, delay: 0.60, dur: 0.20 },
            { freq: 783.99, delay: 0.82, dur: 0.36 }
        ]
    ];

    function triggerBellHit(ctx, startTime, freq, duration) {
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const sparkle = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);

        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(freq * 2, startTime);

        // Sleigh bell metallic shimmer
        sparkle.type = 'sine';
        sparkle.frequency.setValueAtTime(freq * 3.01, startTime);

        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.exponentialRampToValueAtTime(0.16, startTime + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + 0.12);

        const overtoneGain = ctx.createGain();
        overtoneGain.gain.setValueAtTime(0.05, startTime);
        overtoneGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * 0.7);

        const sparkleGain = ctx.createGain();
        sparkleGain.gain.setValueAtTime(0.025, startTime);
        sparkleGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.08);

        osc.connect(gain);
        overtone.connect(overtoneGain);
        overtoneGain.connect(gain);
        sparkle.connect(sparkleGain);
        sparkleGain.connect(gain);
        gain.connect(ctx.destination);

        osc.start(startTime);
        overtone.start(startTime);
        sparkle.start(startTime);

        const stopAt = startTime + duration + 0.14;
        osc.stop(stopAt);
        overtone.stop(stopAt);
        sparkle.stop(stopAt);
    }

    function playJingleBellPhrase() {
        if (!christmasActive) return;
        if (localStorage.getItem(MUTE_STORAGE_KEY) === 'true') return;

        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (!AudioContext) return;
            if (!audioCtx) audioCtx = new AudioContext();
            if (audioCtx.state === 'suspended') audioCtx.resume();

            const now = audioCtx.currentTime;
            const phrase = JINGLE_PHRASES[phraseIndex % JINGLE_PHRASES.length];
            phraseIndex += 1;

            phrase.forEach((note) => {
                triggerBellHit(audioCtx, now + note.delay, note.freq, note.dur);
            });
        } catch (_) {
            // Ignore audio errors on restricted devices
        }
    }

    function handleGlobalChristmasClick(e) {
        if (!christmasActive) return;
        const target = e.target.closest('button, .menu-btn, .preset-card, .emoji-chip, .action-link, a');
        if (target && target.id !== 'xmasMuteBtn') {
            playJingleBellPhrase();
        }
    }

    function injectChristmasStyles() {
        if (document.getElementById('xmas-fx-styles')) return;
        const style = document.createElement('style');
        style.id = 'xmas-fx-styles';
        style.textContent = `
            #xmas-overlay {
                position: fixed;
                inset: 0;
                pointer-events: none;
                z-index: 9998;
                overflow: hidden;
            }
            .xmas-snowflake {
                position: absolute;
                top: -30px;
                color: #ffffff;
                text-shadow: 0 0 6px rgba(20, 83, 45, 0.35), 0 1px 3px rgba(0,0,0,0.2);
                user-select: none;
                animation-name: xmasSnowFall, xmasSnowSway;
                animation-timing-function: linear, ease-in-out;
                animation-iteration-count: infinite, infinite;
            }
            @keyframes xmasSnowFall {
                0% { transform: translateY(-40px); }
                100% { transform: translateY(105vh); }
            }
            @keyframes xmasSnowSway {
                0%, 100% { margin-left: -18px; }
                50% { margin-left: 18px; }
            }
            .xmas-sleigh {
                position: absolute;
                font-size: 2.1rem;
                white-space: nowrap;
                filter: drop-shadow(0 4px 8px rgba(0,0,0,0.25));
                animation: xmasSleighFly 16s linear infinite;
            }
            .xmas-sleigh-2 {
                position: absolute;
                font-size: 1.5rem;
                white-space: nowrap;
                opacity: 0.9;
                animation: xmasSleighFlyReverse 22s linear infinite;
                animation-delay: 7s;
            }
            .xmas-flip {
                display: inline-block;
                transform: scaleX(-1);
            }
            @keyframes xmasSleighFly {
                0%   { left: -320px; top: 9%;  transform: rotate(-4deg); }
                25%  { top: 6%;               transform: rotate(2deg); }
                50%  { top: 11%;              transform: rotate(-3deg); }
                75%  { top: 7%;               transform: rotate(3deg); }
                100% { left: calc(100vw + 320px); top: 9%; transform: rotate(-2deg); }
            }
            @keyframes xmasSleighFlyReverse {
                0%   { right: -300px; top: 78%; transform: rotate(-3deg); }
                50%  { top: 73%;                transform: rotate(3deg); }
                100% { right: calc(100vw + 300px); top: 76%; transform: rotate(-2deg); }
            }
            #xmas-lights-bar {
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                height: 14px;
                z-index: 9999;
                pointer-events: none;
                display: flex;
                justify-content: space-around;
                align-items: center;
                background: repeating-linear-gradient(
                    45deg,
                    #b91c1c,
                    #b91c1c 12px,
                    #ffffff 12px,
                    #ffffff 24px,
                    #14532d 24px,
                    #14532d 36px
                );
                box-shadow: 0 2px 10px rgba(185, 28, 28, 0.35);
            }
            .xmas-bulb {
                width: 10px;
                height: 10px;
                border-radius: 50%;
                margin-top: 12px;
                animation: xmasTwinkle 1.2s infinite alternate;
            }
            .xmas-bulb:nth-child(4n+1) { background: #ef4444; box-shadow: 0 0 8px #ef4444; animation-delay: 0s; }
            .xmas-bulb:nth-child(4n+2) { background: #facc15; box-shadow: 0 0 8px #facc15; animation-delay: 0.3s; }
            .xmas-bulb:nth-child(4n+3) { background: #22c55e; box-shadow: 0 0 8px #22c55e; animation-delay: 0.6s; }
            .xmas-bulb:nth-child(4n+4) { background: #38bdf8; box-shadow: 0 0 8px #38bdf8; animation-delay: 0.9s; }
            @keyframes xmasTwinkle {
                0% { opacity: 0.45; transform: scale(0.9); }
                100% { opacity: 1; transform: scale(1.2); }
            }
            body.xmas-mode .card,
            body.xmas-mode .menu-card,
            body.xmas-mode .form-card,
            body.xmas-mode .statement-card,
            body.xmas-mode .login-card {
                border-top: 8px solid transparent !important;
                border-image: repeating-linear-gradient(
                    45deg,
                    #b91c1c 0 12px,
                    #ffffff 12px 24px,
                    #14532d 24px 36px
                ) 8 !important;
                box-shadow: 0 8px 25px rgba(20, 83, 45, 0.14), 0 0 0 1px rgba(217, 119, 6, 0.25) !important;
            }
            body.xmas-mode h1::after {
                content: ' 🎄';
            }
            #xmasMuteBtn {
                position: fixed;
                bottom: 16px;
                right: 16px;
                z-index: 10000;
                width: auto !important;
                padding: 8px 13px !important;
                border-radius: 999px !important;
                background: #14532d !important;
                color: #ffffff !important;
                border: 2px solid #facc15 !important;
                font-size: 13px !important;
                font-weight: 700 !important;
                box-shadow: 0 4px 12px rgba(0,0,0,0.25) !important;
                cursor: pointer;
            }
            @media print {
                #xmas-overlay, #xmas-lights-bar, #xmasMuteBtn { display: none !important; }
            }
        `;
        document.head.appendChild(style);
    }

    function flipEmojiSequence(emojis) {
        return emojis.map((em) => `<span class="xmas-flip">${em}</span>`).join('');
    }

    function enableChristmasFX() {
        if (christmasActive) return;
        christmasActive = true;
        injectChristmasStyles();
        document.body.classList.add('xmas-mode');

        // 1. Fairy light & candy-cane top bar
        if (!document.getElementById('xmas-lights-bar')) {
            const bar = document.createElement('div');
            bar.id = 'xmas-lights-bar';
            const bulbCount = Math.max(12, Math.floor(window.innerWidth / 45));
            bar.innerHTML = Array.from({ length: bulbCount }, () => '<span class="xmas-bulb"></span>').join('');
            document.body.appendChild(bar);
        }

        // 2. Snowfall + Flying Santa Sleighs overlay
        if (!document.getElementById('xmas-overlay')) {
            const overlay = document.createElement('div');
            overlay.id = 'xmas-overlay';

            // Top sleigh (left -> right): order & path maintained, each emoji flipped individually
            const sleigh1 = document.createElement('div');
            sleigh1.className = 'xmas-sleigh';
            sleigh1.innerHTML = flipEmojiSequence(['✨', '🎅', '🛷', '🦌', '🦌', '🦌']);
            overlay.appendChild(sleigh1);

            // Bottom sleigh (right -> left): order & path maintained, each emoji flipped individually
            const sleigh2 = document.createElement('div');
            sleigh2.className = 'xmas-sleigh-2';
            sleigh2.innerHTML = flipEmojiSequence(['❄️', '🦌', '🛷', '🤶', '✨']);
            overlay.appendChild(sleigh2);

            // 42 Snowflakes
            const flakes = ['❄️', '❅', '❆', '•', '✨'];
            for (let i = 0; i < 42; i++) {
                const flake = document.createElement('span');
                flake.className = 'xmas-snowflake';
                flake.textContent = flakes[i % flakes.length];
                flake.style.left = `${Math.random() * 100}vw`;
                flake.style.fontSize = `${10 + Math.random() * 16}px`;
                flake.style.opacity = `${0.5 + Math.random() * 0.5}`;
                const fallDur = 6 + Math.random() * 9;
                const swayDur = 2.5 + Math.random() * 3;
                const delay = -Math.random() * 12;
                flake.style.animationDuration = `${fallDur}s, ${swayDur}s`;
                flake.style.animationDelay = `${delay}s, ${delay}s`;
                overlay.appendChild(flake);
            }

            document.body.appendChild(overlay);
        }

        // 3. Jingle bells mute toggle pill
        if (!document.getElementById('xmasMuteBtn')) {
            const muteBtn = document.createElement('button');
            muteBtn.id = 'xmasMuteBtn';
            muteBtn.type = 'button';
            const updateLabel = () => {
                const muted = localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
                muteBtn.textContent = muted ? '🔕 Bells Muted' : '🔔 Jingle Bells On';
            };
            updateLabel();
            muteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const next = localStorage.getItem(MUTE_STORAGE_KEY) !== 'true';
                localStorage.setItem(MUTE_STORAGE_KEY, String(next));
                updateLabel();
                if (!next) playJingleBellPhrase();
            });
            document.body.appendChild(muteBtn);
        }

        document.addEventListener('click', handleGlobalChristmasClick, true);
    }

    function disableChristmasFX() {
        christmasActive = false;
        if (document.body) document.body.classList.remove('xmas-mode');
        ['xmas-overlay', 'xmas-lights-bar', 'xmasMuteBtn'].forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.remove();
        });
        document.removeEventListener('click', handleGlobalChristmasClick, true);
    }

    function isChristmasConfig(cfg) {
        if (!cfg) return false;
        if (cfg.id === 'festive_holly' || cfg.presetId === 'festive_holly') return true;
        if (cfg.primary === '#14532d' && cfg.secondary === '#b91c1c') return true;
        const emojis = parseEmojis(cfg.emojis || cfg.theme_emojis || []);
        return emojis.includes('🎅') || emojis.includes('🎄');
    }

    /* =========================================================================
       CORE THEME LOGIC
       ========================================================================= */
    function parseEmojis(raw) {
        if (Array.isArray(raw) && raw.length) return raw;
        if (typeof raw === 'string' && raw.trim()) {
            try {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length) return parsed;
            } catch (_) {
                const parts = raw.split(/[\s,]+/).filter(Boolean);
                if (parts.length) return parts;
            }
        }
        return [...PRESET_THEMES.tuxedo_woodland.emojis];
    }

    function pickRandomSubset(arr, count = 2) {
        const copy = [...arr];
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy.slice(0, Math.min(count, copy.length));
    }

    function renderBannerEmojis(themeConfig) {
        const personalEmojis = parseEmojis(themeConfig.emojis);
        document.querySelectorAll('[data-banner-emojis]').forEach((el) => {
            const functionalEmoji = (el.dataset.functionalEmoji || '').trim();
            const count = parseInt(el.dataset.randomCount || '2', 10);
            const randomPicks = pickRandomSubset(personalEmojis, isNaN(count) ? 2 : count);
            const parts = functionalEmoji ? [functionalEmoji, ...randomPicks] : randomPicks;
            el.textContent = parts.join(' ');
        });
    }

    function applyThemeConfig(rawConfig) {
        const base = PRESET_THEMES.tuxedo_woodland;
        const cfg = {
            id: rawConfig.id || rawConfig.presetId || '',
            studioName: rawConfig.studioName || rawConfig.studio_name || 'Studio Hub',
            primary: rawConfig.primary || rawConfig.theme_primary || base.primary,
            secondary: rawConfig.secondary || rawConfig.theme_secondary || base.secondary,
            accent: rawConfig.accent || rawConfig.theme_accent || base.accent,
            bg: rawConfig.bg || rawConfig.theme_bg || base.bg,
            text: rawConfig.text || rawConfig.theme_text || base.text,
            fontHeading: rawConfig.fontHeading || rawConfig.theme_font_heading || base.fontHeading,
            fontBody: rawConfig.fontBody || rawConfig.theme_font_body || base.fontBody,
            emojis: parseEmojis(rawConfig.emojis || rawConfig.theme_emojis || base.emojis)
        };

        const root = document.documentElement.style;
        root.setProperty('--tuxedo-black', cfg.primary);
        root.setProperty('--nature-green', cfg.secondary);
        root.setProperty('--wood', cfg.accent);
        root.setProperty('--bg', cfg.bg);
        root.setProperty('--text', cfg.text);
        root.setProperty('--font-heading', FONT_GROUPS[cfg.fontHeading] || FONT_GROUPS.Merriweather);
        root.setProperty('--font-body', FONT_GROUPS[cfg.fontBody] || FONT_GROUPS.Nunito);

        document.querySelectorAll('[data-studio-name]').forEach((el) => {
            el.textContent = cfg.studioName;
        });

        renderBannerEmojis(cfg);

        if (document.body) {
            if (isChristmasConfig(cfg)) {
                enableChristmasFX();
            } else {
                disableChristmasFX();
            }
        }

        window.STUDIO_THEME = cfg;
        return cfg;
    }

    async function loadAndApplyTeacherTheme(supabaseClient) {
        const client = supabaseClient || window.supabaseClient;
        if (!client) return applyThemeConfig(PRESET_THEMES.tuxedo_woodland);

        try {
            const { data: { session } } = await client.auth.getSession();
            const uid = session?.user?.id;
            const cacheKey = uid ? `${THEME_STORAGE_PREFIX}${uid}` : null;

            if (cacheKey) {
                const cached = localStorage.getItem(cacheKey);
                if (cached) {
                    applyThemeConfig(JSON.parse(cached));
                }
            }

            const { data: rows, error } = await client
                .from('teacher_settings')
                .select('key, value')
                .in('key', [
                    'studio_name',
                    'theme_primary',
                    'theme_secondary',
                    'theme_accent',
                    'theme_bg',
                    'theme_text',
                    'theme_font_heading',
                    'theme_font_body',
                    'theme_emojis'
                ]);

            if (!error && rows && rows.length > 0) {
                const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
                const normalized = {
                    studioName: map.studio_name,
                    primary: map.theme_primary,
                    secondary: map.theme_secondary,
                    accent: map.theme_accent,
                    bg: map.theme_bg,
                    text: map.theme_text,
                    fontHeading: map.theme_font_heading,
                    fontBody: map.theme_font_body,
                    emojis: parseEmojis(map.theme_emojis)
                };
                if (cacheKey) {
                    localStorage.setItem(cacheKey, JSON.stringify(normalized));
                }
                return applyThemeConfig(normalized);
            }
        } catch (err) {
            console.warn('Theme load fallback:', err);
        }

        return applyThemeConfig(PRESET_THEMES.tuxedo_woodland);
    }

    window.StudioTheme = {
        PRESET_THEMES,
        FONT_GROUPS,
        parseEmojis,
        applyThemeConfig,
        renderBannerEmojis,
        loadAndApplyTeacherTheme,
        enableChristmasFX,
        disableChristmasFX
    };

    document.addEventListener('DOMContentLoaded', () => {
        if (window.supabaseClient) {
            loadAndApplyTeacherTheme(window.supabaseClient);
        } else {
            applyThemeConfig(PRESET_THEMES.tuxedo_woodland);
        }
    });
})();
