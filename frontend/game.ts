/**
 * jasonvaders - Frontend game renderer
 * Handles canvas rendering and user input
 */

interface GameObject {
    x: number;
    y: number;
    active: boolean;
    type?: number;
}

interface GameState {
    player: { x: number; y: number; lives: number };
    enemies: GameObject[];
    score: number;
    level: number;
    game_over: boolean;
}

class Game {
    private canvas: HTMLCanvasElement;
    private ctx: CanvasRenderingContext2D;
    private player: { x: number; y: number; lives: number };
    private enemies: GameObject[];
    private bullets: GameObject[];
    private enemyBullets: GameObject[];
    private score: number;
    private level: number;
    private keys: Set<string>;
    private canShoot: boolean;
    private enemyDirection: number;
    private enemySpeed: number;
    private enemyShootChance: number;
    private isPaused: boolean;
    private audioContext: AudioContext | null;
    private musicInterval: number | null;
    private beatIndex: number;

    constructor(canvasId: string) {
        this.canvas = document.getElementById(canvasId) as HTMLCanvasElement;
        this.ctx = this.canvas.getContext('2d')!;
        this.player = { x: 0, y: 0, lives: 3 };
        this.enemies = [];
        this.bullets = [];
        this.enemyBullets = [];
        this.score = 0;
        this.level = 1;
        this.keys = new Set();
        this.canShoot = true;
        this.enemyDirection = 1;
        this.enemySpeed = 0.3; // Sloth-like speed for level 1
        this.enemyShootChance = 0.005; // Very few shots initially (0.5% per frame)
        this.isPaused = false;
        this.audioContext = null;
        this.musicInterval = null;
        this.beatIndex = 0;

        this.resizeCanvas();
        this.initEnemies();
        this.setupControls();
        this.setupModalHandlers();
        this.initAudio();
        this.gameLoop();
    }

    private resizeCanvas(): void {
        const maxWidth = Math.min(window.innerWidth - 40, 1200);
        const maxHeight = Math.min(window.innerHeight - 200, 800);
        
        this.canvas.width = maxWidth;
        this.canvas.height = maxHeight;
        
        // Update player position based on canvas size
        this.player = {
            x: this.canvas.width / 2 - 25,
            y: this.canvas.height - 50,
            lives: 3
        };
    }

    private initEnemies(): void {
        this.enemies = [];
        const cols = Math.min(8, Math.floor(this.canvas.width / 90));
        const rows = Math.min(3 + this.level - 1, 6); // Start with 3 rows, add 1 per level (max 6)
        const spacing = Math.floor(this.canvas.width / (cols + 1));
        
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                this.enemies.push({
                    x: (col + 1) * spacing - 20,
                    y: row * 60 + 50,
                    active: true,
                    type: row % 3 // Cycle through 3 alien types
                });
            }
        }
    }

    private setupControls(): void {
        window.addEventListener('keydown', (e) => {
            this.keys.add(e.key);
        });

        window.addEventListener('keyup', (e) => {
            this.keys.delete(e.key);
        });

        window.addEventListener('resize', () => {
            this.resizeCanvas();
        });
    }

    private setupModalHandlers(): void {
        document.getElementById('restart-btn')?.addEventListener('click', () => {
            localStorage.setItem('jasonvaders_autostart', 'true');
            location.reload();
        });

        // Handle Y/N keys for game over
        window.addEventListener('keydown', (e) => {
            const gameOverModal = document.getElementById('game-over-modal');
            if (gameOverModal?.classList.contains('active')) {
                if (e.key.toLowerCase() === 'y') {
                    localStorage.setItem('jasonvaders_autostart', 'true');
                    location.reload();
                } else if (e.key.toLowerCase() === 'n') {
                    localStorage.removeItem('jasonvaders_autostart');
                    this.showStartScreen();
                }
            }
        });
    }

    private showStartScreen(): void {
        document.getElementById('game-over-modal')?.classList.remove('active');
        document.getElementById('start-screen-modal')?.classList.add('active');
        document.getElementById('game-container')!.style.display = 'none';
        this.isPaused = true;
    }

    private initAudio(): void {
        // Initialize audio on first user interaction
        const startAudio = () => {
            if (!this.audioContext) {
                this.audioContext = new AudioContext();
                this.startBackgroundMusic();
                document.removeEventListener('keydown', startAudio);
                document.removeEventListener('click', startAudio);
            }
        };
        document.addEventListener('keydown', startAudio);
        document.addEventListener('click', startAudio);
    }

    private startBackgroundMusic(): void {
        if (this.musicInterval) return;
        
        const notes = [196, 220, 196, 175]; // G3, A3, G3, F3 - Space Invaders-style
        let tempo = 600; // Start slow
        
        const playBeat = () => {
            if (!this.audioContext || this.isPaused) return;
            
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);
            
            oscillator.frequency.value = notes[this.beatIndex % notes.length];
            oscillator.type = 'square';
            
            gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.1);
            
            oscillator.start();
            oscillator.stop(this.audioContext.currentTime + 0.1);
            
            this.beatIndex++;
            
            // Speed up music based on remaining enemies
            const enemyCount = this.enemies.filter(e => e.active).length;
            const totalEnemies = this.enemies.length;
            tempo = 600 - (400 * (1 - enemyCount / totalEnemies)); // Faster as enemies decrease
            
            this.musicInterval = window.setTimeout(playBeat, tempo);
        };
        
        playBeat();
    }

    private playShootSound(): void {
        if (!this.audioContext) return;
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        // Missile-like whoosh with frequency sweep
        oscillator.frequency.setValueAtTime(800, this.audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(400, this.audioContext.currentTime + 0.15);
        oscillator.type = 'sawtooth';
        
        // Lower volume than music (0.05 vs 0.1 for music)
        gainNode.gain.setValueAtTime(0.05, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.15);
        
        oscillator.start();
        oscillator.stop(this.audioContext.currentTime + 0.15);
    }

    private playExplosionSound(): void {
        if (!this.audioContext) return;
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        oscillator.frequency.setValueAtTime(200, this.audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(20, this.audioContext.currentTime + 0.3);
        oscillator.type = 'sawtooth';
        
        gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.3);
        
        oscillator.start();
        oscillator.stop(this.audioContext.currentTime + 0.3);
    }

    private showGameOver(): void {
        this.isPaused = true;
        const modal = document.getElementById('game-over-modal')!;
        document.getElementById('final-score')!.textContent = this.score.toString();
        modal.classList.add('active');
    }

    private showLivesRemaining(): void {
        this.isPaused = true;
        const modal = document.getElementById('lives-remaining-modal')!;
        document.getElementById('remaining-lives')!.textContent = this.player.lives.toString();
        modal.classList.add('active');

        // Countdown
        let count = 3;
        const countdownEl = document.getElementById('lives-countdown')!;
        const interval = setInterval(() => {
            countdownEl.textContent = count.toString();
            count--;
            if (count < 0) {
                clearInterval(interval);
                modal.classList.remove('active');
                this.isPaused = false;
            }
        }, 1000);
    }

    private showLevelComplete(): void {
        this.isPaused = true;
        const modal = document.getElementById('level-complete-modal')!;
        document.getElementById('level-score')!.textContent = this.score.toString();
        document.getElementById('next-level')!.textContent = (this.level + 1).toString();
        modal.classList.add('active');

        // Countdown
        let count = 3;
        const countdownEl = document.getElementById('countdown')!;
        const interval = setInterval(() => {
            countdownEl.textContent = count.toString();
            count--;
            if (count < 0) {
                clearInterval(interval);
                modal.classList.remove('active');
                this.nextLevel();
            }
        }, 1000);
    }

    private nextLevel(): void {
        this.level++;
        this.enemySpeed += 0.4; // Gradually increase speed each level
        this.enemyShootChance += 0.003; // Increase shooting frequency each level
        this.bullets = [];
        this.enemyBullets = [];
        this.enemyDirection = 1;
        this.initEnemies();
        this.isPaused = false;
    }
    private drawAlien(x: number, y: number, type: number = 0): void {
        const ctx = this.ctx;
        
        if (type === 0) {
            // COMMANDER - Top row (red with crown)
            ctx.fillStyle = '#f00';
            ctx.fillRect(x + 8, y + 10, 24, 18);
            
            // Crown head
            ctx.fillRect(x + 10, y + 4, 4, 8);
            ctx.fillRect(x + 16, y + 2, 8, 10);
            ctx.fillRect(x + 26, y + 4, 4, 8);
            
            // Eyes - intimidating
            ctx.fillStyle = '#ff0';
            ctx.fillRect(x + 12, y + 14, 6, 6);
            ctx.fillRect(x + 22, y + 14, 6, 6);
            ctx.fillStyle = '#000';
            ctx.fillRect(x + 14, y + 16, 2, 2);
            ctx.fillRect(x + 24, y + 16, 2, 2);
            
            // Heavy armor tentacles
            ctx.fillStyle = '#f00';
            ctx.fillRect(x + 6, y + 28, 6, 4);
            ctx.fillRect(x + 14, y + 28, 6, 4);
            ctx.fillRect(x + 20, y + 28, 6, 4);
            ctx.fillRect(x + 28, y + 28, 6, 4);
            
        } else if (type === 1) {
            // SOLDIER - Middle row (orange/yellow)
            ctx.fillStyle = '#f80';
            ctx.fillRect(x + 10, y + 8, 20, 18);
            
            // Helmet
            ctx.fillRect(x + 14, y + 4, 12, 6);
            
            // Visor eyes
            ctx.fillStyle = '#0f0';
            ctx.fillRect(x + 14, y + 12, 4, 6);
            ctx.fillRect(x + 22, y + 12, 4, 6);
            ctx.fillStyle = '#000';
            ctx.fillRect(x + 15, y + 14, 2, 3);
            ctx.fillRect(x + 23, y + 14, 2, 3);
            
            // Standard tentacles
            ctx.fillStyle = '#f80';
            ctx.fillRect(x + 8, y + 26, 6, 6);
            ctx.fillRect(x + 16, y + 26, 6, 6);
            ctx.fillRect(x + 26, y + 26, 6, 6);
            
        } else {
            // SCOUT - Bottom row (green, smaller, faster looking)
            ctx.fillStyle = '#0f0';
            ctx.fillRect(x + 12, y + 10, 16, 14);
            
            // Small head
            ctx.fillRect(x + 14, y + 6, 12, 6);
            
            // Large scanning eyes
            ctx.fillStyle = '#ff0';
            ctx.fillRect(x + 14, y + 12, 5, 7);
            ctx.fillRect(x + 21, y + 12, 5, 7);
            ctx.fillStyle = '#000';
            ctx.fillRect(x + 16, y + 14, 2, 3);
            ctx.fillRect(x + 23, y + 14, 2, 3);
            
            // Thin agile tentacles
            ctx.fillStyle = '#0f0';
            ctx.fillRect(x + 10, y + 24, 4, 6);
            ctx.fillRect(x + 18, y + 24, 4, 6);
            ctx.fillRect(x + 26, y + 24, 4, 6);
            
            // Antenna for scanning
            ctx.fillRect(x + 16, y + 2, 2, 4);
            ctx.fillRect(x + 22, y + 2, 2, 4);
        }
    }
    private update(): void {
        // Player movement - left/right
        if (this.keys.has('ArrowLeft')) {
            this.player.x = Math.max(0, this.player.x - 5);
        }
        if (this.keys.has('ArrowRight')) {
            this.player.x = Math.min(this.canvas.width - 50, this.player.x + 5);
        }
        
        // Player movement - up/down
        if (this.keys.has('ArrowUp')) {
            this.player.y = Math.max(this.canvas.height / 2, this.player.y - 5);
        }
        if (this.keys.has('ArrowDown')) {
            this.player.y = Math.min(this.canvas.height - 50, this.player.y + 5);
        }

        // Shooting
        if (this.keys.has(' ') && this.canShoot) {
            this.bullets.push({
                x: this.player.x + 20,
                y: this.player.y - 10,
                active: true
            });
            this.playShootSound();
            this.canShoot = false;
            setTimeout(() => this.canShoot = true, 300); // Rate limit shooting
        }

        // Update bullets
        this.bullets.forEach(bullet => {
            if (bullet.active) {
                bullet.y -= 7;
                if (bullet.y < 0) {
                    bullet.active = false;
                }

                // Check collision with enemies
                this.enemies.forEach(enemy => {
                    if (enemy.active && bullet.active) {
                        const dx = bullet.x - enemy.x;
                        const dy = bullet.y - enemy.y;
                        if (dx > 0 && dx < 40 && dy > 0 && dy < 30) {
                            enemy.active = false;
                            bullet.active = false;
                            // Score based on row: bottom rows worth more
                            // Calculate row from y position (each row is 60 pixels apart)
                            const row = Math.floor((enemy.y - 50) / 60);
                            const totalRows = Math.min(3 + this.level - 1, 6);
                            const bottomRow = totalRows - 1;
                            // Bottom row = 30, next up = 50, next = 70, etc.
                            const points = 30 + (bottomRow - row) * 20;
                            this.score += points;
                            this.playExplosionSound();
                        }
                    }
                });
            }
        });

        // Clean up inactive bullets
        this.bullets = this.bullets.filter(b => b.active);

        // Enemy movement - classic Space Invaders style
        let shouldDropDown = false;
        this.enemies.forEach(enemy => {
            if (enemy.active) {
                enemy.x += this.enemySpeed * this.enemyDirection;
                
                // Check if any enemy hits the edge
                if (enemy.x <= 0 || enemy.x >= this.canvas.width - 40) {
                    shouldDropDown = true;
                }
            }
        });

        // Drop down and reverse direction when hitting edge
        if (shouldDropDown) {
            this.enemyDirection *= -1;
            this.enemies.forEach(enemy => {
                if (enemy.active) {
                    enemy.y += 30; // Drop down one row
                }
            });
        }

        // Enemy shooting - random chance each frame (increases per level)
        if (Math.random() < this.enemyShootChance) {
            const activeEnemies = this.enemies.filter(e => e.active);
            if (activeEnemies.length > 0) {
                const shooter = activeEnemies[Math.floor(Math.random() * activeEnemies.length)];
                this.enemyBullets.push({
                    x: shooter.x + 18,
                    y: shooter.y + 30,
                    active: true
                });
            }
        }

        // Update enemy bullets
        this.enemyBullets.forEach(bullet => {
            if (bullet.active) {
                bullet.y += 5;
                if (bullet.y > this.canvas.height) {
                    bullet.active = false;
                }

                // Check collision with player
                const dx = bullet.x - this.player.x;
                const dy = bullet.y - this.player.y;
                if (dx > 0 && dx < 50 && dy > 0 && dy < 30) {
                    bullet.active = false;
                    this.player.lives--;
                    if (this.player.lives <= 0) {
                        this.showGameOver();
                    } else {
                        this.showLivesRemaining();
                    }
                }
            }
        });

        // Clean up inactive enemy bullets
        this.enemyBullets = this.enemyBullets.filter(b => b.active);

        // Check if all enemies are defeated
        const activeEnemies = this.enemies.filter(e => e.active).length;
        if (activeEnemies === 0 && !this.isPaused) {
            this.showLevelComplete();
        }
    }

    private render(): void {
        // Clear canvas
        this.ctx.fillStyle = '#111';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw player
        this.ctx.fillStyle = '#0f0';
        this.ctx.fillRect(this.player.x, this.player.y, 50, 30);
        
        // Draw player "gun"
        this.ctx.fillRect(this.player.x + 20, this.player.y - 10, 10, 10);

        // Draw bullets
        this.ctx.fillStyle = '#ff0';
        this.bullets.forEach(bullet => {
            if (bullet.active) {
                this.ctx.fillRect(bullet.x, bullet.y, 4, 12);
            }
        });

        // Draw enemy bullets
        this.ctx.fillStyle = '#f0f';
        this.enemyBullets.forEach(bullet => {
            if (bullet.active) {
                this.ctx.fillRect(bullet.x, bullet.y, 4, 12);
            }
        });

        // Draw enemies
        this.enemies.forEach(enemy => {
            if (enemy.active) {
                this.drawAlien(enemy.x, enemy.y, enemy.type || 0);
            }
        });

        // Update score display
        document.getElementById('score')!.textContent = 
            `Score: ${this.score} | Lives: ${this.player.lives} | Level: ${this.level}`;
    }

    private gameLoop = (): void => {
        if (!this.isPaused) {
            this.update();
        }
        this.render();
        requestAnimationFrame(this.gameLoop);
    }
}

// Function to draw alien boss on canvas
function drawAlienBoss(canvasId: string): void {
    const canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d')!;
    
    // Clear canvas
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 48, 48);
    
    // Main body - larger and more menacing
    ctx.fillStyle = '#f00';
    ctx.fillRect(8, 16, 32, 24);
    
    // Boss head/crown
    ctx.fillRect(12, 10, 8, 8);
    ctx.fillRect(28, 10, 8, 8);
    ctx.fillRect(16, 6, 16, 8);
    
    // Horn spikes
    ctx.fillRect(14, 2, 4, 4);
    ctx.fillRect(30, 2, 4, 4);
    ctx.fillRect(22, 0, 4, 6);
    
    // Boss eyes - more aggressive
    ctx.fillStyle = '#ff0';
    ctx.fillRect(14, 20, 6, 8);
    ctx.fillRect(28, 20, 6, 8);
    
    // Evil pupils
    ctx.fillStyle = '#f00';
    ctx.fillRect(16, 22, 2, 4);
    ctx.fillRect(30, 22, 2, 4);
    
    // Menacing mouth
    ctx.fillStyle = '#000';
    ctx.fillRect(18, 32, 12, 4);
    ctx.fillRect(16, 34, 2, 2);
    ctx.fillRect(30, 34, 2, 2);
    
    // Side tentacles/arms
    ctx.fillStyle = '#f00';
    ctx.fillRect(4, 24, 4, 8);
    ctx.fillRect(40, 24, 4, 8);
    ctx.fillRect(2, 28, 2, 4);
    ctx.fillRect(44, 28, 2, 4);
    
    // Bottom tentacles
    ctx.fillRect(10, 40, 6, 6);
    ctx.fillRect(20, 40, 8, 6);
    ctx.fillRect(32, 40, 6, 6);
}

// Initialize game when DOM is ready
window.addEventListener('DOMContentLoaded', () => {
    let game: Game | null = null;
    
    const startGame = () => {
        localStorage.removeItem('jasonvaders_autostart');
        document.getElementById('start-screen-modal')?.classList.remove('active');
        document.getElementById('game-container')!.style.display = 'block';
        
        if (!game) {
            game = new Game('game-canvas');
        }
    };
    
    // Start button click handler
    document.getElementById('start-btn')?.addEventListener('click', startGame);
    
    // Check if we should autostart (from Y key on game over)
    if (localStorage.getItem('jasonvaders_autostart') === 'true') {
        startGame();
    }
    
    // Y key to start from start screen
    window.addEventListener('keydown', (e) => {
        const startModal = document.getElementById('start-screen-modal');
        if (startModal?.classList.contains('active') && e.key.toLowerCase() === 'y') {
            startGame();
        }
    });
    
});
