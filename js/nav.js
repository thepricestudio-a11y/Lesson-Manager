/* ==========================================================================
   Studio Hub — Persistent Top Navigation, Area Sub-Tabs, Toasts & Confirm Modal
   ========================================================================== */
(function () {
    // Primary 5 areas. Until Stage 3 adds families.html and Stage 6 adds schedule.html,
    // Families routes to edit-details.html and Schedule routes to plan-tracker.html,
    // with automatic sub-tabs linking the paired screens so no page is ever stranded.
    const NAV_ITEMS = [
        {
            id: 'teach',
            label: 'Teach',
            emoji: '📝',
            href: 'logger.html',
            match: ['logger.html', 'menu.html']
        },
        {
            id: 'families',
            label: 'Families',
            emoji: '👨‍👩‍👧',
            href: 'edit-details.html',
            match: ['families.html', 'edit-details.html', 'onboarding.html']
        },
        {
            id: 'schedule',
            label: 'Schedule',
            emoji: '📅',
            href: 'plan-tracker.html',
            match: ['schedule.html', 'plan-tracker.html', 'availability.html']
        },
        {
            id: 'billing',
            label: 'Billing',
            emoji: '💰',
            href: 'billing.html',
            match: ['billing.html', 'statement.html']
        },
        {
            id: 'studio',
            label: 'Studio',
            emoji: '⚙️',
            href: 'customize.html',
            match: ['customize.html', 'admin-teachers.html']
        }
    ];

    function getCurrentFilename() {
        return (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    }

    function detectActiveTab() {
        const explicit = document.body?.dataset?.activeTab;
        if (explicit) return explicit;
        const path = getCurrentFilename();
        const found = NAV_ITEMS.find((item) => item.match.includes(path));
        return found ? found.id : '';
    }

    function detectFunctionalEmoji(activeId) {
        const item = NAV_ITEMS.find((n) => n.id === activeId);
        return item ? item.emoji : '🎵';
    }

    async function isCurrentUserActiveAdmin() {
        if (!window.supabaseClient) return false;
        try {
            const { data: { session } } = await window.supabaseClient.auth.getSession();
            const userId = session?.user?.id;
            if (!userId) return false;

            const { data, error } = await window.supabaseClient
                .from('teachers')
                .select('is_admin, is_active')
                .eq('auth_user_id', userId)
                .maybeSingle();

            return Boolean(!error && data && data.is_admin === true && data.is_active === true);
        } catch (_) {
            return false;
        }
    }

    function buildSubTabBar(items, currentFile) {
        const wrap = document.createElement('div');
        wrap.id = 'studioAreaSubNav';
        wrap.className = 'studio-subnav-wrap no-print';

        const links = items.map((item) => {
            const isCurrent = item.href.toLowerCase() === currentFile;
            const activeClass = isCurrent ? ' active' : '';
            const ariaCurrent = isCurrent ? ' aria-current="page"' : '';
            return `<a href="${item.href}" class="subtab-link${activeClass}"${ariaCurrent}><span aria-hidden="true">${item.emoji}</span><span>${item.label}</span></a>`;
        }).join('');

        wrap.innerHTML = `<nav class="subtab-bar" aria-label="Section Navigation">${links}</nav>`;
        return wrap;
    }

    async function injectAreaSubNav(headerEl, activeId) {
        if (document.getElementById('studioAreaSubNav')) return;
        const currentFile = getCurrentFilename();

        if (activeId === 'families' && (currentFile === 'edit-details.html' || currentFile === 'onboarding.html')) {
            const sub = buildSubTabBar([
                { emoji: '✏️', label: 'Edit Customer & Pupils', href: 'edit-details.html' },
                { emoji: '👋', label: 'New Customer / Add Sibling', href: 'onboarding.html' }
            ], currentFile);
            headerEl.insertAdjacentElement('afterend', sub);
            return;
        }

        if (activeId === 'schedule' && (currentFile === 'plan-tracker.html' || currentFile === 'availability.html')) {
            const sub = buildSubTabBar([
                { emoji: '📊', label: 'Plan & Availability Tracker', href: 'plan-tracker.html' },
                { emoji: '🗓️', label: 'Not Teaching Calendar', href: 'availability.html' }
            ], currentFile);
            headerEl.insertAdjacentElement('afterend', sub);
            return;
        }

        if (activeId === 'studio' && (currentFile === 'customize.html' || currentFile === 'admin-teachers.html')) {
            const isAdmin = await isCurrentUserActiveAdmin();
            if (!isAdmin && currentFile !== 'admin-teachers.html') {
                // Single-tab studio settings until Stage 4 adds Studio Setup & Account tabs
                return;
            }
            const items = [
                { emoji: '🎨', label: 'Appearance & Emojis', href: 'customize.html' }
            ];
            if (isAdmin) {
                items.push({ emoji: '🛡️', label: 'Manage Teachers', href: 'admin-teachers.html' });
            }
            const sub = buildSubTabBar(items, currentFile);
            headerEl.insertAdjacentElement('afterend', sub);
        }
    }

    function injectTopBar() {
        if (!document.body || document.getElementById('studioTopBar')) return;
        if (document.body.dataset.noNav === 'true') return;

        const activeId = detectActiveTab();
        const functionalEmoji = detectFunctionalEmoji(activeId);

        const header = document.createElement('header');
        header.id = 'studioTopBar';
        header.className = 'studio-topbar no-print';

        const linksHtml = NAV_ITEMS.map((item) => {
            const isCurrent = item.id === activeId;
            const activeClass = isCurrent ? ' active' : '';
            const ariaCurrent = isCurrent ? ' aria-current="page"' : '';
            return `<a href="${item.href}" class="studio-nav-link${activeClass}"${ariaCurrent}><span aria-hidden="true">${item.emoji}</span><span>${item.label}</span></a>`;
        }).join('');

        header.innerHTML = `
            <div class="studio-topbar-inner">
                <a href="logger.html" class="studio-brand">
                    <span class="studio-brand-emojis" data-banner-emojis data-functional-emoji="${functionalEmoji}" data-random-count="2" aria-hidden="true">${functionalEmoji} 🎹 🌿</span>
                    <span class="studio-brand-title" data-studio-name>Studio Hub</span>
                </a>
                <nav class="studio-nav" aria-label="Main Navigation">
                    ${linksHtml}
                </nav>
                <button type="button" id="studioLogoutBtn" class="studio-logout-btn">Log Out</button>
            </div>
        `;

        document.body.insertBefore(header, document.body.firstChild);

        const logoutBtn = document.getElementById('studioLogoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', async () => {
                try {
                    if (window.supabaseClient?.auth) {
                        await window.supabaseClient.auth.signOut();
                    }
                } catch (err) {
                    console.warn('Sign out warning:', err);
                }
                window.location.href = 'index.html';
            });
        }

        if (window.StudioTheme && window.STUDIO_THEME) {
            window.StudioTheme.applyThemeConfig(window.STUDIO_THEME);
        }

        injectAreaSubNav(header, activeId);
    }

    /**
     * Non-blocking toast notifications.
     * - 'success' / 'info': auto-dismisses after durationMs (default 4000ms), also has a close button.
     * - 'error' / 'warn': stays on screen permanently until dismissed by the user (per Stage 1.3).
     */
    function showToast(message, type = 'info', options = {}) {
        let container = document.getElementById('studioToastContainer');
        if (!container && document.body) {
            container = document.createElement('div');
            container.id = 'studioToastContainer';
            container.className = 'studio-toast-container no-print';
            document.body.appendChild(container);
        }
        if (!container) return;

        const isPersistent = options.persistent !== undefined
            ? Boolean(options.persistent)
            : (type === 'error' || type === 'warn');

        const durationMs = options.durationMs || 4000;

        const toast = document.createElement('div');
        const toneClass = type === 'error'
            ? ' toast-error'
            : type === 'warn'
                ? ' toast-warn'
                : type === 'success'
                    ? ' toast-success'
                    : '';
        toast.className = `studio-toast${toneClass}`;
        toast.setAttribute('role', (type === 'error' || type === 'warn') ? 'alert' : 'status');
        toast.setAttribute('aria-live', (type === 'error' || type === 'warn') ? 'assertive' : 'polite');

        const body = document.createElement('div');
        body.className = 'studio-toast-body';

        const iconSpan = document.createElement('span');
        iconSpan.setAttribute('aria-hidden', 'true');
        iconSpan.textContent = type === 'error' ? '⚠️' : type === 'warn' ? '⚠️' : type === 'success' ? '✅' : '✨';

        const textSpan = document.createElement('span');
        textSpan.textContent = message;

        body.appendChild(iconSpan);
        body.appendChild(textSpan);

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'studio-toast-close';
        closeBtn.setAttribute('aria-label', 'Dismiss notification');
        closeBtn.textContent = '×';

        const dismiss = () => {
            toast.style.opacity = '0';
            toast.style.transition = 'opacity 0.18s ease';
            setTimeout(() => toast.remove(), 200);
        };
        closeBtn.addEventListener('click', dismiss);

        toast.appendChild(body);
        toast.appendChild(closeBtn);
        container.appendChild(toast);

        if (!isPersistent) {
            setTimeout(dismiss, durationMs);
        }

        return toast;
    }

    /**
     * Accessible modal confirmation dialog replacing native window.confirm().
     * Resolves to true if confirmed, false if cancelled/escaped.
     */
    function confirmDialog({
        title = 'Please Confirm',
        message = 'Are you sure you want to continue?',
        confirmText = 'Confirm',
        cancelText = 'Cancel',
        danger = false
    } = {}) {
        return new Promise((resolve) => {
            const previousFocus = document.activeElement;

            const backdrop = document.createElement('div');
            backdrop.className = 'studio-modal-backdrop no-print';

            const dialog = document.createElement('div');
            dialog.className = 'studio-modal-dialog';
            dialog.setAttribute('role', 'dialog');
            dialog.setAttribute('aria-modal', 'true');
            dialog.setAttribute('aria-labelledby', 'studioModalTitle');
            dialog.setAttribute('aria-describedby', 'studioModalMessage');

            const titleEl = document.createElement('h2');
            titleEl.id = 'studioModalTitle';
            titleEl.className = 'studio-modal-title';
            titleEl.textContent = title;

            const msgEl = document.createElement('p');
            msgEl.id = 'studioModalMessage';
            msgEl.className = 'studio-modal-message';
            msgEl.textContent = message;

            const actions = document.createElement('div');
            actions.className = 'studio-modal-actions';

            const cancelBtn = document.createElement('button');
            cancelBtn.type = 'button';
            cancelBtn.className = 'btn btn-outline';
            cancelBtn.textContent = cancelText;

            const confirmBtn = document.createElement('button');
            confirmBtn.type = 'button';
            confirmBtn.className = `btn ${danger ? 'btn-danger' : 'btn-primary'}`;
            confirmBtn.textContent = confirmText;

            actions.appendChild(cancelBtn);
            actions.appendChild(confirmBtn);
            dialog.appendChild(titleEl);
            dialog.appendChild(msgEl);
            dialog.appendChild(actions);
            backdrop.appendChild(dialog);
            document.body.appendChild(backdrop);

            function cleanup(result) {
                document.removeEventListener('keydown', onKeyDown);
                backdrop.remove();
                if (previousFocus && typeof previousFocus.focus === 'function') {
                    previousFocus.focus();
                }
                resolve(result);
            }

            function onKeyDown(e) {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    cleanup(false);
                }
            }

            document.addEventListener('keydown', onKeyDown);
            cancelBtn.addEventListener('click', () => cleanup(false));
            confirmBtn.addEventListener('click', () => cleanup(true));
            backdrop.addEventListener('click', (e) => {
                if (e.target === backdrop) cleanup(false);
            });

            cancelBtn.focus();
        });
    }

    window.StudioUI = {
        injectTopBar,
        isCurrentUserActiveAdmin,
        showToast,
        confirmDialog
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', injectTopBar);
    } else {
        injectTopBar();
    }
})();
