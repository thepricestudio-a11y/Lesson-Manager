/* ==========================================================================
   Studio Hub — Fixed-Cost Session Modal (Exam Accompaniment, Rehearsals, etc.)
   Shared by logger.html and billing.html. Always sends a family confirmation
   email via EmailJS and defaults to GoCardless PAYG when connected.
   ========================================================================== */
(function () {
    const EMAILJS_PUBLIC_KEY = 'LnTC1Ncj8AZSJr9ge';
    const EMAILJS_SERVICE_ID = 'service_6h8d5nf';
    const EMAILJS_TEMPLATE_ID = 'template_p8h1t8n';
    const SERVICE_PRESETS = ['Exam Accompaniment', 'Exam Rehearsal', 'Additional Coaching'];

    let modalEl = null;
    let activeConfig = null;
    let cachedIdentity = null;

    function escapeHtml(str) {
        return String(str ?? '').replace(/[&<>"']/g, (m) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[m]));
    }

    function todayIsoDate() {
        const now = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    }

    function formatUkDate(isoDateStr) {
        const d = new Date(`${String(isoDateStr).slice(0, 10)}T12:00:00`);
        if (isNaN(d)) return isoDateStr;
        return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    }

    function notify(msg, type = 'info') {
        if (window.StudioUI?.showToast) {
            window.StudioUI.showToast(msg, type);
        } else {
            console.log(`[${type}] ${msg}`);
        }
    }

    async function getTeacherEmailIdentity() {
        if (cachedIdentity) return cachedIdentity;
        let replyTo = '';
        let studioName = 'Studio Hub';
        try {
            const { data: { session } } = await window.supabaseClient.auth.getSession();
            if (session?.user?.email) replyTo = session.user.email;

            const [teacherRes, settingsRes] = await Promise.all([
                window.supabaseClient
                    .from('teachers')
                    .select('display_name')
                    .eq('auth_user_id', session?.user?.id || '')
                    .maybeSingle(),
                window.supabaseClient
                    .from('teacher_settings')
                    .select('key, value')
                    .in('key', ['reply_to_email', 'studio_name'])
            ]);

            if (teacherRes.data?.display_name) studioName = teacherRes.data.display_name;
            (settingsRes.data || []).forEach((row) => {
                if (row.key === 'reply_to_email' && row.value && row.value.trim()) replyTo = row.value.trim();
                if (row.key === 'studio_name' && row.value && row.value.trim()) studioName = row.value.trim();
            });
        } catch (err) {
            console.warn('Could not load teacher email identity:', err);
        }
        cachedIdentity = { replyTo, studioName };
        return cachedIdentity;
    }

    function injectStylesOnce() {
        if (document.getElementById('studioFixedCostStyles')) return;
        const style = document.createElement('style');
        style.id = 'studioFixedCostStyles';
        style.textContent = `
            .fc-modal-backdrop {
                position: fixed;
                inset: 0;
                background: rgba(15, 23, 42, 0.55);
                display: none;
                align-items: center;
                justify-content: center;
                padding: 16px;
                z-index: 1250;
            }
            .fc-modal-backdrop.is-open {
                display: flex;
            }
            .fc-modal {
                background: var(--card-bg, #ffffff);
                border: 1px solid var(--border, #e2e8f0);
                border-radius: var(--radius-lg, 14px);
                box-shadow: 0 20px 50px rgba(0, 0, 0, 0.25);
                width: 100%;
                max-width: 500px;
                max-height: 92vh;
                overflow-y: auto;
                padding: 22px 24px;
            }
            .fc-modal-header {
                display: flex;
                align-items: flex-start;
                justify-content: space-between;
                gap: 12px;
                margin-bottom: 14px;
            }
            .fc-modal-title {
                font-family: var(--font-heading, Georgia, serif);
                font-size: 1.16rem;
                font-weight: 700;
                margin: 0 0 3px;
                color: var(--tuxedo-black, #1a1a1a);
            }
            .fc-modal-sub {
                font-size: 0.83rem;
                color: var(--text-muted, #64748b);
                margin: 0;
            }
            .fc-preset-row {
                display: flex;
                flex-wrap: wrap;
                gap: 6px;
                margin-top: 6px;
            }
            .fc-preset-chip {
                background: var(--surface-subtle, #f8fafc);
                border: 1px solid var(--border-strong, #cbd5e1);
                color: var(--text-dark, #1e293b);
                border-radius: 999px;
                padding: 3px 10px;
                font-size: 0.75rem;
                font-weight: 700;
                cursor: pointer;
                transition: background-color 0.12s ease, border-color 0.12s ease;
            }
            .fc-preset-chip:hover {
                background: #ffffff;
                border-color: var(--tuxedo-black, #1a1a1a);
            }
            .fc-form-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 12px;
            }
            .fc-form-full {
                grid-column: 1 / -1;
            }
            .fc-payg-box {
                background: var(--surface-subtle, #f8fafc);
                border: 1.5px solid var(--border, #e2e8f0);
                border-radius: 10px;
                padding: 11px 13px;
            }
            .fc-payg-check {
                display: flex;
                align-items: center;
                gap: 8px;
                font-weight: 700;
                font-size: 0.88rem;
                cursor: pointer;
                color: var(--tuxedo-black, #1a1a1a);
            }
            .fc-payg-check input[type="checkbox"] {
                width: 17px;
                height: 17px;
                min-height: 17px;
                margin: 0;
                accent-color: var(--nature-green, #2d5a27);
                cursor: pointer;
            }
            .fc-payg-hint {
                font-size: 0.79rem;
                color: var(--text-muted, #64748b);
                margin: 6px 0 0;
                line-height: 1.45;
            }
            .fc-modal-actions {
                display: flex;
                justify-content: flex-end;
                gap: 8px;
                margin-top: 16px;
                padding-top: 14px;
                border-top: 1px solid var(--border, #e2e8f0);
            }
            @media (max-width: 520px) {
                .fc-form-grid {
                    grid-template-columns: 1fr;
                }
            }
        `;
        document.head.appendChild(style);
    }

    function ensureModal() {
        if (modalEl) return modalEl;
        injectStylesOnce();

        const wrap = document.createElement('div');
        wrap.id = 'studioFixedCostModal';
        wrap.className = 'fc-modal-backdrop no-print';
        wrap.setAttribute('role', 'dialog');
        wrap.setAttribute('aria-modal', 'true');
        wrap.setAttribute('aria-labelledby', 'fcModalTitle');

        const presetButtons = SERVICE_PRESETS.map(
            (label) => `<button type="button" class="fc-preset-chip" data-preset="${escapeHtml(label)}">${escapeHtml(label)}</button>`
        ).join('');

        wrap.innerHTML = `
            <div class="fc-modal">
                <div class="fc-modal-header">
                    <div>
                        <h2 class="fc-modal-title" id="fcModalTitle">Log Fixed-Cost Session</h2>
                        <p class="fc-modal-sub">For one-off teaching or accompanying sessions (does not use annual plan lessons).</p>
                    </div>
                    <button type="button" class="btn btn-outline btn-xs" id="fcCloseBtn" aria-label="Close">✕</button>
                </div>
                <form id="fcSessionForm">
                    <div class="fc-form-grid">
                        <div class="fc-form-full">
                            <label class="form-label" for="fcPupilSelect">Student</label>
                            <select id="fcPupilSelect" required></select>
                        </div>
                        <div class="fc-form-full">
                            <label class="form-label" for="fcDescription">Session Description</label>
                            <input type="text" id="fcDescription" maxlength="100" placeholder="e.g. Exam Accompaniment" required>
                            <div class="fc-preset-row">${presetButtons}</div>
                        </div>
                        <div>
                            <label class="form-label" for="fcAmount">Fixed Fee (£)</label>
                            <input type="number" id="fcAmount" step="0.01" min="0.01" placeholder="35.00" required>
                        </div>
                        <div>
                            <label class="form-label" for="fcDate">Session Date</label>
                            <input type="date" id="fcDate" required>
                        </div>
                        <div class="fc-form-full">
                            <label class="form-label" for="fcFamilyNote">Note for Family Email (optional)</label>
                            <textarea id="fcFamilyNote" rows="2" placeholder="e.g. Good luck for the Grade 4 exam!"></textarea>
                        </div>
                        <div class="fc-form-full">
                            <label class="form-label" for="fcPrivateNote">Private Teacher Note (optional)</label>
                            <input type="text" id="fcPrivateNote" maxlength="200" placeholder="Internal note (never emailed)">
                        </div>
                        <div class="fc-form-full">
                            <div class="fc-payg-box" id="fcPaygBox">
                                <label class="form-label" for="fcPaymentMode">Payment Method</label>
                                <select id="fcPaymentMode" required>
                                    <option value="gocardless_payg">GoCardless PAYG (collect tonight)</option>
                                    <option value="bacs_paid">Paid now by BACS (records payment immediately)</option>
                                    <option value="cash_paid">Paid now by Cash (records payment immediately)</option>
                                    <option value="account_balance">Add to Account Balance (pay later by BACS / Cash)</option>
                                </select>
                                <p class="fc-payg-hint" id="fcPaygHint"></p>
                            </div>
                        </div>
                    </div>
                    <div class="fc-modal-actions">
                        <button type="button" class="btn btn-outline btn-sm" id="fcCancelBtn">Cancel</button>
                        <button type="submit" id="fcSubmitBtn" class="btn btn-primary btn-sm">Save &amp; Email Family</button>
                    </div>
                </form>
            </div>
        `;

        wrap.addEventListener('click', (e) => {
            if (e.target === wrap) close();
        });
        wrap.querySelector('#fcCloseBtn').addEventListener('click', close);
        wrap.querySelector('#fcCancelBtn').addEventListener('click', close);
        wrap.querySelectorAll('.fc-preset-chip').forEach((btn) => {
            btn.addEventListener('click', () => {
                wrap.querySelector('#fcDescription').value = btn.dataset.preset || '';
                wrap.querySelector('#fcAmount').focus();
            });
        });
        wrap.querySelector('#fcPaymentMode').addEventListener('change', updatePaygHint);
        wrap.querySelector('#fcSessionForm').addEventListener('submit', handleSubmit);

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && wrap.classList.contains('is-open')) {
                close();
            }
        });

        document.body.appendChild(wrap);
        modalEl = wrap;
        return modalEl;
    }

    function generateManualPaymentId() {
        if (window.crypto?.randomUUID) {
            return 'MAN_' + window.crypto.randomUUID().replace(/-/g, '').slice(0, 16).toUpperCase();
        }
        return 'MAN_' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 8).toUpperCase();
    }

    function updatePaygHint() {
        if (!modalEl || !activeConfig) return;
        const modeSelect = modalEl.querySelector('#fcPaymentMode');
        const hintEl = modalEl.querySelector('#fcPaygHint');
        const mode = modeSelect.value;

        if (mode === 'gocardless_payg') {
            hintEl.textContent = 'Default: a one-off Direct Debit payment will be requested tonight, and an email confirmation will be sent to the family now.';
        } else if (mode === 'bacs_paid') {
            hintEl.textContent = 'Records this session and immediately logs a matching BACS payment so the family balance stays settled. Sends a receipt email now.';
        } else if (mode === 'cash_paid') {
            hintEl.textContent = 'Records this session and immediately logs a matching Cash payment so the family balance stays settled. Sends a receipt email now.';
        } else {
            hintEl.textContent = 'Adds this charge to the family\'s account balance (payable separately by BACS or Cash) and emails the family now.';
        }
    }

    function close() {
        if (modalEl) {
            modalEl.classList.remove('is-open');
        }
    }

    async function ensureDataLoaded(config) {
        let pupils = Array.isArray(config.pupils) ? config.pupils : null;
        let customers = Array.isArray(config.customers) ? config.customers : null;
        let rules = Array.isArray(config.attendanceRules) ? config.attendanceRules : null;

        const queries = [];
        if (!pupils) {
            queries.push(
                window.supabaseClient
                    .from('pupils')
                    .select('pupil_id, pupil_name, email, customer, default_location_id')
                    .eq('is_active', true)
                    .order('pupil_name')
                    .then((r) => { pupils = r.data || []; })
            );
        }
        if (!customers) {
            queries.push(
                window.supabaseClient
                    .from('customers')
                    .select('id, given_name, family_name, email')
                    .then((r) => { customers = r.data || []; })
            );
        }
        if (!rules) {
            queries.push(
                window.supabaseClient
                    .from('attendance_rules')
                    .select('id, description, bill, is_active')
                    .order('id')
                    .then((r) => { rules = r.data || []; })
            );
        }
        if (queries.length > 0) {
            await Promise.all(queries);
        }

        return { pupils: pupils || [], customers: customers || [], attendanceRules: rules || [] };
    }

    async function open(config = {}) {
        const modal = ensureModal();
        const loaded = await ensureDataLoaded(config);
        activeConfig = {
            ...config,
            pupils: loaded.pupils,
            customers: loaded.customers,
            attendanceRules: loaded.attendanceRules
        };

        const form = modal.querySelector('#fcSessionForm');
        form.reset();

        const sel = modal.querySelector('#fcPupilSelect');
        const sortedPupils = [...activeConfig.pupils].sort((a, b) =>
            String(a.pupil_name || '').localeCompare(String(b.pupil_name || ''))
        );
        sel.innerHTML = sortedPupils.length > 0
            ? '<option value="">-- Select student --</option>' + sortedPupils.map(
                (p) => `<option value="${escapeHtml(p.pupil_id)}">${escapeHtml(p.pupil_name)}</option>`
            ).join('')
            : '<option value="">-- No active students --</option>';

        if (config.pupilId) {
            sel.value = String(config.pupilId);
        }

        modal.querySelector('#fcDate').value = todayIsoDate();

        const modeSelect = modal.querySelector('#fcPaymentMode');
        const gcOption = modeSelect.querySelector('option[value="gocardless_payg"]');
        const gcOn = Boolean(activeConfig.isGoCardlessConnected);
        if (gcOption) {
            gcOption.hidden = !gcOn;
            gcOption.disabled = !gcOn;
        }
        modeSelect.value = gcOn ? 'gocardless_payg' : 'bacs_paid';
        updatePaygHint();

        modal.classList.add('is-open');
        setTimeout(() => {
            const target = config.pupilId ? modal.querySelector('#fcDescription') : sel;
            target?.focus();
        }, 30);
    }

    async function handleSubmit(e) {
        e.preventDefault();
        if (!modalEl || !activeConfig) return;

        const pupilId = modalEl.querySelector('#fcPupilSelect').value;
        const description = modalEl.querySelector('#fcDescription').value.trim();
        const amount = parseFloat(modalEl.querySelector('#fcAmount').value);
        const sessionDate = modalEl.querySelector('#fcDate').value;
        const familyNote = modalEl.querySelector('#fcFamilyNote').value.trim();
        const privateNote = modalEl.querySelector('#fcPrivateNote').value.trim();
        const paymentMode = modalEl.querySelector('#fcPaymentMode').value;
        const isPayg = Boolean(activeConfig.isGoCardlessConnected && paymentMode === 'gocardless_payg');
        const isPaidNowBacs = paymentMode === 'bacs_paid';
        const isPaidNowCash = paymentMode === 'cash_paid';

        if (!pupilId) {
            notify('Please select a student.', 'error');
            return;
        }
        if (!description) {
            notify('Please enter a session description (e.g. Exam Accompaniment).', 'error');
            return;
        }
        if (!Number.isFinite(amount) || amount <= 0) {
            notify('Please enter a fixed fee greater than £0.00.', 'error');
            return;
        }
        if (!sessionDate) {
            notify('Please select the session date.', 'error');
            return;
        }

        const pupil = activeConfig.pupils.find((p) => String(p.pupil_id) === String(pupilId));
        if (!pupil) {
            notify('Could not find the selected student.', 'error');
            return;
        }

        if ((isPaidNowBacs || isPaidNowCash) && !pupil.customer) {
            notify('This student is not linked to a family billing account yet. Link them in Families first.', 'error');
            return;
        }

        const billableRule =
            activeConfig.attendanceRules.find((r) => r.bill === true && r.is_active !== false && String(r.description || '').toLowerCase().includes('present')) ||
            activeConfig.attendanceRules.find((r) => r.bill === true && r.is_active !== false) ||
            activeConfig.attendanceRules[0];

        if (!billableRule) {
            notify('No attendance rule found. Please check Studio Setup.', 'error');
            return;
        }

        const submitBtn = modalEl.querySelector('#fcSubmitBtn');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Saving...';

        try {
            const fixedFee = Number(amount.toFixed(2));
            const createdAtIso = new Date(`${sessionDate}T12:00:00`).toISOString();

            // 1. Record the fixed-cost session in lessons (excluded from annual lesson counts via custom_fee)
            const { error: insertError } = await window.supabaseClient
                .from('lessons')
                .insert([{
                    pupil_id: pupil.pupil_id,
                    created_at: createdAtIso,
                    attendance: billableRule.id,
                    location_id: pupil.default_location_id || null,
                    duration: 0,
                    custom_fee: fixedFee,
                    charge_description: description,
                    feedback: familyNote || null,
                    comments: privateNote || null,
                    payg: isPayg
                }]);

            if (insertError) throw insertError;

            // 2. If paid now by BACS or Cash, immediately record the matching payment so balance stays settled
            if (isPaidNowBacs || isPaidNowCash) {
                const manualMethod = isPaidNowBacs ? 'bacs' : 'cash';
                const { error: payError } = await window.supabaseClient
                    .from('payments')
                    .insert([{
                        id: generateManualPaymentId(),
                        customer_id: pupil.customer,
                        customer: pupil.customer,
                        mandate: null,
                        payment_method: manualMethod,
                        amount: fixedFee,
                        amount_refunded: 0,
                        currency: 'GBP',
                        status: 'confirmed',
                        charge_date: sessionDate,
                        description: `${description} (${pupil.pupil_name})`
                    }]);
                if (payError) throw payError;
            }

            // 3. Always send confirmation email to the family billing email (falling back to pupil email)
            let customer = activeConfig.customers.find((c) => String(c.id) === String(pupil.customer));
            if (!customer && pupil.customer) {
                const { data: custRow } = await window.supabaseClient
                    .from('customers')
                    .select('id, given_name, family_name, email')
                    .eq('id', pupil.customer)
                    .maybeSingle();
                customer = custRow || null;
            }

            const recipientEmail = (customer?.email || pupil.email || '').trim();
            const recipientName = customer
                ? ([customer.given_name, customer.family_name].filter(Boolean).join(' ') || pupil.pupil_name)
                : pupil.pupil_name;

            const formattedFee = `£${fixedFee.toFixed(2)}`;
            const formattedDate = formatUkDate(sessionDate);
            const summaryLine = `Session Summary: ${description} for ${pupil.pupil_name} on ${formattedDate} (${formattedFee}).`;

            let accountNote;
            let statusSuffix;
            if (isPayg) {
                accountNote = `Account Note: A one-off payment of ${formattedFee} for ${description} will be automatically requested via your GoCardless Direct Debit shortly. You will receive a standard confirmation email from GoCardless once the payment is initiated.`;
                statusSuffix = ' (GoCardless PAYG)';
            } else if (isPaidNowBacs) {
                accountNote = `Account Note: Thank you — your ${formattedFee} BACS payment for ${description} has been recorded on your studio statement.`;
                statusSuffix = ' (paid by BACS)';
            } else if (isPaidNowCash) {
                accountNote = `Account Note: Thank you — your ${formattedFee} Cash payment for ${description} has been recorded on your studio statement.`;
                statusSuffix = ' (paid by Cash)';
            } else {
                accountNote = `Account Note: This ${formattedFee} charge for ${description} has been added to your studio account balance (payable by BACS or Cash) and will appear on your statement.`;
                statusSuffix = ' (added to account)';
            }

            const emailBody = familyNote
                ? `${summaryLine}\n\n${familyNote}\n\n---\n${accountNote}`
                : `${summaryLine}\n\n---\n${accountNote}`;

            if (!recipientEmail) {
                notify(`${description} (${formattedFee}) saved${statusSuffix}, but no email address is on file for this family.`, 'warn');
            } else if (!window.emailjs) {
                notify(`${description} (${formattedFee}) saved${statusSuffix}, but EmailJS failed to load so no email was sent.`, 'warn');
            } else {
                submitBtn.textContent = 'Sending Email...';
                try {
                    if (!window.__studioEmailJsInit) {
                        window.emailjs.init({ publicKey: EMAILJS_PUBLIC_KEY });
                        window.__studioEmailJsInit = true;
                    }
                    const identity = await getTeacherEmailIdentity();
                    await window.emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
                        to_email: recipientEmail,
                        to_name: recipientName,
                        feedback: emailBody,
                        file_link: 'None',
                        reply_to: identity.replyTo,
                        from_name: identity.studioName
                    });
                    notify(`${description} (${formattedFee}) saved${statusSuffix} and email sent!`, 'success');
                } catch (emailErr) {
                    console.error('Fixed-cost EmailJS error:', emailErr);
                    notify(`${description} saved${statusSuffix}, but sending the email failed: ${emailErr?.text || emailErr?.message || 'Unknown error'}.`, 'warn');
                }
            }

            close();
            if (typeof activeConfig.onSaved === 'function') {
                await activeConfig.onSaved();
            }
        } catch (err) {
            console.error('Fixed-cost session save error:', err);
            notify('Could not save fixed-cost session: ' + err.message, 'error');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Save & Email Family';
        }
    }

    window.StudioFixedCost = { open, close };
})();
