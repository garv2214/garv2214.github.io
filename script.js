// ============================================================================
// Tactile UI Click & Page-Fold Transition Sound Engine (Web Audio API)
// ============================================================================
class UISoundEngine {
    constructor() {
        this.ctx = null;
        this.noiseBuffer = null;
        this.enabled = localStorage.getItem('gs_ui_sound') !== 'off';
        this.lastTransitionAt = 0;
        this.toggleBtn = document.getElementById('soundToggle');
        this.init();
    }

    init() {
        this.syncToggleUI();

        const unlock = () => this.ensureContext();
        ['pointerdown', 'keydown', 'touchstart'].forEach(evt => {
            window.addEventListener(evt, unlock, { passive: true, once: false });
        });

        if (this.toggleBtn) {
            this.toggleBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.enabled = !this.enabled;
                localStorage.setItem('gs_ui_sound', this.enabled ? 'on' : 'off');
                this.syncToggleUI();
                if (this.enabled) {
                    this.ensureContext();
                    this.playClick();
                    setTimeout(() => this.playSectionTransition(1), 55);
                }
            });
        }

        document.addEventListener('click', (e) => {
            // Click sound on every click anywhere (sound toggle handles its own sound)
            if (!e.target.closest('#soundToggle')) {
                this.playClick();
            }
        });
    }

    ensureContext() {
        if (!this.enabled) return null;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;

        if (!this.ctx) {
            this.ctx = new AudioCtx();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        return this.ctx;
    }

    getNoiseBuffer(ctx) {
        if (this.noiseBuffer) return this.noiseBuffer;
        const length = Math.floor(ctx.sampleRate * 0.14);
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.45));
        }
        this.noiseBuffer = buffer;
        return buffer;
    }

    syncToggleUI() {
        if (!this.toggleBtn) return;
        this.toggleBtn.setAttribute('aria-pressed', String(this.enabled));
        this.toggleBtn.setAttribute('aria-label', this.enabled ? 'Mute UI sound effects' : 'Unmute UI sound effects');
        const icon = this.toggleBtn.querySelector('i');
        if (icon) {
            icon.className = this.enabled ? 'fas fa-volume-up' : 'fas fa-volume-mute';
        }
    }

    // Crisp mechanical UI switch click (~36ms)
    playClick() {
        if (!this.enabled) return;
        const ctx = this.ensureContext();
        if (!ctx || ctx.state !== 'running') return;

        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(840, now);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.034);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2400, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.085, now + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.04);
    }

    // Soft matte-paper fold whisper + directional two-note harmonic transition
    playSectionTransition(direction = 1) {
        if (!this.enabled) return;
        const perfNow = performance.now();
        if (perfNow - this.lastTransitionAt < 180) return;

        const ctx = this.ensureContext();
        if (!ctx || ctx.state !== 'running') return;
        this.lastTransitionAt = perfNow;

        const now = ctx.currentTime;

        // Subtle paper-fold air brush
        const noise = ctx.createBufferSource();
        noise.buffer = this.getNoiseBuffer(ctx);
        const band = ctx.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.setValueAtTime(direction >= 0 ? 1050 : 880, now);
        band.Q.setValueAtTime(1.6, now);
        const noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(0.0001, now);
        noiseGain.gain.linearRampToValueAtTime(0.022, now + 0.018);
        noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
        noise.connect(band);
        band.connect(noiseGain);
        noiseGain.connect(ctx.destination);
        noise.start(now);

        // Two-note warm harmonic chime
        const f1 = direction >= 0 ? 370 : 493.88;
        const f2 = direction >= 0 ? 493.88 : 370;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1250, now);
        filter.connect(ctx.destination);

        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(f1, now);
        gain1.gain.setValueAtTime(0.0001, now);
        gain1.gain.linearRampToValueAtTime(0.042, now + 0.015);
        gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
        osc1.connect(gain1);
        gain1.connect(filter);
        osc1.start(now);
        osc1.stop(now + 0.12);

        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(f2, now + 0.035);
        gain2.gain.setValueAtTime(0.0001, now + 0.035);
        gain2.gain.linearRampToValueAtTime(0.048, now + 0.052);
        gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.165);
        osc2.connect(gain2);
        gain2.connect(filter);
        osc2.start(now + 0.035);
        osc2.stop(now + 0.175);
    }
}

// ============================================================================
// 3D Page-Folding Scroll & View-Transition Engine
// ============================================================================
class PageFoldEngine {
    constructor() {
        this.motionQuery = window.matchMedia('(prefers-reduced-motion: no-preference)');
        this.sections = Array.from(document.querySelectorAll('section[id]'));
        this.shadows = [];
        this.ticking = false;
        this.init();
    }

    init() {
        if (!this.sections.length) return;

        // Add crease shadow layer inside each section
        this.shadows = this.sections.map(sec => {
            let overlay = sec.querySelector(':scope > .fold-shadow');
            if (!overlay) {
                overlay = document.createElement('div');
                overlay.className = 'fold-shadow';
                overlay.setAttribute('aria-hidden', 'true');
                sec.appendChild(overlay);
            }
            return overlay;
        });

        window.addEventListener('scroll', () => this.requestTick(), { passive: true });
        window.addEventListener('resize', () => this.requestTick(), { passive: true });
        this.motionQuery.addEventListener('change', () => this.updateNow());

        this.updateNow();
    }

    requestTick() {
        if (this.ticking) return;
        this.ticking = true;
        requestAnimationFrame(() => {
            this.ticking = false;
            this.updateNow();
        });
    }

    smoothstep(x) {
        const c = Math.max(0, Math.min(1, x));
        return c * c * (3 - 2 * c);
    }

    resetAll() {
        this.sections.forEach((sec, i) => {
            sec.style.transform = '';
            sec.style.transformOrigin = '';
            sec.classList.remove('is-folding');
            if (this.shadows[i]) this.shadows[i].style.opacity = '0';
        });
    }

    updateNow() {
        if (!this.motionQuery.matches) {
            this.resetAll();
            return;
        }

        const vh = window.innerHeight || 800;
        const lastIdx = this.sections.length - 1;

        // Batch DOM reads first to avoid layout thrashing
        const rects = this.sections.map(sec => sec.getBoundingClientRect());

        // Batch compositor-only DOM writes
        for (let i = 0; i < this.sections.length; i++) {
            const sec = this.sections[i];
            const rect = rects[i];
            const shadow = this.shadows[i];

            if (rect.bottom <= -60 || rect.top >= vh + 60) {
                continue;
            }

            // Dynamic non-overlapping entry/exit thresholds covering ~68% of viewport height
            const entryEnd = Math.max(vh * 0.28, (vh - rect.height) * 0.52);
            const exitStart = Math.min(vh * 0.68, (vh + rect.height) * 0.48);

            let angle = 0;
            let scale = 1;
            let shiftY = 0;
            let origin = '50% 0%';
            let shade = 0;

            if (i === 0) {
                // Hero cover folds dramatically backward (up to 52deg) as About Me unfolds over it
                if (rect.bottom < vh * 0.96) {
                    const raw = 1 - rect.bottom / (vh * 0.96);
                    const s = this.smoothstep(raw);
                    origin = '50% 100%';
                    angle = s * 52;
                    scale = 1 - s * 0.17;
                    shiftY = -s * 42;
                    shade = s * 0.85;
                }
            } else {
                // Incoming page unfolds across 72% of screen height (-54deg -> 0deg)
                if (rect.top > entryEnd) {
                    const span = Math.max(1, vh - entryEnd);
                    const raw = (rect.top - entryEnd) / span;
                    const s = this.smoothstep(raw);
                    origin = '50% 0%';
                    angle = -s * 54;
                    scale = 1 - s * 0.16;
                    shiftY = s * 46;
                    shade = s * 0.82;
                }
                // Outgoing page folds backward across 68% of screen height (0deg -> +54deg)
                else if (i < lastIdx && rect.bottom < exitStart) {
                    const span = Math.max(1, exitStart);
                    const raw = 1 - rect.bottom / span;
                    const s = this.smoothstep(raw);
                    origin = '50% 100%';
                    angle = s * 54;
                    scale = 1 - s * 0.16;
                    shiftY = -s * 40;
                    shade = s * 0.85;
                }
            }

            if (Math.abs(angle) > 0.12) {
                sec.style.transformOrigin = origin;
                sec.style.transform = `perspective(820px) rotateX(${angle.toFixed(2)}deg) scale(${scale.toFixed(4)}) translate3d(0, ${shiftY.toFixed(1)}px, 0)`;
                sec.classList.add('is-folding');
                if (shadow) shadow.style.opacity = shade.toFixed(3);
            } else {
                sec.style.transform = '';
                sec.style.transformOrigin = '';
                sec.classList.remove('is-folding');
                if (shadow) shadow.style.opacity = '0';
            }
        }
    }
}

let soundEngine = null;
let pageFoldEngine = null;

document.addEventListener('DOMContentLoaded', () => {
    soundEngine = new UISoundEngine();
    pageFoldEngine = new PageFoldEngine();
});

// ============================================================================
// Mobile Navigation & 3D View-Transition Anchor Folding
// ============================================================================
const hamburger = document.querySelector('.hamburger');
const navMenu = document.querySelector('.nav-menu');

if (hamburger && navMenu) {
    hamburger.addEventListener('click', () => {
        hamburger.classList.toggle('active');
        navMenu.classList.toggle('active');
    });
}

document.querySelectorAll('.nav-link').forEach(n => n.addEventListener('click', () => {
    hamburger?.classList.remove('active');
    navMenu?.classList.remove('active');
}));

document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        const href = this.getAttribute('href');
        if (!href || href === '#') return;
        const target = document.querySelector(href);
        if (!target) return;

        e.preventDefault();

        const navOffset = target.id === 'home' ? 0 : 78;
        const destY = Math.max(0, target.getBoundingClientRect().top + window.scrollY - navOffset);
        const delta = destY - window.scrollY;

        if (Math.abs(delta) < 8) return;

        const direction = delta >= 0 ? 'forward' : 'backward';
        const allowMotion = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;

        // Use native View Transitions API for a cinematic 960ms 85deg 3D book-page fold
        if (allowMotion && typeof document.startViewTransition === 'function') {
            document.documentElement.dataset.foldDir = direction;
            setTimeout(() => {
                soundEngine?.playSectionTransition(direction === 'forward' ? 1 : -1);
            }, 45);

            document.startViewTransition(() => {
                window.scrollTo({ top: destY, behavior: 'instant' });
                pageFoldEngine?.resetAll();
                pageFoldEngine?.updateNow();
                updateScrollNavigation(true);
            });
        } else if (allowMotion) {
            // Universal WAAPI 3D fold fallback for browsers without View Transitions
            const currentSec = document.querySelector(`section#${activeSectionId || 'home'}`) || document.querySelector('section');
            const sign = direction === 'forward' ? 1 : -1;
            soundEngine?.playSectionTransition(sign);

            const outAnim = currentSec?.animate([
                { transform: 'perspective(820px) rotateX(0deg) scale(1)', opacity: 1 },
                { transform: `perspective(820px) rotateX(${sign * 72}deg) scale(0.82)`, opacity: 0.15 }
            ], { duration: 420, easing: 'cubic-bezier(0.4, 0, 0.8, 0.6)' });

            const finishJump = () => {
                window.scrollTo({ top: destY, behavior: 'instant' });
                pageFoldEngine?.updateNow();
                updateScrollNavigation(true);
                target.animate([
                    { transform: `perspective(820px) rotateX(${-sign * 75}deg) scale(0.82)`, opacity: 0.2 },
                    { transform: 'perspective(820px) rotateX(0deg) scale(1)', opacity: 1 }
                ], { duration: 540, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
            };

            if (outAnim) {
                outAnim.onfinish = finishJump;
            } else {
                finishJump();
            }
        } else {
            window.scrollTo({ top: destY, behavior: 'auto' });
        }
    });
});

// ============================================================================
// Scroll Spy + Section-Change Audio Trigger
// ============================================================================
const sectionOrder = ['home', 'about', 'skills', 'projects', 'resume', 'contact'];
let activeSectionId = null;

function updateScrollNavigation(suppressSound = false) {
    const navbar = document.querySelector('.navbar');
    if (navbar) {
        navbar.classList.toggle('scrolled', window.scrollY > 50);
    }

    const sections = document.querySelectorAll('section[id]');
    const navLinks = document.querySelectorAll('.nav-link');

    let current = 'home';
    const probeY = window.scrollY + window.innerHeight * 0.34;

    sections.forEach(section => {
        if (probeY >= section.offsetTop) {
            current = section.getAttribute('id');
        }
    });

    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24) {
        current = 'contact';
    }

    navLinks.forEach(link => {
        link.classList.toggle('active', link.getAttribute('href') === `#${current}`);
    });

    if (activeSectionId !== null && current !== activeSectionId && !suppressSound) {
        const prevIdx = sectionOrder.indexOf(activeSectionId);
        const nextIdx = sectionOrder.indexOf(current);
        const direction = nextIdx >= prevIdx ? 1 : -1;
        soundEngine?.playSectionTransition(direction);
    }

    activeSectionId = current;
}

window.addEventListener('scroll', () => updateScrollNavigation(false), { passive: true });
document.addEventListener('DOMContentLoaded', () => updateScrollNavigation(true));

// ============================================================================
// Enhanced Contact Form Handling
// ============================================================================
class ContactForm {
    constructor() {
        this.form = document.getElementById('contactForm');
        this.submitBtn = document.getElementById('submitBtn');
        this.btnText = this.submitBtn?.querySelector('.btn-text');
        this.btnLoading = this.submitBtn?.querySelector('.btn-loading');
        this.formStatus = document.getElementById('formStatus');
        this.charCount = document.getElementById('charCount');
        this.messageField = document.getElementById('message');

        this.init();
    }

    init() {
        if (!this.form) return;

        this.setupValidation();
        this.setupEventListeners();
    }

    setupValidation() {
        this.validationRules = {
            name: {
                required: true,
                minLength: 2,
                maxLength: 50,
                pattern: /^[a-zA-Z\s]+$/,
                message: 'Please enter a valid name (letters and spaces only)'
            },
            email: {
                required: true,
                maxLength: 100,
                pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                message: 'Please enter a valid email address'
            },
            subject: {
                required: true,
                minLength: 5,
                maxLength: 100,
                message: 'Subject must be between 5 and 100 characters'
            },
            message: {
                required: true,
                minLength: 20,
                maxLength: 1000,
                message: 'Message must be between 20 and 1000 characters'
            }
        };
    }

    setupEventListeners() {
        const fields = this.form.querySelectorAll('input, textarea');
        fields.forEach(field => {
            field.addEventListener('blur', () => this.validateField(field));
            field.addEventListener('input', () => {
                this.validateField(field);
                if (field.id === 'message') this.updateCharCount();
            });
        });

        this.form.addEventListener('submit', (e) => this.handleSubmit(e));

        if (this.messageField) {
            this.messageField.addEventListener('input', () => this.updateCharCount());
        }
    }

    validateField(field) {
        const fieldName = field.name;
        const value = field.value.trim();
        const rules = this.validationRules[fieldName];

        if (!rules) return true;

        let isValid = true;
        let errorMessage = '';

        if (rules.required && !value) {
            isValid = false;
            errorMessage = `${this.getFieldLabel(fieldName)} is required`;
        } else if (value && rules.pattern && !rules.pattern.test(value)) {
            isValid = false;
            errorMessage = rules.message;
        } else if (value && rules.minLength && value.length < rules.minLength) {
            isValid = false;
            errorMessage = `${this.getFieldLabel(fieldName)} must be at least ${rules.minLength} characters`;
        } else if (value && rules.maxLength && value.length > rules.maxLength) {
            isValid = false;
            errorMessage = `${this.getFieldLabel(fieldName)} must be less than ${rules.maxLength} characters`;
        }

        this.updateFieldState(field, isValid, errorMessage);

        return isValid;
    }

    updateFieldState(field, isValid, errorMessage) {
        const formGroup = field.closest('.form-group');
        const errorElement = formGroup?.querySelector('.error-message');

        field.classList.remove('valid', 'invalid');

        if (field.value.trim()) {
            field.classList.add(isValid ? 'valid' : 'invalid');
        }

        if (errorElement) {
            if (errorMessage && !isValid) {
                errorElement.textContent = errorMessage;
                errorElement.classList.add('show');
            } else {
                errorElement.textContent = '';
                errorElement.classList.remove('show');
            }
        }
    }

    getFieldLabel(fieldName) {
        const labels = {
            name: 'Name',
            email: 'Email',
            subject: 'Subject',
            message: 'Message'
        };
        return labels[fieldName] || fieldName;
    }

    updateCharCount() {
        if (!this.charCount || !this.messageField) return;

        const count = this.messageField.value.length;
        this.charCount.textContent = count;

        const counter = this.charCount.parentElement;
        counter.classList.remove('warning', 'danger');

        if (count > 900) {
            counter.classList.add('danger');
        } else if (count > 750) {
            counter.classList.add('warning');
        }
    }

    async handleSubmit(e) {
        e.preventDefault();

        const honeypot = this.form.querySelector('input[name="website"]');
        if (honeypot && honeypot.value) {
            this.showStatus('Spam detected. Form submission blocked.', 'error');
            return;
        }

        const fields = this.form.querySelectorAll('input, textarea');
        let isFormValid = true;

        fields.forEach(field => {
            if (!this.validateField(field)) {
                isFormValid = false;
            }
        });

        if (!isFormValid) {
            this.showStatus('Please fix the errors above before submitting.', 'error');
            return;
        }

        this.setLoadingState(true);

        try {
            const formData = new FormData(this.form);
            const data = {
                name: formData.get('name'),
                email: formData.get('email'),
                subject: formData.get('subject'),
                message: formData.get('message'),
                timestamp: new Date().toISOString()
            };

            const result = await this.submitForm(data);

            if (result.success) {
                this.showStatus('Thank you! Your message has been sent successfully.', 'success');
                this.form.reset();
                this.updateCharCount();

                fields.forEach(field => {
                    field.classList.remove('valid', 'invalid');
                    const errorElement = field.closest('.form-group')?.querySelector('.error-message');
                    if (errorElement) {
                        errorElement.classList.remove('show');
                    }
                });
            } else {
                throw new Error(result.message || 'Submission failed');
            }
        } catch (error) {
            console.error('Form submission error:', error);
            this.showStatus('Sorry, there was an error sending your message. Please try again or contact me directly.', 'error');
        } finally {
            this.setLoadingState(false);
        }
    }

    setLoadingState(loading) {
        if (!this.submitBtn || !this.btnText || !this.btnLoading) return;

        this.submitBtn.disabled = loading;

        if (loading) {
            this.btnText.style.display = 'none';
            this.btnLoading.style.display = 'inline-flex';
        } else {
            this.btnText.style.display = 'inline';
            this.btnLoading.style.display = 'none';
        }
    }

    showStatus(message, type = 'info') {
        if (!this.formStatus) return;

        this.formStatus.textContent = message;
        this.formStatus.className = `form-status ${type} show`;

        if (type === 'success') {
            setTimeout(() => {
                this.formStatus.classList.remove('show');
            }, 5000);
        }
    }

    async submitForm(data) {
        try {
            const response = await fetch('https://formsubmit.co/ajax/garv6375@gmail.com', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({
                    name: data.name,
                    email: data.email,
                    _subject: `[Portfolio Inquiry] ${data.subject}`,
                    message: data.message,
                    _template: 'table'
                })
            });

            if (response.ok) {
                const result = await response.json();
                if (result.success === 'true' || result.success === true || result.message) {
                    return { success: true };
                }
            }
            throw new Error('Form submission service error');
        } catch (error) {
            console.warn('Direct API submission error, falling back to mail client:', error);
            window.location.href = `mailto:garv6375@gmail.com?subject=${encodeURIComponent(data.subject)}&body=${encodeURIComponent(`Name: ${data.name}\nEmail: ${data.email}\n\nMessage:\n${data.message}`)}`;
            return { success: true };
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new ContactForm();
});

// Resume Download Feedback
document.addEventListener('DOMContentLoaded', () => {
    const resumeDownloadBtn = document.querySelector('.resume-actions .btn-primary');
    const resumeViewBtn = document.querySelector('.resume-actions .btn-secondary');

    if (resumeDownloadBtn) {
        resumeDownloadBtn.addEventListener('click', function () {
            const originalText = this.textContent;
            this.textContent = 'Downloaded ✓';

            setTimeout(() => {
                this.textContent = originalText;
            }, 2000);
        });
    }

    if (resumeViewBtn) {
        resumeViewBtn.addEventListener('click', function () {
            this.style.transform = 'scale(0.96)';
            setTimeout(() => {
                this.style.transform = '';
            }, 150);
        });
    }
});

// ============================================================================
// Interactive Skill Pills: Hover Tooltips + Project Filtering & Highlighting
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
    const skillButtons = Array.from(document.querySelectorAll('.skill-item[data-skill]'));
    const projectsSection = document.getElementById('projects');
    const projectsGrid = document.getElementById('projectsGrid');
    const projectCards = Array.from(document.querySelectorAll('.project-card[data-skills]'));
    const filterBar = document.getElementById('projectFilterBar');
    const filterPill = document.getElementById('projectFilterPill');
    const filterMeta = document.getElementById('projectFilterMeta');
    const filterClearBtn = document.getElementById('projectFilterClear');
    const skillsClearChip = document.getElementById('skillsClearChip');

    if (!skillButtons.length || !projectsSection || !projectsGrid) return;

    // Map skill keys to exact visible tag labels inside .project-tech for inline badge glow
    const skillTagMatchers = {
        pytorch: ['pytorch'],
        tensorflow: ['tensorflow'],
        opencv: ['opencv'],
        faiss: ['faiss'],
        'federated-learning': ['federated learning'],
        xgboost: ['xgboost'],
        react: ['react.js'],
        nextjs: ['next.js'],
        nodejs: ['node.js'],
        express: ['express.js'],
        fastapi: ['fastapi'],
        'rest-websockets': ['rest apis', 'websockets', 'fastapi'],
        python: ['python'],
        typescript: ['typescript'],
        javascript: ['javascript', 'react.js', 'node.js', 'express.js', 'html5 canvas'],
        solidity: ['solidity'],
        sql: ['sqlite'],
        'smart-contracts': ['solidity'],
        web3js: ['web3.js'],
        ipfs: ['ipfs'],
        databases: ['sqlite'],
        docker: ['docker'],
        git: []
    };

    // --- Floating Hover Tooltip (portal on body so card overflow/3D tilt never clips it) ---
    const tooltip = document.createElement('div');
    tooltip.className = 'skill-tooltip';
    tooltip.setAttribute('role', 'tooltip');
    tooltip.setAttribute('aria-hidden', 'true');
    document.body.appendChild(tooltip);

    let activeTooltipTarget = null;

    function showTooltip(btn) {
        const text = btn.dataset.tooltip;
        if (!text) return;

        activeTooltipTarget = btn;
        tooltip.textContent = '';

        const prefix = document.createElement('span');
        prefix.className = 'skill-tooltip-prefix';
        prefix.textContent = 'Used in:';

        const detail = document.createTextNode(` ${text}`);
        tooltip.append(prefix, detail);

        tooltip.classList.remove('is-below');
        tooltip.style.left = '0px';
        tooltip.style.top = '0px';

        const rect = btn.getBoundingClientRect();
        const tipRect = tooltip.getBoundingClientRect();
        const pad = 12;
        const gap = 10;

        const btnCenterX = rect.left + rect.width / 2;
        let left = btnCenterX - tipRect.width / 2;
        left = Math.max(pad, Math.min(left, window.innerWidth - tipRect.width - pad));

        let top = rect.top - tipRect.height - gap;
        if (top < 74) {
            top = rect.bottom + gap;
            tooltip.classList.add('is-below');
        }

        const arrowX = Math.max(14, Math.min(btnCenterX - left, tipRect.width - 14));
        tooltip.style.setProperty('--arrow-x', `${arrowX}px`);
        tooltip.style.left = `${Math.round(left)}px`;
        tooltip.style.top = `${Math.round(top)}px`;
        tooltip.setAttribute('aria-hidden', 'false');
        tooltip.classList.add('is-visible');
    }

    function hideTooltip() {
        activeTooltipTarget = null;
        tooltip.classList.remove('is-visible');
        tooltip.setAttribute('aria-hidden', 'true');
    }

    skillButtons.forEach(btn => {
        btn.addEventListener('mouseenter', () => showTooltip(btn));
        btn.addEventListener('mouseleave', hideTooltip);
        btn.addEventListener('focus', () => showTooltip(btn));
        btn.addEventListener('blur', hideTooltip);
    });

    window.addEventListener('scroll', () => {
        if (activeTooltipTarget) hideTooltip();
    }, { passive: true });

    // --- Project Filtering & Highlighting ---
    let activeSkillKey = null;

    function resetProjectHighlights() {
        projectsGrid.classList.remove('is-filtered');
        projectCards.forEach(card => {
            card.classList.remove('is-filtered-out', 'is-highlighted');
            card.querySelectorAll('.project-tech span').forEach(tag => tag.classList.remove('is-matched'));
        });
    }

    const categoryTabs = Array.from(document.querySelectorAll('.category-tab[data-category]'));
    let activeCategory = 'all';

    function setActiveCategoryTab(category) {
        activeCategory = category;
        categoryTabs.forEach(tab => {
            const isMatch = category !== null && tab.dataset.category === category;
            tab.classList.toggle('is-active', isMatch);
            tab.setAttribute('aria-selected', String(isMatch));
        });
    }

    function clearFilter() {
        activeSkillKey = null;
        skillButtons.forEach(btn => {
            btn.classList.remove('is-active');
            btn.setAttribute('aria-pressed', 'false');
        });
        resetProjectHighlights();
        if (filterBar) filterBar.hidden = true;
        if (skillsClearChip) skillsClearChip.hidden = true;
        setActiveCategoryTab('all');
        pageFoldEngine?.updateNow();
    }

    function applyCategoryFilter(category) {
        activeSkillKey = null;
        skillButtons.forEach(btn => {
            btn.classList.remove('is-active');
            btn.setAttribute('aria-pressed', 'false');
        });
        if (filterBar) filterBar.hidden = true;
        if (skillsClearChip) skillsClearChip.hidden = true;
        resetProjectHighlights();
        setActiveCategoryTab(category);

        if (category === 'all') {
            projectCards.forEach(card => card.classList.add('fx-in'));
            pageFoldEngine?.updateNow();
            return;
        }

        const matchingCards = projectCards.filter(card => {
            const categories = (card.dataset.categories || '').split(',').map(c => c.trim());
            return categories.includes(category);
        });

        projectsGrid.classList.toggle('is-filtered', matchingCards.length > 0 && matchingCards.length < 3);

        projectCards.forEach(card => {
            const matched = matchingCards.includes(card);
            card.classList.toggle('is-filtered-out', !matched);
            if (matched) {
                card.classList.add('fx-in');
                void card.offsetWidth;
                card.classList.add('is-highlighted');
            }
        });

        pageFoldEngine?.updateNow();
    }

    categoryTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            applyCategoryFilter(tab.dataset.category || 'all');
        });
    });

    function applySkillFilter(btn) {
        const skillKey = btn.dataset.skill;
        if (!skillKey) return;

        // Clicking an already-active skill toggles the filter off
        if (activeSkillKey === skillKey) {
            clearFilter();
            return;
        }

        activeSkillKey = skillKey;
        hideTooltip();
        setActiveCategoryTab(null);
        if (skillsClearChip) skillsClearChip.hidden = false;

        skillButtons.forEach(b => {
            const isMatch = b === btn;
            b.classList.toggle('is-active', isMatch);
            b.setAttribute('aria-pressed', String(isMatch));
        });

        const matchingCards = projectCards.filter(card => {
            const skills = (card.dataset.skills || '').split(',').map(s => s.trim());
            return skills.includes(skillKey);
        });

        const tagMatchers = skillTagMatchers[skillKey] || [];
        resetProjectHighlights();

        if (matchingCards.length > 0) {
            const isSubset = matchingCards.length < projectCards.length;
            projectsGrid.classList.toggle('is-filtered', isSubset);

            projectCards.forEach(card => {
                const matched = matchingCards.includes(card);
                card.classList.toggle('is-filtered-out', !matched);

                if (matched) {
                    // Ensure scroll-reveal never leaves newly filtered cards invisible
                    card.classList.add('fx-in');
                    // Re-trigger subtle highlight animation
                    void card.offsetWidth;
                    card.classList.add('is-highlighted');

                    card.querySelectorAll('.project-tech span').forEach(tag => {
                        const label = tag.textContent.trim().toLowerCase();
                        if (tagMatchers.includes(label)) {
                            tag.classList.add('is-matched');
                        }
                    });
                }
            });
        }

        // Populate active filter banner
        if (filterBar && filterPill && filterMeta) {
            filterPill.textContent = '';
            const icon = btn.querySelector('.skill-icon');
            if (icon) {
                filterPill.appendChild(icon.cloneNode(true));
            }
            const labelSpan = document.createElement('span');
            labelSpan.textContent = btn.dataset.label || btn.textContent.trim();
            filterPill.appendChild(labelSpan);

            if (matchingCards.length === 0 && btn.dataset.note) {
                filterMeta.textContent = `— ${btn.dataset.note}`;
            } else if (matchingCards.length === projectCards.length) {
                filterMeta.textContent = `— Used across all ${projectCards.length} featured projects`;
            } else {
                const plural = matchingCards.length === 1 ? 'project' : 'projects';
                filterMeta.textContent = `— Highlighting ${matchingCards.length} ${plural}`;
            }

            filterBar.hidden = false;
        }

        // Smooth scroll to Featured Projects accounting for fixed navbar
        const navbarHeight = document.querySelector('.navbar')?.offsetHeight || 72;
        const destY = Math.max(0, projectsSection.getBoundingClientRect().top + window.scrollY - navbarHeight - 8);
        const allowMotion = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;

        window.scrollTo({
            top: destY,
            behavior: allowMotion ? 'smooth' : 'auto'
        });

        setTimeout(() => {
            pageFoldEngine?.updateNow();
            updateScrollNavigation(true);
        }, 450);
    }

    skillButtons.forEach(btn => {
        btn.addEventListener('click', () => applySkillFilter(btn));
    });

    filterClearBtn?.addEventListener('click', clearFilter);
    skillsClearChip?.addEventListener('click', clearFilter);

    document.addEventListener('keydown', (e) => {
        const archModal = document.getElementById('architectureModal');
        if (e.key === 'Escape' && archModal && !archModal.hidden) return;
        if (e.key === 'Escape' && (activeSkillKey || activeCategory !== 'all')) {
            clearFilter();
        }
    });
});

// ============================================================================
// Project Architecture & Case Study Modal
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
    const backdrop = document.getElementById('architectureModal');
    const closeBtn = document.getElementById('archModalClose');
    const kickerEl = document.getElementById('archModalKicker');
    const titleEl = document.getElementById('archModalTitle');
    const subtitleEl = document.getElementById('archModalSubtitle');
    const metricsEl = document.getElementById('archModalMetrics');
    const diagramEl = document.getElementById('archModalDiagram');
    const tradeoffsEl = document.getElementById('archModalTradeoffs');
    const footerEl = document.getElementById('archModalFooter');

    if (!backdrop) return;

    const architectures = {
        forensics: {
            kicker: 'AI & Computer Vision · System Architecture',
            title: 'PixelTrace — AI Media Forensics',
            subtitle: 'Zero-disk, 4-layer image authenticity verification fusing cryptographic provenance, frequency analysis, and explainable Vision Transformers.',
            metrics: [
                { value: '~180ms', label: 'End-to-End Inference' },
                { value: '100% RAM', label: 'Zero Disk Persistence' },
                { value: '4 Layers', label: 'Independent Signal Fusion' }
            ],
            pipeline: [
                { step: '01 Ingest', title: 'Next.js + FastAPI', detail: 'In-memory byte stream upload with strict MIME & payload bounds' },
                { step: '02 Signals', title: 'EXIF / C2PA + ELA', detail: 'Metadata provenance checks & JPEG recompression error maps' },
                { step: '03 Spectrum & ViT', title: '2D FFT + Swin Grad-CAM', detail: 'GAN/diffusion frequency artifacts + spatial attention heatmaps' },
                { step: '04 Verdict', title: 'Calibrated Fusion', detail: 'Weighted risk score with visual forensic overlays returned to UI' }
            ],
            tradeoffs: [
                { label: 'In-memory processing over disk temp files:', text: 'Eliminates disk I/O bottlenecks and prevents sensitive user uploads from persisting on server storage.' },
                { label: 'Multi-signal ensemble over single CNN classifier:', text: 'Single deepfake detectors overfit to generator artifacts; combining ELA, 2D FFT spectra, and Swin Transformer Grad-CAM improves resilience on unseen generators.' },
                { label: 'Explainable Grad-CAM overlays:', text: 'Surfaces exact manipulated regions alongside probability scores so reviewers can audit why an image was flagged.' }
            ],
            demoUrl: 'https://ai-image-deepfake-forensics-inspect.vercel.app',
            demoLabel: 'Live Demo ↗',
            githubUrl: 'https://github.com/garv2214/AI-Image-Deepfake-Forensics-Inspector'
        },
        searchlens: {
            kicker: 'Computer Vision & Vector Search · System Architecture',
            title: 'SearchLens — Visual Search Engine',
            subtitle: 'High-recall visual similarity engine pairing deep convolutional embeddings with approximate nearest-neighbor indexing.',
            metrics: [
                { value: '92%', label: 'Top-K Retrieval Accuracy' },
                { value: '<200ms', label: 'Average Query Latency' },
                { value: '1,000+', label: 'Indexed ResNet-50 Vectors' }
            ],
            pipeline: [
                { step: '01 Query', title: 'React Studio UI', detail: 'Drag-and-drop image query with client-side preprocessing' },
                { step: '02 Embed', title: 'ResNet-50 Backbone', detail: 'Extracts normalized 2048-D feature vectors via TensorFlow' },
                { step: '03 Index', title: 'FAISS Vector Store', detail: 'Fast L2 / cosine similarity lookup across pre-indexed catalog' },
                { step: '04 Rank', title: 'Similarity Results', detail: 'Returns top-K visually matched items with confidence scores' }
            ],
            tradeoffs: [
                { label: 'FAISS in-memory index over brute-force DB scans:', text: 'Keeps vector lookup latency sub-200ms while remaining easy to scale from thousands to millions of embeddings with IVF quantization.' },
                { label: 'Precomputed normalized ResNet-50 embeddings:', text: 'Separates offline catalog indexing from online query inference, avoiding redundant feature extraction at request time.' },
                { label: 'Decoupled React client & Python inference API:', text: 'Allows independent tuning of model batching and UI responsiveness without blocking user interactions.' }
            ],
            demoUrl: 'https://visualsearch-eqlt.onrender.com/',
            demoLabel: 'Live Demo ↗',
            githubUrl: 'https://github.com/garv2214/VISUALSEARCH'
        },
        healthai: {
            kicker: 'Federated ML & Distributed Systems · System Architecture',
            title: 'Health-AI — Federated Clinical Risk Engine',
            subtitle: 'Privacy-first emergency risk prediction combining decentralized model updates with low-latency IoT telemetry streaming.',
            metrics: [
                { value: '94.2%', label: 'Prediction Accuracy' },
                { value: '<3% FPR', label: 'False Positive Rate' },
                { value: 'Zero', label: 'Centralized Patient Data' }
            ],
            pipeline: [
                { step: '01 Edge Nodes', title: 'Local IoT Vitals', detail: 'Hospitals & devices stream telemetry over WebSockets locally' },
                { step: '02 Local Models', title: 'XGBoost + RF + LSTM', detail: 'Tabular + temporal ensemble trained on-premise without raw sharing' },
                { step: '03 Aggregation', title: 'Federated Averaging', detail: 'Only encrypted/masked model weights sync to coordinator server' },
                { step: '04 Alerts', title: 'Real-Time Risk Triage', detail: 'Threshold-calibrated emergency alerts pushed to clinician dashboard' }
            ],
            tradeoffs: [
                { label: 'Federated training over centralized data lakes:', text: 'Preserves HIPAA-style patient privacy by keeping raw clinical vitals on local nodes while still learning cross-cohort risk patterns.' },
                { label: 'Hybrid ensemble (XGBoost + RF + LSTM):', text: 'Tree models capture static clinical thresholds accurately while LSTM tracks sequential vital-sign drift, cutting false alarms below 3%.' },
                { label: 'WebSockets over HTTP polling:', text: 'Delivers continuous sub-second telemetry updates for emergency triage with minimal connection overhead.' }
            ],
            demoUrl: 'https://github.com/garv2214/Health-AI#architecture',
            demoLabel: 'Full Architecture Doc ↗',
            githubUrl: 'https://github.com/garv2214/Health-AI'
        },
        carevault: {
            kicker: 'Web3 & Decentralized Storage · System Architecture',
            title: 'CareVault — Decentralized Health Record System',
            subtitle: 'Patient-sovereign electronic health record platform combining immutable on-chain permissions with off-chain IPFS document storage.',
            metrics: [
                { value: 'On-Chain', label: 'Solidity Access Control' },
                { value: 'IPFS CID', label: 'Tamper-Resistant Storage' },
                { value: 'Break-Glass', label: 'Emergency Audit Protocol' }
            ],
            pipeline: [
                { step: '01 Auth', title: 'React + Web3 Wallet', detail: 'Role-scoped patient & clinician sessions signed via Web3.js' },
                { step: '02 Storage', title: 'Off-Chain IPFS Pinning', detail: 'Medical records stored off-chain and referenced by content hash' },
                { step: '03 Policy', title: 'Solidity Smart Contracts', detail: 'Enforces granular grant/revoke & emergency break-glass rules' },
                { step: '04 Audit', title: 'Immutable Event Log', detail: 'Every read, grant, and emergency override emits verifiable events' }
            ],
            tradeoffs: [
                { label: 'IPFS off-chain payloads + on-chain CIDs:', text: 'Storing full medical PDFs/scans on Ethereum is cost-prohibitive; anchoring cryptographic IPFS hashes on-chain keeps gas low while guaranteeing tamper detection.' },
                { label: 'Emergency break-glass contract path:', text: 'Balances strict patient ownership with real clinical emergencies by allowing time-bounded clinician access that permanently logs an audit event.' },
                { label: 'Event-driven Web3 indexing:', text: 'Provides responsive multi-user read/write synchronization across concurrent patient and doctor views.' }
            ],
            demoUrl: 'https://care-vault-ten.vercel.app',
            demoLabel: 'Live Demo ↗',
            githubUrl: 'https://github.com/garv2214/CareVault'
        }
    };

    let lastTrigger = null;

    function openArchitectureModal(projectId, triggerBtn) {
        const data = architectures[projectId];
        if (!data) return;

        lastTrigger = triggerBtn || null;
        kickerEl.textContent = data.kicker;
        titleEl.textContent = data.title;
        subtitleEl.textContent = data.subtitle;

        // Render metrics
        metricsEl.textContent = '';
        data.metrics.forEach(m => {
            const card = document.createElement('div');
            card.className = 'arch-metric-card';
            const val = document.createElement('span');
            val.className = 'arch-metric-value';
            val.textContent = m.value;
            const lbl = document.createElement('span');
            lbl.className = 'arch-metric-label';
            lbl.textContent = m.label;
            card.append(val, lbl);
            metricsEl.appendChild(card);
        });

        // Render pipeline diagram
        diagramEl.textContent = '';
        data.pipeline.forEach((node, idx) => {
            const box = document.createElement('div');
            box.className = 'arch-node';

            const step = document.createElement('span');
            step.className = 'arch-node-step';
            step.textContent = node.step;

            const title = document.createElement('strong');
            title.className = 'arch-node-title';
            title.textContent = node.title;

            const detail = document.createElement('span');
            detail.className = 'arch-node-detail';
            detail.textContent = node.detail;

            box.append(step, title, detail);
            diagramEl.appendChild(box);

            if (idx < data.pipeline.length - 1) {
                const arrow = document.createElement('span');
                arrow.className = 'arch-arrow';
                arrow.setAttribute('aria-hidden', 'true');
                arrow.textContent = '→';
                diagramEl.appendChild(arrow);
            }
        });

        // Render tradeoffs
        tradeoffsEl.textContent = '';
        data.tradeoffs.forEach(item => {
            const li = document.createElement('li');
            const strong = document.createElement('strong');
            strong.textContent = item.label;
            li.append(strong, document.createTextNode(` ${item.text}`));
            tradeoffsEl.appendChild(li);
        });

        // Render footer links
        footerEl.textContent = '';
        if (data.demoUrl) {
            const demoLink = document.createElement('a');
            demoLink.href = data.demoUrl;
            demoLink.target = '_blank';
            demoLink.rel = 'noopener noreferrer';
            demoLink.className = 'btn btn-small btn-primary';
            demoLink.textContent = data.demoLabel;
            footerEl.appendChild(demoLink);
        }

        const ghLink = document.createElement('a');
        ghLink.href = data.githubUrl;
        ghLink.target = '_blank';
        ghLink.rel = 'noopener noreferrer';
        ghLink.className = 'btn btn-small btn-outline';
        ghLink.textContent = 'View Source on GitHub ↗';
        footerEl.appendChild(ghLink);

        backdrop.hidden = false;
        document.body.style.overflow = 'hidden';
        closeBtn?.focus();
    }

    function closeArchitectureModal() {
        if (backdrop.hidden) return;
        backdrop.hidden = true;
        document.body.style.overflow = '';
        lastTrigger?.focus();
    }

    document.querySelectorAll('[data-arch-project]').forEach(btn => {
        btn.addEventListener('click', () => {
            openArchitectureModal(btn.dataset.archProject, btn);
        });
    });

    closeBtn?.addEventListener('click', closeArchitectureModal);

    backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
            closeArchitectureModal();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !backdrop.hidden) {
            closeArchitectureModal();
        }
    });
});
