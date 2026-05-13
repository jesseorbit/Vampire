import Phaser from 'phaser';
import {
  GAME_WIDTH, GAME_HEIGHT, COLORS, S,
  WEAPONS, PASSIVES, EVOLVED_WEAPONS, MAX_WEAPONS, MAX_PASSIVES,
} from '../constants';

interface UpgradeChoice {
  type: 'weapon' | 'passive' | 'evolve' | 'heal';
  id: string;
  name: string;
  icon: string;
  desc: string;
  level?: number;
  maxLevel?: number;
  color: number;
  isNew?: boolean;
  isEvolve?: boolean;
}

const FONT = '-apple-system, BlinkMacSystemFont, sans-serif';

export class UIScene extends Phaser.Scene {
  hpBar!: Phaser.GameObjects.Graphics;
  xpBar!: Phaser.GameObjects.Graphics;
  bossHpBg!: Phaser.GameObjects.Graphics;
  bossHpBar!: Phaser.GameObjects.Graphics;
  bossNameText!: Phaser.GameObjects.Text;
  timerText!: Phaser.GameObjects.Text;
  levelText!: Phaser.GameObjects.Text;
  killText!: Phaser.GameObjects.Text;
  weaponIcons: Phaser.GameObjects.Text[] = [];
  passiveIcons: Phaser.GameObjects.Text[] = [];
  levelUpContainer!: Phaser.GameObjects.Container;

  constructor() { super('UI'); }

  create(): void {
    const gs = this.scene.get('Game');
    this.xpBar = this.add.graphics().setDepth(50);
    this.hpBar = this.add.graphics().setDepth(50);
    this.bossHpBg = this.add.graphics().setDepth(49).setVisible(false);
    this.bossHpBar = this.add.graphics().setDepth(50).setVisible(false);
    this.bossNameText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT - S(60), '', {
      fontFamily: FONT, fontSize: `${S(13)}px`, fontStyle: 'bold', color: '#c92a2a',
    }).setOrigin(0.5).setDepth(50).setVisible(false);

    this.timerText = this.add.text(GAME_WIDTH / 2, S(38), '00:00', {
      fontFamily: FONT, fontSize: `${S(20)}px`, fontStyle: 'bold', color: '#2d3436',
    }).setOrigin(0.5).setDepth(50);

    this.levelText = this.add.text(S(16), S(38), 'Lv.1', {
      fontFamily: FONT, fontSize: `${S(16)}px`, fontStyle: 'bold', color: '#5b9cf6',
    }).setOrigin(0, 0.5).setDepth(50);

    this.killText = this.add.text(GAME_WIDTH - S(16), S(38), '0마리', {
      fontFamily: FONT, fontSize: `${S(14)}px`, color: '#8b95a1',
    }).setOrigin(1, 0.5).setDepth(50);

    this.levelUpContainer = this.add.container(0, 0).setDepth(100).setVisible(false);

    gs.events.on('statsUpdate', this.updateHUD, this);
    gs.events.on('levelUp', this.showLevelUpCards, this);
    gs.events.on('bossWarning', this.showBossWarning, this);
    gs.events.on('bossRage', this.showBossRage, this);
    gs.events.on('stageClear', this.showStageClear, this);
    this.events.on('shutdown', () => {
      gs.events.off('statsUpdate', this.updateHUD, this);
      gs.events.off('levelUp', this.showLevelUpCards, this);
      gs.events.off('bossWarning', this.showBossWarning, this);
      gs.events.off('bossRage', this.showBossRage, this);
      gs.events.off('stageClear', this.showStageClear, this);
    });
  }

  private updateHUD(stats: any, elapsed: number, weapons: any[], passives: any[], finalBoss: any): void {
    // XP bar
    this.xpBar.clear();
    this.xpBar.fillStyle(0xe8e0ef, 1);
    this.xpBar.fillRect(0, 0, GAME_WIDTH, S(8));
    const xpW = GAME_WIDTH * (stats.xp / stats.xpToNext);
    if (xpW > 0) {
      this.xpBar.fillStyle(0xff6b9d, 1);
      this.xpBar.fillRect(0, 0, xpW, S(8));
      this.xpBar.fillStyle(0xffb347, 0.5);
      this.xpBar.fillRect(xpW * 0.5, 0, xpW * 0.5, S(8));
    }

    // HP bar
    this.hpBar.clear();
    const hpW = S(120), hpH = S(8), hpX = GAME_WIDTH / 2 - hpW / 2, hpY = S(54);
    this.hpBar.fillStyle(COLORS.hpBg, 1);
    this.hpBar.fillRoundedRect(hpX, hpY, hpW, hpH, S(4));
    const hpRatio = Math.max(0, stats.hp / stats.maxHp);
    const hpColor = hpRatio > 0.5 ? COLORS.hp : hpRatio > 0.25 ? COLORS.yellow : COLORS.red;
    this.hpBar.fillStyle(hpColor, 1);
    this.hpBar.fillRoundedRect(hpX, hpY, hpW * hpRatio, hpH, S(4));

    const min = Math.floor(elapsed / 60);
    const sec = Math.floor(elapsed % 60);
    this.timerText.setText(`${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`);
    if (elapsed > 540 && elapsed < 600) {
      this.timerText.setColor(Math.floor(elapsed * 2) % 2 === 0 ? '#c92a2a' : '#2d3436');
    }
    this.levelText.setText(`Lv.${stats.level}`);
    this.killText.setText(`${stats.kills}마리`);

    // weapon/passive icons
    this.weaponIcons.forEach(i => i.destroy());
    this.passiveIcons.forEach(i => i.destroy());
    this.weaponIcons = [];
    this.passiveIcons = [];
    if (weapons) {
      weapons.forEach((w: any, i: number) => {
        const def = WEAPONS[w.id];
        if (!def) return;
        const icon = w.evolved ? (EVOLVED_WEAPONS[w.evolvedId]?.icon || def.icon) : def.icon;
        const t = this.add.text(S(12) + i * S(38), S(72), `${icon}${w.level}`, {
          fontSize: `${S(13)}px`, fontFamily: FONT,
          backgroundColor: w.evolved ? '#ffd43b' : '#f1f3f5',
          padding: { x: S(4), y: S(2) }, color: '#2d3436',
        }).setDepth(50);
        this.weaponIcons.push(t);
      });
    }
    if (passives) {
      passives.forEach((p: any, i: number) => {
        const def = PASSIVES[p.id];
        if (!def) return;
        const t = this.add.text(GAME_WIDTH - S(12) - (passives.length - i) * S(38), S(72), `${def.icon}${p.level}`, {
          fontSize: `${S(13)}px`, fontFamily: FONT,
          backgroundColor: '#f1f3f5', padding: { x: S(4), y: S(2) }, color: '#2d3436',
        }).setDepth(50);
        this.passiveIcons.push(t);
      });
    }

    // boss HP
    if (finalBoss?.active) {
      const bd = finalBoss.getData('enemyData');
      if (bd) {
        this.bossHpBg.setVisible(true); this.bossHpBar.setVisible(true); this.bossNameText.setVisible(true).setText('최종 보스');
        const bW = GAME_WIDTH - S(60), bH = S(10), bX = S(30), bY = GAME_HEIGHT - S(45);
        this.bossHpBg.clear(); this.bossHpBg.fillStyle(0x333333, 0.8); this.bossHpBg.fillRoundedRect(bX, bY, bW, bH, S(5));
        this.bossHpBar.clear();
        const bR = Math.max(0, bd.hp / bd.maxHp);
        this.bossHpBar.fillStyle(bR > 0.5 ? 0xc92a2a : bR > 0.25 ? 0xff6b6b : 0xff0000, 1);
        this.bossHpBar.fillRoundedRect(bX, bY, bW * bR, bH, S(5));
      }
    } else {
      this.bossHpBg.setVisible(false); this.bossHpBar.setVisible(false); this.bossNameText.setVisible(false);
    }
  }

  // ========== BOSS WARNING ==========
  private showBossWarning(): void {
    const bg = this.add.graphics().setDepth(200);
    bg.fillStyle(0x000000, 0.6);
    bg.fillRect(0, GAME_HEIGHT / 2 - S(60), GAME_WIDTH, S(120));
    bg.fillStyle(0xc92a2a, 1);
    bg.fillRect(0, GAME_HEIGHT / 2 - S(60), GAME_WIDTH, S(3));
    bg.fillRect(0, GAME_HEIGHT / 2 + S(57), GAME_WIDTH, S(3));
    const warn = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - S(15), '경고', {
      fontFamily: FONT, fontSize: `${S(32)}px`, fontStyle: 'bold', color: '#ff0000',
    }).setOrigin(0.5).setDepth(201);
    const sub = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + S(20), '최종 보스가 다가온다!', {
      fontFamily: FONT, fontSize: `${S(14)}px`, fontStyle: 'bold', color: '#ffffff',
    }).setOrigin(0.5).setDepth(201);
    this.tweens.add({ targets: warn, alpha: 0.3, duration: 200, yoyo: true, repeat: 4 });
    this.cameras.main.shake(500, 0.008);
    this.time.delayedCall(1800, () => {
      this.tweens.add({ targets: [bg, warn, sub], alpha: 0, duration: 300, onComplete: () => { bg.destroy(); warn.destroy(); sub.destroy(); } });
    });
  }

  private showBossRage(): void {
    const r = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, '보스 분노!', {
      fontFamily: FONT, fontSize: `${S(22)}px`, fontStyle: 'bold', color: '#ff0000', stroke: '#000', strokeThickness: S(3),
    }).setOrigin(0.5).setDepth(200);
    this.tweens.add({ targets: r, alpha: 0, y: GAME_HEIGHT / 2 - S(50), duration: 1200, onComplete: () => r.destroy() });
  }

  private showStageClear(): void {
    const bg = this.add.graphics().setDepth(200);
    bg.fillStyle(0x000000, 0.5); bg.fillRect(0, GAME_HEIGHT / 2 - S(60), GAME_WIDTH, S(120));
    bg.fillStyle(COLORS.evolved, 1); bg.fillRect(0, GAME_HEIGHT / 2 - S(60), GAME_WIDTH, S(3)); bg.fillRect(0, GAME_HEIGHT / 2 + S(57), GAME_WIDTH, S(3));
    this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - S(10), '스테이지 클리어!', {
      fontFamily: FONT, fontSize: `${S(32)}px`, fontStyle: 'bold', color: '#ffd43b',
    }).setOrigin(0.5).setDepth(201);
    this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + S(25), '축하합니다!', {
      fontFamily: FONT, fontSize: `${S(14)}px`, color: '#ffffff',
    }).setOrigin(0.5).setDepth(201);
  }

  // ========== LEVEL UP ==========
  private showLevelUpCards(): void {
    this.levelUpContainer.removeAll(true);
    this.levelUpContainer.setVisible(true);
    const overlay = this.add.graphics();
    overlay.fillStyle(0x000000, 0.5);
    overlay.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    this.levelUpContainer.add(overlay);

    const title = this.add.text(GAME_WIDTH / 2, S(200), '레벨 업!', {
      fontFamily: FONT, fontSize: `${S(28)}px`, fontStyle: 'bold', color: '#ffffff',
    }).setOrigin(0.5);
    this.levelUpContainer.add(title);

    const choices = this.generateChoices();
    choices.forEach((c, i) => this.createCard(c, GAME_WIDTH / 2, S(300) + i * S(130), i));
  }

  private generateChoices(): UpgradeChoice[] {
    const game = this.scene.get('Game') as any;
    const weapons: any[] = game.weapons;
    const passives: any[] = game.passives;
    const phase: string = game.getGamePhase();
    const pool: UpgradeChoice[] = [];

    const evos = game.getAvailableEvolutions() as string[];
    for (const evoId of evos) {
      const evo = EVOLVED_WEAPONS[evoId];
      pool.push({ type: 'evolve', id: evoId, name: evo.name, icon: evo.icon, desc: evo.desc, color: COLORS.evolved, isEvolve: true });
    }

    const weaponUpgrades: UpgradeChoice[] = [];
    for (const w of weapons) {
      if (w.evolved) continue;
      const def = WEAPONS[w.id];
      if (w.level < def.maxLevel) {
        const nl = w.level + 1;
        weaponUpgrades.push({ type: 'weapon', id: w.id, name: def.name, icon: def.icon, desc: def.desc[nl - 1], level: nl, maxLevel: def.maxLevel, color: def.color });
      }
    }
    const passiveUpgrades: UpgradeChoice[] = [];
    for (const p of passives) {
      const def = PASSIVES[p.id];
      if (p.level < def.maxLevel) {
        const nl = p.level + 1;
        passiveUpgrades.push({ type: 'passive', id: p.id, name: def.name, icon: def.icon, desc: def.desc[nl - 1], level: nl, maxLevel: def.maxLevel, color: def.color });
      }
    }
    const newWeapons: UpgradeChoice[] = [];
    if (weapons.length < MAX_WEAPONS) {
      const owned = new Set(weapons.map((w: any) => w.id));
      for (const [id, def] of Object.entries(WEAPONS)) {
        if (!owned.has(id)) newWeapons.push({ type: 'weapon', id, name: def.name, icon: def.icon, desc: def.desc[0], level: 1, maxLevel: def.maxLevel, color: def.color, isNew: true });
      }
    }
    const newPassives: UpgradeChoice[] = [];
    if (passives.length < MAX_PASSIVES) {
      const owned = new Set(passives.map((p: any) => p.id));
      for (const [id, def] of Object.entries(PASSIVES)) {
        if (!owned.has(id)) newPassives.push({ type: 'passive', id, name: def.name, icon: def.icon, desc: def.desc[0], level: 1, maxLevel: def.maxLevel, color: def.color, isNew: true });
      }
    }
    const heal: UpgradeChoice = { type: 'heal', id: 'heal', name: 'HP 회복', icon: '❤️', desc: 'HP 30 회복', color: COLORS.red };

    Phaser.Utils.Array.Shuffle(weaponUpgrades);
    Phaser.Utils.Array.Shuffle(passiveUpgrades);
    Phaser.Utils.Array.Shuffle(newWeapons);
    Phaser.Utils.Array.Shuffle(newPassives);

    const result: UpgradeChoice[] = [];
    if (phase === 'late' || phase === 'final') {
      const latePool = [...pool, ...weaponUpgrades, ...passiveUpgrades];
      if (latePool.length === 0) return [heal, heal, heal];
      for (const item of latePool) { if (result.length >= 3) break; result.push(item); }
      while (result.length < 3) result.push(heal);
    } else if (phase === 'mid') {
      for (const e of pool) { if (result.length >= 3) break; result.push(e); }
      const allUp = [...weaponUpgrades, ...passiveUpgrades];
      const allNew = [...newWeapons, ...newPassives];
      Phaser.Utils.Array.Shuffle(allUp); Phaser.Utils.Array.Shuffle(allNew);
      while (result.length < 3) {
        if (allUp.length > 0 && (Math.random() < 0.7 || allNew.length === 0)) result.push(allUp.shift()!);
        else if (allNew.length > 0) result.push(allNew.shift()!);
        else { result.push(heal); break; }
      }
    } else {
      for (const e of pool) { if (result.length >= 3) break; result.push(e); }
      const all = [...weaponUpgrades, ...passiveUpgrades, ...newWeapons, ...newPassives];
      Phaser.Utils.Array.Shuffle(all);
      for (const item of all) { if (result.length >= 3) break; result.push(item); }
      while (result.length < 3) result.push(heal);
    }
    return result;
  }

  private createCard(choice: UpgradeChoice, x: number, y: number, index: number): void {
    const cW = S(300), cH = S(100);
    const card = this.add.graphics();
    card.fillStyle(0x000000, 0.08);
    card.fillRoundedRect(x - cW / 2 + S(2), y - cH / 2 + S(3), cW, cH, S(16));
    card.fillStyle(choice.isEvolve ? 0xfff9db : COLORS.card, 1);
    card.fillRoundedRect(x - cW / 2, y - cH / 2, cW, cH, S(16));
    card.lineStyle(choice.isEvolve ? S(2.5) : S(1.5), choice.isEvolve ? COLORS.evolved : COLORS.cardBorder, 1);
    card.strokeRoundedRect(x - cW / 2, y - cH / 2, cW, cH, S(16));
    this.levelUpContainer.add(card);

    const icon = this.add.text(x - cW / 2 + S(32), y - S(4), choice.icon, { fontSize: `${S(28)}px` }).setOrigin(0.5);
    this.levelUpContainer.add(icon);

    const badgeText = choice.isEvolve ? 'EVO' : choice.isNew ? 'NEW' : choice.level ? `Lv.${choice.level}` : '';
    if (badgeText) {
      const bc = choice.isEvolve ? '#ff922b' : choice.isNew ? '#5b9cf6' : '#8b95a1';
      const badge = this.add.text(x + cW / 2 - S(16), y - cH / 2 + S(14), badgeText, {
        fontFamily: FONT, fontSize: `${S(11)}px`, fontStyle: 'bold', color: bc,
      }).setOrigin(1, 0.5);
      this.levelUpContainer.add(badge);
    }

    const name = this.add.text(x - cW / 2 + S(58), y - S(14), choice.name, {
      fontFamily: FONT, fontSize: `${S(16)}px`, fontStyle: 'bold', color: '#2d3436',
    }).setOrigin(0, 0.5);
    this.levelUpContainer.add(name);

    const desc = this.add.text(x - cW / 2 + S(58), y + S(8), choice.desc, {
      fontFamily: FONT, fontSize: `${S(12)}px`, color: '#8b95a1',
    }).setOrigin(0, 0.5);
    this.levelUpContainer.add(desc);

    // level dots
    if (choice.maxLevel && choice.level) {
      const dotG = this.add.graphics();
      const dx0 = x - cW / 2 + S(58), dy = y + S(28);
      for (let i = 0; i < choice.maxLevel; i++) {
        dotG.fillStyle(i < choice.level ? (choice.color || 0x5b9cf6) : 0xe0e6ef, 1);
        dotG.fillCircle(dx0 + i * S(11), dy, S(3.5));
      }
      this.levelUpContainer.add(dotG);
    }

    const hit = this.add.rectangle(x, y, cW, cH).setInteractive({ useHandCursor: true }).setAlpha(0.001);
    this.levelUpContainer.add(hit);

    const els = [card, icon, name, desc, hit];
    els.forEach(el => { el.setAlpha(0); (el as any).y += S(25); });
    this.tweens.add({
      targets: els, alpha: (t: any) => t === hit ? 0.001 : 1,
      y: `-=${S(25)}`, duration: 300, delay: index * 100, ease: 'Back.easeOut',
    });

    hit.on('pointerdown', () => {
      this.tweens.add({
        targets: els, scaleX: 1.05, scaleY: 1.05, duration: 100, yoyo: true,
        onComplete: () => {
          if (choice.isEvolve) this.showEvo(choice);
          this.levelUpContainer.setVisible(false);
          this.levelUpContainer.removeAll(true);
          (this.scene.get('Game') as any).applyUpgrade(choice);
        },
      });
    });
  }

  private showEvo(choice: UpgradeChoice): void {
    const bg = this.add.graphics().setDepth(200);
    bg.fillStyle(0x000000, 0.7); bg.fillRect(0, GAME_HEIGHT / 2 - S(50), GAME_WIDTH, S(100));
    bg.fillStyle(COLORS.evolved, 1); bg.fillRect(0, GAME_HEIGHT / 2 - S(50), GAME_WIDTH, S(3)); bg.fillRect(0, GAME_HEIGHT / 2 + S(47), GAME_WIDTH, S(3));
    const et = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - S(12), `${choice.icon} ${choice.name}`, {
      fontFamily: FONT, fontSize: `${S(24)}px`, fontStyle: 'bold', color: '#ffd43b',
    }).setOrigin(0.5).setDepth(201);
    const st = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + S(18), '진화!', {
      fontFamily: FONT, fontSize: `${S(14)}px`, fontStyle: 'bold', color: '#ffffff',
    }).setOrigin(0.5).setDepth(201);
    this.time.delayedCall(1500, () => {
      this.tweens.add({ targets: [bg, et, st], alpha: 0, duration: 300, onComplete: () => { bg.destroy(); et.destroy(); st.destroy(); } });
    });
  }
}
