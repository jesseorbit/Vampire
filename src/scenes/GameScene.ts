import Phaser from 'phaser';
import {
  GAME_WIDTH, GAME_HEIGHT, WORLD_SIZE, PLAYER, ENEMY_TYPES, EnemyType, COLORS,
  WEAPONS, PASSIVES, EVOLVED_WEAPONS, MAX_WEAPONS, MAX_PASSIVES, S, setGameSize,
} from '../constants';

// ========== TYPES ==========
interface PlayerStats {
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpToNext: number;
  kills: number;
  coins: number;
}

interface WeaponState {
  id: string;
  level: number;
  evolved: boolean;
  evolvedId?: string;
}

interface PassiveState {
  id: string;
  level: number;
}

interface EnemyData {
  type: EnemyType;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  baseSpeed: number;
  xp: number;
  score: number;
  lastShot?: number;
  frozen?: number;
}

// ========== COMPUTED STATS ==========
interface ComputedStats {
  attackMult: number;
  speedMult: number;
  armorMult: number;
  magnetMult: number;
  regenPerSec: number;
  areaMult: number;
  cooldownMult: number;
  extraProj: number;
}

export class GameScene extends Phaser.Scene {
  player!: Phaser.Physics.Arcade.Sprite;
  stats!: PlayerStats;
  weapons: WeaponState[] = [];
  passives: PassiveState[] = [];
  computed!: ComputedStats;

  enemies!: Phaser.Physics.Arcade.Group;
  bullets!: Phaser.Physics.Arcade.Group;
  enemyBullets!: Phaser.Physics.Arcade.Group;
  gems!: Phaser.Physics.Arcade.Group;
  coins!: Phaser.Physics.Arcade.Group;

  // weapon visuals
  shieldOrbs: Phaser.GameObjects.Sprite[] = [];
  drones: Phaser.Physics.Arcade.Sprite[] = [];
  weaponTimers: Map<string, Phaser.Time.TimerEvent> = new Map();
  laserGraphics!: Phaser.GameObjects.Graphics;
  frostGraphics!: Phaser.GameObjects.Graphics;
  magnetGraphics!: Phaser.GameObjects.Graphics;
  boomerangs: Phaser.Physics.Arcade.Sprite[] = [];

  // joystick
  joystickBase!: Phaser.GameObjects.Image;
  joystickThumb!: Phaser.GameObjects.Image;
  joystickPointer: Phaser.Input.Pointer | null = null;
  joystickVec = new Phaser.Math.Vector2(0, 0);

  // timing
  elapsedTime = 0;
  lastAutoAttack = 0;
  autoAttackCooldown = 500; // ms, not pixels
  spawnTimer = 0;
  bossSpawned = new Set<number>();
  gameOver = false;
  regenAccum = 0;
  lastShieldDamage: Map<number, number> = new Map();

  // final boss
  finalBoss: Phaser.Physics.Arcade.Sprite | null = null;
  finalBossSpawned = false;
  finalBossPhase = 0; // 0=not started, 1/2/3
  finalBossAttackTimer?: Phaser.Time.TimerEvent;
  stageClear = false;

  constructor() {
    super('Game');
  }

  create(): void {
    this.gameOver = false;
    this.stageClear = false;
    this.elapsedTime = 0;
    this.lastAutoAttack = 0;
    this.spawnTimer = 0;
    this.regenAccum = 0;
    this.bossSpawned = new Set();
    this.shieldOrbs = [];
    this.drones = [];
    this.boomerangs = [];
    this.weaponTimers = new Map();
    this.lastShieldDamage = new Map();
    this.finalBoss = null;
    this.finalBossSpawned = false;
    this.finalBossPhase = 0;
    this.finalBossAttackTimer = undefined;

    // sync GAME_WIDTH/HEIGHT with actual scale
    setGameSize(this.scale.width, this.scale.height);

    this.physics.world.setBounds(-WORLD_SIZE / 2, -WORLD_SIZE / 2, WORLD_SIZE, WORLD_SIZE);
    this.cameras.main.setBackgroundColor(0xeef2ff);
    this.createBackground();

    // groups
    this.enemies = this.physics.add.group();
    this.bullets = this.physics.add.group({ runChildUpdate: false });
    this.enemyBullets = this.physics.add.group({ maxSize: 50 });
    this.gems = this.physics.add.group();
    this.coins = this.physics.add.group();

    // graphics layers
    this.laserGraphics = this.add.graphics().setDepth(5);
    this.frostGraphics = this.add.graphics().setDepth(4);
    this.magnetGraphics = this.add.graphics().setDepth(3);

    // player
    this.player = this.physics.add.sprite(0, 0, 'player');
    this.player.setDepth(10).setCircle(S(14), S(8), S(12)).setCollideWorldBounds(true);
    const inner = this.add.sprite(0, 0, 'player_inner').setDepth(11);
    this.player.setData('inner', inner);

    this.stats = {
      hp: PLAYER.maxHp,
      maxHp: PLAYER.maxHp,
      level: 1,
      xp: 0,
      xpToNext: 20,
      kills: 0,
      coins: 0,
    };

    // start with bolt weapon
    this.weapons = [{ id: 'bolt', level: 1, evolved: false }];
    this.passives = [];
    this.recomputeStats();

    // camera
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);

    // collisions
    this.physics.add.overlap(this.bullets, this.enemies, this.onBulletHitEnemy as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback, undefined, this);
    this.physics.add.overlap(this.player, this.enemies, this.onPlayerHitEnemy as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback, undefined, this);
    this.physics.add.overlap(this.player, this.gems, this.onCollectGem as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback, undefined, this);
    this.physics.add.overlap(this.player, this.coins, this.onCollectCoin as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback, undefined, this);
    this.physics.add.overlap(this.player, this.enemyBullets, this.onEnemyBulletHitPlayer as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback, undefined, this);

    this.createJoystick();
    this.scene.launch('UI');
    this.player.setData('invincible', false);
  }

  // ========== COMPUTED STATS ==========
  recomputeStats(): void {
    let atk = 1, spd = 1, armor = 0, magnet = 1, regen = 0, area = 1, cd = 1, proj = 0;
    for (const p of this.passives) {
      const lv = p.level;
      switch (p.id) {
        case 'power': atk += lv * 0.1; break;
        case 'speed': spd += lv * 0.08; break;
        case 'armor': armor += lv * 0.05; break;
        case 'magnet':
          // base 18px. Lv1:36px, Lv2:54px, Lv3:90px, Lv4:162px, Lv5:360px
          magnet = [1, 2, 3, 5, 9, 20][lv]; break;
        case 'regen':
          regen = [0, 0.5, 1, 1.5, 2, 3][lv]; break;
        case 'area': area += lv * 0.1; break;
        case 'cooldown': cd *= (1 - lv * 0.05); break;
        case 'proj': proj += lv === 5 ? 6 : lv; break;
      }
    }
    this.computed = {
      attackMult: atk,
      speedMult: spd,
      armorMult: Math.min(armor, 0.75),
      magnetMult: magnet,
      regenPerSec: regen,
      areaMult: area,
      cooldownMult: cd,
      extraProj: proj,
    };
  }

  // ========== WEAPON STATS HELPERS ==========
  private getWeapon(id: string): WeaponState | undefined {
    return this.weapons.find(w => w.id === id);
  }

  private hasPassive(id: string): boolean {
    return this.passives.some(p => p.id === id);
  }

  private getPassiveLevel(id: string): number {
    return this.passives.find(p => p.id === id)?.level || 0;
  }

  private getBoltDamage(): number {
    const w = this.getWeapon('bolt');
    if (!w) return 0;
    let dmg = 10;
    if (w.level >= 2) dmg *= 1.3;
    if (w.level >= 5) dmg *= 1.5;
    if (w.evolved) dmg *= 2.5;
    return dmg * this.computed.attackMult;
  }

  private getBoltCount(): number {
    const w = this.getWeapon('bolt');
    if (!w) return 0;
    let count = 1 + this.computed.extraProj;
    if (w.level >= 3) count += 1;
    if (w.level >= 5) count += 1;
    if (w.evolved) count += 1;
    return count;
  }

  private getBoltCooldown(): number {
    const w = this.getWeapon('bolt');
    if (!w) return 500;
    let cd = this.autoAttackCooldown; // 500ms
    if (w.level >= 2) cd *= 0.9;      // 450ms
    if (w.level >= 3) cd *= 0.85;     // ~383ms
    if (w.level >= 4) cd *= 0.8;      // ~306ms
    if (w.level >= 5) cd *= 0.7;      // ~214ms
    if (w.evolved) cd = 80;            // 80ms = 초당 12발 기관총
    return cd * this.computed.cooldownMult;
  }

  private getBoltPierce(): number {
    const w = this.getWeapon('bolt');
    if (!w) return 0;
    let pierce = 0;
    if (w.level >= 4) pierce += 1;
    if (w.evolved) pierce += 1;
    return pierce;
  }

  // ========== BACKGROUND & JOYSTICK ==========
  private createBackground(): void {
    const g = this.add.graphics().setDepth(-10);
    const half = WORLD_SIZE / 2;
    const rng = new Phaser.Math.RandomDataGenerator(['catspace']);

    // soft dot grid
    const gridSize = 150;
    for (let x = -half; x <= half; x += gridSize) {
      for (let y = -half; y <= half; y += gridSize) {
        g.fillStyle(0xc8d6e5, 0.25);
        g.fillCircle(x, y, 1.5);
      }
    }

    // stars (small twinkles)
    for (let i = 0; i < 60; i++) {
      const sx = rng.between(-half, half);
      const sy = rng.between(-half, half);
      const alpha = rng.realInRange(0.08, 0.25);
      g.fillStyle(0xb8c6db, alpha);
      g.fillCircle(sx, sy, rng.realInRange(0.5, 1.5));
    }

    // small planets / cute deco scattered around
    for (let i = 0; i < 12; i++) {
      const px = rng.between(-half + 200, half - 200);
      const py = rng.between(-half + 200, half - 200);
      const pr = rng.between(8, 18);
      const colors = [0xffb8c6, 0xb69ae8, 0x88ccff, 0xffd93d, 0x69f0ae, 0xffb347];
      const color = colors[rng.between(0, colors.length - 1)];
      g.fillStyle(color, 0.08);
      g.fillCircle(px, py, pr);
      g.lineStyle(1, color, 0.06);
      g.strokeCircle(px, py, pr);
      // ring on some
      if (rng.frac() > 0.5) {
        g.lineStyle(0.8, color, 0.06);
        g.strokeEllipse(px, py, pr * 2.5, pr * 0.7);
      }
    }

    // cat paw prints scattered (super subtle)
    for (let i = 0; i < 8; i++) {
      const px = rng.between(-half + 300, half - 300);
      const py = rng.between(-half + 300, half - 300);
      g.fillStyle(0xc8d6e5, 0.08);
      // pad
      g.fillEllipse(px, py, 10, 8);
      // toes
      g.fillCircle(px - 4, py - 6, 2.5);
      g.fillCircle(px, py - 7, 2.5);
      g.fillCircle(px + 4, py - 6, 2.5);
    }

    // world boundary
    g.lineStyle(3, 0xffb8c6, 0.35);
    g.strokeRoundedRect(-half, -half, WORLD_SIZE, WORLD_SIZE, 30);
    g.lineStyle(1, 0xffb8c6, 0.12);
    g.strokeRoundedRect(-half + 20, -half + 20, WORLD_SIZE - 40, WORLD_SIZE - 40, 25);
  }

  private createJoystick(): void {
    this.joystickBase = this.add.image(0, 0, 'joystick_base').setScrollFactor(0).setDepth(100).setVisible(false);
    this.joystickThumb = this.add.image(0, 0, 'joystick_thumb').setScrollFactor(0).setDepth(101).setVisible(false);

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.gameOver) return;
      if (pointer.y > GAME_HEIGHT * 0.25) {
        this.joystickPointer = pointer;
        this.joystickBase.setPosition(pointer.x, pointer.y).setVisible(true);
        this.joystickThumb.setPosition(pointer.x, pointer.y).setVisible(true);
      }
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.joystickPointer && pointer.id === this.joystickPointer.id) {
        const maxDist = 50;
        const dx = pointer.x - this.joystickBase.x;
        const dy = pointer.y - this.joystickBase.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const clampDist = Math.min(dist, maxDist);
        const angle = Math.atan2(dy, dx);
        this.joystickThumb.setPosition(
          this.joystickBase.x + Math.cos(angle) * clampDist,
          this.joystickBase.y + Math.sin(angle) * clampDist,
        );
        this.joystickVec.set(dist > 10 ? Math.cos(angle) : 0, dist > 10 ? Math.sin(angle) : 0);
      }
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (this.joystickPointer && pointer.id === this.joystickPointer.id) {
        this.joystickPointer = null;
        this.joystickBase.setVisible(false);
        this.joystickThumb.setVisible(false);
        this.joystickVec.set(0, 0);
      }
    });
  }

  // ========== UPDATE ==========
  update(time: number, delta: number): void {
    if (this.gameOver) return;
    this.elapsedTime += delta / 1000;

    // movement
    const speed = PLAYER.speed * this.computed.speedMult;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const isMoving = this.joystickVec.x !== 0 || this.joystickVec.y !== 0;
    if (isMoving) {
      body.setVelocity(this.joystickVec.x * speed, this.joystickVec.y * speed);
    } else {
      body.setVelocity(0, 0);
    }

    // cat animation (rotation only, no scale to avoid blur)
    if (isMoving) {
      const targetAngle = this.joystickVec.x * 0.1;
      this.player.setRotation(this.player.rotation + (targetAngle - this.player.rotation) * 0.12);
    } else {
      this.player.setRotation(this.player.rotation * 0.9);
    }

    (this.player.getData('inner') as Phaser.GameObjects.Sprite).setPosition(this.player.x, this.player.y);

    // regen
    if (this.computed.regenPerSec > 0) {
      this.regenAccum += this.computed.regenPerSec * delta / 1000;
      if (this.regenAccum >= 1) {
        const heal = Math.floor(this.regenAccum);
        this.regenAccum -= heal;
        this.stats.hp = Math.min(this.stats.hp + heal, this.stats.maxHp);
      }
    }

    // auto attack (bolt)
    if (this.getWeapon('bolt')) {
      const cd = this.getBoltCooldown();
      if (time - this.lastAutoAttack > cd) {
        this.fireAutoAttack();
        this.lastAutoAttack = time;
      }
    }

    // magnet
    this.magnetPickup();

    // spawn (stop spawning during final boss)
    if (!this.finalBossSpawned) {
      this.spawnTimer += delta / 1000;
      if (this.spawnTimer > this.getSpawnInterval()) {
        this.spawnEnemy();
        this.spawnTimer = 0;
      }
      this.checkBossSpawn();
    }

    // final boss at 10 min
    this.checkFinalBoss(time);
    this.updateFinalBoss(time);

    // weapons update
    this.updateShield(time);
    this.updateDrones(time);
    this.updateFrost();
    this.updateBoomerangs(time);

    // spin bullets
    this.bullets.getChildren().forEach(b => {
      const bullet = b as Phaser.Physics.Arcade.Sprite;
      if (bullet.active) bullet.rotation += 0.2;
    });

    // enemy AI
    this.updateEnemies(time);
    this.cleanupBullets();

    // emit
    this.events.emit('statsUpdate', this.stats, this.elapsedTime, this.weapons, this.passives, this.finalBoss);
  }

  // ========== AUTO ATTACK (BOLT / PLASMA) ==========
  private fireAutoAttack(): void {
    const w = this.getWeapon('bolt');
    if (!w) return;
    // evolved: much longer range
    let range = 400;
    if (w.level >= 3) range = 450;
    if (w.level >= 5) range = 500;
    if (w.evolved) range = 700;
    const nearest = this.findNearestEnemy(range);
    if (!nearest) return;

    const count = this.getBoltCount();
    const damage = this.getBoltDamage();
    const pierce = this.getBoltPierce();
    const isEvolved = w.evolved;
    const texture = isEvolved ? 'bullet_plasma' : 'bullet';
    const bulletSpeed = isEvolved ? 400 : 350;

    if (count === 1) {
      this.fireBullet(this.player.x, this.player.y, nearest.x, nearest.y, damage, pierce, texture, bulletSpeed);
    } else {
      const angle = Phaser.Math.Angle.Between(this.player.x, this.player.y, nearest.x, nearest.y);
      const spread = isEvolved ? 0.1 : 0.2;
      for (let i = 0; i < count; i++) {
        const a = angle + (i - (count - 1) / 2) * spread;
        this.fireBullet(
          this.player.x, this.player.y,
          this.player.x + Math.cos(a) * 300,
          this.player.y + Math.sin(a) * 300,
          damage, pierce, texture, bulletSpeed,
        );
      }
    }
  }

  private fireBullet(fx: number, fy: number, tx: number, ty: number, damage: number, pierce: number, texture: string, speed: number): void {
    // find inactive bullet or create new
    let bullet: Phaser.Physics.Arcade.Sprite | null = null;
    const children = this.bullets.getChildren();
    for (let i = 0; i < children.length; i++) {
      const b = children[i] as Phaser.Physics.Arcade.Sprite;
      if (!b.active) { bullet = b; break; }
    }
    if (!bullet) {
      bullet = this.bullets.create(fx, fy, texture) as Phaser.Physics.Arcade.Sprite;
    } else {
      bullet.setTexture(texture);
      bullet.setPosition(fx, fy);
      bullet.setActive(true).setVisible(true);
    }
    bullet.setDepth(5);
    bullet.setData('damage', damage);
    bullet.setData('pierce', pierce);
    bullet.setData('hitSet', new Set<number>());
    const isPlasma = texture === 'bullet_plasma';
    bullet.setCircle(isPlasma ? S(8) : S(5), isPlasma ? S(2) : S(2), isPlasma ? S(2) : S(2));
    const angle = Phaser.Math.Angle.Between(fx, fy, tx, ty);
    bullet.setRotation(angle);
    (bullet.body as Phaser.Physics.Arcade.Body).setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    bullet.setData('expireAt', this.time.now + 4000);
  }

  private deactivateBullet(bullet: Phaser.Physics.Arcade.Sprite): void {
    bullet.setActive(false).setVisible(false);
    bullet.body?.stop();
  }



  // ========== SHIELD / STORMWALL ==========
  setupShield(): void {
    this.shieldOrbs.forEach(o => o.destroy());
    this.shieldOrbs = [];
    const w = this.getWeapon('shield');
    if (!w) return;
    let count = 3;
    if (w.level >= 2) count += 1;
    if (w.level >= 4) count += 2;
    if (w.level >= 5) count += 2;
    if (w.evolved) count += 3;
    const tex = w.evolved ? 'shield_orb_evolved' : 'shield_orb';
    for (let i = 0; i < count; i++) {
      const orb = this.add.sprite(0, 0, tex).setDepth(9);
      this.shieldOrbs.push(orb);
    }
  }

  private updateShield(time: number): void {
    if (this.shieldOrbs.length === 0) return;
    const w = this.getWeapon('shield');
    if (!w) return;
    let radius = 50 * this.computed.areaMult;
    if (w.level >= 3) radius *= 1.2;
    let speed = 0.003;
    if (w.level >= 4) speed = 0.004;
    if (w.evolved) speed = 0.005;

    let dmg = 15;
    if (w.level >= 2) dmg *= 1.2;
    if (w.level >= 5) dmg *= 1.5;
    if (w.evolved) dmg *= 2;
    dmg *= this.computed.attackMult;

    this.shieldOrbs.forEach((orb, i) => {
      const angle = time * speed + (i / this.shieldOrbs.length) * Math.PI * 2;
      orb.setPosition(this.player.x + Math.cos(angle) * radius, this.player.y + Math.sin(angle) * radius);
    });

    // damage (throttled per enemy)
    this.enemies.getChildren().forEach((e) => {
      const enemy = e as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) return;
      const eid = (enemy as any).__id || ((enemy as any).__id = Math.random());
      const lastHit = this.lastShieldDamage.get(eid) || 0;
      if (time - lastHit < 200) return;
      for (const orb of this.shieldOrbs) {
        if (Phaser.Math.Distance.Between(orb.x, orb.y, enemy.x, enemy.y) < 22) {
          this.damageEnemy(enemy, dmg);
          this.lastShieldDamage.set(eid, time);
          break;
        }
      }
    });
  }

  // ========== DRONE / SWARM ==========
  setupDrones(): void {
    this.drones.forEach(d => d.destroy());
    this.drones = [];
    const w = this.getWeapon('drone');
    if (!w) return;
    let count = 1;
    if (w.level >= 2) count += 1;
    if (w.level >= 4) count += 1;
    if (w.level >= 5) count += 1;
    if (w.evolved) count += 2;
    const tex = w.evolved ? 'drone_evolved' : 'drone';
    for (let i = 0; i < count; i++) {
      const drone = this.physics.add.sprite(this.player.x, this.player.y - 40, tex).setDepth(9);
      drone.setData('lastDmg', 0);
      this.drones.push(drone);
      this.physics.add.overlap(drone, this.enemies, ((d: any, eObj: any) => {
        const enemy = eObj as Phaser.Physics.Arcade.Sprite;
        if (!enemy.active) return;
        const now = this.time.now;
        if (now - (drone.getData('lastDmg') || 0) < 300) return;
        drone.setData('lastDmg', now);
        let dmg = 8;
        if (w.level >= 3) dmg *= 1.4;
        if (w.level >= 5) dmg *= 1.6;
        if (w.evolved) dmg *= 2;
        this.damageEnemy(enemy, dmg * this.computed.attackMult);
      }) as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback);
    }
  }

  private updateDrones(time: number): void {
    const w = this.getWeapon('drone');
    if (!w) return;
    const chaseSpeed = w.evolved ? 280 : 200;
    const chaseRange = w.evolved ? 400 : 300;
    this.drones.forEach((drone, i) => {
      if (!drone.active) return;
      const target = this.findNearestEnemy(chaseRange);
      if (target) {
        const a = Phaser.Math.Angle.Between(drone.x, drone.y, target.x, target.y);
        (drone.body as Phaser.Physics.Arcade.Body).setVelocity(Math.cos(a) * chaseSpeed, Math.sin(a) * chaseSpeed);
      } else {
        const a = time * 0.002 + (i / Math.max(this.drones.length, 1)) * Math.PI * 2;
        const tx = this.player.x + Math.cos(a) * 60;
        const ty = this.player.y + Math.sin(a) * 60;
        const angle = Phaser.Math.Angle.Between(drone.x, drone.y, tx, ty);
        (drone.body as Phaser.Physics.Arcade.Body).setVelocity(Math.cos(angle) * 150, Math.sin(angle) * 150);
      }
    });
  }

  // ========== BOMB / METEOR ==========
  setupBomb(): void {
    const existing = this.weaponTimers.get('bomb');
    if (existing) existing.destroy();
    const w = this.getWeapon('bomb');
    if (!w) return;
    let interval = 4000;
    if (w.level >= 3) interval *= 0.8;
    interval *= this.computed.cooldownMult;
    this.weaponTimers.set('bomb', this.time.addEvent({
      delay: interval, callback: () => this.dropBomb(), loop: true,
    }));
  }

  private dropBomb(): void {
    if (this.gameOver) return;
    const w = this.getWeapon('bomb');
    if (!w) return;
    let bombCount = 1;
    if (w.level >= 4) bombCount = 2;
    if (w.evolved) bombCount = 3;
    for (let b = 0; b < bombCount; b++) {
      const target = this.findNthEnemy(350, b);
      if (!target) break;
      const tex = w.evolved ? 'bomb_meteor' : 'bomb';
      const bSprite = this.add.sprite(target.x, target.y - (w.evolved ? 200 : 0), tex).setDepth(5);
      this.tweens.add({
        targets: bSprite,
        y: target.y,
        scaleX: w.evolved ? 2 : 1.5,
        scaleY: w.evolved ? 2 : 1.5,
        duration: w.evolved ? 500 : 300,
        onComplete: () => {
          let radius = 60 * this.computed.areaMult;
          if (w.level >= 2) radius *= 1.25;
          if (w.level >= 5) radius *= 1.5;
          if (w.evolved) radius *= 1.5;
          let dmg = 30;
          if (w.level >= 5) dmg *= 1.8;
          if (w.evolved) dmg *= 2.5;
          dmg *= this.computed.attackMult;

          const expl = this.add.sprite(bSprite.x, bSprite.y, 'explosion').setDepth(5).setAlpha(0.6);
          if (w.evolved) expl.setTint(0xff4400);
          this.tweens.add({ targets: expl, alpha: 0, scaleX: 2, scaleY: 2, duration: 400, onComplete: () => expl.destroy() });

          this.enemies.getChildren().forEach((e) => {
            const enemy = e as Phaser.Physics.Arcade.Sprite;
            if (!enemy.active) return;
            if (Phaser.Math.Distance.Between(bSprite.x, bSprite.y, enemy.x, enemy.y) < radius)
              this.damageEnemy(enemy, dmg);
          });

          // evolved: chain lightning after explosion
          if (w.evolved) {
            this.time.delayedCall(200, () => {
              const nearby: Phaser.Physics.Arcade.Sprite[] = [];
              this.enemies.getChildren().forEach(e => {
                const en = e as Phaser.Physics.Arcade.Sprite;
                if (en.active && Phaser.Math.Distance.Between(bSprite.x, bSprite.y, en.x, en.y) < radius * 1.5)
                  nearby.push(en);
              });
              for (let li = 0; li < Math.min(3, nearby.length); li++) {
                this.time.delayedCall(li * 80, () => {
                  if (!nearby[li]?.active) return;
                  this.drawLightningBolt(bSprite.x, bSprite.y, nearby[li].x, nearby[li].y, 0xffd93d);
                  this.damageEnemy(nearby[li], dmg * 0.4);
                });
              }
            });
          }

          bSprite.destroy();
        },
      });
    }
  }

  // ========== LASER / DEATH RAY ==========
  setupLaser(): void {
    const existing = this.weaponTimers.get('laser');
    if (existing) existing.destroy();
    const w = this.getWeapon('laser');
    if (!w) return;
    let interval = 3000;
    if (w.level >= 4) interval *= 0.7;
    interval *= this.computed.cooldownMult;
    this.weaponTimers.set('laser', this.time.addEvent({
      delay: interval, callback: () => this.fireLaser(), loop: true,
    }));
  }

  private fireLaser(): void {
    if (this.gameOver) return;
    const w = this.getWeapon('laser');
    if (!w) return;
    const target = this.findNearestEnemy(400);
    if (!target) return;

    let beamCount = 1;
    if (w.level >= 5) beamCount = 2;
    if (w.evolved) beamCount = 4;

    let width = 4;
    if (w.level >= 3) width *= 1.4;
    if (w.evolved) width = 10;

    let dmg = 25;
    if (w.level >= 2) dmg *= 1.3;
    if (w.level >= 5) dmg *= 1.5;
    if (w.evolved) dmg *= 3;
    dmg *= this.computed.attackMult;

    const hitWidth = (width * 3) * (width * 3);
    const color = w.evolved ? 0xff2200 : 0xff6b6b;

    this.laserGraphics.clear();
    for (let b = 0; b < beamCount; b++) {
      const t = b === 0 ? target : this.findNthEnemy(400, b);
      if (!t) break;
      const angle = Phaser.Math.Angle.Between(this.player.x, this.player.y, t.x, t.y);
      const len = w.evolved ? 700 : 500;
      const ex = this.player.x + Math.cos(angle) * len;
      const ey = this.player.y + Math.sin(angle) * len;

      this.laserGraphics.lineStyle(width, color, 0.8);
      this.laserGraphics.lineBetween(this.player.x, this.player.y, ex, ey);

      if (w.evolved) {
        this.laserGraphics.lineStyle(width * 0.4, 0xffff00, 0.5);
        this.laserGraphics.lineBetween(this.player.x, this.player.y, ex, ey);
      }

      this.enemies.getChildren().forEach((e) => {
        const enemy = e as Phaser.Physics.Arcade.Sprite;
        if (!enemy.active) return;
        const nearest = Phaser.Geom.Line.GetNearestPoint(
          new Phaser.Geom.Line(this.player.x, this.player.y, ex, ey),
          new Phaser.Geom.Point(enemy.x, enemy.y),
        );
        const dist = Phaser.Math.Distance.Squared(enemy.x, enemy.y, nearest.x, nearest.y);
        if (dist < hitWidth) this.damageEnemy(enemy, dmg);
      });
    }

    const duration = w.evolved ? 300 : 150;
    this.time.delayedCall(duration, () => this.laserGraphics.clear());
  }

  // ========== LIGHTNING / THUNDERSTORM ==========
  setupLightning(): void {
    const existing = this.weaponTimers.get('lightning');
    if (existing) existing.destroy();
    const w = this.getWeapon('lightning');
    if (!w) return;
    let interval = 2000;
    if (w.level >= 4) interval *= 0.8;
    interval *= this.computed.cooldownMult;
    this.weaponTimers.set('lightning', this.time.addEvent({
      delay: interval, callback: () => this.strikeLightning(), loop: true,
    }));
  }

  private strikeLightning(): void {
    if (this.gameOver) return;
    const w = this.getWeapon('lightning');
    if (!w) return;

    let chains = 2;
    if (w.level >= 2) chains += 1;
    if (w.level >= 4) chains += 2;
    if (w.level >= 5) chains += 3;
    if (w.evolved) chains += 5;

    let dmg = 18;
    if (w.level >= 3) dmg *= 1.35;
    if (w.level >= 5) dmg *= 1.6;
    if (w.evolved) dmg *= 2.5;
    dmg *= this.computed.attackMult;

    if (w.evolved) {
      // thunderstorm: random strikes on screen
      const strikeCount = Math.min(chains, this.enemies.getLength());
      const hitEnemies: Phaser.Physics.Arcade.Sprite[] = [];
      this.enemies.getChildren().forEach(e => {
        const enemy = e as Phaser.Physics.Arcade.Sprite;
        if (enemy.active && Phaser.Math.Distance.Between(this.player.x, this.player.y, enemy.x, enemy.y) < 500)
          hitEnemies.push(enemy);
      });
      Phaser.Utils.Array.Shuffle(hitEnemies);
      for (let i = 0; i < Math.min(strikeCount, hitEnemies.length); i++) {
        this.time.delayedCall(i * 50, () => {
          if (!hitEnemies[i]?.active) return;
          this.damageEnemy(hitEnemies[i], dmg);
          this.drawLightningBolt(hitEnemies[i].x, hitEnemies[i].y - 300, hitEnemies[i].x, hitEnemies[i].y, 0xffff00);
        });
      }
    } else {
      // chain lightning
      const first = this.findNearestEnemy(300);
      if (!first) return;
      const hit = new Set<Phaser.Physics.Arcade.Sprite>();
      let current = first;
      for (let i = 0; i < chains; i++) {
        if (!current?.active) break;
        hit.add(current);
        this.damageEnemy(current, dmg);
        const prev = current;
        // find next nearest not yet hit
        let nextEnemy: Phaser.Physics.Arcade.Sprite | null = null;
        let minDist = 150 * 150;
        this.enemies.getChildren().forEach(e => {
          const enemy = e as Phaser.Physics.Arcade.Sprite;
          if (!enemy.active || hit.has(enemy)) return;
          const d = Phaser.Math.Distance.Squared(prev.x, prev.y, enemy.x, enemy.y);
          if (d < minDist) { minDist = d; nextEnemy = enemy; }
        });
        if (nextEnemy) {
          this.drawLightningBolt(prev.x, prev.y, (nextEnemy as Phaser.Physics.Arcade.Sprite).x, (nextEnemy as Phaser.Physics.Arcade.Sprite).y, 0xffd43b);
        }
        current = nextEnemy!;
      }
    }
  }

  private drawLightningBolt(x1: number, y1: number, x2: number, y2: number, color: number): void {
    const g = this.add.graphics().setDepth(15);
    g.lineStyle(2, color, 0.9);
    g.beginPath();
    g.moveTo(x1, y1);
    const segments = 6;
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const mx = x1 + (x2 - x1) * t + (Math.random() - 0.5) * 20;
      const my = y1 + (y2 - y1) * t + (Math.random() - 0.5) * 20;
      g.lineTo(mx, my);
    }
    g.lineTo(x2, y2);
    g.strokePath();
    this.time.delayedCall(200, () => g.destroy());
  }

  // ========== FROST / BLIZZARD ==========
  setupFrost(): void {
    // frost is passive, just needs to exist
  }

  private updateFrost(): void {
    const w = this.getWeapon('frost');
    if (!w) return;

    let radius = 80 * this.computed.areaMult;
    if (w.level >= 2) radius *= 1.25;
    if (w.level >= 4) radius *= 1.25;
    if (w.evolved) radius *= 1.5;

    let slowFactor = 0.7;
    if (w.level >= 2) slowFactor -= 0.1;
    if (w.level >= 4) slowFactor -= 0.15;
    if (w.evolved) slowFactor = 0.2;

    let dps = 0;
    if (w.level >= 3) dps = 5;
    if (w.level >= 5) dps = 10;
    if (w.evolved) dps = 25;
    dps *= this.computed.attackMult;

    // visual
    this.frostGraphics.clear();
    const alpha = w.evolved ? 0.2 : 0.12;
    const color = w.evolved ? 0x74c0fc : 0xc5f6fa;
    this.frostGraphics.fillStyle(color, alpha);
    this.frostGraphics.fillCircle(this.player.x, this.player.y, radius);

    // apply
    this.enemies.getChildren().forEach(e => {
      const enemy = e as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) return;
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, enemy.x, enemy.y);
      const data = enemy.getData('enemyData') as EnemyData;
      if (dist < radius) {
        data.speed = data.baseSpeed * slowFactor;
        if (!enemy.tintTopLeft || enemy.tintTopLeft !== 0x74c0fc) enemy.setTint(0x74c0fc);
        // freeze chance (evolved lv5)
        if (w.level >= 5 || w.evolved) {
          if (Math.random() < 0.005) {
            data.frozen = this.time.now + 1000;
            data.speed = 0;
          }
        }
        // dps (throttled to every 0.5s)
        if (dps > 0) {
          const lastFrostHit = (enemy as any).__lastFrost || 0;
          if (this.time.now - lastFrostHit > 500) {
            (enemy as any).__lastFrost = this.time.now;
            this.damageEnemy(enemy, dps * 0.5);
          }
        }
      } else {
        data.speed = data.baseSpeed;
        enemy.clearTint();
      }
    });
  }

  // ========== BOOMERANG / VORTEX ==========
  setupBoomerang(): void {
    const existing = this.weaponTimers.get('boomerang');
    if (existing) existing.destroy();
    const w = this.getWeapon('boomerang');
    if (!w) return;
    let interval = 1500 * this.computed.cooldownMult;
    this.weaponTimers.set('boomerang', this.time.addEvent({
      delay: interval, callback: () => this.throwBoomerang(), loop: true,
    }));
  }

  private throwBoomerang(): void {
    if (this.gameOver) return;
    const w = this.getWeapon('boomerang');
    if (!w) return;

    let count = 1;
    if (w.level >= 2) count += 1;
    if (w.level >= 4) count += 1;
    if (w.level >= 5) count += 2;
    if (w.evolved) count += 2;

    let dmg = 12;
    if (w.level >= 3) dmg *= 1.3;
    if (w.level >= 5) dmg *= 1.3;
    if (w.evolved) dmg *= 2;
    dmg *= this.computed.attackMult;

    const lifespan = w.evolved ? 6000 : 3500; // wall-bouncing duration
    const spd = w.evolved ? 220 : 180;

    for (let i = 0; i < count; i++) {
      const tex = w.evolved ? 'boomerang_evolved' : 'boomerang_proj';
      const b = this.physics.add.sprite(this.player.x, this.player.y, tex).setDepth(8);
      b.setCircle(tex === 'boomerang_evolved' ? 7 : 5);
      (b.body as Phaser.Physics.Arcade.Body).setBounce(1, 1);
      b.setCollideWorldBounds(true);

      // fire in random direction
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      (b.body as Phaser.Physics.Arcade.Body).setVelocity(Math.cos(angle) * spd, Math.sin(angle) * spd);

      const hitCooldowns = new Map<number, number>();

      // damage check timer
      const dmgTimer = this.time.addEvent({
        delay: 100,
        loop: true,
        callback: () => {
          if (!b.active) return;
          b.setRotation(b.rotation + 0.15);

          // vortex pull (evolved)
          if (w.evolved) {
            this.enemies.getChildren().forEach(e => {
              const enemy = e as Phaser.Physics.Arcade.Sprite;
              if (!enemy.active) return;
              const d = Phaser.Math.Distance.Between(b.x, b.y, enemy.x, enemy.y);
              if (d < 70) {
                const pa = Phaser.Math.Angle.Between(enemy.x, enemy.y, b.x, b.y);
                const eb = enemy.body as Phaser.Physics.Arcade.Body;
                eb.velocity.x += Math.cos(pa) * 25;
                eb.velocity.y += Math.sin(pa) * 25;
              }
            });
          }

          // hit enemies (with per-enemy cooldown)
          const now = this.time.now;
          this.enemies.getChildren().forEach(e => {
            const enemy = e as Phaser.Physics.Arcade.Sprite;
            if (!enemy.active) return;
            const eid = (enemy as any).__id || ((enemy as any).__id = Math.random());
            const lastHit = hitCooldowns.get(eid) || 0;
            if (now - lastHit < 400) return;
            const d = Phaser.Math.Distance.Between(b.x, b.y, enemy.x, enemy.y);
            if (d < 22) {
              hitCooldowns.set(eid, now);
              this.damageEnemy(enemy, dmg);
            }
          });
        },
      });

      // destroy after lifespan
      this.time.delayedCall(lifespan, () => {
        dmgTimer.destroy();
        if (b.active) b.destroy();
      });
    }
  }

  private updateBoomerangs(_time: number): void {
    // handled by timers
  }

  // ========== UPGRADE APPLICATION ==========
  applyUpgrade(upgrade: { type: string; id: string }): void {
    if (upgrade.type === 'weapon') {
      const existing = this.getWeapon(upgrade.id);
      if (existing) {
        existing.level = Math.min(existing.level + 1, WEAPONS[upgrade.id].maxLevel);
      } else {
        this.weapons.push({ id: upgrade.id, level: 1, evolved: false });
      }
      this.refreshWeapon(upgrade.id);
    } else if (upgrade.type === 'passive') {
      const existing = this.passives.find(p => p.id === upgrade.id);
      if (existing) {
        existing.level = Math.min(existing.level + 1, PASSIVES[upgrade.id].maxLevel);
      } else {
        this.passives.push({ id: upgrade.id, level: 1 });
      }
      this.recomputeStats();
      // refresh all active weapons (stats changed)
      for (const w of this.weapons) this.refreshWeapon(w.id);
    } else if (upgrade.type === 'evolve') {
      const evo = EVOLVED_WEAPONS[upgrade.id];
      const w = this.getWeapon(evo.fromWeapon);
      if (w) {
        w.evolved = true;
        w.evolvedId = upgrade.id;
        this.refreshWeapon(w.id);
      }
    } else if (upgrade.type === 'heal') {
      this.stats.hp = Math.min(this.stats.hp + 30, this.stats.maxHp);
    }

    this.checkEvolutions();
    this.scene.resume('Game');
  }

  private refreshWeapon(id: string): void {
    this.recomputeStats();
    switch (id) {
      case 'shield': this.setupShield(); break;
      case 'drone': this.setupDrones(); break;
      case 'bomb': this.setupBomb(); break;
      case 'laser': this.setupLaser(); break;
      case 'lightning': this.setupLightning(); break;
      case 'frost': this.setupFrost(); break;
      case 'boomerang': this.setupBoomerang(); break;
    }
  }

  private checkEvolutions(): void {
    for (const w of this.weapons) {
      if (w.evolved) continue;
      const def = WEAPONS[w.id];
      if (!def.evolvesWith || !def.evolvedId) continue;
      if (w.level >= def.maxLevel && this.hasPassive(def.evolvesWith)) {
        // ready for evolution - will show in level up choices
      }
    }
  }

  getAvailableEvolutions(): string[] {
    const evos: string[] = [];
    for (const w of this.weapons) {
      if (w.evolved) continue;
      const def = WEAPONS[w.id];
      if (!def.evolvesWith || !def.evolvedId) continue;
      if (w.level >= def.maxLevel && this.hasPassive(def.evolvesWith)) {
        evos.push(def.evolvedId);
      }
    }
    return evos;
  }

  // ========== ENEMY SPAWNING ==========
  private getSpawnInterval(): number {
    return Math.max(0.3, 1.5 - (this.elapsedTime / 60) * 0.15);
  }

  private getSpawnCount(): number {
    return Math.min(5, 1 + Math.floor((this.elapsedTime / 60) * 0.5));
  }

  private spawnEnemy(): void {
    const count = this.getSpawnCount();
    for (let i = 0; i < count; i++) this.createEnemy(this.getRandomEnemyType());
  }

  private getRandomEnemyType(): EnemyType {
    const m = this.elapsedTime / 60;
    const r = Math.random();
    if (m < 1) return 'basic';
    if (m < 2) return r < 0.7 ? 'basic' : 'fast';
    if (m < 3) return r < 0.5 ? 'basic' : r < 0.8 ? 'fast' : 'tank';
    return r < 0.3 ? 'basic' : r < 0.55 ? 'fast' : r < 0.8 ? 'tank' : 'ranged';
  }

  private createEnemy(type: EnemyType): void {
    const def = ENEMY_TYPES[type];
    const angle = Math.random() * Math.PI * 2;
    const dist = 450 + Math.random() * 100;
    let x = this.player.x + Math.cos(angle) * dist;
    let y = this.player.y + Math.sin(angle) * dist;

    // clamp to world bounds
    const half = WORLD_SIZE / 2 - 20;
    x = Phaser.Math.Clamp(x, -half, half);
    y = Phaser.Math.Clamp(y, -half, half);

    const enemy = this.enemies.create(x, y, `enemy_${type}`) as Phaser.Physics.Arcade.Sprite;
    enemy.setDepth(5).setCircle(def.radius);
    enemy.setCollideWorldBounds(true);
    const hpScale = 1 + this.elapsedTime / 120;
    enemy.setData('enemyData', {
      type, hp: def.hp * hpScale, maxHp: def.hp * hpScale,
      damage: def.damage, speed: def.speed, baseSpeed: def.speed,
      xp: def.xp, score: def.score,
    } as EnemyData);
  }

  private checkBossSpawn(): void {
    const minute = Math.floor(this.elapsedTime / 60);
    if (minute > 0 && !this.bossSpawned.has(minute)) {
      this.bossSpawned.add(minute);
      this.createEnemy('boss');
    }
  }

  private updateEnemies(time: number): void {
    this.enemies.getChildren().forEach(e => {
      const enemy = e as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) return;
      const data = enemy.getData('enemyData') as EnemyData;

      // frozen check
      if (data.frozen && time < data.frozen) {
        (enemy.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
        return;
      }

      const angle = Phaser.Math.Angle.Between(enemy.x, enemy.y, this.player.x, this.player.y);
      (enemy.body as Phaser.Physics.Arcade.Body).setVelocity(Math.cos(angle) * data.speed, Math.sin(angle) * data.speed);

      if (data.type === 'ranged') {
        const lastShot = data.lastShot || 0;
        const dist = Phaser.Math.Distance.Between(enemy.x, enemy.y, this.player.x, this.player.y);
        if (dist < 300 && time - lastShot > 2000) {
          data.lastShot = time;
          const eb = this.enemyBullets.get(enemy.x, enemy.y, 'enemy_bullet') as Phaser.Physics.Arcade.Sprite;
          if (eb) {
            eb.setActive(true).setVisible(true).setDepth(5).setCircle(4);
            eb.setData('damage', data.damage);
            const a = Phaser.Math.Angle.Between(enemy.x, enemy.y, this.player.x, this.player.y);
            (eb.body as Phaser.Physics.Arcade.Body).setVelocity(Math.cos(a) * 200, Math.sin(a) * 200);
            this.time.delayedCall(3000, () => {
              if (eb.active) { eb.setActive(false).setVisible(false); eb.body?.stop(); }
            });
          }
        }
      }
    });
  }

  // ========== HELPERS ==========
  findNearestEnemy(range: number): Phaser.Physics.Arcade.Sprite | null {
    let nearest: Phaser.Physics.Arcade.Sprite | null = null;
    let minDist = range * range;
    this.enemies.getChildren().forEach(e => {
      const enemy = e as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) return;
      const d = Phaser.Math.Distance.Squared(this.player.x, this.player.y, enemy.x, enemy.y);
      if (d < minDist) { minDist = d; nearest = enemy; }
    });
    return nearest;
  }

  private findNthEnemy(range: number, n: number): Phaser.Physics.Arcade.Sprite | null {
    const sorted: { enemy: Phaser.Physics.Arcade.Sprite; dist: number }[] = [];
    this.enemies.getChildren().forEach(e => {
      const enemy = e as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) return;
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, enemy.x, enemy.y);
      if (d < range) sorted.push({ enemy, dist: d });
    });
    sorted.sort((a, b) => a.dist - b.dist);
    return sorted[n]?.enemy || null;
  }

  private magnetPickup(): void {
    const magnetRange = PLAYER.magnetRadius * this.computed.magnetMult;

    // visual magnet range
    this.magnetGraphics.clear();
    if (this.computed.magnetMult > 1) {
      // only show if within visible range, otherwise skip drawing huge circle
      const showRange = Math.min(magnetRange, 500);
      this.magnetGraphics.lineStyle(1, 0x3182f6, 0.15);
      this.magnetGraphics.strokeCircle(this.player.x, this.player.y, showRange);
      const pulse = 0.85 + Math.sin(this.time.now * 0.003) * 0.15;
      this.magnetGraphics.lineStyle(1, 0x3182f6, 0.08);
      this.magnetGraphics.strokeCircle(this.player.x, this.player.y, showRange * pulse);
    }

    // attract gems AND coins
    const attractGroup = (group: Phaser.Physics.Arcade.Group) => {
      group.getChildren().forEach(g => {
        const item = g as Phaser.Physics.Arcade.Sprite;
        if (!item.active) return;
        const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, item.x, item.y);
        if (dist < magnetRange) {
          const angle = Phaser.Math.Angle.Between(item.x, item.y, this.player.x, this.player.y);
          // speed scales with proximity (faster when closer)
          const speed = dist < 50 ? 400 : 250;
          (item.body as Phaser.Physics.Arcade.Body).setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
        }
      });
    };

    attractGroup(this.gems);
    attractGroup(this.coins);
  }

  // ========== COLLISION ==========
  private onBulletHitEnemy(bulletObj: any, enemyObj: any): void {
    const bullet = bulletObj as Phaser.Physics.Arcade.Sprite;
    const enemy = enemyObj as Phaser.Physics.Arcade.Sprite;
    if (!bullet.active || !enemy.active) return;

    const damage = bullet.getData('damage') as number;
    const pierce = (bullet.getData('pierce') as number) || 0;
    const hitSet = bullet.getData('hitSet') as Set<number>;
    const eid = (enemy as any).__id || ((enemy as any).__id = Math.random());

    if (hitSet?.has(eid)) return;
    hitSet?.add(eid);

    this.damageEnemy(enemy, damage);

    if (pierce <= 0 || (hitSet && hitSet.size > pierce)) {
      this.deactivateBullet(bullet);
    }
  }

  private onPlayerHitEnemy(_playerObj: any, enemyObj: any): void {
    const enemy = enemyObj as Phaser.Physics.Arcade.Sprite;
    if (!enemy.active || this.player.getData('invincible')) return;
    const data = enemy.getData('enemyData') as EnemyData;
    this.takeDamage(data.damage);
  }

  private onEnemyBulletHitPlayer(_playerObj: any, bulletObj: any): void {
    const bullet = bulletObj as Phaser.Physics.Arcade.Sprite;
    if (!bullet.active || this.player.getData('invincible')) return;
    bullet.setActive(false).setVisible(false);
    bullet.body?.stop();
    this.takeDamage(bullet.getData('damage') as number);
  }

  private takeDamage(damage: number): void {
    const reduced = damage * (1 - this.computed.armorMult);
    this.stats.hp -= reduced;
    this.player.setData('invincible', true);
    this.player.setAlpha(0.5);
    this.time.delayedCall(500, () => {
      this.player.setData('invincible', false);
      this.player.setAlpha(1);
    });
    this.cameras.main.shake(100, 0.005);
    if (this.stats.hp <= 0) { this.stats.hp = 0; this.endGame(); }
  }

  private onCollectGem(_playerObj: any, gemObj: any): void {
    const gem = gemObj as Phaser.Physics.Arcade.Sprite;
    if (!gem.active) return;
    this.stats.xp += (gem.getData('xp') as number) * 10; // TODO: 테스트용 10배
    gem.destroy();
    while (this.stats.xp >= this.stats.xpToNext) {
      this.stats.xp -= this.stats.xpToNext;
      this.stats.level++;
      this.stats.xpToNext = Math.floor(18 + this.stats.level * 11 + this.stats.level * this.stats.level * 0.7);
      this.scene.pause('Game');
      this.events.emit('levelUp');
    }
  }

  private onCollectCoin(_playerObj: any, coinObj: any): void {
    const coin = coinObj as Phaser.Physics.Arcade.Sprite;
    if (!coin.active) return;
    this.stats.coins++;
    coin.destroy();
  }

  damageEnemy(enemy: Phaser.Physics.Arcade.Sprite, damage: number): void {
    if (!enemy.active) return;
    const data = enemy.getData('enemyData') as EnemyData;
    data.hp -= damage;
    enemy.setTint(0xffffff);
    this.time.delayedCall(80, () => { if (enemy.active) enemy.clearTint(); });
    this.showDamageNumber(enemy.x, enemy.y - 20, Math.round(damage));
    if (data.hp <= 0) this.killEnemy(enemy, data);
  }

  private killEnemy(enemy: Phaser.Physics.Arcade.Sprite, data: EnemyData): void {
    this.stats.kills++;
    const isFinal = (data as any).isFinalBoss;
    const half = WORLD_SIZE / 2 - 10;
    const gemCount = isFinal ? 20 : data.type === 'boss' ? 10 : 1;
    for (let i = 0; i < gemCount; i++) {
      const gx = Phaser.Math.Clamp(enemy.x + (Math.random() - 0.5) * 40, -half, half);
      const gy = Phaser.Math.Clamp(enemy.y + (Math.random() - 0.5) * 40, -half, half);
      const gem = this.gems.create(gx, gy,
        (isFinal || data.type === 'boss') ? 'gem_large' : 'gem_small',
      ) as Phaser.Physics.Arcade.Sprite;
      gem.setDepth(3).setCircle((isFinal || data.type === 'boss') ? 6 : 4);
      gem.setData('xp', data.xp / gemCount);
    }
    if (Math.random() < 0.3 || isFinal) {
      for (let i = 0; i < (isFinal ? 10 : 1); i++) {
        const cx = Phaser.Math.Clamp(enemy.x + (Math.random() - 0.5) * 30, -half, half);
        const cy = Phaser.Math.Clamp(enemy.y + (Math.random() - 0.5) * 30, -half, half);
        const c = this.coins.create(cx, cy, 'coin') as Phaser.Physics.Arcade.Sprite;
        c.setDepth(3).setCircle(5);
      }
    }
    this.spawnParticles(enemy.x, enemy.y, ENEMY_TYPES[data.type].color, isFinal ? 20 : 5);

    if (isFinal) {
      this.finalBoss = null;
      if (this.finalBossAttackTimer) this.finalBossAttackTimer.destroy();
      // clear all enemy bullets
      this.enemyBullets.getChildren().forEach(b => {
        const bullet = b as Phaser.Physics.Arcade.Sprite;
        if (bullet.active) { bullet.setActive(false).setVisible(false); bullet.body?.stop(); }
      });
    }

    enemy.destroy();

    if (isFinal) {
      this.onStageClear();
    }
  }

  private showDamageNumber(x: number, y: number, amount: number): void {
    if (amount < 3) return;
    const t = this.add.text(x, y, `${amount}`, {
      fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif',
      fontSize: `${S(14)}px`, color: '#ffffff', stroke: '#000000', strokeThickness: S(2),
    }).setOrigin(0.5).setDepth(20);
    this.tweens.add({ targets: t, y: y - S(30), alpha: 0, duration: 600, onComplete: () => t.destroy() });
  }

  private spawnParticles(x: number, y: number, color: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.add.sprite(x, y, 'particle').setTint(color).setDepth(15);
      const a = Math.random() * Math.PI * 2;
      const d = 20 + Math.random() * 30;
      this.tweens.add({
        targets: p, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d,
        alpha: 0, scaleX: 0.3, scaleY: 0.3, duration: 300 + Math.random() * 200,
        onComplete: () => p.destroy(),
      });
    }
  }

  private cleanupBullets(): void {
    const now = this.time.now;
    this.bullets.getChildren().forEach(b => {
      const bullet = b as Phaser.Physics.Arcade.Sprite;
      if (!bullet.active) return;
      const expireAt = bullet.getData('expireAt') as number;
      if ((expireAt && now > expireAt) ||
          Phaser.Math.Distance.Between(this.player.x, this.player.y, bullet.x, bullet.y) > 900) {
        this.deactivateBullet(bullet);
      }
    });
    this.enemyBullets.getChildren().forEach(b => {
      const bullet = b as Phaser.Physics.Arcade.Sprite;
      if (!bullet.active) return;
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, bullet.x, bullet.y) > 900) {
        bullet.setActive(false).setVisible(false);
        bullet.body?.stop();
      }
    });
  }

  // ========== FINAL BOSS ==========
  private checkFinalBoss(time: number): void {
    if (this.finalBossSpawned || this.elapsedTime < 600) return; // 10 min
    this.finalBossSpawned = true;

    // clear all remaining normal enemies
    this.enemies.getChildren().forEach(e => {
      const enemy = e as Phaser.Physics.Arcade.Sprite;
      if (enemy.active) enemy.destroy();
    });

    // warning
    this.events.emit('bossWarning');

    this.time.delayedCall(2000, () => {
      this.spawnFinalBoss();
    });
  }

  private spawnFinalBoss(): void {
    const angle = Math.random() * Math.PI * 2;
    const x = this.player.x + Math.cos(angle) * 350;
    const y = this.player.y + Math.sin(angle) * 350;

    this.finalBoss = this.physics.add.sprite(x, y, 'enemy_final_boss') as Phaser.Physics.Arcade.Sprite;
    this.finalBoss.setDepth(8).setCircle(35);
    this.enemies.add(this.finalBoss);

    const bossHp = 8000;
    this.finalBoss.setData('enemyData', {
      type: 'boss' as EnemyType,
      hp: bossHp,
      maxHp: bossHp,
      damage: 30,
      speed: 50,
      baseSpeed: 50,
      xp: 500,
      score: 200,
      isFinalBoss: true,
      lastDash: 0,
      lastSlam: 0,
    });

    this.finalBossPhase = 1;
    this.startBossPattern();
  }

  private startBossPattern(): void {
    if (this.finalBossAttackTimer) this.finalBossAttackTimer.destroy();
    const interval = this.finalBossPhase === 3 ? 600 : this.finalBossPhase === 2 ? 900 : 1400;
    this.finalBossAttackTimer = this.time.addEvent({
      delay: interval,
      callback: () => this.bossAttack(),
      loop: true,
    });
  }

  private bossAttack(): void {
    if (!this.finalBoss?.active || this.gameOver) return;

    const bx = this.finalBoss.x;
    const by = this.finalBoss.y;
    const data = this.finalBoss.getData('enemyData') as any;
    const now = this.time.now;

    if (this.finalBossPhase >= 1) {
      // Phase 1: aimed burst (5 bullets in a fan)
      const angle = Phaser.Math.Angle.Between(bx, by, this.player.x, this.player.y);
      const count = this.finalBossPhase >= 3 ? 7 : 5;
      const spread = this.finalBossPhase >= 3 ? 0.15 : 0.2;
      for (let i = 0; i < count; i++) {
        const a = angle + (i - (count - 1) / 2) * spread;
        this.fireBossBullet(bx, by, a, 200, 18);
      }

      // dash attack every 4s
      if (now - (data.lastDash || 0) > 4000) {
        data.lastDash = now;
        this.bossDash();
      }
    }

    if (this.finalBossPhase >= 2) {
      // Phase 2: rotating ring (12 bullets)
      const baseAngle = now * 0.0015;
      for (let i = 0; i < 12; i++) {
        const a = baseAngle + (i / 12) * Math.PI * 2;
        this.fireBossBullet(bx, by, a, 130, 12);
      }

      // ground slam AoE every 5s
      if (now - (data.lastSlam || 0) > 5000) {
        data.lastSlam = now;
        this.bossSlam();
      }
    }

    if (this.finalBossPhase >= 3) {
      // Phase 3: double spiral + rapid aimed shots
      const spiralAngle = now * 0.004;
      for (let i = 0; i < 6; i++) {
        const a = spiralAngle + (i / 6) * Math.PI * 2;
        this.fireBossBullet(bx, by, a, 170, 15);
        // offset spiral
        const a2 = -spiralAngle + (i / 6) * Math.PI * 2 + 0.3;
        this.fireBossBullet(bx, by, a2, 150, 12);
      }

      // rapid snipe at player
      const snipeAngle = Phaser.Math.Angle.Between(bx, by, this.player.x, this.player.y);
      this.fireBossBullet(bx, by, snipeAngle, 280, 22);

      // summon minions
      if (Math.random() < 0.4) {
        for (let m = 0; m < 2; m++) {
          const mAngle = Math.random() * Math.PI * 2;
          const mx = bx + Math.cos(mAngle) * 100;
          const my = by + Math.sin(mAngle) * 100;
          const minion = this.enemies.create(mx, my, 'enemy_fast') as Phaser.Physics.Arcade.Sprite;
          minion.setDepth(5).setCircle(10);
          minion.setData('enemyData', {
            type: 'fast' as EnemyType, hp: 40, maxHp: 40,
            damage: 10, speed: 130, baseSpeed: 130, xp: 5, score: 1,
          });
        }
      }
    }
  }

  private bossDash(): void {
    if (!this.finalBoss?.active) return;
    const angle = Phaser.Math.Angle.Between(this.finalBoss.x, this.finalBoss.y, this.player.x, this.player.y);
    const body = this.finalBoss.body as Phaser.Physics.Arcade.Body;

    // telegraph: flash before dash
    this.finalBoss.setTint(0xff8888);
    this.time.delayedCall(300, () => {
      if (!this.finalBoss?.active) return;
      this.finalBoss.clearTint();
      // dash toward player
      body.setVelocity(Math.cos(angle) * 400, Math.sin(angle) * 400);
      // leave trail bullets
      for (let i = 0; i < 4; i++) {
        this.time.delayedCall(i * 80, () => {
          if (!this.finalBoss?.active) return;
          // scatter bullets behind
          for (let j = 0; j < 3; j++) {
            const a = angle + Math.PI + (Math.random() - 0.5) * 1.5;
            this.fireBossBullet(this.finalBoss.x, this.finalBoss.y, a, 120, 10);
          }
        });
      }
      // stop after dash
      this.time.delayedCall(400, () => {
        if (!this.finalBoss?.active) return;
        const data = this.finalBoss.getData('enemyData') as any;
        body.setVelocity(0, 0);
      });
    });
  }

  private bossSlam(): void {
    if (!this.finalBoss?.active) return;
    const bx = this.finalBoss.x;
    const by = this.finalBoss.y;

    // telegraph: grow briefly
    this.tweens.add({
      targets: this.finalBoss, scaleX: 1.3, scaleY: 1.3, duration: 400, yoyo: true,
      onYoyo: () => {
        // AoE explosion ring
        const rings = this.finalBossPhase >= 3 ? 3 : 2;
        for (let ring = 0; ring < rings; ring++) {
          this.time.delayedCall(ring * 200, () => {
            const radius = 80 + ring * 50;
            const bulletCount = 16 + ring * 4;
            for (let i = 0; i < bulletCount; i++) {
              const a = (i / bulletCount) * Math.PI * 2;
              this.fireBossBullet(bx, by, a, 100 + ring * 30, 14);
            }
            // visual ring
            const g = this.add.graphics().setDepth(6);
            g.lineStyle(3, 0xff4444, 0.6);
            g.strokeCircle(bx, by, 10);
            this.tweens.add({
              targets: g, alpha: 0, duration: 500,
              onUpdate: () => {
                const progress = 1 - g.alpha;
                g.clear();
                g.lineStyle(3, 0xff4444, g.alpha);
                g.strokeCircle(bx, by, 10 + progress * radius);
              },
              onComplete: () => g.destroy(),
            });
          });
        }
      },
    });
  }

  private fireBossBullet(x: number, y: number, angle: number, speed: number, damage: number): void {
    const tex = this.finalBossPhase >= 3 ? 'boss_bullet_rage' : 'boss_bullet';
    const eb = this.enemyBullets.get(x, y, tex) as Phaser.Physics.Arcade.Sprite;
    if (!eb) return;
    eb.setActive(true).setVisible(true).setDepth(5).setCircle(5);
    eb.setData('damage', damage);
    (eb.body as Phaser.Physics.Arcade.Body).setVelocity(
      Math.cos(angle) * speed, Math.sin(angle) * speed,
    );
    this.time.delayedCall(4000, () => {
      if (eb.active) { eb.setActive(false).setVisible(false); eb.body?.stop(); }
    });
  }

  private updateFinalBoss(time: number): void {
    if (!this.finalBoss?.active) return;
    const data = this.finalBoss.getData('enemyData') as any;
    const hpRatio = data.hp / data.maxHp;

    // phase transitions
    const newPhase = hpRatio <= 0.25 ? 3 : hpRatio <= 0.55 ? 2 : 1;
    if (newPhase !== this.finalBossPhase) {
      this.finalBossPhase = newPhase;
      this.startBossPattern();

      if (newPhase === 2) {
        data.speed = 65; data.baseSpeed = 65;
        this.cameras.main.shake(200, 0.008);
      }
      if (newPhase === 3) {
        data.speed = 90; data.baseSpeed = 90;
        data.damage = 40;
        this.finalBoss.setTint(0xff4444);
        this.cameras.main.shake(400, 0.015);
        this.events.emit('bossRage');
      }
    }

    // chase player (unless dashing)
    const body = this.finalBoss.body as Phaser.Physics.Arcade.Body;
    const currentSpeed = Math.sqrt(body.velocity.x ** 2 + body.velocity.y ** 2);
    // don't override dash velocity
    if (currentSpeed < 300) {
      const angle = Phaser.Math.Angle.Between(this.finalBoss.x, this.finalBoss.y, this.player.x, this.player.y);
      body.setVelocity(Math.cos(angle) * data.speed, Math.sin(angle) * data.speed);
    }
  }

  // ========== GAME STATE ==========
  getGamePhase(): 'early' | 'mid' | 'late' | 'final' {
    if (this.elapsedTime < 240) return 'early';   // 0-4min
    if (this.elapsedTime < 540) return 'mid';      // 4-9min
    if (this.elapsedTime < 600) return 'late';     // 9-10min
    return 'final';                                 // 10min+
  }

  private endGame(): void {
    this.gameOver = true;
    this.physics.pause();
    this.weaponTimers.forEach(t => t.destroy());
    if (this.finalBossAttackTimer) this.finalBossAttackTimer.destroy();
    this.time.delayedCall(500, () => {
      this.scene.stop('UI');
      this.scene.start('GameOver', {
        time: this.elapsedTime, kills: this.stats.kills,
        coins: this.stats.coins, level: this.stats.level,
        cleared: this.stageClear,
      });
    });
  }

  private onStageClear(): void {
    this.stageClear = true;
    this.events.emit('stageClear');
    this.time.delayedCall(2000, () => {
      this.endGame();
    });
  }
}
