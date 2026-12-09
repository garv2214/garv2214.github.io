// Mobile Navigation Toggle
const hamburger = document.querySelector('.hamburger');
const navMenu = document.querySelector('.nav-menu');

if (hamburger && navMenu) {
    hamburger.addEventListener('click', () => {
        const isOpen = hamburger.classList.toggle('active');
        navMenu.classList.toggle('active', isOpen);
        hamburger.setAttribute('aria-expanded', String(isOpen));
    });
}

// Close mobile menu when clicking on a link
document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', () => {
        if (hamburger && navMenu) {
            hamburger.classList.remove('active');
            navMenu.classList.remove('active');
            hamburger.setAttribute('aria-expanded', 'false');
        }
    });
});

// Smooth scrolling for navigation links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        const href = this.getAttribute('href');
        if (!href || href === '#') return;
        const target = document.querySelector(href);
        if (target) {
            e.preventDefault();
            target.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
    });
});

// Navbar state & active navigation link highlighting on scroll
const navbar = document.querySelector('.navbar');
const sections = document.querySelectorAll('section[id]');
const navLinks = document.querySelectorAll('.nav-link');

function handleScrollState() {
    if (navbar) {
        navbar.classList.toggle('scrolled', window.scrollY > 50);
    }

    let current = 'home';
    sections.forEach(section => {
        const sectionTop = section.offsetTop;
        if (window.scrollY >= sectionTop - 220) {
            current = section.getAttribute('id');
        }
    });

    navLinks.forEach(link => {
        link.classList.toggle('active', link.getAttribute('href') === `#${current}`);
    });
}

window.addEventListener('scroll', handleScrollState, { passive: true });
document.addEventListener('DOMContentLoaded', handleScrollState);

// Interactive Amber-Highlight Skills Accordion + Find-in-Page Support
document.addEventListener('DOMContentLoaded', () => {
    const accordion = document.getElementById('skillsAccordion');
    const toggleAllBtn = document.getElementById('toggleAllSkills');
    if (!accordion) return;

    const categories = Array.from(accordion.querySelectorAll('.skill-category'));

    function setCategoryOpen(category, open) {
        const trigger = category.querySelector('.skill-trigger');
        const panel = category.querySelector('.skill-panel');
        category.classList.toggle('is-open', open);
        if (trigger) {
            trigger.setAttribute('aria-expanded', String(open));
        }
        if (panel) {
            if (open) {
                panel.removeAttribute('hidden');
            } else {
                panel.setAttribute('hidden', 'until-found');
            }
        }
    }

    function syncToggleAllState() {
        if (!toggleAllBtn) return;
        const allOpen = categories.every(cat => cat.classList.contains('is-open'));
        toggleAllBtn.setAttribute('aria-expanded', String(allOpen));
        const label = toggleAllBtn.querySelector('.toggle-skills-label');
        if (label) {
            label.textContent = allOpen ? 'Collapse All' : 'Expand All';
        }
    }

    categories.forEach(category => {
        const trigger = category.querySelector('.skill-trigger');
        const panel = category.querySelector('.skill-panel');

        if (trigger) {
            trigger.addEventListener('click', () => {
                const isOpen = category.classList.contains('is-open');
                setCategoryOpen(category, !isOpen);
                syncToggleAllState();
            });
        }

        if (panel) {
            panel.addEventListener('beforematch', () => {
                setCategoryOpen(category, true);
                syncToggleAllState();
            });
        }
    });

    if (toggleAllBtn) {
        toggleAllBtn.addEventListener('click', () => {
            const shouldExpand = toggleAllBtn.getAttribute('aria-expanded') !== 'true';
            categories.forEach(category => setCategoryOpen(category, shouldExpand));
            syncToggleAllState();
        });
    }

    syncToggleAllState();
});

// Enhanced Contact Form Handling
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

// Subtle scroll-reveal entrance animations (respecting reduced motion)
document.addEventListener('DOMContentLoaded', () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

    const animatedElements = document.querySelectorAll('.project-card, .stat, .experience-card, .resume-info');
    animatedElements.forEach(el => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(22px)';
        el.style.transition = 'opacity 0.55s ease, transform 0.55s ease, border-color 0.3s ease';
        observer.observe(el);
    });
});

// Resume Download Feedback
document.addEventListener('DOMContentLoaded', () => {
    const resumeDownloadBtn = document.querySelector('.resume-actions .btn-primary');
    const resumeViewBtn = document.querySelector('.resume-actions .btn-secondary');

    if (resumeDownloadBtn) {
        resumeDownloadBtn.addEventListener('click', function () {
            const originalText = this.innerHTML;
            this.innerHTML = '<i class="fas fa-check"></i> Downloaded!';
            setTimeout(() => {
                this.innerHTML = originalText;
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
