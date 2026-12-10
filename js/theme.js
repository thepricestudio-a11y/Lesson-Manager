(function () {
    const THEME_STORAGE_PREFIX = 'studio_theme_v1_';

    const PRESET_THEMES = {
        festive_holly: {
            id: 'festive_holly',
            label: 'Festive Holly & Gold',
            primary: '#14532d',
            secondary: '#b91c1c',
            accent: '#b45309',
            bg: '#fdf8f6',
            text: '#1c291f',
            fontHeading: 'Playfair Display',
            fontBody: 'Nunito',
            emojis: ['🎄', '🎅', '🔔', '✨']
        },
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
        loadAndApplyTeacherTheme
    };

    document.addEventListener('DOMContentLoaded', () => {
        if (window.supabaseClient) {
            loadAndApplyTeacherTheme(window.supabaseClient);
        } else {
            applyThemeConfig(PRESET_THEMES.tuxedo_woodland);
        }
    });
})();
