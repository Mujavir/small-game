const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const playerImg = new Image(); playerImg.src = 'realistic_player_car_1776255618540.png';
const enemyImg = new Image(); enemyImg.src = 'realistic_enemy_car_1776255634210.png';
const suvImg = new Image(); suvImg.src = 'realistic_suv_car_1776340549934.png';

const screens = {
    main: document.getElementById('main-menu'),
    garage: document.getElementById('garage-screen'),
    pause: document.getElementById('pause-screen'),
    gameOver: document.getElementById('game-over-screen'),
    levelClear: document.getElementById('level-clear-screen'),
    hud: document.getElementById('hud')
};
const gameContainer = document.getElementById('game-container');

// ARCHETYPES & CARS
const CARS = {
    starter: { name: "Starter Sedan", price: 0, color: '#00f2fe', maxSpeedOffset: 0, dodgeHandling: 7, type: 'sedan' },
    civic: { name: "Civic", price: 150, color: '#ffffff', maxSpeedOffset: 1, dodgeHandling: 9, type: 'sedan' },
    city: { name: "City", price: 250, color: '#a8a8a8', maxSpeedOffset: 1, dodgeHandling: 10, type: 'sedan' },
    defender: { name: "Defender", price: 400, color: '#2a4d2e', maxSpeedOffset: 3, dodgeHandling: 7, type: 'suv' },
    fortuner: { name: "Fortuner Legender", price: 600, color: '#bbbbbb', maxSpeedOffset: 4, dodgeHandling: 8, type: 'suv' },
    dodge: { name: "Dodge", price: 800, color: '#ff4500', maxSpeedOffset: 5, dodgeHandling: 9, type: 'sedan' },
    mustang: { name: "Mustang", price: 1200, color: '#0000ff', maxSpeedOffset: 6, dodgeHandling: 11, type: 'sedan' },
    gls: { name: "GLS 400d", price: 1800, color: '#111111', maxSpeedOffset: 7, dodgeHandling: 8, type: 'suv' },
    lambo: { name: "Lambo", price: 3000, color: '#ffff00', maxSpeedOffset: 10, dodgeHandling: 15, type: 'supercar' }
};

const BIOMES = [
    { name: "NEON CITY", bg: "#0f0c29", bgGrad: "#24243e", sides: "#111", qualifyBase: 25 },
    { name: "ARID DESERT", bg: "#d2b48c", bgGrad: "#c2b280", sides: "#8c6b3e", qualifyBase: 15 },
    { name: "SNOW TUNDRA", bg: "#e0f7fa", bgGrad: "#b2ebf2", sides: "#ffffff", qualifyBase: 40 }
];

const VISUALS = {
    paints: [
        {name: 'Default', hex: null, price: 0},
        {name: 'Red', hex: '#ff0000', price: 100},
        {name: 'Blue', hex: '#0066ff', price: 100},
        {name: 'Neon', hex: '#00f2fe', price: 200},
        {name: 'Gold', hex: '#ffd700', price: 300},
        {name: 'Black', hex: '#111111', price: 150}
    ],
    underglows: [
        {name: 'None', hex: 'none', price: 0},
        {name: 'Cyan', hex: '#00ffff', price: 400},
        {name: 'Purple', hex: '#ff00ff', price: 400},
        {name: 'Lime', hex: '#39ff14', price: 400}
    ]
};

function switchTab(tab) {
    document.getElementById('panel-perf').style.display = tab === 'perf' ? 'flex' : 'none';
    document.getElementById('panel-vis').style.display = tab === 'vis' ? 'flex' : 'none';
    document.getElementById('tab-perf').className = tab === 'perf' ? 'primary-btn' : 'secondary-btn';
    document.getElementById('tab-vis').className = tab === 'vis' ? 'primary-btn' : 'secondary-btn';
}

function getBiome() { return BIOMES[Math.floor((saveData.level - 1) / 3) % BIOMES.length]; }

gameContainer.className = 'game-container view-top';

const defaultSave = { coins: 0, level: 1, unlockedCars: ['starter'], equippedCar: 'starter', upgrades: {} };
let saveData = JSON.parse(localStorage.getItem('neonDriveSave')) || defaultSave;
if (!saveData.upgrades) saveData.upgrades = {};

function initCarUpgrades(carKey) {
    if (!saveData.upgrades[carKey]) {
        saveData.upgrades[carKey] = { engine: 1, steering: 1 };
    }
    // Migration for older saves to support visual mods
    let upg = saveData.upgrades[carKey];
    if (upg.customColor === undefined) {
        upg.customColor = null;
        upg.underglow = 'none';
        upg.spoiler = false;
        upg.lights = false;
        upg.mirrors = false;
        upg.purchasedVisuals = { paints: [], underglows: [] }; // unlocks
    }
}
for (let key in CARS) initCarUpgrades(key);

function backupSave() {
    localStorage.setItem('neonDriveSave', JSON.stringify(saveData));
    updateMenuDisplays();
}

// IMAGE SHADER CACHE for Perfectly Tinted Realistic Vehicles!
const tintedCache = {};
function getTintedCarCanvas(carKey, customColorObj) {
    let activeColor = customColorObj || CARS[carKey].color;
    let cacheKey = carKey + activeColor;
    if(tintedCache[cacheKey]) return tintedCache[cacheKey];
    
    const carData = CARS[carKey];
    let baseImg = carData.type === 'suv' ? suvImg : (carData.type === 'sedan' ? enemyImg : playerImg);
    if (!baseImg.complete || baseImg.naturalWidth === 0) return null;
    
    let tempC = document.createElement('canvas'); tempC.width = Math.floor(100); tempC.height = Math.floor(100);
    let tctx = tempC.getContext('2d');
    tctx.drawImage(baseImg, 0, 0, 100, 100);
    
    try {
        let imgData = tctx.getImageData(0, 0, 100, 100); let data = imgData.data;
        let hex = carData.color.replace('#', '');
        let tr = parseInt(hex.substring(0,2), 16), tg = parseInt(hex.substring(2,4), 16), tb = parseInt(hex.substring(4,6), 16);
        
        for (let i = 0; i < data.length; i += 4) {
            let r = data[i], g = data[i+1], b = data[i+2], a = data[i+3];
            // Remove background #302b63 precisely
            if (a > 0 && Math.abs(r - 48) < 20 && Math.abs(g - 43) < 20 && Math.abs(b - 99) < 20) {
                data[i+3] = 0; 
            } else if (a > 0) {
                // Screen tint
                let lum = 0.299*r + 0.587*g + 0.114*b;
                if (lum > 40 && lum < 220) { // Keep darks dark, whites specular
                    data[i] = r * 0.3 + tr * 0.7; data[i+1] = g * 0.3 + tg * 0.7; data[i+2] = b * 0.3 + tb * 0.7;
                }
            }
        }
        tctx.putImageData(imgData, 0, 0);
    } catch(e) {
        // Tainted canvas error in Chrome for file:// paths.
        // We quietly skip tinting and clipping to avoid crashing the engine!
    }
    
    tintedCache[carKey] = tempC; return tempC;
}

function initGarage() {
    const list = document.getElementById('garage-list-container');
    list.innerHTML = '';
    for (const carKey in CARS) {
        list.innerHTML += `
            <div class="car-card" id="car-card-${carKey}" onclick="selectGarageCar('${carKey}')">
                <h3 style="color: ${CARS[carKey].color}">${CARS[carKey].name}</h3>
                <div class="car-preview" style="background-color: ${CARS[carKey].color}"></div>
                <p>Spd: +${CARS[carKey].maxSpeedOffset} | Hnd: ${CARS[carKey].dodgeHandling}</p>
                <button id="btn-${carKey}"></button>
            </div>
        `;
    }
}
initGarage();

let viewingGarageCar = saveData.equippedCar;
function selectGarageCar(carKey) {
    viewingGarageCar = carKey;
    updateMenuDisplays();
}

function updateMenuDisplays() {
    document.getElementById('menu-level-display').innerText = saveData.level;
    document.getElementById('menu-coin-display').innerText = saveData.coins;
    document.getElementById('garage-coin-display').innerText = saveData.coins;
    
    // Per-Vehicle Upgrades logic
    document.getElementById('upgrades-title').innerText = "Workshop: " + CARS[viewingGarageCar].name;
    let upgs = saveData.upgrades[viewingGarageCar];
    
    let engineCost = upgs.engine * 150, engineBtn = document.getElementById('btn-upg-engine');
    document.getElementById('engine-lvl').innerText = upgs.engine;
    engineBtn.innerText = upgs.engine >= 5 ? "MAX" : `Upgrade $${engineCost}`;
    engineBtn.disabled = upgs.engine >= 5 || saveData.coins < engineCost || viewingGarageCar !== saveData.equippedCar;
    engineBtn.onclick = () => { if(saveData.coins >= engineCost && upgs.engine < 5) { saveData.coins -= engineCost; upgs.engine++; backupSave(); } };
    
    let steerCost = upgs.steering * 200, steerBtn = document.getElementById('btn-upg-steering');
    document.getElementById('steering-lvl').innerText = upgs.steering;
    steerBtn.innerText = upgs.steering >= 5 ? "MAX" : `Upgrade $${steerCost}`;
    steerBtn.disabled = upgs.steering >= 5 || saveData.coins < steerCost || viewingGarageCar !== saveData.equippedCar;
    steerBtn.onclick = () => { if(saveData.coins >= steerCost && upgs.steering < 5) { saveData.coins -= steerCost; upgs.steering++; backupSave(); } };

    // Update Visuals UI
    let pList = document.getElementById('paint-options'); pList.innerHTML = '';
    VISUALS.paints.forEach(p => {
        let isDefault = p.hex === null;
        let isLocked = !isDefault && !upgs.purchasedVisuals.paints.includes(p.name);
        let isEquipped = upgs.customColor === p.hex;
        let btn = document.createElement('button');
        btn.innerText = isEquipped ? "E" : (isLocked ? `$${p.price}` : "EQ");
        btn.style.background = p.hex || CARS[viewingGarageCar].color;
        btn.style.width = '45px'; btn.style.height = '45px'; btn.style.padding = '0';
        btn.style.border = isEquipped ? '3px solid #00ff00' : '1px solid #444';
        if (isLocked && saveData.coins < p.price) btn.disabled = true;
        btn.onclick = () => {
            if (isLocked) {
                if (saveData.coins >= p.price) { saveData.coins -= p.price; upgs.purchasedVisuals.paints.push(p.name); upgs.customColor = p.hex; backupSave(); }
            } else { upgs.customColor = p.hex; backupSave(); }
        };
        pList.appendChild(btn);
    });
    
    let uList = document.getElementById('underglow-options'); uList.innerHTML = '';
    VISUALS.underglows.forEach(u => {
        let isLocked = u.hex !== 'none' && !upgs.purchasedVisuals.underglows.includes(u.name);
        let isEquipped = upgs.underglow === u.hex;
        let btn = document.createElement('button');
        btn.innerText = u.name;
        btn.style.width = '60px'; btn.style.height = '40px'; btn.style.padding = '0'; btn.style.fontSize = '0.8rem';
        btn.style.color = u.hex !== 'none' ? u.hex : '#fff';
        btn.style.background = '#111';
        btn.style.border = isEquipped ? '2px solid #00ff00' : '1px solid #444';
        if (isLocked && saveData.coins < u.price) btn.disabled = true;
        btn.onclick = () => {
             if (isLocked) {
                if (saveData.coins >= u.price) { saveData.coins -= u.price; upgs.purchasedVisuals.underglows.push(u.name); upgs.underglow = u.hex; backupSave(); }
            } else { upgs.underglow = u.hex; backupSave(); }
        };
        uList.appendChild(btn);
    });

    let sBtn = document.getElementById('btn-upg-spoiler');
    sBtn.innerText = upgs.spoiler ? "Equipped" : "Buy $500";
    sBtn.disabled = !upgs.spoiler && saveData.coins < 500;
    sBtn.className = upgs.spoiler ? "equip-btn equipped" : "buy-btn";
    sBtn.onclick = () => { if (!upgs.spoiler && saveData.coins >= 500) { saveData.coins -= 500; upgs.spoiler = true; backupSave(); } };

    let lBtn = document.getElementById('btn-upg-lights');
    lBtn.innerText = upgs.lights ? "Equipped" : "Buy $300";
    lBtn.disabled = !upgs.lights && saveData.coins < 300;
    lBtn.className = upgs.lights ? "equip-btn equipped" : "buy-btn";
    lBtn.onclick = () => { if (!upgs.lights && saveData.coins >= 300) { saveData.coins -= 300; upgs.lights = true; backupSave(); } };

    let mBtn = document.getElementById('btn-upg-mirrors');
    mBtn.innerText = upgs.mirrors ? "Equipped" : "Buy $200";
    mBtn.disabled = !upgs.mirrors && saveData.coins < 200;
    mBtn.className = upgs.mirrors ? "equip-btn equipped" : "buy-btn";
    mBtn.onclick = () => { if (!upgs.mirrors && saveData.coins >= 200) { saveData.coins -= 200; upgs.mirrors = true; backupSave(); } };

    // Update garage list buttons
    for (let carKey in CARS) {
        let isUnlocked = saveData.unlockedCars.includes(carKey);
        let btn = document.getElementById(`btn-${carKey}`);
        let activeColorToDraw = saveData.upgrades[carKey].customColor || CARS[carKey].color;
        
        let card = document.getElementById(`car-card-${carKey}`);
        card.style.borderColor = (carKey === viewingGarageCar) ? 'var(--gold)' : 'rgba(255,255,255,0.1)';
        card.querySelector('h3').style.color = activeColorToDraw;
        card.querySelector('.car-preview').style.backgroundColor = activeColorToDraw;
        if (saveData.upgrades[carKey].underglow !== 'none') card.querySelector('.car-preview').style.boxShadow = `0 0 15px ${saveData.upgrades[carKey].underglow}`;
        
        if (isUnlocked) {
            btn.className = (saveData.equippedCar === carKey) ? 'equip-btn equipped' : 'equip-btn';
            btn.innerText = (saveData.equippedCar === carKey) ? "Equipped" : "Equip";
            btn.onclick = (e) => { e.stopPropagation(); saveData.equippedCar = carKey; viewingGarageCar = carKey; backupSave(); };
        } else {
            let p = CARS[carKey].price;
            btn.className = 'buy-btn'; btn.innerText = `Buy $${p}`; btn.disabled = saveData.coins < p;
            btn.onclick = (e) => {
                e.stopPropagation();
                if(saveData.coins >= p) { saveData.coins -= p; saveData.unlockedCars.push(carKey); saveData.equippedCar = carKey; viewingGarageCar = carKey; backupSave(); }
            };
        }
    }
}

// Game State Variables
let isPlaying = false, isPaused = false;
let isMultiplayer = false;
let animationId, frames = 0, speed = 5, levelTimeLeft = 30;
let lastTimeUpdate = 0;
let runCoinsP1 = 0, runCoinsP2 = 0;

const keys = { ArrowLeft: false, ArrowRight: false, ArrowUp: false, ArrowDown: false, a: false, d: false, w: false, s: false };
const bounds = { left: 100, right: 900 }; // 4 Lane bounds

let player1 = { x: 0, y: 0, width: 45, height: 85, color: '#fff', dx: 0, speedFactor: 1, active: true, isP1: true };
let player2 = { x: 0, y: 0, width: 45, height: 85, color: '#fff', dx: 0, speedFactor: 1, active: false, isP2: true };

// Environment Arrays
let obstacles = [], coins = [], trackLines = [], buildings = [];

// Event Bindings
document.getElementById('btn-play').onclick = () => startGame();
document.getElementById('btn-garage').onclick = () => { updateMenuDisplays(); showScreen('garage'); };
document.getElementById('btn-back-menu').onclick = () => showScreen('main');
document.getElementById('restart-btn').onclick = () => startGame();
document.getElementById('btn-next-level').onclick = () => startGame();
document.getElementById('btn-quit-pause').onclick = () => quitToMenu();
document.getElementById('btn-quit-fail').onclick = () => quitToMenu();
document.getElementById('btn-quit-clear').onclick = () => quitToMenu();
document.getElementById('btn-reset').onclick = () => { if(confirm("Reset all data?")) { saveData = Object.assign({}, defaultSave); backupSave(); } };
document.getElementById('pause-btn').onclick = () => { document.getElementById('pause-btn').blur(); togglePause(); };
document.getElementById('resume-btn').onclick = () => togglePause();

window.addEventListener('keydown', (e) => {
    const keyStr = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (keys.hasOwnProperty(keyStr)) keys[keyStr] = true;
    if (e.key === 'Escape' || e.key.toLowerCase() === 'p') togglePause();
});
window.addEventListener('keyup', (e) => {
    const keyStr = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (keys.hasOwnProperty(keyStr)) keys[keyStr] = false;
});

function showScreen(screenName) {
    Object.values(screens).forEach(s => s.classList.remove('active'));
    if (screens[screenName]) screens[screenName].classList.add('active');
}
function togglePause() {
    if (!isPlaying) return;
    if ((isPaused = !isPaused)) { screens.pause.classList.add('active'); document.getElementById('pause-btn').innerText = "Resume"; } 
    else { screens.pause.classList.remove('active'); document.getElementById('pause-btn').innerText = "Pause"; lastTimeUpdate = performance.now(); requestAnimationFrame(gameLoop); }
}
function quitToMenu() { isPlaying = false; isPaused = false; cancelAnimationFrame(animationId); showScreen('main'); updateMenuDisplays(); }

function startGame() {
    const activeCarKey = saveData.equippedCar;
    const activeCar = CARS[activeCarKey];
    const upgs = saveData.upgrades[activeCarKey];
    player1.key = activeCarKey;
    
    // Apply Engine & Steering upgrade bonuses!
    player1.dx = activeCar.dodgeHandling + (upgs.steering * 1.5);
    speed = 5 + (saveData.level - 1) * 0.8 + activeCar.maxSpeedOffset + (upgs.engine * 0.8);
    
    isMultiplayer = document.getElementById('chk-multiplayer').checked;
    
    player1.x = bounds.left + 250; player1.y = canvas.height - 130; player1.active = true;
    
    if (isMultiplayer) {
        player2.key = activeCarKey; player2.dx = player1.dx;
        player2.x = bounds.right - 250; player2.y = canvas.height - 130; player2.active = true;
        document.getElementById('coin-p2-div').style.display = 'inline';
        if(currentViewIdx === 2) document.getElementById('camera-btn').click(); // Just force out of inside for MP
    } else {
        player2.active = false;
        document.getElementById('coin-p2-div').style.display = 'none';
        // Removed forced COCKPIT view change so you stay in your chosen view
    }
    
    obstacles = []; coins = []; buildings = []; trackLines = [];
    for (let i = 0; i < 5; i++) trackLines.push({ y: i * 180 });
    
    runCoinsP1 = 0; runCoinsP2 = 0; frames = 0;
    
    const currentBiome = getBiome();
    document.body.style.background = `linear-gradient(to right, ${currentBiome.bg}, ${currentBiome.bgGrad}, ${currentBiome.bg})`;
    document.getElementById('hud-biome').innerText = currentBiome.name;
    document.getElementById('hud-level').innerText = saveData.level;
    levelTimeLeft = currentBiome.qualifyBase + Math.min(saveData.level * 2, 25);
    
    isPlaying = true; isPaused = false;
    document.getElementById('hud-coin-p1').innerText = "0"; document.getElementById('hud-coin-p2').innerText = "0";
    showScreen('hud');
    
    cancelAnimationFrame(animationId);
    requestAnimationFrame((ts) => { lastTimeUpdate = ts; gameLoop(ts); });
}

function processPlayerCrash(pObj) {
    pObj.active = false;
    if (!isMultiplayer || (!player1.active && !player2.active)) {
        isPlaying = false; screens.hud.classList.remove('active');
        document.getElementById('game-over-title').innerText = isMultiplayer ? "BOTH CRASHED!" : "CRASHED!";
        document.getElementById('failed-run-coins').innerText = runCoinsP1 + runCoinsP2;
        saveData.coins += runCoinsP1 + runCoinsP2;
        backupSave(); showScreen('gameOver');
    }
}

function levelClear() {
    isPlaying = false; screens.hud.classList.remove('active');
    let totalCoins = runCoinsP1 + runCoinsP2;
    let bonus = saveData.level * 25;
    saveData.coins += totalCoins + bonus; saveData.level++; backupSave();
    document.getElementById('run-coins').innerText = totalCoins;
    document.getElementById('level-bonus').innerText = bonus;
    showScreen('levelClear');
}

function drawEntity(x, y, w, h, tCanv, c, upgObj) {
    ctx.save();
    
    // Draw Underglow BEFORE the car
    if (upgObj && upgObj.underglow && upgObj.underglow !== 'none') {
        ctx.shadowBlur = 40;
        ctx.shadowColor = upgObj.underglow;
        ctx.fillStyle = c;
        // Draw a small block strictly for casting the glow
        if (ctx.roundRect) ctx.roundRect(x + w*0.1, y + h*0.1, w*0.8, h*0.8, 8); else ctx.fillRect(x + w*0.1, y + h*0.1, w*0.8, h*0.8); 
        ctx.fill();
    }
    
    // Draw Vector Body
    ctx.fillStyle = c; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, 8); else ctx.fillRect(x, y, w, h); ctx.fill();
    
    // Draw Windshields
    ctx.shadowBlur = 0; ctx.fillStyle = '#0f0c29'; 
    ctx.fillRect(x + 6, y + 20, w - 12, 16); 
    ctx.fillRect(x + 6, y + h - 25, w - 12, 12);
    
    ctx.shadowBlur = 0; // reset

    
    if (upgObj) {
        // Mirrors
        if (upgObj.mirrors) {
            ctx.fillStyle = '#050505';
            ctx.fillRect(x - 5, y + 25, 8, 12);
            ctx.fillRect(x + w - 3, y + 25, 8, 12);
        }
        // Spoiler
        if (upgObj.spoiler) {
            ctx.fillStyle = '#111';
            ctx.fillRect(x - 4, y + h - 15, w + 8, 8); // wing plate
            ctx.fillStyle = '#0a0a0a';
            ctx.fillRect(x + 5, y + h - 22, 4, 15); // mounts
            ctx.fillRect(x + w - 9, y + h - 22, 4, 15);
        }
        // Headlights
        if (upgObj.lights) { // Xenon
            ctx.fillStyle = 'rgba(200, 230, 255, 0.9)'; 
            ctx.shadowBlur = 30; ctx.shadowColor = '#00f2fe';
            ctx.fillRect(x + 3, y - 5, 12, 8);
            ctx.fillRect(x + w - 15, y - 5, 12, 8);
        } else {
            // Default headlights
            ctx.fillStyle = 'rgba(255, 255, 200, 0.8)'; 
            ctx.shadowBlur = 20; ctx.shadowColor = '#ffffaa';
            ctx.fillRect(x + 5, y - 4, 10, 6);
            ctx.fillRect(x + w - 15, y - 4, 10, 6);
        }
    } else {
        // Enemy Headlights (facing us)
        ctx.fillStyle = 'rgba(255, 200, 150, 0.8)'; 
        ctx.shadowBlur = 15; ctx.shadowColor = '#ffaa66';
        ctx.fillRect(x + 5, y + h - 6, 10, 8); 
        ctx.fillRect(x + w - 15, y + h - 6, 10, 8);
    }
    
    ctx.restore();
}

function drawTrackAndEnvironment() {
    const biome = getBiome();
    ctx.fillStyle = biome.sides; 
    ctx.fillRect(0, 0, bounds.left, canvas.height); 
    ctx.fillRect(bounds.right, 0, canvas.width - bounds.right, canvas.height);
    
    // Draw 3D Buildings!
    buildings.forEach((b, i) => {
        ctx.fillStyle = b.color;
        // The perspective transform handles the 3D depth, we just draw flat recs moving!
        ctx.fillRect(b.x, b.y, b.w, b.h);
        b.y += speed * 0.9;
        if (b.y > canvas.height + 200) buildings.splice(i, 1);
    });

    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    const laneWidth = (bounds.right - bounds.left) / 4;
    trackLines.forEach(line => {
        // Draw 3 dividers for 4 lanes
        ctx.fillRect(bounds.left + laneWidth - 3, line.y, 6, 80);
        
        ctx.fillStyle = '#ffd700'; // Double yellow center line
        ctx.fillRect(bounds.left + laneWidth*2 - 5, line.y, 4, 80);
        ctx.fillRect(bounds.left + laneWidth*2 + 1, line.y, 4, 80);
        
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.fillRect(bounds.left + laneWidth*3 - 3, line.y, 6, 80);
        
        line.y += speed; if (line.y > canvas.height + 100) line.y = -180;
    });
}

function handleInput() {
    let p1dx = player1.dx, p2dx = player2.dx;
    if (player1.active) {
        let leftInput = isMultiplayer ? keys.a : (keys.a || keys.ArrowLeft);
        let rightInput = isMultiplayer ? keys.d : (keys.d || keys.ArrowRight);
        if (leftInput && player1.x > bounds.left + 5) player1.x -= p1dx;
        if (rightInput && player1.x < bounds.right - player1.width - 5) player1.x += p1dx;
    }
    if (player2.active) {
        if (keys.ArrowLeft && player2.x > bounds.left + 5) player2.x -= p2dx;
        if (keys.ArrowRight && player2.x < bounds.right - player2.width - 5) player2.x += p2dx;
    }
    
    if (player1.active) {
        let upInput = isMultiplayer ? keys.w : (keys.w || keys.ArrowUp);
        let downInput = isMultiplayer ? keys.s : (keys.s || keys.ArrowDown);
        if (upInput) speed = speed * 1.02; // acceleration
        else if (downInput) speed = speed * 0.95; // brake
    }
    // Cap speeds
    if (speed < 3) speed = 3;
    if (speed > 25) speed = 25;
}

function spawnLogic() {
    if (frames % 4 === 0) { // Ambient buildings spawn very fast
        let wLeft = Math.random()*50 + 20;
        buildings.push({ x: bounds.left - wLeft - 10, y: -300, w: wLeft, h: Math.random()*200+100, color: (Math.random() > 0.5 ? '#1a1a1a' : '#222') });
        buildings.push({ x: bounds.right + 10, y: -300, w: Math.random()*50 + 20, h: Math.random()*200+100, color: (Math.random() > 0.5 ? '#1a1a1a' : '#222') });
    }
    
    let spawnRate = Math.max(70 - Math.floor(saveData.level*2), 30);
    if (frames % spawnRate === 0) {
        const laneW = (bounds.right - bounds.left) / 4;
        const lane = Math.floor(Math.random() * 4);
        obstacles.push({ x: bounds.left + lane*laneW + (laneW/2) - 22, y: -100, w: 45, h: 85, c: '#a00' });
        
        if (Math.random() > 0.3) {
            let coinLane = (lane + 1 + Math.floor(Math.random()*3)) % 4; if (coinLane === lane) coinLane = (lane + 1) % 4;
            coins.push({ x: bounds.left + coinLane*laneW + (laneW/2), y: -150, radius: 15 });
        }
    }
}

function gameLoop(timestamp) {
    if (!isPlaying || isPaused) return;
    
    if (timestamp - lastTimeUpdate >= 1000) {
        levelTimeLeft--; document.getElementById('time-score').innerText = levelTimeLeft;
        lastTimeUpdate = timestamp;
        if (levelTimeLeft <= 0) { levelClear(); return; }
    }
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawTrackAndEnvironment();
    handleInput();
    spawnLogic();
    
    // Process / Draw elements
    coins.forEach((c, i) => {
        ctx.fillStyle = '#ffd700'; ctx.beginPath(); ctx.arc(c.x, c.y, c.radius, 0, Math.PI*2); ctx.fill();
        c.y += speed; if (c.y > canvas.height) coins.splice(i, 1);
    });
    
    obstacles.forEach((obs, i) => {
        drawEntity(obs.x, obs.y, obs.w, obs.h, null, obs.c, null);
        obs.y += speed * 0.8; if (obs.y > canvas.height) obstacles.splice(i, 1);
    });
    
    // Draw Players
    if (player1.active) {
        ctx.save(); ctx.translate(player1.x + player1.width/2, player1.y + player1.height/2);
        drawEntity(-player1.width/2, -player1.height/2, player1.width, player1.height, null, 
                   saveData.upgrades[player1.key].customColor || player1.color, 
                   saveData.upgrades[player1.key]);
        ctx.restore();
    }
    if (player2.active) {
        ctx.save(); ctx.translate(player2.x + player2.width/2, player2.y + player2.height/2);
        // Player 2 gets normal tint
        drawEntity(-player2.width/2, -player2.height/2, player2.width, player2.height, null, 
                   saveData.upgrades[player2.key].customColor || player2.color,
                   saveData.upgrades[player2.key]);
        
        ctx.fillStyle = '#00f2fe'; ctx.font = '20px Arial'; ctx.fillText('P2', -10, 60); // indicator
        ctx.restore();
    }
    
    // Collisions
    const players = [player1, player2].filter(p => p.active);
    players.forEach(p => {
        for (let i = 0; i < obstacles.length; i++) {
            let obs = obstacles[i];
            if (p.x < obs.x + obs.w && p.x + p.width > obs.x && p.y < obs.y + obs.h && p.y + p.height > obs.y) { processPlayerCrash(p); }
        }
        for (let i = coins.length - 1; i >= 0; i--) {
            let c = coins[i];
            if (p.x < c.x + c.radius && p.x + p.width > c.x - c.radius && p.y < c.y + c.radius && p.y + p.height > c.y - c.radius) {
                if (p.isP1) { runCoinsP1 += 10; document.getElementById('hud-coin-p1').innerText = runCoinsP1; }
                else { runCoinsP2 += 10; document.getElementById('hud-coin-p2').innerText = runCoinsP2; }
                coins.splice(i, 1);
            }
        }
    });
    
    frames++; document.getElementById('speed-indicator').innerText = Math.floor(100 + speed * 6);
    animationId = requestAnimationFrame(gameLoop);
}

// Start
updateMenuDisplays();
