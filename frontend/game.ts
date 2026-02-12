/**
 * jasonvaders - Frontend game renderer
 * Handles canvas rendering and user input
 */

interface GameObject {
    x: number;
    y: number;
    active: boolean;
    type?: number;
    // Dive attack fields
    diving?: boolean;
    diveTime?: number;
    homeX?: number;
    homeY?: number;
}

interface GameState {
    player: { x: number; y: number; lives: number };
    enemies: GameObject[];
    score: number;
    level: number;
    game_over: boolean;
}

interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    color: string;
    size: number;
}

interface Star {
    x: number;
    y: number;
    speed: number;
    brightness: number;
    size: number;
}

interface PowerUp {
    x: number;
    y: number;
    type: 'shield' | 'rapidfire' | 'tripleshot' | 'bomb';
    active: boolean;
    vy: number;
}

interface MysteryShip {
    x: number;
    y: number;
    active: boolean;
    direction: number;
    points: number;
}

interface FloatingText {
    x: number;
    y: number;
    text: string;
    color: string;
    life: number;
    maxLife: number;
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

    // Visual effects
    private particles: Particle[];
    private stars: Star[];
    private floatingTexts: FloatingText[];
    private shakeTimer: number;
    private shakeIntensity: number;
    private thrusterFrame: number;

    // Power-ups
    private powerUps: PowerUp[];
    private hasShield: boolean;
    private rapidFireTimer: number;
    private tripleShotTimer: number;

    // Mystery ship
    private mysteryShip: MysteryShip;
    private mysteryShipTimer: number;

    // Combo system
    private comboCount: number;
    private lastKillTime: number;

    // Dive attack tracking
    private diveTimer: number;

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
        this.enemySpeed = 0.3;
        this.enemyShootChance = 0.005;
        this.isPaused = false;
        this.audioContext = null;
        this.musicInterval = null;
        this.beatIndex = 0;

        // Visual effects
        this.particles = [];
        this.stars = [];
        this.floatingTexts = [];
        this.shakeTimer = 0;
        this.shakeIntensity = 0;
        this.thrusterFrame = 0;

        // Power-ups
        this.powerUps = [];
        this.hasShield = false;
        this.rapidFireTimer = 0;
        this.tripleShotTimer = 0;

        // Mystery ship
        this.mysteryShip = { x: 0, y: 0, active: false, direction: 1, points: 0 };
        this.mysteryShipTimer = 0;

        // Combo
        this.comboCount = 0;
        this.lastKillTime = 0;

        // Dive attacks
        this.diveTimer = 0;

        this.resizeCanvas();
        this.initStars();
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

    private initStars(): void {
        this.stars = [];
        for (let i = 0; i < 120; i++) {
            this.stars.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * this.canvas.height,
                speed: 0.15 + Math.random() * 1.5,
                brightness: 0.2 + Math.random() * 0.8,
                size: Math.random() < 0.2 ? 2 : 1
            });
        }
    }

    private initEnemies(): void {
        this.enemies = [];
        const cols = Math.min(8, Math.floor(this.canvas.width / 90));
        const rows = Math.min(3 + this.level - 1, 6); // Start with 3 rows, add 1 per level (max 6)
        const spacing = Math.floor(this.canvas.width / (cols + 1));

        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                const xPos = (col + 1) * spacing - 20;
                const yPos = row * 60 + 50;
                this.enemies.push({
                    x: xPos,
                    y: yPos,
                    active: true,
                    type: row % 3, // Cycle through 3 alien types
                    diving: false,
                    diveTime: 0,
                    homeX: xPos,
                    homeY: yPos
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

    private playPowerUpSound(): void {
        if (!this.audioContext) return;
        const osc = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();
        osc.connect(gain);
        gain.connect(this.audioContext.destination);
        // Rising arpeggio C5 -> E5 -> G5
        osc.frequency.setValueAtTime(523, this.audioContext.currentTime);
        osc.frequency.setValueAtTime(659, this.audioContext.currentTime + 0.08);
        osc.frequency.setValueAtTime(784, this.audioContext.currentTime + 0.16);
        osc.type = 'square';
        gain.gain.setValueAtTime(0.15, this.audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.3);
        osc.start();
        osc.stop(this.audioContext.currentTime + 0.3);
    }

    private playMysteryShipSound(): void {
        if (!this.audioContext) return;
        const osc = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();
        osc.connect(gain);
        gain.connect(this.audioContext.destination);
        // Eerie warbling tone
        osc.frequency.setValueAtTime(100, this.audioContext.currentTime);
        osc.frequency.linearRampToValueAtTime(200, this.audioContext.currentTime + 0.5);
        osc.frequency.linearRampToValueAtTime(100, this.audioContext.currentTime + 1.0);
        osc.type = 'triangle';
        gain.gain.setValueAtTime(0.08, this.audioContext.currentTime);
        gain.gain.setValueAtTime(0.08, this.audioContext.currentTime + 0.8);
        gain.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 1.0);
        osc.start();
        osc.stop(this.audioContext.currentTime + 1.0);
    }

    private playComboSound(): void {
        if (!this.audioContext) return;
        const osc = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();
        osc.connect(gain);
        gain.connect(this.audioContext.destination);
        // Higher pitch for higher combos
        const freq = 400 + Math.min(this.comboCount, 10) * 100;
        osc.frequency.setValueAtTime(freq, this.audioContext.currentTime);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.5, this.audioContext.currentTime + 0.1);
        osc.type = 'sine';
        gain.gain.setValueAtTime(0.1, this.audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.15);
        osc.start();
        osc.stop(this.audioContext.currentTime + 0.15);
    }

    private playBombSound(): void {
        if (!this.audioContext) return;
        // Low rumble explosion
        const osc = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();
        osc.connect(gain);
        gain.connect(this.audioContext.destination);
        osc.frequency.setValueAtTime(60, this.audioContext.currentTime);
        osc.frequency.exponentialRampToValueAtTime(20, this.audioContext.currentTime + 0.8);
        osc.type = 'sawtooth';
        gain.gain.setValueAtTime(0.4, this.audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.8);
        osc.start();
        osc.stop(this.audioContext.currentTime + 0.8);
        // Second layer
        const osc2 = this.audioContext.createOscillator();
        const gain2 = this.audioContext.createGain();
        osc2.connect(gain2);
        gain2.connect(this.audioContext.destination);
        osc2.frequency.setValueAtTime(150, this.audioContext.currentTime);
        osc2.frequency.exponentialRampToValueAtTime(30, this.audioContext.currentTime + 0.6);
        osc2.type = 'square';
        gain2.gain.setValueAtTime(0.2, this.audioContext.currentTime);
        gain2.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.6);
        osc2.start();
        osc2.stop(this.audioContext.currentTime + 0.6);
    }

    private playShieldHitSound(): void {
        if (!this.audioContext) return;
        const osc = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();
        osc.connect(gain);
        gain.connect(this.audioContext.destination);
        osc.frequency.setValueAtTime(1000, this.audioContext.currentTime);
        osc.frequency.exponentialRampToValueAtTime(200, this.audioContext.currentTime + 0.3);
        osc.type = 'sine';
        gain.gain.setValueAtTime(0.15, this.audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.3);
        osc.start();
        osc.stop(this.audioContext.currentTime + 0.3);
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
        this.powerUps = [];
        this.particles = [];
        this.floatingTexts = [];
        this.mysteryShip.active = false;
        this.mysteryShipTimer = 0;
        this.diveTimer = 0;
        // Power-up effects carry over between levels as a reward
        this.initEnemies();
        this.isPaused = false;
    }

    // --- Spawning helpers ---

    private spawnExplosion(x: number, y: number, color: string): void {
        const count = 10 + Math.floor(Math.random() * 6);
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
            const speed = 1 + Math.random() * 3;
            this.particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 30 + Math.random() * 20,
                maxLife: 50,
                color: color,
                size: 2 + Math.random() * 3
            });
        }
    }

    private spawnPowerUp(x: number, y: number): void {
        // 12% chance to drop a power-up
        if (Math.random() > 0.12) return;

        const types: Array<PowerUp['type']> = ['shield', 'rapidfire', 'tripleshot', 'bomb'];
        const weights = [0.3, 0.3, 0.3, 0.1]; // bomb is rarer
        let r = Math.random();
        let type: PowerUp['type'] = 'shield';
        for (let i = 0; i < types.length; i++) {
            r -= weights[i];
            if (r <= 0) {
                type = types[i];
                break;
            }
        }

        this.powerUps.push({ x, y, type, active: true, vy: 1.5 });
    }

    private addFloatingText(x: number, y: number, text: string, color: string): void {
        this.floatingTexts.push({ x, y, text, color, life: 60, maxLife: 60 });
    }

    // --- Mystery ship ---

    private trySpawnMysteryShip(): void {
        if (this.mysteryShip.active) return;
        this.mysteryShipTimer++;
        // Spawn roughly every 12-18 seconds
        if (this.mysteryShipTimer > 700 + Math.random() * 400) {
            this.mysteryShipTimer = 0;
            const dir = Math.random() < 0.5 ? 1 : -1;
            this.mysteryShip = {
                x: dir === 1 ? -60 : this.canvas.width + 10,
                y: 20,
                active: true,
                direction: dir,
                points: [100, 150, 200, 300][Math.floor(Math.random() * 4)]
            };
            this.playMysteryShipSound();
        }
    }

    // --- Dive attacks (level 3+) ---

    private tryDiveAttack(): void {
        if (this.level < 3) return;

        this.diveTimer++;
        const diveInterval = Math.max(300 - this.level * 20, 100);
        if (this.diveTimer > diveInterval) {
            this.diveTimer = 0;
            const candidates = this.enemies.filter(e => e.active && !e.diving);
            if (candidates.length > 0) {
                const diver = candidates[Math.floor(Math.random() * candidates.length)];
                diver.diving = true;
                diver.diveTime = 0;
                diver.homeX = diver.x;
                diver.homeY = diver.y;
            }
        }
    }

    // --- Drawing helpers ---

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

    private drawPlayer(): void {
        const ctx = this.ctx;
        const px = this.player.x;
        const py = this.player.y;

        // Shield bubble
        if (this.hasShield) {
            const pulse = 0.5 + 0.3 * Math.sin(Date.now() / 200);
            ctx.strokeStyle = `rgba(0, 150, 255, ${pulse})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(px + 25, py + 12, 32, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = `rgba(0, 200, 255, ${pulse * 0.6})`;
            ctx.beginPath();
            ctx.arc(px + 25, py + 12, 36, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Main body
        ctx.fillStyle = '#0f0';
        ctx.fillRect(px + 5, py + 10, 40, 16);

        // Cockpit/nose
        ctx.fillStyle = '#0d0';
        ctx.fillRect(px + 18, py + 2, 14, 10);
        ctx.fillRect(px + 22, py - 4, 6, 8);

        // Gun barrel
        ctx.fillStyle = '#0f0';
        ctx.fillRect(px + 23, py - 10, 4, 8);

        // Wings
        ctx.fillStyle = '#0a0';
        ctx.fillRect(px, py + 14, 8, 12);
        ctx.fillRect(px + 42, py + 14, 8, 12);

        // Wing tips
        ctx.fillStyle = '#0f0';
        ctx.fillRect(px - 2, py + 18, 4, 6);
        ctx.fillRect(px + 48, py + 18, 4, 6);

        // Cockpit window
        ctx.fillStyle = '#0ff';
        ctx.fillRect(px + 22, py + 6, 6, 4);

        // Thruster flames (animated)
        this.thrusterFrame = (this.thrusterFrame + 1) % 8;
        const flameHeight = 4 + (this.thrusterFrame % 4) * 2;
        ctx.fillStyle = '#ff0';
        ctx.fillRect(px + 14, py + 26, 6, flameHeight);
        ctx.fillRect(px + 30, py + 26, 6, flameHeight);
        ctx.fillStyle = '#f80';
        ctx.fillRect(px + 15, py + 26 + flameHeight - 2, 4, 3);
        ctx.fillRect(px + 31, py + 26 + flameHeight - 2, 4, 3);

        // Rapid fire indicator - extra gun barrels
        if (this.rapidFireTimer > 0) {
            ctx.fillStyle = '#ff0';
            ctx.fillRect(px + 10, py - 2, 3, 3);
            ctx.fillRect(px + 37, py - 2, 3, 3);
        }

        // Triple shot indicator - side barrels
        if (this.tripleShotTimer > 0) {
            ctx.fillStyle = '#f80';
            ctx.fillRect(px + 8, py - 6, 2, 6);
            ctx.fillRect(px + 40, py - 6, 2, 6);
        }
    }

    private drawMysteryShip(): void {
        if (!this.mysteryShip.active) return;
        const ctx = this.ctx;
        const mx = this.mysteryShip.x;
        const my = this.mysteryShip.y;

        // UFO body
        ctx.fillStyle = '#f0f';
        ctx.fillRect(mx + 10, my + 10, 40, 12);

        // UFO dome
        ctx.fillStyle = '#c0f';
        ctx.fillRect(mx + 18, my + 4, 24, 8);
        ctx.fillRect(mx + 24, my, 12, 6);

        // UFO bottom
        ctx.fillStyle = '#f0f';
        ctx.fillRect(mx + 6, my + 22, 48, 4);

        // Blinking lights
        const blink = Math.sin(Date.now() / 100) > 0;
        ctx.fillStyle = blink ? '#ff0' : '#f00';
        ctx.fillRect(mx + 14, my + 14, 4, 4);
        ctx.fillStyle = blink ? '#f00' : '#ff0';
        ctx.fillRect(mx + 28, my + 14, 4, 4);
        ctx.fillStyle = blink ? '#0ff' : '#0f0';
        ctx.fillRect(mx + 42, my + 14, 4, 4);
    }

    private drawPowerUp(pu: PowerUp): void {
        const ctx = this.ctx;
        const px = pu.x;
        const py = pu.y;
        const pulse = 0.6 + 0.4 * Math.sin(Date.now() / 200);

        let color: string;
        let label: string;
        switch (pu.type) {
            case 'shield':    color = '#0af'; label = 'S'; break;
            case 'rapidfire': color = '#ff0'; label = 'R'; break;
            case 'tripleshot':color = '#f80'; label = 'T'; break;
            case 'bomb':      color = '#f00'; label = 'B'; break;
        }

        // Outer glow
        ctx.globalAlpha = pulse * 0.3;
        ctx.fillStyle = color;
        ctx.fillRect(px - 4, py - 4, 24, 24);
        ctx.globalAlpha = 1;

        // Box
        ctx.fillStyle = '#111';
        ctx.fillRect(px, py, 16, 16);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.strokeRect(px, py, 16, 16);

        // Letter
        ctx.fillStyle = color;
        ctx.font = 'bold 12px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText(label, px + 8, py + 13);
    }

    // --- Core game loop methods ---

    private update(): void {
        // Update stars
        this.stars.forEach(star => {
            star.y += star.speed;
            if (star.y > this.canvas.height) {
                star.y = 0;
                star.x = Math.random() * this.canvas.width;
            }
        });

        // Update particles
        this.particles = this.particles.filter(p => {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.03; // slight gravity
            p.life--;
            return p.life > 0;
        });

        // Update floating texts
        this.floatingTexts = this.floatingTexts.filter(ft => {
            ft.y -= 1;
            ft.life--;
            return ft.life > 0;
        });

        // Decrement power-up timers
        if (this.rapidFireTimer > 0) this.rapidFireTimer--;
        if (this.tripleShotTimer > 0) this.tripleShotTimer--;

        // Screen shake decay
        if (this.shakeTimer > 0) this.shakeTimer--;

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

        // Shooting (rapid fire reduces cooldown)
        const shootRate = this.rapidFireTimer > 0 ? 120 : 300;
        if (this.keys.has(' ') && this.canShoot) {
            if (this.tripleShotTimer > 0) {
                // Triple shot - center + two angled
                this.bullets.push(
                    { x: this.player.x + 22, y: this.player.y - 10, active: true },
                    { x: this.player.x + 12, y: this.player.y - 6, active: true, type: -1 },
                    { x: this.player.x + 32, y: this.player.y - 6, active: true, type: 1 }
                );
            } else {
                this.bullets.push({
                    x: this.player.x + 22,
                    y: this.player.y - 10,
                    active: true
                });
            }
            this.playShootSound();
            this.canShoot = false;
            setTimeout(() => this.canShoot = true, shootRate);
        }

        // Update bullets
        this.bullets.forEach(bullet => {
            if (bullet.active) {
                bullet.y -= 7;
                // Spread for triple shot side bullets
                if (bullet.type === -1) bullet.x -= 1.5;
                if (bullet.type === 1) bullet.x += 1.5;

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

                            const row = Math.floor((enemy.y - 50) / 60);
                            const totalRows = Math.min(3 + this.level - 1, 6);
                            const bottomRow = totalRows - 1;
                            const basePoints = 30 + (bottomRow - row) * 20;

                            // Combo system
                            const now = Date.now();
                            if (now - this.lastKillTime < 1000) {
                                this.comboCount++;
                                if (this.comboCount >= 2) {
                                    this.playComboSound();
                                }
                            } else {
                                this.comboCount = 1;
                            }
                            this.lastKillTime = now;

                            const comboMultiplier = this.comboCount >= 2 ? Math.min(this.comboCount, 10) : 1;
                            const points = basePoints * comboMultiplier;
                            this.score += points;

                            // Explosion particles (color matches enemy type)
                            const colors = ['#f00', '#f80', '#0f0'];
                            this.spawnExplosion(enemy.x + 20, enemy.y + 15, colors[enemy.type || 0]);

                            // Floating score text
                            if (comboMultiplier > 1) {
                                this.addFloatingText(enemy.x, enemy.y, `${points} x${comboMultiplier}`, '#ff0');
                            } else {
                                this.addFloatingText(enemy.x, enemy.y, `+${points}`, '#fff');
                            }

                            // Maybe spawn a power-up
                            this.spawnPowerUp(enemy.x + 10, enemy.y + 10);

                            this.playExplosionSound();
                        }
                    }
                });

                // Check collision with mystery ship
                if (this.mysteryShip.active && bullet.active) {
                    const dx = bullet.x - this.mysteryShip.x;
                    const dy = bullet.y - this.mysteryShip.y;
                    if (dx > 0 && dx < 60 && dy > 0 && dy < 26) {
                        bullet.active = false;
                        this.mysteryShip.active = false;
                        this.score += this.mysteryShip.points;
                        this.spawnExplosion(this.mysteryShip.x + 30, this.mysteryShip.y + 13, '#f0f');
                        this.addFloatingText(this.mysteryShip.x + 10, this.mysteryShip.y, `+${this.mysteryShip.points}`, '#f0f');
                        this.playExplosionSound();
                    }
                }
            }
        });

        // Clean up inactive bullets
        this.bullets = this.bullets.filter(b => b.active);

        // Enemy movement - classic Space Invaders style
        let shouldDropDown = false;
        this.enemies.forEach(enemy => {
            if (enemy.active) {
                if (enemy.diving) {
                    // Dive attack: sinusoidal swoop toward the player
                    enemy.diveTime = (enemy.diveTime || 0) + 1;
                    const t = enemy.diveTime;
                    enemy.x = (enemy.homeX || enemy.x) + Math.sin(t * 0.05) * 60;
                    enemy.y += 2.5;

                    // Shoot while diving (higher chance)
                    if (Math.random() < 0.03) {
                        this.enemyBullets.push({
                            x: enemy.x + 18,
                            y: enemy.y + 30,
                            active: true
                        });
                    }

                    // If off screen, return to formation
                    if (enemy.y > this.canvas.height + 30) {
                        enemy.diving = false;
                        enemy.y = enemy.homeY || 50;
                        enemy.x = enemy.homeX || enemy.x;
                        enemy.diveTime = 0;
                    }
                } else {
                    enemy.x += this.enemySpeed * this.enemyDirection;

                    if (enemy.x <= 0 || enemy.x >= this.canvas.width - 40) {
                        shouldDropDown = true;
                    }
                }
            }
        });

        // Drop down and reverse direction when hitting edge
        if (shouldDropDown) {
            this.enemyDirection *= -1;
            this.enemies.forEach(enemy => {
                if (enemy.active && !enemy.diving) {
                    enemy.y += 30; // Drop down one row
                }
            });
        }

        // Enemy shooting - random chance each frame (increases per level)
        if (Math.random() < this.enemyShootChance) {
            const activeEnemies = this.enemies.filter(e => e.active && !e.diving);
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

                    if (this.hasShield) {
                        // Shield absorbs the hit
                        this.hasShield = false;
                        this.playShieldHitSound();
                        this.spawnExplosion(this.player.x + 25, this.player.y + 12, '#0af');
                        this.addFloatingText(this.player.x, this.player.y - 20, 'SHIELD!', '#0af');
                    } else {
                        this.player.lives--;
                        this.shakeTimer = 15;
                        this.shakeIntensity = 8;
                        this.spawnExplosion(this.player.x + 25, this.player.y + 15, '#0f0');
                        if (this.player.lives <= 0) {
                            this.showGameOver();
                        } else {
                            this.showLivesRemaining();
                        }
                    }
                }
            }
        });

        // Clean up inactive enemy bullets
        this.enemyBullets = this.enemyBullets.filter(b => b.active);

        // Update mystery ship
        if (this.mysteryShip.active) {
            this.mysteryShip.x += 2 * this.mysteryShip.direction;
            if (this.mysteryShip.x > this.canvas.width + 60 || this.mysteryShip.x < -70) {
                this.mysteryShip.active = false;
            }
        } else {
            this.trySpawnMysteryShip();
        }

        // Update power-ups (fall down and check pickup)
        this.powerUps.forEach(pu => {
            if (pu.active) {
                pu.y += pu.vy;
                if (pu.y > this.canvas.height) {
                    pu.active = false;
                }

                // Check pickup by player
                const pdx = (pu.x + 8) - (this.player.x + 25);
                const pdy = (pu.y + 8) - (this.player.y + 15);
                if (Math.abs(pdx) < 30 && Math.abs(pdy) < 25) {
                    pu.active = false;
                    this.playPowerUpSound();

                    switch (pu.type) {
                        case 'shield':
                            this.hasShield = true;
                            this.addFloatingText(this.player.x, this.player.y - 20, 'SHIELD!', '#0af');
                            break;
                        case 'rapidfire':
                            this.rapidFireTimer = 600; // ~10 seconds at 60fps
                            this.addFloatingText(this.player.x, this.player.y - 20, 'RAPID FIRE!', '#ff0');
                            break;
                        case 'tripleshot':
                            this.tripleShotTimer = 480; // ~8 seconds
                            this.addFloatingText(this.player.x, this.player.y - 20, 'TRIPLE SHOT!', '#f80');
                            break;
                        case 'bomb':
                            this.addFloatingText(this.player.x, this.player.y - 20, 'BOMB!', '#f00');
                            this.playBombSound();
                            // Destroy all enemies with chain explosions
                            this.enemies.forEach(e => {
                                if (e.active) {
                                    e.active = false;
                                    this.score += 10;
                                    this.spawnExplosion(e.x + 20, e.y + 15, '#f80');
                                }
                            });
                            this.shakeTimer = 20;
                            this.shakeIntensity = 12;
                            break;
                    }
                }
            }
        });
        this.powerUps = this.powerUps.filter(pu => pu.active);

        // Try dive attacks
        this.tryDiveAttack();

        // Check if all enemies are defeated
        const activeEnemies = this.enemies.filter(e => e.active).length;
        if (activeEnemies === 0 && !this.isPaused) {
            this.showLevelComplete();
        }
    }

    private render(): void {
        const ctx = this.ctx;

        // Screen shake offset
        let shakeX = 0, shakeY = 0;
        if (this.shakeTimer > 0) {
            const intensity = this.shakeIntensity * (this.shakeTimer / 15);
            shakeX = (Math.random() - 0.5) * intensity;
            shakeY = (Math.random() - 0.5) * intensity;
        }

        ctx.save();
        ctx.translate(shakeX, shakeY);

        // Clear canvas
        ctx.fillStyle = '#111';
        ctx.fillRect(-10, -10, this.canvas.width + 20, this.canvas.height + 20);

        // Draw scrolling starfield
        this.stars.forEach(star => {
            ctx.fillStyle = `rgba(255, 255, 255, ${star.brightness})`;
            ctx.fillRect(star.x, star.y, star.size, star.size);
        });

        // Draw player ship
        this.drawPlayer();

        // Draw bullets with trails
        this.bullets.forEach(bullet => {
            if (bullet.active) {
                ctx.fillStyle = '#ff0';
                ctx.fillRect(bullet.x, bullet.y, 4, 12);
                ctx.fillStyle = 'rgba(255, 255, 0, 0.3)';
                ctx.fillRect(bullet.x, bullet.y + 12, 4, 8);
            }
        });

        // Draw enemy bullets with trails
        this.enemyBullets.forEach(bullet => {
            if (bullet.active) {
                ctx.fillStyle = '#f0f';
                ctx.fillRect(bullet.x, bullet.y, 4, 12);
                ctx.fillStyle = 'rgba(255, 0, 255, 0.3)';
                ctx.fillRect(bullet.x, bullet.y - 8, 4, 8);
            }
        });

        // Draw enemies
        this.enemies.forEach(enemy => {
            if (enemy.active) {
                this.drawAlien(enemy.x, enemy.y, enemy.type || 0);
                // Diving indicator - red glow under diving enemies
                if (enemy.diving) {
                    ctx.fillStyle = `rgba(255, 0, 0, ${0.3 + 0.3 * Math.sin(Date.now() / 100)})`;
                    ctx.fillRect(enemy.x + 5, enemy.y + 32, 30, 2);
                }
            }
        });

        // Draw mystery ship
        this.drawMysteryShip();

        // Draw power-ups
        this.powerUps.forEach(pu => {
            if (pu.active) this.drawPowerUp(pu);
        });

        // Draw particles
        this.particles.forEach(p => {
            const alpha = p.life / p.maxLife;
            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x, p.y, p.size, p.size);
        });
        ctx.globalAlpha = 1;

        // Draw floating texts
        this.floatingTexts.forEach(ft => {
            const alpha = ft.life / ft.maxLife;
            ctx.globalAlpha = alpha;
            ctx.fillStyle = ft.color;
            ctx.font = 'bold 14px Courier New';
            ctx.textAlign = 'center';
            ctx.fillText(ft.text, ft.x + 20, ft.y);
        });
        ctx.globalAlpha = 1;

        // Draw combo indicator (top right)
        if (this.comboCount >= 2 && Date.now() - this.lastKillTime < 1500) {
            ctx.fillStyle = '#ff0';
            ctx.font = 'bold 20px Courier New';
            ctx.textAlign = 'right';
            ctx.fillText(`COMBO x${this.comboCount}`, this.canvas.width - 20, 30);
        }

        // Draw active power-up HUD (right side)
        let hudY = 50;
        ctx.textAlign = 'right';
        ctx.font = '14px Courier New';
        if (this.hasShield) {
            ctx.fillStyle = '#0af';
            ctx.fillText('● SHIELD', this.canvas.width - 20, hudY);
            hudY += 20;
        }
        if (this.rapidFireTimer > 0) {
            ctx.fillStyle = '#ff0';
            ctx.fillText(`● RAPID FIRE ${Math.ceil(this.rapidFireTimer / 60)}s`, this.canvas.width - 20, hudY);
            hudY += 20;
        }
        if (this.tripleShotTimer > 0) {
            ctx.fillStyle = '#f80';
            ctx.fillText(`● TRIPLE SHOT ${Math.ceil(this.tripleShotTimer / 60)}s`, this.canvas.width - 20, hudY);
            hudY += 20;
        }

        ctx.restore();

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
