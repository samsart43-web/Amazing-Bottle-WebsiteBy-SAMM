/* ═══════════════════════════════════════════════════════
   MILTON — SCROLLYTELLING SCRIPT
   Smooth frame-by-frame canvas animation
   ═══════════════════════════════════════════════════════ */

// ── Configuration ────────────────────────────────────
const SEQUENCES = [
    { id: 'v1', folder: 'milton/v1', totalFrames: 128, prefix: 'ezgif-frame-', ext: '.jpg' },
    { id: 'v2', folder: 'milton/v2', totalFrames: 128, prefix: 'ezgif-frame-', ext: '.jpg' },
    { id: 'v3', folder: 'milton/v3', totalFrames: 136, prefix: 'ezgif-frame-', ext: '.jpg' },
];

/**
 * Notes on frame naming:
 * Currently expects: v1/ezgif-frame-001.jpg ... v1/ezgif-frame-128.jpg
 */

// ── State ────────────────────────────────────────────
const state = {
    currentSequence: 'v1',
    currentFrame: 1,
    targetFrame: 1, // Target for lerping
    loadedImages: {}, // Stores sequences as arrays of Image objects
    progress: 0,
    isLoaded: false,
    sectionBounds: [], // Cached locations of sections
    rafId: null,
    preloader: document.getElementById('preloader'),
    loaderFill: document.getElementById('loader-progress'),
    cursor: document.getElementById('cursor-glow')
};

/**
 * Caches the geometry of sections to avoid layout thrashing during scroll
 */
function cacheLayout() {
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    sections.forEach((section, idx) => {
        const rect = section.getBoundingClientRect();
        state.sectionBounds[idx] = {
            id: section.dataset.sequence,
            top: rect.top + scrollTop,
            bottom: rect.bottom + scrollTop,
            height: section.offsetHeight
        };
    });
}

// ── Selectors ────────────────────────────────────────
const canvas = document.getElementById('frame-canvas');
const ctx = canvas.getContext('2d');
const scrollContainer = document.getElementById('scroll-container');
const sections = document.querySelectorAll('.section');
const progressFill = document.getElementById('progress-fill');
const nav = document.getElementById('main-nav');
const navLinks = document.querySelectorAll('.nav__link');

// UI Elements for animations
const heroText = document.getElementById('hero-text');
const philosophyText = document.getElementById('philosophy-text');
const processText = document.getElementById('process-text');
const impactText = document.getElementById('impact-text');
const experienceGrid = document.getElementById('experience-grid');
const outroText = document.getElementById('outro-text');
const featuresTitle = document.getElementById('features-title');
const featureCards = document.querySelectorAll('.feature-card');
const componentsTitle = document.getElementById('components-title');
const componentCallouts = document.querySelectorAll('.component-callout');

// ── Initialization ───────────────────────────────────

/**
 * Preloads all frames for all sequences
 */
async function preloadSequences() {
    const totalToLoad = SEQUENCES.reduce((acc, s) => acc + s.totalFrames, 0);
    let loadedCount = 0;

    const loadPromises = [];

    for (const seq of SEQUENCES) {
        state.loadedImages[seq.id] = [];

        for (let i = 1; i <= seq.totalFrames; i++) {
            const frameIndex = i.toString().padStart(3, '0');
            const url = `${seq.folder}/${seq.prefix}${frameIndex}${seq.ext}`;

            const img = new Image();
            img.src = url;

            const promise = new Promise((resolve) => {
                img.onload = () => {
                    loadedCount++;
                    const progress = (loadedCount / totalToLoad) * 100;
                    if (state.loaderFill) state.loaderFill.style.width = `${progress}%`;
                    resolve();
                };
                img.onerror = () => {
                    loadedCount++;
                    resolve();
                };
            });

            loadPromises.push(promise);
            state.loadedImages[seq.id][i] = img;
        }
    }

    await Promise.all(loadPromises);

    // Initial render
    resizeCanvas();
    renderFrame();

    // Transition out preloader
    state.isLoaded = true;
    if (state.preloader) {
        state.preloader.classList.add('fade-out');
        setTimeout(() => {
            state.preloader.remove();
            document.body.classList.add('is-ready');
        }, 1000);
    }
}

function getViewportSize() {
    const vv = window.visualViewport;
    const docEl = document.documentElement;
    const layoutWidth = docEl.clientWidth || window.innerWidth;
    if (vv) {
        return {
            width: Math.min(layoutWidth, Math.ceil(vv.width)),
            height: Math.ceil(vv.height),
        };
    }
    return { width: layoutWidth, height: window.innerHeight };
}

/**
 * Resizes canvas to fill screen while maintaining aspect ratio or object-fit: cover logic
 */
function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const { width, height } = getViewportSize();
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    renderFrame();
}

/**
 * Draws the current frame to the canvas
 */
function renderFrame() {
    const sequence = state.loadedImages[state.currentSequence];
    if (!sequence) return;

    // Use floor for frame index and ensure it's within bounds
    const frameIdx = Math.floor(state.currentFrame);
    const img = sequence[frameIdx] || sequence[1]; 
    if (!img || !img.complete) return;

    // "Cover" logic for canvas
    const canvasWidth = canvas.width;
    const canvasHeight = canvas.height;
    const imgWidth = img.width;
    const imgHeight = img.height;

    const ratio = Math.max(canvasWidth / imgWidth, canvasHeight / imgHeight);
    const newWidth = imgWidth * ratio;
    const newHeight = imgHeight * ratio;

    const x = (canvasWidth - newWidth) / 2;
    const y = (canvasHeight - newHeight) / 2;

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    ctx.drawImage(img, x, y, newWidth, newHeight);
}

// ── Scroll Handling ──────────────────────────────────
function handleScroll() {
    if (!state.isLoaded) return;
    updateOnScroll();
}

/**
 * Global animation loop for buttery smooth playback (Lerp)
 */
function animate() {
    // Lerp frame for organic motion
    const frameDelta = state.targetFrame - state.currentFrame;
    
    // Only update and render if there's a significant difference to save battery/perf
    if (Math.abs(frameDelta) > 0.01) {
        state.currentFrame += frameDelta * 0.15; // Smooth factor
        renderFrame();
    }

    requestAnimationFrame(animate);
}

function updateOnScroll() {
    const scrollY = window.pageYOffset || document.documentElement.scrollTop;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const scrollPercent = scrollY / maxScroll;
    
    // Update global progress
    const progressFill = document.getElementById('global-progress');
    if (progressFill) {
        progressFill.style.transform = `scaleX(${scrollPercent})`;
    }

    // Toggle Nav Style
    if (scrollY > 50) {
        nav.classList.add('scrolled');
    } else {
        nav.classList.remove('scrolled');
    }

    let found = false;

    // Canvas fading logic
    const lastBound = state.sectionBounds[state.sectionBounds.length - 1];
    if (lastBound && scrollY >= lastBound.top - 50) {
        canvas.style.opacity = Math.max(0, 1 - (scrollY - lastBound.top) / (window.innerHeight * 0.5));
    } else {
        canvas.style.opacity = '1';
    }

    // Determine current sequence and target frame from cached bounds
    for (const bound of state.sectionBounds) {
        if (scrollY >= bound.top - 10 && scrollY < bound.bottom + 10) {
            const seqId = bound.id;
            
            if (seqId === 'outro') {
                outroText.classList.add('visible');
                state.currentSequence = 'v3';
                state.targetFrame = SEQUENCES.find(s => s.id === 'v3').totalFrames;
                updateActiveNavLink(seqId);
                found = true;
                break;
            } else {
                outroText.classList.remove('visible');
            }

            const isV1Split = ['v1', 'v1-extra', 'process'].includes(seqId);
            const isV2Split = ['v2', 'experience', 'impact'].includes(seqId);
            
            let sequenceKey = seqId;
            if (isV1Split) sequenceKey = 'v1';
            if (isV2Split) sequenceKey = 'v2';
            
            const realSeqDef = SEQUENCES.find(s => s.id === sequenceKey);
            state.currentSequence = realSeqDef.id;
            
            const progressInSection = Math.max(0, Math.min(1, (scrollY - bound.top) / bound.height));

            if (seqId === 'v1') {
                state.targetFrame = 1 + (progressInSection * 41);
            } else if (seqId === 'v1-extra') {
                state.targetFrame = 43 + (progressInSection * 41);
            } else if (seqId === 'process') {
                state.targetFrame = 85 + (progressInSection * 43);
            } else if (seqId === 'v2') {
                state.targetFrame = 1 + (progressInSection * 49);
            } else if (seqId === 'experience') {
                state.targetFrame = 51 + (progressInSection * 39);
            } else if (seqId === 'impact') {
                state.targetFrame = 91 + (progressInSection * 37);
            } else {
                state.targetFrame = 1 + (progressInSection * (realSeqDef.totalFrames - 1));
            }

            updateActiveNavLink(seqId);
            handleSequentialAnimations(seqId, progressInSection);
            found = true;
            break;
        }
    }

    if (!found && scrollY < 100) {
        state.currentSequence = SEQUENCES[0].id;
        state.targetFrame = 1;
        updateActiveNavLink(SEQUENCES[0].id);
        handleSequentialAnimations(SEQUENCES[0].id, 0);
    }
}

/**
 * Updates navigation link active state
 */
function updateActiveNavLink(id) {
    navLinks.forEach(link => {
        if (link.dataset.section === id) {
            link.classList.add('active');
        } else {
            link.classList.remove('active');
        }
    });
}

/**
 * Logic for fadin/out text and elements based on scroll progress
 */
function handleSequentialAnimations(seqId, progress) {

    // V1: Hero Section
    if (seqId === 'v1') {
        // Fade hero text out as we scroll deep into v1
        if (progress > 0.7) {
            heroText.classList.add('fade-out');
        } else {
            heroText.classList.remove('fade-out');
        }
    }

    // V1 Extra: Philosophy Section
    if (seqId === 'v1-extra') {
        if (progress > 0.02 && progress < 0.98) {
            philosophyText.classList.add('visible');
        } else {
            philosophyText.classList.remove('visible');
        }
    }

    // Process Section
    if (seqId === 'process') {
        if (progress > 0.05 && progress < 0.95) {
            processText.classList.add('visible');
        } else {
            processText.classList.remove('visible');
        }
    }

    // V2: Features Section
    if (seqId === 'v2') {
        // Title appears early
        if (progress > 0.05) featuresTitle.classList.add('visible');
        else featuresTitle.classList.remove('visible');

        // Cards appear sequentially
        featureCards.forEach((card, idx) => {
            const threshold = 0.15 + (idx * 0.2); // Spaced out more
            if (progress > threshold) card.classList.add('visible');
            else card.classList.remove('visible');
        });
    }

    // Impact Section
    if (seqId === 'impact') {
        if (progress > 0.1 && progress < 0.9) {
            impactText.classList.add('visible');
        } else {
            impactText.classList.remove('visible');
        }
    }

    // Experience Section
    if (seqId === 'experience') {
        if (progress > 0.1 && progress < 0.9) {
            experienceGrid.classList.add('visible');
        } else {
            experienceGrid.classList.remove('visible');
        }
    }

    // V3: Components Section
    if (seqId === 'v3') {
        if (progress > 0.05) componentsTitle.classList.add('visible');
        else componentsTitle.classList.remove('visible');

        componentCallouts.forEach((callout, idx) => {
            const threshold = 0.15 + (idx * 0.2); // Spaced out more
            if (progress > threshold) callout.classList.add('visible');
            else callout.classList.remove('visible');
        });
    }
}

// ── UI Events ────────────────────────────────────────

const hamburger = document.getElementById('nav-hamburger');
const mobileMenu = document.getElementById('mobile-menu');

hamburger.addEventListener('click', () => {
    hamburger.classList.toggle('open');
    mobileMenu.classList.toggle('open');
    document.body.style.overflow = mobileMenu.classList.contains('open') ? 'hidden' : 'auto';
});

// Close mobile menu on link click
document.querySelectorAll('.mobile-menu__link').forEach(link => {
    link.addEventListener('click', () => {
        hamburger.classList.remove('open');
        mobileMenu.classList.remove('open');
        document.body.style.overflow = 'auto';
    });
});

// ── Cursor / Interactive Logic ────────────────────────
function initCursor() {
    if (!state.cursor) return;

    window.addEventListener('mousemove', (e) => {
        const { clientX, clientY } = e;
        state.cursor.style.left = `${clientX}px`;
        state.cursor.style.top = `${clientY}px`;
    });

    // Hide glow when mouse leaves window
    document.addEventListener('mouseleave', () => {
        state.cursor.style.opacity = '0';
    });
    document.addEventListener('mouseenter', () => {
        state.cursor.style.opacity = '0.6';
    });
}

// ── Execution ────────────────────────────────────────
function onViewportResize() {
    cacheLayout();
    resizeCanvas();
    renderFrame();
}

let viewportResizeScheduled = false;
function scheduleViewportResize() {
    if (viewportResizeScheduled) return;
    viewportResizeScheduled = true;
    requestAnimationFrame(() => {
        viewportResizeScheduled = false;
        onViewportResize();
    });
}

window.addEventListener('resize', scheduleViewportResize);
if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', scheduleViewportResize);
    window.visualViewport.addEventListener('scroll', scheduleViewportResize);
}

window.addEventListener('scroll', handleScroll, { passive: true });

async function init() {
    initCursor();
    await preloadSequences();
    cacheLayout();
    updateOnScroll(); // Set initial state
    animate(); // Start smooth loop
}

init();
