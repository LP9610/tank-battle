// 游戏配置
const CONFIG = {
    CANVAS_WIDTH: 800,
    CANVAS_HEIGHT: 600,
    PLAYER_SPEED: 5,
    BULLET_SPEED: 10,
    ENEMY_SPEED: 2,
    ENEMY_SPAWN_RATE: 2000,
    BULLET_COOLDOWN: 300,
};

// 游戏状态
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.CANVAS_WIDTH;
canvas.height = CONFIG.CANVAS_HEIGHT;

let gameRunning = false;
let gamePaused = false;
let score = 0;
let lives = 3;
let lastShotTime = 0;

// 游戏对象
let player = {
    x: CONFIG.CANVAS_WIDTH / 2,
    y: CONFIG.CANVAS_HEIGHT - 60,
    width: 40,
    height: 40,
    direction: 'up',
    color: '#00ff88'
};

let bullets = [];
let enemies = [];
let explosions = [];
let keys = {};

// 玩家坦克绘制
function drawPlayer() {
    ctx.fillStyle = player.color;
    ctx.save();
    ctx.translate(player.x, player.y);

    // 根据方向旋转
    const rotations = {
        'up': 0,
        'down': Math.PI,
        'left': -Math.PI / 2,
        'right': Math.PI / 2
    };
    ctx.rotate(rotations[player.direction]);

    // 绘制坦克车身
    ctx.fillRect(-15, -20, 30, 40);
    // 绘制炮塔
    ctx.fillStyle = '#00cc6a';
    ctx.fillRect(-8, -30, 16, 15);
    // 绘制履带
    ctx.fillStyle = '#009954';
    ctx.fillRect(-20, -18, 5, 36);
    ctx.fillRect(15, -18, 5, 36);

    ctx.restore();
}

// 敌人坦克类
class Enemy {
    constructor() {
        this.width = 35;
        this.height = 35;
        this.x = Math.random() * (CONFIG.CANVAS_WIDTH - this.width) + this.width / 2;
        this.y = -this.height;
        this.direction = 'down';
        this.color = '#ff4444';
        this.lastShot = Date.now();
        this.shootInterval = 2000 + Math.random() * 2000;
    }

    draw() {
        ctx.fillStyle = this.color;
        ctx.save();
        ctx.translate(this.x, this.y);

        // 敌人坦克车身
        ctx.fillRect(-15, -15, 30, 30);
        // 炮塔
        ctx.fillStyle = '#cc0000';
        ctx.fillRect(-6, 20, 12, 15);
        // 履带
        ctx.fillStyle = '#990000';
        ctx.fillRect(-18, -13, 5, 26);
        ctx.fillRect(13, -13, 5, 26);

        ctx.restore();
    }

    update() {
        this.y += CONFIG.ENEMY_SPEED;

        // 发射子弹
        if (Date.now() - this.lastShot > this.shootInterval) {
            this.shoot();
            this.lastShot = Date.now();
        }
    }

    shoot() {
        bullets.push({
            x: this.x,
            y: this.y + 25,
            width: 6,
            height: 12,
            direction: 'down',
            isEnemy: true,
            color: '#ff0000'
        });
    }
}

// 爆炸效果类
class Explosion {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = 5;
        this.maxRadius = 30;
        this.opacity = 1;
        this.colors = ['#ff6600', '#ff9900', '#ffcc00', '#ffff00'];
    }

    draw() {
        const colorIndex = Math.floor((this.radius / this.maxRadius) * this.colors.length);
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.colors[Math.min(colorIndex, this.colors.length - 1)];
        ctx.globalAlpha = this.opacity;
        ctx.fill();
        ctx.globalAlpha = 1;
    }

    update() {
        this.radius += 2;
        this.opacity -= 0.05;
    }

    isFinished() {
        return this.opacity <= 0;
    }
}

// 绘制子弹
function drawBullets() {
    bullets.forEach(bullet => {
        ctx.fillStyle = bullet.color;
        ctx.fillRect(bullet.x - bullet.width / 2, bullet.y - bullet.height / 2, bullet.width, bullet.height);
    });
}

// 更新子弹
function updateBullets() {
    bullets = bullets.filter(bullet => {
        const speed = bullet.isEnemy ? CONFIG.BULLET_SPEED * 0.7 : CONFIG.BULLET_SPEED;

        switch(bullet.direction) {
            case 'up':
                bullet.y -= speed;
                break;
            case 'down':
                bullet.y += speed;
                break;
            case 'left':
                bullet.x -= speed;
                break;
            case 'right':
                bullet.x += speed;
                break;
        }

        // 移除出界的子弹
        return bullet.x > 0 && bullet.x < CONFIG.CANVAS_WIDTH &&
               bullet.y > 0 && bullet.y < CONFIG.CANVAS_HEIGHT;
    });
}

// 绘制敌人
function drawEnemies() {
    enemies.forEach(enemy => enemy.draw());
}

// 更新敌人
function updateEnemies() {
    enemies.forEach(enemy => enemy.update());

    // 移除出界的敌人
    enemies = enemies.filter(enemy => enemy.y < CONFIG.CANVAS_HEIGHT + 50);
}

// 绘制爆炸
function drawExplosions() {
    explosions.forEach(exp => exp.draw());
}

// 更新爆炸
function updateExplosions() {
    explosions.forEach(exp => exp.update());
    explosions = explosions.filter(exp => !exp.isFinished());
}

// 碰撞检测
function checkCollision(rect1, rect2) {
    return rect1.x - rect1.width / 2 < rect2.x + rect2.width / 2 &&
           rect1.x + rect1.width / 2 > rect2.x - rect2.width / 2 &&
           rect1.y - rect1.height / 2 < rect2.y + rect2.height / 2 &&
           rect1.y + rect1.height / 2 > rect2.y - rect2.height / 2;
}

// 碰撞处理
function handleCollisions() {
    // 玩家子弹 vs 敌人
    bullets = bullets.filter(bullet => {
        if (bullet.isEnemy) return true;

        for (let i = enemies.length - 1; i >= 0; i--) {
            if (checkCollision(bullet, enemies[i])) {
                explosions.push(new Explosion(enemies[i].x, enemies[i].y));
                enemies.splice(i, 1);
                score += 100;
                updateScore();
                return false;
            }
        }
        return true;
    });

    // 敌人子弹 vs 玩家
    bullets = bullets.filter(bullet => {
        if (!bullet.isEnemy) return true;

        if (checkCollision(bullet, player)) {
            handlePlayerHit();
            return false;
        }
        return true;
    });

    // 敌人 vs 玩家
    enemies.forEach(enemy => {
        if (checkCollision(enemy, player)) {
            handlePlayerHit();
        }
    });
}

// 玩家被击中
function handlePlayerHit() {
    lives--;
    updateLives();
    explosions.push(new Explosion(player.x, player.y));

    if (lives <= 0) {
        gameOver();
    }
}

// 生成敌人
let lastEnemySpawn = 0;
function spawnEnemy() {
    if (Date.now() - lastEnemySpawn > CONFIG.ENEMY_SPAWN_RATE) {
        enemies.push(new Enemy());
        lastEnemySpawn = Date.now();
    }
}

// 更新分数
function updateScore() {
    document.getElementById('score').textContent = score;
}

// 更新生命
function updateLives() {
    document.getElementById('lives').textContent = lives;
}

// 游戏结束
function gameOver() {
    gameRunning = false;
    alert(`游戏结束！最终得分: ${score}`);
    resetGame();
}

// 重置游戏
function resetGame() {
    player.x = CONFIG.CANVAS_WIDTH / 2;
    player.y = CONFIG.CANVAS_HEIGHT - 60;
    player.direction = 'up';
    bullets = [];
    enemies = [];
    explosions = [];
    score = 0;
    lives = 3;
    updateScore();
    updateLives();
}

// 移动玩家
function movePlayer() {
    if (!gameRunning || gamePaused) return;

    if (keys['ArrowUp'] || keys['KeyW']) {
        if (player.y > player.height / 2) {
            player.y -= CONFIG.PLAYER_SPEED;
            player.direction = 'up';
        }
    }
    if (keys['ArrowDown'] || keys['KeyS']) {
        if (player.y < CONFIG.CANVAS_HEIGHT - player.height / 2) {
            player.y += CONFIG.PLAYER_SPEED;
            player.direction = 'down';
        }
    }
    if (keys['ArrowLeft'] || keys['KeyA']) {
        if (player.x > player.width / 2) {
            player.x -= CONFIG.PLAYER_SPEED;
            player.direction = 'left';
        }
    }
    if (keys['ArrowRight'] || keys['KeyD']) {
        if (player.x < CONFIG.CANVAS_WIDTH - player.width / 2) {
            player.x += CONFIG.PLAYER_SPEED;
            player.direction = 'right';
        }
    }
}

// 玩家发射子弹
function shoot() {
    if (!gameRunning || gamePaused) return;

    if (Date.now() - lastShotTime > CONFIG.BULLET_COOLDOWN) {
        const bulletOffset = 30;
        let bulletX = player.x;
        let bulletY = player.y;

        switch(player.direction) {
            case 'up':
                bulletY -= bulletOffset;
                break;
            case 'down':
                bulletY += bulletOffset;
                break;
            case 'left':
                bulletX -= bulletOffset;
                break;
            case 'right':
                bulletX += bulletOffset;
                break;
        }

        bullets.push({
            x: bulletX,
            y: bulletY,
            width: 6,
            height: 12,
            direction: player.direction,
            isEnemy: false,
            color: '#00ff88'
        });

        lastShotTime = Date.now();
    }
}

// 键盘事件
document.addEventListener('keydown', (e) => {
    keys[e.code] = true;

    if (e.code === 'Space') {
        e.preventDefault();
        shoot();
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

// 开始游戏按钮
document.getElementById('startBtn').addEventListener('click', () => {
    if (!gameRunning) {
        gameRunning = true;
        gamePaused = false;
        document.getElementById('startBtn').textContent = '重新开始';
    } else {
        resetGame();
    }
});

// 暂停按钮
document.getElementById('pauseBtn').addEventListener('click', () => {
    if (gameRunning) {
        gamePaused = !gamePaused;
        document.getElementById('pauseBtn').textContent = gamePaused ? '继续' : '暂停';
    }
});

// 游戏主循环
function gameLoop() {
    // 清空画布
    ctx.fillStyle = '#0d0d0d';
    ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

    // 绘制网格背景
    ctx.strokeStyle = '#1a1a2e';
    ctx.lineWidth = 1;
    for (let i = 0; i < CONFIG.CANVAS_WIDTH; i += 40) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, CONFIG.CANVAS_HEIGHT);
        ctx.stroke();
    }
    for (let i = 0; i < CONFIG.CANVAS_HEIGHT; i += 40) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(CONFIG.CANVAS_WIDTH, i);
        ctx.stroke();
    }

    if (gameRunning && !gamePaused) {
        movePlayer();
        updateBullets();
        updateEnemies();
        updateExplosions();
        spawnEnemy();
        handleCollisions();

        // 增加难度
        if (score > 500) {
            CONFIG.ENEMY_SPAWN_RATE = 1500;
        }
        if (score > 1000) {
            CONFIG.ENEMY_SPAWN_RATE = 1000;
            CONFIG.ENEMY_SPEED = 3;
        }
    }

    drawPlayer();
    drawBullets();
    drawEnemies();
    drawExplosions();

    // 暂停提示
    if (gamePaused) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);
        ctx.fillStyle = '#fff';
        ctx.font = '48px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('暂停', CONFIG.CANVAS_WIDTH / 2, CONFIG.CANVAS_HEIGHT / 2);
    }

    // 开始提示
    if (!gameRunning) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);
        ctx.fillStyle = '#fff';
        ctx.font = '36px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('点击"开始游戏"开始', CONFIG.CANVAS_WIDTH / 2, CONFIG.CANVAS_HEIGHT / 2);
    }

    requestAnimationFrame(gameLoop);
}

// 启动游戏循环
gameLoop();