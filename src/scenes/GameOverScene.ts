import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, COLORS, S } from '../constants';

interface GameOverData { time: number; kills: number; coins: number; level: number; cleared?: boolean; }
const FONT = '-apple-system, BlinkMacSystemFont, sans-serif';

export class GameOverScene extends Phaser.Scene {
  constructor() { super('GameOver'); }

  create(data: GameOverData): void {
    const cleared = !!data.cleared;
    this.cameras.main.setBackgroundColor(cleared ? '#e8f5e9' : '#eef2ff');

    const bestTime = parseInt(localStorage.getItem('bestTime') || '0');
    const bestKills = parseInt(localStorage.getItem('bestKills') || '0');
    const isNew = data.time > bestTime;
    if (isNew) { localStorage.setItem('bestTime', String(Math.floor(data.time))); localStorage.setItem('bestKills', String(data.kills)); }

    const cx = GAME_WIDTH / 2;
    const titleText = cleared ? '스테이지 클리어!' : '게임 오버';
    const titleColor = cleared ? '#ff922b' : '#2d3436';
    this.add.text(cx, S(160), titleText, { fontFamily: FONT, fontSize: `${S(36)}px`, fontStyle: 'bold', color: titleColor }).setOrigin(0.5);
    if (cleared) this.add.text(cx, S(205), '보스 처치 완료!', { fontFamily: FONT, fontSize: `${S(16)}px`, fontStyle: 'bold', color: '#51cf66' }).setOrigin(0.5);
    else if (isNew) this.add.text(cx, S(205), '최고 기록 갱신!', { fontFamily: FONT, fontSize: `${S(16)}px`, fontStyle: 'bold', color: '#ffd43b' }).setOrigin(0.5);

    const cW = S(300), cH = S(240), cY = S(370);
    const g = this.add.graphics();
    g.fillStyle(0xffffff, 1); g.fillRoundedRect(cx - cW / 2, cY - cH / 2, cW, cH, S(20));
    if (cleared) { g.lineStyle(S(3), COLORS.evolved, 1); g.strokeRoundedRect(cx - cW / 2, cY - cH / 2, cW, cH, S(20)); }

    const min = Math.floor(data.time / 60), sec = Math.floor(data.time % 60);
    const ts = `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    const stats = [
      { label: '생존 시간', value: ts },
      { label: '레벨', value: `Lv.${data.level}` },
      { label: '처치 수', value: `${data.kills}` },
      { label: '코인', value: `${data.coins}` },
    ];
    stats.forEach((s, i) => {
      const sy = cY - cH / 2 + S(36) + i * S(48);
      this.add.text(cx - S(95), sy, s.label, { fontFamily: FONT, fontSize: `${S(15)}px`, color: '#8b95a1' }).setOrigin(0, 0.5);
      this.add.text(cx + S(95), sy, s.value, { fontFamily: FONT, fontSize: `${S(19)}px`, fontStyle: 'bold', color: '#2d3436' }).setOrigin(1, 0.5);
    });

    const bMin = Math.floor(bestTime / 60), bSec = bestTime % 60;
    const bs = `${String(bMin).padStart(2, '0')}:${String(bSec).padStart(2, '0')}`;
    this.add.text(cx, cY + cH / 2 + S(28), `최고 기록: ${isNew ? ts : bs}  |  ${isNew ? data.kills : bestKills}마리`, {
      fontFamily: FONT, fontSize: `${S(12)}px`, color: '#8b95a1',
    }).setOrigin(0.5);

    const bY = S(600), bW = S(200), bH = S(52);
    const btn = this.add.graphics();
    btn.fillStyle(cleared ? 0x51cf66 : COLORS.primary, 1);
    btn.fillRoundedRect(cx - bW / 2, bY - bH / 2, bW, bH, S(26));
    this.add.text(cx, bY, '다시하기', { fontFamily: FONT, fontSize: `${S(18)}px`, fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    const hit = this.add.rectangle(cx, bY, bW, bH).setInteractive({ useHandCursor: true }).setAlpha(0.001);
    hit.on('pointerdown', () => this.scene.start('Game'));
    this.cameras.main.fadeIn(300);
  }
}
