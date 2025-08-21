// ===================================
// 遊戲初始化
// ===================================
const startScreen = document.getElementById('start-screen');
const gameScreen = document.getElementById('game-screen');
const resultScreen = document.getElementById('result-screen');
const logo = document.getElementById('logo');
const restartButton = document.getElementById('restart-button');

const gameCanvas = document.getElementById('game-canvas');
const ctx = gameCanvas.getContext('2d');

const timerDisplay = document.querySelector('#timer span');
const percentageDisplay = document.querySelector('#percentage span');
const progressBarFill = document.getElementById('progress-bar-fill');
const canvasContainer = document.getElementById('canvas-container');

// 遊戲音效
const wipeSound = document.getElementById('wipe-sound');
const roachSound = document.getElementById('roach-sound');

// 圖片素材
const images = {};
const assetsToLoad = [
    { name: 'cghlogo', src: 'assets/cghlogo.png' },
    { name: 'messyRoom', src: 'assets/messy-room.jpg' },
    { name: 'cleanRoom', src: 'assets/clean-room.jpg' },
    { name: 'cockroach', src: 'assets/Cockroach.png' },
    { name: 'spider', src: 'assets/Spider.png' },
    { name: 'bubble', src: 'assets/bubble.png' },
    { name: 'sparkle', src: 'assets/sparkle.png' }
];

// 創建一個新的臨時畫布用於合成
const tempCanvas = document.createElement('canvas');
const tempCtx = tempCanvas.getContext('2d');

let loadedAssets = 0;
const gameSettings = {
    timer: 60,
    wipeThreshold: 80,
    wipeSize: 50, // 擦拭圓圈半徑
    numCockroaches: 20,
    numSpiders: 2,
    bugSpeed: 2,
    bugSize: 40,
    spiderScale: 5,
    spiderSpeedMultiplier: 0.25,
    collisionReduction: 0.8
};

let gameActive = false;
let isWiping = false;
let timerId = null;
let bugs = [];
let wipedPixels = 0;
let totalPixels = 0;
let wipePath = [];
let bubbles = [];
let sparkles = [];
let mousePos = { x: -100, y: -100 };

// ===================================
// 遊戲事件監聽與主流程
// ===================================

// 載入所有素材
function loadAssets() {
    assetsToLoad.forEach(asset => {
        images[asset.name] = new Image();
        images[asset.name].src = asset.src;
        images[asset.name].onload = () => {
            loadedAssets++;
            if (loadedAssets === assetsToLoad.length) {
                console.log('所有素材載入完成！');
                logo.style.cursor = 'pointer';
            }
        };
    });
}

// 點擊 LOGO 開始遊戲
logo.addEventListener('click', () => {
    if (loadedAssets === assetsToLoad.length) {
        startScreen.classList.remove('active');
        gameScreen.classList.add('active');
        setTimeout(() => {
            startGame();
        }, 1000);
    }
});

// 重新開始遊戲按鈕
restartButton.addEventListener('click', () => {
    resultScreen.classList.remove('active');
    startScreen.classList.add('active');
    resetGame();
});

// 遊戲啟動函數
function startGame() {
    gameActive = true;
    
    const img = images.messyRoom;
    const aspectRatio = img.width / img.height;
    const maxWidth = window.innerWidth * 0.9;
    const maxHeight = window.innerHeight * 0.9;

    let newWidth, newHeight;
    if (maxWidth / maxHeight > aspectRatio) {
        newHeight = maxHeight;
        newWidth = maxHeight * aspectRatio;
    } else {
        newWidth = maxWidth;
        newHeight = maxWidth / aspectRatio;
    }

    gameCanvas.width = newWidth;
    gameCanvas.height = newHeight;
    tempCanvas.width = newWidth;
    tempCanvas.height = newHeight;

    totalPixels = gameCanvas.width * gameCanvas.height;

    canvasContainer.classList.add('visible');

    wipePath = [];
    wipedPixels = 0;
    percentageDisplay.textContent = 0;
    
    spawnBugs();

    let time = gameSettings.timer;
    timerDisplay.textContent = time;
    timerId = setInterval(() => {
        time--;
        timerDisplay.textContent = time;
        if (time <= 0) {
            endGame(false, gameSettings.timer - time);
        }
    }, 1000);

    gameLoop();
}

// 遊戲主迴圈
function gameLoop() {
    if (!gameActive) return;

    // 清空畫布
    ctx.clearRect(0, 0, gameCanvas.width, gameCanvas.height);
    tempCtx.clearRect(0, 0, tempCanvas.width, tempCanvas.height);

    // 1. 將髒亂房間繪製到臨時畫布
    tempCtx.globalCompositeOperation = 'source-over';
    tempCtx.drawImage(images.messyRoom, 0, 0, tempCanvas.width, tempCanvas.height);

    // 2. 使用 'destination-out' 模式，在臨時畫布上擦除
    tempCtx.globalCompositeOperation = 'destination-out';
    wipePath.forEach(path => {
        tempCtx.beginPath();
        tempCtx.arc(path.x, path.y, gameSettings.wipeSize, 0, Math.PI * 2);
        tempCtx.fill();
    });

    // 3. 在主畫布上繪製乾淨房間作為背景
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(images.cleanRoom, 0, 0, gameCanvas.width, gameCanvas.height);

    // 4. 將處理好的臨時畫布（被擦除的髒亂圖）繪製到主畫布上
    ctx.drawImage(tempCanvas, 0, 0);

    // 5. 繪製蟲子
    bugs.forEach(bug => {
        bug.draw();
        bug.update();
        if (isWiping && checkBugCollision(bug)) {
            endGame(false, gameSettings.timer - parseInt(timerDisplay.textContent));
        }
    });

    // 6. 繪製泡泡與閃光特效
    drawEffects();
    
    // 7. 計算擦除百分比
    updateWipePercentage();
    
    if (gameActive) {
        requestAnimationFrame(gameLoop);
    }
}

// 產生蟑螂與蜘蛛
function spawnBugs() {
    bugs = [];
    for (let i = 0; i < gameSettings.numCockroaches; i++) {
        bugs.push(new Bug('cockroach', 1.5, gameSettings.bugSize, images.cockroach));
    }
    for (let i = 0; i < gameSettings.numSpiders; i++) {
        bugs.push(new Bug('spider', gameSettings.spiderSpeedMultiplier, gameSettings.bugSize * gameSettings.spiderScale, images.spider));
    }
}

// 遊戲結束
function endGame(isWin, finalTime) {
    gameActive = false;
    clearInterval(timerId);
    wipeSound.pause();
    wipeSound.currentTime = 0;
    
    roachSound.play();

    gameScreen.classList.remove('active');
    resultScreen.classList.add('active');
    
    const finalPercentage = parseInt(percentageDisplay.textContent);
    
    document.getElementById('final-percentage').textContent = finalPercentage;
    document.getElementById('final-time').textContent = finalTime;
    document.getElementById('final-stars').textContent = calculateStars(finalPercentage);
    
    document.getElementById('result-message').textContent = isWin ? '掃得太棒了！ 阿罵把房子過戶給你' : '阿罵在你背後  她非常火！';
    
    canvasContainer.classList.remove('visible');
}

// 重新設定遊戲狀態
function resetGame() {
    bugs = [];
    wipePath = [];
    bubbles = [];
    sparkles = [];
    wipedPixels = 0;
    
    timerDisplay.textContent = gameSettings.timer;
    percentageDisplay.textContent = 0;
    progressBarFill.style.width = '0%';
    
    ctx.clearRect(0, 0, gameCanvas.width, gameCanvas.height);
    tempCtx.clearRect(0, 0, tempCanvas.width, tempCanvas.height);
}

// ===================================
// 擦除與碰撞邏輯
// ===================================

gameCanvas.addEventListener('mousedown', (e) => {
    isWiping = true;
    updateMousePos(e);
    wipe(e);
    wipeSound.play();
});

gameCanvas.addEventListener('mouseup', () => {
    isWiping = false;
    mousePos = { x: -100, y: -100 };
    wipeSound.pause();
    wipeSound.currentTime = 0;
});

gameCanvas.addEventListener('mouseout', () => {
    isWiping = false;
    mousePos = { x: -100, y: -100 };
    wipeSound.pause();
    wipeSound.currentTime = 0;
});

gameCanvas.addEventListener('mousemove', (e) => {
    updateMousePos(e);
    if (!isWiping) return;
    wipe(e);
});

// 觸摸事件，手機端使用
gameCanvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    isWiping = true;
    const touch = e.touches[0];
    updateMousePos({ clientX: touch.clientX, clientY: touch.clientY });
    wipe({ clientX: touch.clientX, clientY: touch.clientY });
    wipeSound.play();
});

gameCanvas.addEventListener('touchend', () => {
    isWiping = false;
    mousePos = { x: -100, y: -100 };
    wipeSound.pause();
    wipeSound.currentTime = 0;
});

gameCanvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (!isWiping) return;
    const touch = e.touches[0];
    updateMousePos({ clientX: touch.clientX, clientY: touch.clientY });
    wipe({ clientX: touch.clientX, clientY: touch.clientY });
});

// 更新游標位置
function updateMousePos(e) {
    const rect = gameCanvas.getBoundingClientRect();
    mousePos.x = (e.clientX - rect.left) * (gameCanvas.width / rect.width);
    mousePos.y = (e.clientY - rect.top) * (gameCanvas.height / rect.height);
}

// 擦除邏輯
function wipe(e) {
    if (!gameActive) return;
    
    const rect = gameCanvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (gameCanvas.width / rect.width);
    const y = (e.clientY - rect.top) * (gameCanvas.height / rect.height);
    
    wipePath.push({ x: x, y: y });
    
    if (Math.random() < 0.3) {
        bubbles.push(new Effect(x, y, images.bubble, 30));
    }
    if (Math.random() < 0.05) {
        sparkles.push(new Effect(x, y, images.sparkle, 80));
    }
}

// 檢查是否碰撞到蟲子
function checkBugCollision(bug) {
    if (!isWiping) return false;
    
    const bugCenterX = bug.x + bug.size / 2;
    const bugCenterY = bug.y + bug.size / 2;
    
    const dx = bugCenterX - mousePos.x;
    const dy = bugCenterY - mousePos.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    const bugCollisionRadius = bug.size / 2 * gameSettings.collisionReduction;
    return distance < bugCollisionRadius + gameSettings.wipeSize;
}

// 更新擦除百分比
function updateWipePercentage() {
    if (wipePath.length % 10 !== 0 && wipePath.length !== 0) return;

    const tempCanvasForCalc = document.createElement('canvas');
    tempCanvasForCalc.width = gameCanvas.width;
    tempCanvasForCalc.height = gameCanvas.height;
    const tempCtxForCalc = tempCanvasForCalc.getContext('2d');
    
    tempCtxForCalc.drawImage(images.messyRoom, 0, 0, gameCanvas.width, gameCanvas.height);
    
    tempCtxForCalc.globalCompositeOperation = 'destination-out';
    wipePath.forEach(path => {
        tempCtxForCalc.beginPath();
        tempCtxForCalc.arc(path.x, path.y, gameSettings.wipeSize, 0, Math.PI * 2);
        tempCtxForCalc.fill();
    });

    const imageData = tempCtxForCalc.getImageData(0, 0, tempCanvasForCalc.width, tempCanvasForCalc.height);
    let transparentPixels = 0;
    
    for (let i = 3; i < imageData.data.length; i += 4) {
        if (imageData.data[i] === 0) {
            transparentPixels++;
        }
    }
    
    const percentage = Math.round((transparentPixels / totalPixels) * 100);
    percentageDisplay.textContent = percentage;
    progressBarFill.style.width = `${percentage}%`;
    
    if (percentage >= gameSettings.wipeThreshold) {
        endGame(true, gameSettings.timer - parseInt(timerDisplay.textContent));
    }
}

// 計算星級
function calculateStars(percentage) {
    if (percentage >= 95) return '⭐⭐⭐';
    if (percentage >= 85) return '⭐⭐';
    if (percentage >= 80) return '⭐';
    return '無';
}

// ===================================
// 蟲子物件與效果
// ===================================

class Bug {
    constructor(type, speedMultiplier, size, image) {
        this.type = type;
        this.speedMultiplier = speedMultiplier; // 儲存速度乘數
        this.size = size;
        this.image = image;
        this.x = Math.random() * (gameCanvas.width - this.size);
        this.y = Math.random() * (gameCanvas.height - this.size);
        this.vx = (Math.random() - 0.5) * gameSettings.bugSpeed * this.speedMultiplier;
        this.vy = (Math.random() - 0.5) * gameSettings.bugSpeed * this.speedMultiplier;
        this.rotation = Math.atan2(this.vy, this.vx);
        this.turnDelay = 0;
    }

    update() {
        if (this.type === 'spider') {
            this.x += this.vx;
            this.y += this.vy;

            let changedDirection = false;
            // 碰到水平邊緣
            if (this.x <= 0 || this.x >= gameCanvas.width - this.size) {
                this.vx = (Math.random() - 0.5) * gameSettings.bugSpeed * this.speedMultiplier;
                this.vy = (Math.random() - 0.5) * gameSettings.bugSpeed * this.speedMultiplier;
                changedDirection = true;
                this.x = Math.max(0, Math.min(this.x, gameCanvas.width - this.size));
            }
            // 碰到垂直邊緣
            if (this.y <= 0 || this.y >= gameCanvas.height - this.size) {
                this.vx = (Math.random() - 0.5) * gameSettings.bugSpeed * this.speedMultiplier;
                this.vy = (Math.random() - 0.5) * gameSettings.bugSpeed * this.speedMultiplier;
                changedDirection = true;
                this.y = Math.max(0, Math.min(this.y, gameCanvas.height - this.size));
            }

            if (changedDirection) {
                this.rotation = Math.atan2(this.vy, this.vx);
            }
        } else { // 蟑螂維持原有的移動方式
            this.x += this.vx;
            this.y += this.vy;

            // 邊界碰撞反彈
            if (this.x < 0 || this.x > gameCanvas.width - this.size) {
                this.vx *= -1;
                this.x = Math.max(0, Math.min(this.x, gameCanvas.width - this.size));
                this.rotation = Math.atan2(this.vy, this.vx);
            }
            if (this.y < 0 || this.y > gameCanvas.height - this.size) {
                this.vy *= -1;
                this.y = Math.max(0, Math.min(this.y, gameCanvas.height - this.size));
                this.rotation = Math.atan2(this.vy, this.vx);
            }

            // 隨機轉向
            if (this.turnDelay <= 0) {
                this.vx = (Math.random() - 0.5) * gameSettings.bugSpeed;
                this.vy = (Math.random() - 0.5) * gameSettings.bugSpeed;
                this.rotation = Math.atan2(this.vy, this.vx);
                this.turnDelay = Math.random() * 60 + 30;
            }
            this.turnDelay--;
        }
    }

    draw() {
        ctx.save();
        ctx.translate(this.x + this.size / 2, this.y + this.size / 2);
        ctx.rotate(this.rotation);
        ctx.drawImage(this.image, -this.size / 2, -this.size / 2, this.size, this.size);
        ctx.restore();
    }
}

class Effect {
    constructor(x, y, image, size) {
        this.x = x;
        this.y = y;
        this.image = image;
        this.size = size;
        this.alpha = 1;
        this.decayRate = Math.random() * 0.02 + 0.01;
        this.vx = (Math.random() - 0.5) * 1;
        this.vy = (Math.random() - 1) * 1;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.alpha -= this.decayRate;
    }

    draw() {
        ctx.globalAlpha = this.alpha;
        ctx.drawImage(this.image, this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
        ctx.globalAlpha = 1;
    }
}

function drawEffects() {
    for (let i = bubbles.length - 1; i >= 0; i--) {
        const bubble = bubbles[i];
        bubble.update();
        if (bubble.alpha <= 0) {
            bubbles.splice(i, 1);
        } else {
            bubble.draw();
        }
    }
    
    for (let i = sparkles.length - 1; i >= 0; i--) {
        const sparkle = sparkles[i];
        sparkle.update();
        if (sparkle.alpha <= 0) {
            sparkles.splice(i, 1);
        } else {
            sparkle.draw();
        }
    }
}

// 遊戲啟動
loadAssets();
