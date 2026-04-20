/**
 * Smart Street Lighting Planner - Core Logic
 */

// 1. Monthly Datasets: Time (hour) -> Daylight Intensity (0-100)
const MONTHLY_DATASETS = {
    'January': [
        { time: 0, intensity: 0 }, { time: 5, intensity: 0 }, { time: 8, intensity: 20 },
        { time: 10, intensity: 50 }, { time: 12, intensity: 65 }, { time: 14, intensity: 50 },
        { time: 16, intensity: 20 }, { time: 18, intensity: 0 }, { time: 23, intensity: 0 }
    ],
    'March': [
        { time: 0, intensity: 0 }, { time: 4, intensity: 0 }, { time: 7, intensity: 30 },
        { time: 10, intensity: 70 }, { time: 13, intensity: 85 }, { time: 16, intensity: 70 },
        { time: 19, intensity: 20 }, { time: 21, intensity: 0 }, { time: 23, intensity: 0 }
    ],
    'June': [
        { time: 0, intensity: 0 }, { time: 4, intensity: 10 }, { time: 6, intensity: 40 },
        { time: 9, intensity: 80 }, { time: 12, intensity: 100 }, { time: 15, intensity: 90 },
        { time: 19, intensity: 40 }, { time: 21, intensity: 10 }, { time: 23, intensity: 0 }
    ],
    'September': [
        { time: 0, intensity: 0 }, { time: 4, intensity: 0 }, { time: 7, intensity: 25 },
        { time: 10, intensity: 65 }, { time: 13, intensity: 80 }, { time: 16, intensity: 65 },
        { time: 19, intensity: 15 }, { time: 21, intensity: 0 }, { time: 23, intensity: 0 }
    ],
    'December': [
        { time: 0, intensity: 0 }, { time: 6, intensity: 0 }, { time: 9, intensity: 15 },
        { time: 12, intensity: 45 }, { time: 15, intensity: 35 }, { time: 17, intensity: 5 },
        { time: 19, intensity: 0 }, { time: 23, intensity: 0 }
    ]
};

// 2. Application State
let state = {
    spacing: 171,         
    manualBrightness: 100, 
    time: 22,            
    currentMonth: 'January', 
    faultyLights: [],    
    roadWidth: 800,      // Safe non-zero default until layout computes
    autoBrightness: 100, 
    finalBrightness: 100,
    isManualMode: false,
    isPerfectMode: true
};

// 3. Elements
const svg = document.getElementById('simulation-svg');
const lightsGroup = document.getElementById('lights-container');
const polesGroup = document.getElementById('poles-container');
const indicatorsGroup = document.getElementById('indicators-container');

// Sliders & Selectors
const spacingSlider = document.getElementById('spacing-slider');
const brightnessSlider = document.getElementById('brightness-slider');
const timeSlider = document.getElementById('time-slider');
const monthSelect = document.getElementById('month-select');

// Values
const spacingVal = document.getElementById('spacing-val');
const brightnessVal = document.getElementById('brightness-val');
const timeVal = document.getElementById('time-val');
const powerStat = document.getElementById('power-value');
const coverageStat = document.getElementById('coverage-value');
const themeSwitch = document.getElementById('theme-switch');

// Deleted Buttons

/**
 * Initialize the application
 */
function init() {
    try {
        renderDaylightTable();
        setupEventListeners();

        // First render immediately using fallback roadWidth=800
        updateRoadWidth();
        drawDaylightGraph();
        updateSimulation();

        // Then re-render after layout is computed to get the true width
        setTimeout(() => {
            try {
                updateRoadWidth();
                updateSimulation();
                drawDaylightGraph();
            } catch(e2) {
                showError('setTimeout render: ' + e2.message);
            }
        }, 100);

        window.addEventListener('resize', () => {
            updateRoadWidth();
            updateSimulation();
            drawDaylightGraph();
        });
    } catch(e) {
        showError('init() crash: ' + e.message + ' | stack: ' + e.stack);
    }
}

function showError(msg) {
    console.error('[AlgoniX]', msg);
    // Display error visually inside simulation for easy debugging
    const el = document.getElementById('lights-container');
    if (el) {
        const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        t.setAttribute('x', '20'); t.setAttribute('y', '60');
        t.setAttribute('fill', '#ef4444'); t.setAttribute('font-size', '12');
        t.textContent = msg.substring(0, 120);
        el.appendChild(t);
    }
}


/**
 * Handle window resize / road width update
 */
function updateRoadWidth() {
    const container = document.querySelector('.road-view') || svg.parentElement;
    const w = svg.clientWidth
        || svg.getBoundingClientRect().width
        || (container ? container.clientWidth : 0)
        || window.innerWidth - 100; // Ultimate fallback: use viewport width
    if (w > 0) state.roadWidth = w;
    svg.setAttribute('viewBox', `0 0 ${state.roadWidth} 300`);
}

/**
 * Sync lighting logic with daylight dataset
 */
function getAutoBrightness(hour) {
    const dataset = MONTHLY_DATASETS[state.currentMonth];
    
    // Smooth linear interpolation between the closest dataset points
    let p1 = dataset[0];
    let p2 = dataset[dataset.length - 1];

    for (let i = 0; i < dataset.length - 1; i++) {
        if (hour >= dataset[i].time && hour <= dataset[i+1].time) {
            p1 = dataset[i];
            p2 = dataset[i+1];
            break;
        }
    }

    const t = (hour - p1.time) / (p2.time - p1.time || 1);
    const daylightIntensity = p1.intensity + t * (p2.intensity - p1.intensity);

    // Continuous Smart Logic: Inverse linear map
    // We want 100% brightness when intensity < 20%
    // We want 0% brightness when intensity > 70%
    // Linear scale in between
    if (daylightIntensity < 20) return 100;
    if (daylightIntensity > 70) return 0;
    
    // Map 20..70 to 100..0
    const factor = (daylightIntensity - 20) / (70 - 20);
    return 100 - (factor * 100);
}

/**
 * Update the visual simulation
 */
function updateEnvironment() {
    const sky = document.getElementById('sky-bg');
    if (!sky) return;

    const h = state.time;
    // Monochromatic / Warm palette for sunlight transition (Black -> Sandal White -> Black)
    const stopColors = [
        { h: 0, c: [15, 23, 42] },   // Deep Night
        { h: 6, c: [15, 23, 42] },  // End of Night
        { h: 9, c: [135, 130, 120] },// Mid-Morning (Warm grey transition)
        { h: 12, c: [255, 248, 220] },// Peak Sunlight (Sandal / Creamy Bright White)
        { h: 15, c: [135, 130, 120] },// Mid-Afternoon (Warm grey transition)
        { h: 18, c: [15, 23, 42] },  // Dusk / Start of Night
        { h: 24, c: [15, 23, 42] }   // Deep Night
    ];

    let c1 = stopColors[0];
    let c2 = stopColors[1];
    
    for (let i = 0; i < stopColors.length - 1; i++) {
        if (h >= stopColors[i].h && h <= stopColors[i+1].h) {
            c1 = stopColors[i];
            c2 = stopColors[i+1];
            break;
        }
    }
    
    // Smooth, continuous RGB interpolation
    let ratio = Math.max(0, Math.min(1, (h - c1.h) / (c2.h - c1.h)));
    if (c2.h === c1.h) ratio = 0;
    
    const r = Math.round(c1.c[0] + (c2.c[0] - c1.c[0]) * ratio);
    const g = Math.round(c1.c[1] + (c2.c[1] - c1.c[1]) * ratio);
    const b = Math.round(c1.c[2] + (c2.c[2] - c1.c[2]) * ratio);
    
    sky.setAttribute('fill', `rgb(${r},${g},${b})`);
}

function updateSimulation() {
    // 1. Update State
    state.autoBrightness = getAutoBrightness(state.time);
    
    // DUAL-MODE LOGIC:
    let targetBrightness = state.autoBrightness;
    
    if (state.isPerfectMode) {
        // Perfect Mode: Spacing is locked to mathematically perfect geometry (zero spots).
        // Brightness dynamically follows the atmospheric timeline for adaptive dimming.
        targetBrightness = state.autoBrightness;
        state.manualBrightness = Math.round(targetBrightness);
        
        // Exact mathematical alignment for 80px radius cones touching perfectly (160m spacing)
        state.spacing = 160; 
        
        if (brightnessSlider) brightnessSlider.value = state.manualBrightness;
        if (spacingSlider) spacingSlider.value = state.spacing;
        
        // Visual feedback for locked optimization
        document.querySelectorAll('.control-item')[0].classList.add('disabled'); // Spacing
        document.querySelectorAll('.control-item')[1].classList.add('disabled'); // Brightness
    } else {
        // Manual Mode: Configuration is completely unlocked. 
        // Sliders can be adjusted freely to explore overlaps or dark gaps.
        targetBrightness = state.manualBrightness;
        
        document.querySelectorAll('.control-item')[0].classList.remove('disabled');
        document.querySelectorAll('.control-item')[1].classList.remove('disabled');
    }
    
    state.finalBrightness = Math.round(targetBrightness); 
    
    // 2. Update Environment
    updateEnvironment();
    
    // 3. Update Controls Text
    spacingVal.textContent = `${state.spacing}m`;
    brightnessVal.textContent = `${state.manualBrightness}%`;
    timeVal.textContent = `${state.time.toString().padStart(2, '0')}:00`;

    // 4. Update Brightness Status Indicator (Now runs in both modes)
    const brightnessStatus = document.getElementById('simulation-brightness-status');
    if (brightnessStatus) {
        const ideal = Math.round(state.autoBrightness);
        const diff = state.manualBrightness - ideal;
        
        let iconHtml = '';
        if (state.isPerfectMode) {
            iconHtml = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m2 9 3-3 3 3"/><path d="M13 18H7a2 2 0 0 1-2-2V6"/><path d="m22 15-3 3-3-3"/><path d="M11 6h6a2 2 0 0 1 2 2v10"/></svg>`;
            brightnessStatus.innerHTML = `${iconHtml} <span style="color: var(--success);">Automated Ideal: ${ideal}%</span>`;
        } else {
            if (diff > 5) {
                iconHtml = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>`;
                brightnessStatus.innerHTML = `${iconHtml} <span style="color: var(--warning);">+${diff}% Energy Waste</span>`;
            } else if (diff < -5) {
                iconHtml = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
                brightnessStatus.innerHTML = `${iconHtml} <span style="color: var(--danger);">${diff}% Too Dim (Unsafe)</span>`;
            } else {
                iconHtml = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
                brightnessStatus.innerHTML = `${iconHtml} <span style="color: var(--success);">Perfectly Synced</span>`;
            }
        }
        brightnessStatus.style.display = 'flex';
    }

    // 5. Clear existing SVGs
    lightsGroup.innerHTML = '';
    polesGroup.innerHTML = '';
    indicatorsGroup.innerHTML = '';

    // Tighter Physics Geometry (80px instead of 120px): 
    // This physically narrows the beam angle, naturally bringing the poles closer together (160m spacing)
    // which results in exactly 5 lights appearing on a standard-width monitor.
    const currentRadius = 80; 
    const numLights = Math.floor(state.roadWidth / state.spacing) + 1;
    const startX = (state.roadWidth - (numLights - 1) * state.spacing) / 2;

    let activeLightsCount = 0;

    for (let i = 0; i < numLights; i++) {
        const x = startX + i * state.spacing;
        const y = 220; // Road height
        const isFaulty = state.faultyLights.includes(i);
        
        // Draw Pole
        const pole = document.createElementNS("http://www.w3.org/2000/svg", "line");
        pole.setAttribute("x1", x);
        pole.setAttribute("y1", y);
        pole.setAttribute("x2", x);
        pole.setAttribute("y2", y - 60);
        pole.setAttribute("stroke", isFaulty ? "#333" : "#64748b");
        pole.setAttribute("stroke-width", "4");
        polesGroup.appendChild(pole);

        // Draw Bulb (Warmer color for active)
        const bulb = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        bulb.setAttribute("cx", x);
        bulb.setAttribute("cy", y - 60);
        bulb.setAttribute("r", "6");
        bulb.setAttribute("fill", isFaulty ? "var(--danger)" : (state.finalBrightness > 0 ? "#fff9c4" : "#475569"));
        polesGroup.appendChild(bulb);

        if (!isFaulty && state.finalBrightness > 0) {
            activeLightsCount++;
            
            // 1. Conical Beam (Atmospheric)
            const beam = document.createElementNS("http://www.w3.org/2000/svg", "path");
            const beamPath = `M ${x - 4},180 L ${x + 4},180 L ${x + currentRadius},240 L ${x - currentRadius},240 Z`;
            beam.setAttribute("d", beamPath);
            beam.setAttribute("fill", "url(#beamGradient)");
            beam.setAttribute("opacity", (state.finalBrightness / 100) * 0.4);
            beam.setAttribute("filter", "url(#soft-glow)");
            lightsGroup.appendChild(beam);

            // 2. Road Pool (On-ground illumination)
            const pool = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
            pool.setAttribute("cx", x);
            pool.setAttribute("cy", 240);
            pool.setAttribute("rx", currentRadius);
            pool.setAttribute("ry", "10"); // Perspective thin ellipse
            pool.setAttribute("fill", "url(#roadPool)");
            pool.setAttribute("opacity", (state.finalBrightness / 100) * 0.8);
            pool.setAttribute("filter", "url(#soft-glow)");
            lightsGroup.appendChild(pool);
        }
    }

    // Add Gradients if not exist (Warmer, wider light)
    if (!document.getElementById('lightGradient')) {
        const defs = svg.querySelector('defs');
        const radialGradient = document.createElementNS("http://www.w3.org/2000/svg", "radialGradient");
        radialGradient.setAttribute("id", "lightGradient");
        radialGradient.innerHTML = `
            <stop offset="0%" stop-color="#fffde7" stop-opacity="0.8" />
            <stop offset="60%" stop-color="#fff9c4" stop-opacity="0.2" />
            <stop offset="100%" stop-color="#fff9c4" stop-opacity="0" />
        `;
        defs.append(radialGradient);
    }

    // Indicators logic (Zones)
    calculateZones(startX, numLights, currentRadius);

    // Update Stats
    const power = (activeLightsCount / (numLights || 1)) * (state.finalBrightness);
    powerStat.textContent = `${Math.round(power)}%`;
    highlightTableRow();
}

/**
 * Calculate dark and overlapping zones
 */
function calculateZones(startX, numLights, radius) {
    if (radius <= 0) {
        coverageStat.textContent = `0%`;
        return;
    }

    let coveredWidth = 0;
    const roadY = 220;

    // Detect Overlaps and Gaps
    for (let i = 0; i < numLights - 1; i++) {
        const x1 = startX + i * state.spacing;
        const x2 = startX + (i + 1) * state.spacing;
        
        const dist = x2 - x1;
        const coverageEnd1 = x1 + radius;
        const coverageStart2 = x2 - radius;

        // Overlap exists if the end of light 1 is significantly further than the start of light 2
        const TOLERANCE = 3; // px tolerance to prevent flickering
        if (coverageEnd1 > coverageStart2 + TOLERANCE) {
            const overlapWidth = coverageEnd1 - coverageStart2;
            const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
            rect.setAttribute("x", coverageStart2);
            rect.setAttribute("y", roadY); 
            rect.setAttribute("width", overlapWidth);
            rect.setAttribute("height", "8"); 
            rect.setAttribute("fill", "var(--accent-primary)");
            rect.setAttribute("opacity", "0.8");
            indicatorsGroup.appendChild(rect);
        }

        // Dark Zone detection with tolerance
        if (coverageEnd1 < coverageStart2 - TOLERANCE) {
            const darkWidth = coverageStart2 - coverageEnd1;
            const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
            rect.setAttribute("x", coverageEnd1);
            rect.setAttribute("y", roadY); 
            rect.setAttribute("width", darkWidth);
            rect.setAttribute("height", "8"); 
            rect.setAttribute("fill", "var(--danger)");
            rect.setAttribute("opacity", "0.8");
            indicatorsGroup.appendChild(rect);
        }
    }
    
    // Simple coverage calculation
    const coveragePerLight = Math.min(state.spacing, radius * 2);
    const totalCoverage = Math.min(100, (coveragePerLight * numLights / state.roadWidth) * 100);
    coverageStat.textContent = `${Math.round(totalCoverage)}%`;
}

/**
 * Event Listeners
 */
function setupEventListeners() {
    // Mode Toggles
    const modePerfect = document.getElementById('mode-perfect');
    const modeManual = document.getElementById('mode-manual');

    modePerfect.addEventListener('click', () => {
        state.isPerfectMode = true;
        modePerfect.classList.add('active');
        modeManual.classList.remove('active');
        state.isManualMode = false; // Reset overrides
        updateSimulation();
    });

    modeManual.addEventListener('click', () => {
        state.isPerfectMode = false;
        modeManual.classList.add('active');
        modePerfect.classList.remove('active');
        updateSimulation();
    });

    spacingSlider.addEventListener('input', (e) => {
        state.spacing = parseInt(e.target.value);
        updateSimulation();
    });

    brightnessSlider.addEventListener('input', (e) => {
        state.manualBrightness = parseInt(e.target.value);
        state.isManualMode = true; // Enter manual mode
        updateSimulation();
    });

    timeSlider.addEventListener('input', (e) => {
        state.time = parseInt(e.target.value);
        state.isManualMode = false; // Return to auto sync mode
        updateSimulation();
    });

    monthSelect.addEventListener('change', (e) => {
        state.currentMonth = e.target.value;
        renderDaylightTable();
        updateSimulation();
    });

    themeSwitch.addEventListener('change', (e) => {
        const theme = e.target.checked ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', theme);
        drawDaylightGraph(); // Refresh graph colors
    });

    // Optimize button was replaced by intelligent Perfect Mode logic.
}

/**
 * Line Graph for Daylight Trend
 */
function drawDaylightGraph() {
    const canvas = document.getElementById('daylight-graph');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    
    // Get colors from CSS variables
    const style = getComputedStyle(document.documentElement);
    const accentColor = style.getPropertyValue('--accent-primary').trim();
    const textColor = style.getPropertyValue('--text-secondary').trim();
    const gridColor = style.getPropertyValue('--border-color').trim();

    const parent = canvas.parentElement;
    
    // Sync internal coordinate space with parent's dynamic width
    const dpr = window.devicePixelRatio || 1;
    canvas.width = (parent.clientWidth - 32) * dpr; // Account for padding
    canvas.height = 160 * dpr; 
    ctx.scale(dpr, dpr);
    
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    const paddingLeft = 40;
    const paddingBottom = 30;
    const paddingTop = 10;
    const paddingRight = 20;

    ctx.clearRect(0, 0, width, height);

    // Axes Drawing
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(paddingLeft, paddingTop);
    ctx.lineTo(paddingLeft, height - paddingBottom);
    ctx.lineTo(width - paddingRight, height - paddingBottom);
    ctx.stroke();

    // Axis Labels
    ctx.fillStyle = textColor;
    ctx.font = '10px "Inter"';
    ctx.textAlign = 'right';
    
    ctx.fillText('100%', paddingLeft - 5, paddingTop + 10);
    ctx.fillText('50%', paddingLeft - 5, (height - paddingBottom + paddingTop) / 2 + 5);
    ctx.fillText('0%', paddingLeft - 5, height - paddingBottom);

    ctx.textAlign = 'center';
    ctx.fillText('00:00', paddingLeft, height - paddingBottom + 15);
    ctx.fillText('12:00', (width - paddingRight + paddingLeft) / 2, height - paddingBottom + 15);
    ctx.fillText('23:00', width - paddingRight, height - paddingBottom + 15);

    // Label Titles
    ctx.fillStyle = accentColor;
    ctx.font = 'bold 9px "Inter"';
    ctx.fillText('TIME (HOURS) - SEASON: ' + state.currentMonth.toUpperCase(), width / 2 + 10, height - 5);
    
    ctx.save();
    ctx.translate(12, height / 2 - 10);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('LUX (%)', 0, 0);
    ctx.restore();

    // Grid lines (Horizontal only)
    ctx.strokeStyle = gridColor;
    ctx.beginPath();
    [0.5, 0].forEach(p => {
        const y = height - paddingBottom - p * (height - paddingBottom - paddingTop);
        ctx.moveTo(paddingLeft, y);
        ctx.lineTo(width - paddingRight, y);
    });
    ctx.stroke();

    const dataset = MONTHLY_DATASETS[state.currentMonth];

    // Line drawing
    ctx.beginPath();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';

    dataset.forEach((d, i) => {
        const x = paddingLeft + (d.time / 23) * (width - paddingLeft - paddingRight);
        const y = height - paddingBottom - (d.intensity / 100) * (height - paddingBottom - paddingTop);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Area fill
    ctx.lineTo(width - paddingRight, height - paddingBottom);
    ctx.lineTo(paddingLeft, height - paddingBottom);
    ctx.closePath();
    ctx.fillStyle = accentColor.replace('rgb', 'rgba').replace(')', ', 0.05)');
    if (!accentColor.includes('rgba')) {
        // Fallback if accentColor is hex
        ctx.fillStyle = 'rgba(59, 130, 246, 0.05)';
    }
    ctx.fill();

    // Current Time Marker
    const currentX = paddingLeft + (state.time / 23) * (width - paddingLeft - paddingRight);
    ctx.beginPath();
    ctx.strokeStyle = textColor;
    ctx.setLineDash([4, 4]);
    ctx.moveTo(currentX, paddingTop);
    ctx.lineTo(currentX, height - paddingBottom);
    ctx.stroke();
    ctx.setLineDash([]);
}

/**
 * Data Table
 */
function renderDaylightTable() {
    const tbody = document.getElementById('table-body');
    const dataset = MONTHLY_DATASETS[state.currentMonth];
    tbody.innerHTML = dataset.map(d => {
        let status = 'High';
        let cls = 'high';
        if (d.intensity < 70) { status = 'Medium'; cls = 'mid'; }
        if (d.intensity < 30) { status = 'Low'; cls = 'low'; }
        
        return `
            <tr id="row-${d.time}">
                <td>${d.time.toString().padStart(2, '0')}:00</td>
                <td>${d.intensity}%</td>
                <td><span class="status-tag ${cls}">${status}</span></td>
            </tr>
        `;
    }).join('');
}

function highlightTableRow() {
    const rows = document.querySelectorAll('#table-body tr');
    rows.forEach(r => r.classList.remove('highlight'));
    
    // Find closest hour in dataset
    const dataset = MONTHLY_DATASETS[state.currentMonth];
    let closest = dataset[0];
    dataset.forEach(d => {
        if (Math.abs(d.time - state.time) < Math.abs(closest.time - state.time)) {
            closest = d;
        }
    });

    const activeRow = document.getElementById(`row-${closest.time}`);
    if (activeRow) activeRow.classList.add('highlight');
    drawDaylightGraph(); // Redraw graph to update marker
}

// Script is at the bottom of <body> so the DOM is fully parsed.
// Call init() directly — no event wrapper needed.
init();
