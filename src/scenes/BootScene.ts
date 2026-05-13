import Phaser from 'phaser';
import { S } from '../constants';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  create(): void {
    this.generateTextures();
    this.scene.start('Game');
  }

  private generateTextures(): void {
    this.createPlayerCat();
    this.createEnemies();
    this.createBullets();
    this.createGems();
    this.createWeaponEffects();
    this.createUI();
  }

  // ========== PLAYER CAT ==========
  private createPlayerCat(): void {
    const w = S(44), h = S(52);
    const g = this.make.graphics({ x: 0, y: 0 });
    const cx = w / 2, headY = S(18), bodyY = S(38);

    g.fillStyle(0x5b9cf6, 0.1);
    g.fillCircle(cx, headY, S(20));

    // tail
    g.lineStyle(S(3), 0xffffff, 1);
    g.beginPath(); g.moveTo(cx + S(8), bodyY + S(2)); g.lineTo(cx + S(14), bodyY - S(4)); g.lineTo(cx + S(16), bodyY - S(10)); g.strokePath();
    g.lineStyle(S(1.5), 0x2d3436, 0.6);
    g.beginPath(); g.moveTo(cx + S(8), bodyY + S(2)); g.lineTo(cx + S(14), bodyY - S(4)); g.lineTo(cx + S(16), bodyY - S(10)); g.strokePath();
    g.fillStyle(0xffb8c6); g.fillCircle(cx + S(16), bodyY - S(11), S(2.5));

    // body
    g.fillStyle(0xffffff); g.fillEllipse(cx, bodyY, S(22), S(18));
    g.lineStyle(S(1.8), 0x2d3436, 1); g.strokeEllipse(cx, bodyY, S(22), S(18));
    g.fillStyle(0xf8f0f0, 0.5); g.fillEllipse(cx, bodyY + S(2), S(14), S(10));

    // feet
    g.fillStyle(0xffffff);
    g.fillEllipse(cx - S(6), bodyY + S(10), S(8), S(5));
    g.fillEllipse(cx + S(6), bodyY + S(10), S(8), S(5));
    g.lineStyle(S(1.2), 0x2d3436, 0.8);
    g.strokeEllipse(cx - S(6), bodyY + S(10), S(8), S(5));
    g.strokeEllipse(cx + S(6), bodyY + S(10), S(8), S(5));
    g.fillStyle(0xffb8c6, 0.6);
    g.fillCircle(cx - S(7), bodyY + S(11), S(1.2));
    g.fillCircle(cx - S(5), bodyY + S(11), S(1.2));
    g.fillCircle(cx + S(5), bodyY + S(11), S(1.2));
    g.fillCircle(cx + S(7), bodyY + S(11), S(1.2));

    // ears
    g.fillStyle(0xffffff);
    g.fillTriangle(cx - S(13), headY - S(6), cx - S(7), headY - S(20), cx - S(1), headY - S(6));
    g.fillTriangle(cx + S(13), headY - S(6), cx + S(7), headY - S(20), cx + S(1), headY - S(6));
    g.lineStyle(S(1.5), 0x2d3436, 1);
    g.strokeTriangle(cx - S(13), headY - S(6), cx - S(7), headY - S(20), cx - S(1), headY - S(6));
    g.strokeTriangle(cx + S(13), headY - S(6), cx + S(7), headY - S(20), cx + S(1), headY - S(6));
    g.fillStyle(0xffb8c6);
    g.fillTriangle(cx - S(11), headY - S(6), cx - S(7), headY - S(16), cx - S(3), headY - S(6));
    g.fillTriangle(cx + S(11), headY - S(6), cx + S(7), headY - S(16), cx + S(3), headY - S(6));

    // head
    g.fillStyle(0xffffff); g.fillCircle(cx, headY, S(14));
    g.lineStyle(S(1.8), 0x2d3436, 1); g.strokeCircle(cx, headY, S(14));

    // eyes
    g.fillStyle(0x2d3436);
    g.fillEllipse(cx - S(5), headY - S(2), S(5), S(6.5));
    g.fillEllipse(cx + S(5), headY - S(2), S(5), S(6.5));
    g.fillStyle(0xffffff);
    g.fillCircle(cx - S(4), headY - S(4), S(2));
    g.fillCircle(cx + S(6), headY - S(4), S(2));

    // nose
    g.fillStyle(0xff8a9e); g.fillEllipse(cx, headY + S(4), S(3), S(2.2));

    // mouth
    g.lineStyle(S(1), 0x2d3436, 0.7);
    g.beginPath();
    g.moveTo(cx - S(3), headY + S(6.5)); g.lineTo(cx - S(1), headY + S(8.5));
    g.lineTo(cx, headY + S(6.5)); g.lineTo(cx + S(1), headY + S(8.5));
    g.lineTo(cx + S(3), headY + S(6.5)); g.strokePath();

    // cheeks
    g.fillStyle(0xffb8c6, 0.35);
    g.fillEllipse(cx - S(12), headY + S(3), S(5), S(3.5));
    g.fillEllipse(cx + S(12), headY + S(3), S(5), S(3.5));

    // whiskers
    g.lineStyle(S(0.7), 0xc8d6e5, 0.5);
    g.lineBetween(cx - S(15), headY + S(2), cx - S(7), headY + S(3));
    g.lineBetween(cx - S(15), headY + S(5), cx - S(7), headY + S(5));
    g.lineBetween(cx + S(15), headY + S(2), cx + S(7), headY + S(3));
    g.lineBetween(cx + S(15), headY + S(5), cx + S(7), headY + S(5));

    // antenna
    g.lineStyle(S(1.5), 0x5b9cf6, 0.7);
    g.lineBetween(cx, headY - S(14), cx, headY - S(21));
    g.fillStyle(0x69f0ae); g.fillCircle(cx, headY - S(22), S(2.5));

    g.generateTexture('player', w, h);
    g.destroy();

    const g2 = this.make.graphics({ x: 0, y: 0 });
    g2.fillStyle(0xffffff, 0); g2.fillRect(0, 0, 2, 2);
    g2.generateTexture('player_inner', 2, 2); g2.destroy();
  }

  // ========== ENEMIES ==========
  private createEnemies(): void {
    this.drawEnemy('enemy_basic', S(28), (g, cx, cy) => {
      g.fillStyle(0xff8a8a); g.fillCircle(cx, cy, S(12));
      g.lineStyle(S(1.5), 0xe66767); g.strokeCircle(cx, cy, S(12));
      g.fillStyle(0xe66767);
      g.fillTriangle(cx - S(8), cy - S(10), cx - S(6), cy - S(16), cx - S(4), cy - S(10));
      g.fillTriangle(cx + S(8), cy - S(10), cx + S(6), cy - S(16), cx + S(4), cy - S(10));
      g.fillStyle(0xffffff); g.fillCircle(cx, cy - S(2), S(6));
      g.fillStyle(0x2d3436); g.fillCircle(cx + S(1), cy - S(2), S(3.5));
      g.fillStyle(0xff0000, 0.4); g.fillCircle(cx + S(1), cy - S(2), S(1.5));
      g.fillStyle(0xffffff); g.fillCircle(cx + S(2.5), cy - S(4), S(1.5));
      g.lineStyle(S(1), 0x2d3436, 0.7);
      g.beginPath(); g.moveTo(cx - S(4), cy + S(6)); g.lineTo(cx - S(2), cy + S(4)); g.lineTo(cx, cy + S(6)); g.lineTo(cx + S(2), cy + S(4)); g.lineTo(cx + S(4), cy + S(6)); g.strokePath();
    });
    this.drawEnemy('enemy_fast', S(24), (g, cx, cy) => {
      g.fillStyle(0xffb347); g.fillTriangle(cx, cy - S(10), cx + S(10), cy + S(8), cx - S(10), cy + S(8));
      g.lineStyle(S(1.5), 0xdd8822); g.strokeTriangle(cx, cy - S(10), cx + S(10), cy + S(8), cx - S(10), cy + S(8));
      g.fillStyle(0xffffff); g.fillCircle(cx - S(3), cy + S(1), S(3)); g.fillCircle(cx + S(3), cy + S(1), S(3));
      g.fillStyle(0x2d3436); g.fillCircle(cx - S(2), cy + S(1), S(1.8)); g.fillCircle(cx + S(4), cy + S(1), S(1.8));
      g.lineStyle(S(1.2), 0x2d3436, 0.8);
      g.lineBetween(cx - S(6), cy - S(3), cx - S(2), cy - S(4.5));
      g.lineBetween(cx + S(6), cy - S(3), cx + S(2), cy - S(4.5));
    });
    this.drawEnemy('enemy_tank', S(36), (g, cx, cy) => {
      g.fillStyle(0xb69ae8); g.fillRoundedRect(cx - S(14), cy - S(14), S(28), S(28), S(5));
      g.lineStyle(S(1.5), 0x8866cc); g.strokeRoundedRect(cx - S(14), cy - S(14), S(28), S(28), S(5));
      g.fillStyle(0xffffff); g.fillCircle(cx - S(5), cy - S(3), S(5)); g.fillCircle(cx + S(5), cy - S(3), S(5));
      g.fillStyle(0x2d3436); g.fillCircle(cx - S(4), cy - S(2), S(3)); g.fillCircle(cx + S(6), cy - S(2), S(3));
      g.lineStyle(S(1.8), 0x2d3436, 0.7); g.lineBetween(cx - S(5), cy + S(7), cx + S(5), cy + S(7));
    });
    this.drawEnemy('enemy_ranged', S(26), (g, cx, cy) => {
      const pts = [new Phaser.Geom.Point(cx, cy - S(11)), new Phaser.Geom.Point(cx + S(11), cy), new Phaser.Geom.Point(cx, cy + S(11)), new Phaser.Geom.Point(cx - S(11), cy)];
      g.fillStyle(0x7dd3a8); g.fillPoints(pts, true);
      g.lineStyle(S(1.5), 0x44aa77); g.strokePoints(pts, true);
      g.fillStyle(0xffffff); g.fillCircle(cx, cy - S(2), S(5));
      g.fillStyle(0xff4444); g.fillCircle(cx, cy - S(2), S(2.5));
      g.fillStyle(0xffffff); g.fillCircle(cx + S(1), cy - S(3), S(1));
    });
    this.drawEnemy('enemy_boss', S(60), (g, cx, cy) => {
      g.fillStyle(0xe84393, 0.15); g.fillCircle(cx, cy + S(2), S(27));
      g.fillStyle(0xe84393); g.fillCircle(cx, cy + S(2), S(24));
      g.lineStyle(S(2), 0xc0306e); g.strokeCircle(cx, cy + S(2), S(24));
      g.fillStyle(0xffd93d);
      const crY = cy - S(20);
      g.fillTriangle(cx - S(10), crY, cx - S(6), crY - S(10), cx - S(2), crY);
      g.fillTriangle(cx - S(2), crY, cx + S(2), crY - S(13), cx + S(6), crY);
      g.fillTriangle(cx + S(6), crY, cx + S(10), crY - S(10), cx + S(14), crY);
      g.fillRect(cx - S(12), crY, S(26), S(4));
      g.fillStyle(0xffffff); g.fillCircle(cx - S(8), cy - S(1), S(6)); g.fillCircle(cx + S(8), cy - S(1), S(6));
      g.fillStyle(0x2d3436); g.fillCircle(cx - S(7), cy, S(3.5)); g.fillCircle(cx + S(9), cy, S(3.5));
      g.lineStyle(S(1.8), 0x2d3436, 0.8);
      g.beginPath(); g.moveTo(cx - S(8), cy + S(12)); g.lineTo(cx - S(4), cy + S(8)); g.lineTo(cx, cy + S(12)); g.lineTo(cx + S(4), cy + S(8)); g.lineTo(cx + S(8), cy + S(12)); g.strokePath();
    });
    this.drawEnemy('enemy_final_boss', S(70), (g, cx, cy) => {
      g.fillStyle(0xff2222, 0.12); g.fillCircle(cx, cy, S(33));
      g.fillStyle(0x666666); g.fillCircle(cx, cy, S(30));
      g.fillStyle(0xc92a2a); g.fillCircle(cx, cy, S(26));
      g.lineStyle(S(2), 0x888888, 0.6); g.strokeCircle(cx, cy, S(28));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        g.lineStyle(S(2.5), 0x666666, 0.8);
        g.lineBetween(cx + Math.cos(a) * S(24), cy + Math.sin(a) * S(24), cx + Math.cos(a) * S(32), cy + Math.sin(a) * S(32));
      }
      g.fillStyle(0x222222); g.fillCircle(cx, cy - S(2), S(12));
      g.fillStyle(0xff0000); g.fillCircle(cx, cy - S(2), S(8));
      g.fillStyle(0xff6666); g.fillCircle(cx - S(3), cy - S(5), S(3));
      g.lineStyle(S(1.5), 0x888888);
      g.lineBetween(cx - S(8), cy - S(24), cx - S(12), cy - S(32));
      g.lineBetween(cx + S(8), cy - S(24), cx + S(12), cy - S(32));
      g.fillStyle(0xff0000); g.fillCircle(cx - S(12), cy - S(32), S(2.5)); g.fillCircle(cx + S(12), cy - S(32), S(2.5));
    });
  }

  private drawEnemy(key: string, size: number, draw: (g: Phaser.GameObjects.Graphics, cx: number, cy: number) => void): void {
    const g = this.make.graphics({ x: 0, y: 0 });
    draw(g, size / 2, size / 2);
    g.generateTexture(key, size, size);
    g.destroy();
  }

  // ========== BULLETS ==========
  private createBullets(): void {
    const bs = S(14);
    let g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0x88ccff, 0.2); g.fillCircle(bs / 2, bs / 2, bs / 2);
    g.fillStyle(0x5b9cf6); g.fillPoints(this.starPts(bs / 2, bs / 2, S(6), S(2.5), 4), true);
    g.fillStyle(0xffffff, 0.5); g.fillCircle(bs / 2, bs / 2, S(2));
    g.generateTexture('bullet', bs, bs); g.destroy();

    const ps = S(20);
    g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffd93d, 0.2); g.fillCircle(ps / 2, ps / 2, ps / 2);
    g.fillStyle(0xffd93d); g.fillPoints(this.starPts(ps / 2, ps / 2, S(8), S(3), 4), true);
    g.fillStyle(0xffffff, 0.6); g.fillCircle(ps / 2, ps / 2, S(3));
    g.generateTexture('bullet_plasma', ps, ps); g.destroy();

    g = this.make.graphics({ x: 0, y: 0 }); const es = S(12);
    g.fillStyle(0xff6b6b, 0.25); g.fillCircle(es / 2, es / 2, es / 2);
    g.fillStyle(0xff4444); g.fillPoints(this.starPts(es / 2, es / 2, S(5), S(2), 3), true);
    g.generateTexture('enemy_bullet', es, es); g.destroy();

    g = this.make.graphics({ x: 0, y: 0 }); const bbs = S(14);
    g.fillStyle(0xe84393, 0.2); g.fillCircle(bbs / 2, bbs / 2, bbs / 2);
    g.fillStyle(0xe84393); g.fillPoints(this.starPts(bbs / 2, bbs / 2, S(6), S(2.5), 5), true);
    g.generateTexture('boss_bullet', bbs, bbs); g.destroy();

    g = this.make.graphics({ x: 0, y: 0 }); const brs = S(16);
    g.fillStyle(0xff0000, 0.2); g.fillCircle(brs / 2, brs / 2, brs / 2);
    g.fillStyle(0xff2222); g.fillPoints(this.starPts(brs / 2, brs / 2, S(7), S(3), 6), true);
    g.fillStyle(0xffff00, 0.4); g.fillCircle(S(5), S(5), S(2.5));
    g.generateTexture('boss_bullet_rage', brs, brs); g.destroy();
  }

  // ========== GEMS ==========
  private createGems(): void {
    let g = this.make.graphics({ x: 0, y: 0 }); const ss = S(11);
    g.fillStyle(0xff6b9d); g.fillEllipse(S(5), S(5), S(7), S(5));
    g.fillTriangle(S(8), S(5), S(10), S(2), S(10), S(8));
    g.fillStyle(0xffffff, 0.5); g.fillCircle(S(3.5), S(4), S(1));
    g.generateTexture('gem_small', ss, S(10)); g.destroy();

    g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffd93d, 0.25); g.fillCircle(S(7), S(7), S(7));
    g.fillStyle(0xffd93d); g.fillEllipse(S(7), S(7), S(10), S(7));
    g.fillTriangle(S(11), S(7), S(14), S(3), S(14), S(11));
    g.fillStyle(0xffffff, 0.5); g.fillCircle(S(5), S(5), S(2));
    g.generateTexture('gem_large', S(15), S(14)); g.destroy();

    g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffd93d); g.fillCircle(S(6), S(6), S(6));
    g.lineStyle(S(1), 0xffaa00, 0.5); g.strokeCircle(S(6), S(6), S(6));
    g.fillStyle(0xffffff, 0.3); g.fillCircle(S(4), S(4), S(2));
    g.generateTexture('coin', S(12), S(12)); g.destroy();
  }

  // ========== WEAPONS ==========
  private createWeaponEffects(): void {
    this.makeStarTex('shield_orb', S(14), 0x69f0ae);
    this.makeStarTex('shield_orb_evolved', S(16), 0xffd93d);

    let g = this.make.graphics({ x: 0, y: 0 }); const ds = S(18);
    g.fillStyle(0x5b9cf6, 0.2); g.fillCircle(ds / 2, ds / 2, ds / 2);
    g.fillStyle(0x5b9cf6); g.fillRoundedRect(S(3), S(4), S(12), S(10), S(3));
    g.fillStyle(0xffffff); g.fillCircle(S(7), S(8), S(2.5)); g.fillCircle(S(11), S(8), S(2.5));
    g.fillStyle(0x2d3436); g.fillCircle(S(7), S(8), S(1.2)); g.fillCircle(S(11), S(8), S(1.2));
    g.fillStyle(0x5b9cf6); g.fillTriangle(S(4), S(4), S(6), S(0), S(8), S(4)); g.fillTriangle(S(10), S(4), S(12), S(0), S(14), S(4));
    g.generateTexture('drone', ds, ds); g.destroy();

    g = this.make.graphics({ x: 0, y: 0 }); const dse = S(20);
    g.fillStyle(0xffd93d, 0.2); g.fillCircle(dse / 2, dse / 2, dse / 2);
    g.fillStyle(0xffd93d); g.fillRoundedRect(S(3), S(5), S(14), S(11), S(4));
    g.fillStyle(0xffffff); g.fillCircle(S(8), S(9), S(3)); g.fillCircle(S(12), S(9), S(3));
    g.fillStyle(0xff6b00); g.fillCircle(S(8), S(9), S(1.5)); g.fillCircle(S(12), S(9), S(1.5));
    g.generateTexture('drone_evolved', dse, dse); g.destroy();

    this.makeStarTex('bomb', S(12), 0xff922b);
    this.makeStarTex('bomb_meteor', S(16), 0xff4400);

    g = this.make.graphics({ x: 0, y: 0 }); const ex = S(80);
    g.fillStyle(0xffa040, 0.3); g.fillCircle(ex / 2, ex / 2, ex / 2);
    g.fillStyle(0xff6600, 0.2); g.fillCircle(ex / 2, ex / 2, S(28));
    g.generateTexture('explosion', ex, ex); g.destroy();

    this.makeYarnBall('boomerang_proj', S(10), 0xb69ae8);
    this.makeYarnBall('boomerang_evolved', S(14), 0xffd93d);

    g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffffff); g.fillCircle(S(3), S(3), S(3));
    g.generateTexture('particle', S(6), S(6)); g.destroy();
  }

  private createUI(): void {
    let g = this.make.graphics({ x: 0, y: 0 }); const jb = S(120);
    g.fillStyle(0x000000, 0.07); g.fillCircle(jb / 2, jb / 2, jb / 2);
    g.lineStyle(S(1.5), 0x5b9cf6, 0.15); g.strokeCircle(jb / 2, jb / 2, jb / 2 - S(2));
    g.generateTexture('joystick_base', jb, jb); g.destroy();

    g = this.make.graphics({ x: 0, y: 0 }); const jt = S(50);
    g.fillStyle(0x5b9cf6, 0.25); g.fillCircle(jt / 2, jt / 2, jt / 2);
    g.fillStyle(0x5b9cf6, 0.4); g.fillCircle(jt / 2, jt / 2, S(15));
    g.generateTexture('joystick_thumb', jt, jt); g.destroy();
  }

  // helpers
  private makeStarTex(key: string, size: number, color: number): void {
    const g = this.make.graphics({ x: 0, y: 0 }); const h = size / 2;
    g.fillStyle(color, 0.2); g.fillCircle(h, h, h);
    g.fillStyle(color); g.fillPoints(this.starPts(h, h, h - S(1), h / 2.5, 4), true);
    g.generateTexture(key, size, size); g.destroy();
  }
  private makeYarnBall(key: string, size: number, color: number): void {
    const g = this.make.graphics({ x: 0, y: 0 }); const h = size / 2;
    g.fillStyle(color, 0.2); g.fillCircle(h, h, h);
    g.fillStyle(color); g.fillCircle(h, h, h - S(1));
    g.lineStyle(S(0.8), 0xffffff, 0.3); g.strokeCircle(h, h, h * 0.5);
    g.fillStyle(0xffffff, 0.3); g.fillCircle(h - S(1.5), h - S(1.5), h / 3);
    g.generateTexture(key, size, size); g.destroy();
  }
  private starPts(cx: number, cy: number, oR: number, iR: number, n: number): Phaser.Geom.Point[] {
    const r: Phaser.Geom.Point[] = [];
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
      r.push(new Phaser.Geom.Point(cx + Math.cos(a) * (i % 2 === 0 ? oR : iR), cy + Math.sin(a) * (i % 2 === 0 ? oR : iR)));
    }
    return r;
  }
}
