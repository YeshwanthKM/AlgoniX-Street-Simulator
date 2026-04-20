// landing.js - Frontend interactions for AlgoniX Landing Page

document.addEventListener('DOMContentLoaded', () => {
    // 1. Theme Configuration
    const themeSwitch = document.getElementById('theme-switch');
    
    // Initialize theme based on localStorage to sync with simulation app
    const savedTheme = localStorage.getItem('algonix-theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    if (themeSwitch) {
        themeSwitch.checked = (savedTheme === 'dark');
    }

    // Handle Theme Toggle
    if (themeSwitch) {
        themeSwitch.addEventListener('change', (e) => {
            const theme = e.target.checked ? 'dark' : 'light';
            document.documentElement.setAttribute('data-theme', theme);
            localStorage.setItem('algonix-theme', theme);
        });
    }

    // 2. Sticky Navbar Scroll Effect
    const nav = document.querySelector('.landing-nav');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            nav.classList.add('scrolled');
        } else {
            nav.classList.remove('scrolled');
        }
    });

    // 3. Scroll Reveal Animations (Intersection Observer)
    const observerOptions = {
        root: null,
        rootMargin: '0px',
        threshold: 0.15
    };

    const fadeObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);

    document.querySelectorAll('.fade-up').forEach(element => {
        fadeObserver.observe(element);
    });

    // 4. Animated Number Counters
    const animateValue = (obj, start, end, duration, prefix = '', suffix = '') => {
        let startTimestamp = null;
        const step = (timestamp) => {
            if (!startTimestamp) startTimestamp = timestamp;
            const progress = Math.min((timestamp - startTimestamp) / duration, 1);
            // using easeOut effect
            const easeProgress = 1 - Math.pow(1 - progress, 3);
            const current = Math.floor(easeProgress * (end - start) + start);
            obj.innerHTML = `${prefix}${current}${suffix}`;
            if (progress < 1) {
                window.requestAnimationFrame(step);
            } else {
                obj.innerHTML = `${prefix}${end}${suffix}`;
            }
        };
        window.requestAnimationFrame(step);
    };

    const counterObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const targetEnd = parseInt(entry.target.getAttribute('data-target'));
                const prefix = entry.target.getAttribute('data-prefix') || '';
                const suffix = entry.target.getAttribute('data-suffix') || '';
                
                animateValue(entry.target, 0, targetEnd, 2000, prefix, suffix);
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);

    document.querySelectorAll('.stat-counter').forEach(counter => {
        counterObserver.observe(counter);
    });

    // 5. Custom Cursor & Glow Effect
    const customCursor = document.getElementById('custom-cursor');
    const cursorGlow = document.getElementById('cursor-glow');

    if (customCursor && cursorGlow) {
        let mouseX = window.innerWidth / 2;
        let mouseY = window.innerHeight / 2;
        let glowX = mouseX;
        let glowY = mouseY;

        // Track raw coordinates immediately
        window.addEventListener('mousemove', (e) => {
            mouseX = e.clientX;
            mouseY = e.clientY;
        });

        // 60FPS Smooth render loop
        const renderCursor = () => {
            // Instantly snap the tiny dot to the mouse for zero latency
            customCursor.style.transform = `translate(calc(${mouseX}px - 50%), calc(${mouseY}px - 50%))`;
            
            // Smoothly interpolate (lerp) the massive aura behind it
            glowX += (mouseX - glowX) * 0.12;
            glowY += (mouseY - glowY) * 0.12;
            cursorGlow.style.transform = `translate(${glowX}px, ${glowY}px)`;

            requestAnimationFrame(renderCursor);
        };
        requestAnimationFrame(renderCursor); // Start loop

        // Hover states for cursor
        document.querySelectorAll('a, button, .feature-card, .showcase-visual').forEach(el => {
            el.addEventListener('mouseenter', () => {
                customCursor.style.width = '16px';
                customCursor.style.height = '16px';
                customCursor.style.background = 'transparent';
                customCursor.style.border = '2px solid var(--accent-primary)';
            });
            el.addEventListener('mouseleave', () => {
                customCursor.style.width = '6px';
                customCursor.style.height = '6px';
                customCursor.style.background = 'var(--accent-primary)';
                customCursor.style.border = 'none';
            });
        });
    }
});
