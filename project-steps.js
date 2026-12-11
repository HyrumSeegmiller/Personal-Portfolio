(() => {
    const imageLinks = Array.from(document.querySelectorAll('a[href]')).filter((link) => link.querySelector('img'));
    if (!imageLinks.length) return;

    const overlay = document.createElement('div');
    overlay.className = 'image-lightbox';
    overlay.hidden = true;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');

    const panel = document.createElement('div');
    panel.className = 'image-lightbox-panel';

    const closeButton = document.createElement('button');
    closeButton.className = 'image-lightbox-close';
    closeButton.type = 'button';
    closeButton.textContent = 'Close';

    const enlargedImage = document.createElement('img');
    enlargedImage.className = 'image-lightbox-image';

    panel.append(closeButton, enlargedImage);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    let previousFocus = null;
    const closeLightbox = () => {
        overlay.hidden = true;
        document.body.classList.remove('lightbox-open');
        enlargedImage.removeAttribute('src');
        if (previousFocus) previousFocus.focus();
    };

    closeButton.addEventListener('click', closeLightbox);
    overlay.addEventListener('click', (event) => {
        if (event.target === overlay) closeLightbox();
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !overlay.hidden) closeLightbox();
    });

    imageLinks.forEach((link) => {
        link.addEventListener('click', (event) => {
            event.preventDefault();
            const image = link.querySelector('img');
            previousFocus = link;
            enlargedImage.src = link.href;
            enlargedImage.alt = image.alt;
            overlay.hidden = false;
            document.body.classList.add('lightbox-open');
            closeButton.focus();
        });
    });
})();

(() => {
    const flow = document.querySelector('.project-flow');
    const stepper = document.querySelector('.project-stepper');
    const links = flow ? Array.from(flow.querySelectorAll('.project-step-link')) : [];
    const panels = flow ? Array.from(flow.querySelectorAll('.project-step-panel')) : [];
    const progressCircle = document.querySelector('.project-step-progress');

    if (!flow || !stepper || !progressCircle || !links.length || links.length !== panels.length) return;

    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const smallScreen = window.matchMedia('(max-width: 900px)');
    const hasIntersectionObserver = 'IntersectionObserver' in window;
    const mediaLayers = panels
        .map((panel) => panel.querySelector('.project-step-media'))
        .filter(Boolean);
    const circumference = progressCircle.getTotalLength();
    let reducedMotion = motionPreference.matches;
    let currentIndex = 0;
    let frameId = 0;
    let panelObserver = null;

    progressCircle.style.strokeDasharray = `${circumference}`;
    progressCircle.style.strokeDashoffset = `${circumference}`;

    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

    const setProgress = (progress) => {
        const value = clamp(progress, 0, 1);
        progressCircle.style.strokeDashoffset = `${circumference * (1 - value)}`;
        stepper.style.setProperty('--progress-width', `${stepper.clientWidth * (2 / 3) * value}px`);
        stepper.style.setProperty('--progress-height', `${Math.max(0, stepper.clientHeight - 68) * value}px`);
    };

    const resetParallax = () => {
        stepper.style.setProperty('--parallax-y', '0px');
        mediaLayers.forEach((layer) => layer.style.setProperty('--parallax-y', '0px'));
    };

    const setCurrentStep = (index) => {
        if (index < 0 || index >= links.length) return;
        currentIndex = index;
        links.forEach((link, linkIndex) => {
            if (linkIndex === index) link.setAttribute('aria-current', 'step');
            else link.removeAttribute('aria-current');
        });
        panels.forEach((panel, panelIndex) => {
            if (panelIndex === index) panel.setAttribute('data-step-active', 'true');
            else panel.removeAttribute('data-step-active');
        });
        if (reducedMotion) setProgress(index / (links.length - 1));
    };

    flow.classList.add('project-flow--interactive');
    setCurrentStep(currentIndex);

    const activePanelAtViewportCenter = () => {
        const focusY = window.innerHeight * 0.48;
        return panels.findIndex((panel) => {
            const rect = panel.getBoundingClientRect();
            return rect.top <= focusY && rect.bottom >= focusY;
        });
    };

    const updateScrollEffects = () => {
        frameId = 0;
        if (!hasIntersectionObserver) {
            const visibleIndex = activePanelAtViewportCenter();
            if (visibleIndex !== -1) setCurrentStep(visibleIndex);
        }

        if (reducedMotion) {
            resetParallax();
            return;
        }

        const scrollY = window.scrollY;
        const firstPanel = panels[0].getBoundingClientRect();
        const lastPanel = panels[panels.length - 1].getBoundingClientRect();
        const start = scrollY + firstPanel.top - window.innerHeight * 0.5;
        const storyEnd = scrollY + lastPanel.bottom - window.innerHeight * 0.5;
        const pageEnd = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        const end = Math.min(storyEnd, pageEnd);
        const progress = end > start ? clamp((scrollY - start) / (end - start), 0, 1) : 0;
        setProgress(progress);

        if (smallScreen.matches) {
            stepper.style.setProperty('--parallax-y', '0px');
            mediaLayers.forEach((layer) => layer.style.setProperty('--parallax-y', '0px'));
            return;
        }

        const orbitOffset = Math.sin(progress * Math.PI * 2) * 4;
        stepper.style.setProperty('--parallax-y', `${orbitOffset}px`);
        mediaLayers.forEach((layer) => {
            const rect = layer.getBoundingClientRect();
            const distanceFromCenter = rect.top + rect.height / 2 - window.innerHeight / 2;
            const offset = clamp(-distanceFromCenter * 0.012, -8, 8);
            layer.style.setProperty('--parallax-y', `${offset}px`);
        });
    };

    const scheduleScrollUpdate = () => {
        if (frameId) return;
        frameId = window.requestAnimationFrame(updateScrollEffects);
    };

    const createPanelObserver = () => {
        if (!hasIntersectionObserver) return null;
        const focusBand = Math.round(window.innerHeight * 0.4);
        const observer = new IntersectionObserver((entries) => {
            const visibleEntries = entries.filter((entry) => entry.isIntersecting);
            if (!visibleEntries.length) return;

            const focusY = window.innerHeight * 0.48;
            const nearest = visibleEntries.reduce((best, entry) => {
                const rect = entry.boundingClientRect;
                const distance = rect.top <= focusY && rect.bottom >= focusY
                    ? 0
                    : Math.min(Math.abs(rect.top - focusY), Math.abs(rect.bottom - focusY));
                if (!best || distance < best.distance) return { panel: entry.target, distance };
                return best;
            }, null);
            setCurrentStep(panels.indexOf(nearest.panel));
        }, { rootMargin: `-${focusBand}px 0px -${focusBand}px 0px`, threshold: 0 });

        panels.forEach((panel) => observer.observe(panel));
        return observer;
    };

    panelObserver = createPanelObserver();

    panels.forEach((panel, index) => {
        panel.addEventListener('focusin', () => setCurrentStep(index));
    });

    const handleResize = () => {
        if (panelObserver) {
            panelObserver.disconnect();
            panelObserver = createPanelObserver();
        }
        if (reducedMotion) {
            setProgress(currentIndex / (links.length - 1));
            resetParallax();
            if (!hasIntersectionObserver) scheduleScrollUpdate();
            return;
        }
        scheduleScrollUpdate();
    };

    links.forEach((link, index) => {
        link.addEventListener('click', () => {
            setCurrentStep(index);
        });
        link.addEventListener('keydown', (event) => {
            let nextIndex;
            if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % links.length;
            else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + links.length) % links.length;
            else if (event.key === 'Home') nextIndex = 0;
            else if (event.key === 'End') nextIndex = links.length - 1;
            else return;

            event.preventDefault();
            setCurrentStep(nextIndex);
            links[nextIndex].focus({ preventScroll: true });
            history.replaceState(null, '', links[nextIndex].getAttribute('href'));
            panels[nextIndex].scrollIntoView({
                block: 'start',
                behavior: reducedMotion ? 'auto' : 'smooth'
            });
        });
    });

    window.addEventListener('scroll', scheduleScrollUpdate, { passive: true });
    window.addEventListener('resize', handleResize);
    scheduleScrollUpdate();

    const handleMotionChange = (event) => {
        reducedMotion = event.matches;
        if (reducedMotion) {
            setProgress(currentIndex / (links.length - 1));
            resetParallax();
        }
        scheduleScrollUpdate();
    };
    if (motionPreference.addEventListener) motionPreference.addEventListener('change', handleMotionChange);
    else if (motionPreference.addListener) motionPreference.addListener(handleMotionChange);

    window.addEventListener('pagehide', () => {
        window.removeEventListener('scroll', scheduleScrollUpdate);
        window.removeEventListener('resize', handleResize);
        if (panelObserver) panelObserver.disconnect();
        if (frameId) window.cancelAnimationFrame(frameId);
        if (motionPreference.removeEventListener) motionPreference.removeEventListener('change', handleMotionChange);
        else if (motionPreference.removeListener) motionPreference.removeListener(handleMotionChange);
    }, { once: true });
})();
