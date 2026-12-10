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
            const clickable = e.target.closest('.nav-link, .nav-logo a, .nav-contact-outline, .hero-scroll-cue, .btn, .hero-icon-link, .social-link, .hamburger');
            if (clickable) {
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
const sectionOrder = ['home', 'about', 'experience', 'skills', 'projects', 'resume', 'contact'];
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
