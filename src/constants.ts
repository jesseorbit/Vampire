export const DPR = Math.min(window.devicePixelRatio || 1, 2);
export let GAME_WIDTH = Math.round(window.innerWidth * DPR);
export let GAME_HEIGHT = Math.round(window.innerHeight * DPR);
export const WORLD_SIZE = 4000 * DPR;

export function setGameSize(w: number, h: number): void {
  GAME_WIDTH = w;
  GAME_HEIGHT = h;
}

// all pixel values must go through S() for DPR scaling
export function S(v: number): number { return Math.round(v * DPR); }

export const COLORS = {
  primary: 0x5b9cf6, primaryLight: 0x88ccff, bg: 0xeef2ff, white: 0xffffff,
  dark: 0x2d3436, gray: 0x8b95a1, red: 0xff8a8a, green: 0x69f0ae,
  yellow: 0xffd93d, orange: 0xffb347, purple: 0xb69ae8,
  card: 0xffffff, cardBorder: 0xe0e6ef,
  hp: 0x69f0ae, hpBg: 0x3d4550, xp: 0xff6b9d, xpBg: 0x3d4550,
  evolved: 0xffd93d, catOrange: 0xffb347,
};

export const PLAYER = {
  speed: S(160),
  maxHp: 100,
  radius: S(14),
  magnetRadius: S(18),
  color: 0x5b9cf6,
};

export const ENEMY_TYPES = {
  basic: { hp: 20, speed: S(50), damage: 10, radius: S(12), color: 0xff8a8a, xp: 10, score: 1 },
  fast: { hp: 10, speed: S(100), damage: 8, radius: S(10), color: 0xffb347, xp: 8, score: 2 },
  tank: { hp: 60, speed: S(30), damage: 15, radius: S(18), color: 0xb69ae8, xp: 25, score: 3 },
  ranged: { hp: 15, speed: S(40), damage: 12, radius: S(11), color: 0x7dd3a8, xp: 15, score: 2 },
  boss: { hp: 500, speed: S(35), damage: 30, radius: S(30), color: 0xe84393, xp: 100, score: 50 },
};

export type EnemyType = keyof typeof ENEMY_TYPES;

export interface WeaponDef { id: string; name: string; icon: string; maxLevel: number; desc: string[]; evolvesWith?: string; evolvedId?: string; color: number; }
export interface PassiveDef { id: string; name: string; icon: string; maxLevel: number; desc: string[]; color: number; }
export interface EvolvedWeaponDef { id: string; name: string; icon: string; desc: string; fromWeapon: string; fromPassive: string; color: number; }

export const WEAPONS: Record<string, WeaponDef> = {
  bolt: { id: 'bolt', name: '냥냥 수리검', icon: '🐾', maxLevel: 5, color: 0x5b9cf6, evolvesWith: 'power', evolvedId: 'plasma', desc: ['가까운 적에게 수리검 발사', '데미지 +30%, 연사 UP', '수리검 +1, 연사 UP', '관통 1회, 연사 UP', '수리검 +1, 초고속 연사'] },
  shield: { id: 'shield', name: '별빛 방어막', icon: '✨', maxLevel: 5, color: 0x69f0ae, evolvesWith: 'armor', evolvedId: 'stormwall', desc: ['회전하는 별 3개', '별 +1, 데미지 +20%', '회전 반경 +20%', '별 +2, 속도 UP', '별 +2, 데미지 +50%'] },
  drone: { id: 'drone', name: '미니 로봇냥', icon: '🐱', maxLevel: 5, color: 0x5b9cf6, evolvesWith: 'speed', evolvedId: 'swarm', desc: ['적을 쫓는 로봇냥 1기', '로봇냥 +1', '로봇냥 데미지 +40%', '로봇냥 +1, 속도 UP', '로봇냥 +1, 데미지 +60%'] },
  bomb: { id: 'bomb', name: '별똥 폭탄', icon: '💥', maxLevel: 5, color: 0xff922b, evolvesWith: 'area', evolvedId: 'meteor', desc: ['별똥별이 떨어진다', '폭발 범위 +25%', '쿨타임 -20%', '동시 투하 +1', '범위 +50%, 데미지 +80%'] },
  laser: { id: 'laser', name: '냥냥 레이저', icon: '🔴', maxLevel: 5, color: 0xff6b6b, evolvesWith: 'cooldown', evolvedId: 'deathray', desc: ['눈에서 레이저 빔', '데미지 +30%', '빔 너비 +40%', '쿨타임 -30%', '2갈래 레이저, 데미지 +50%'] },
  lightning: { id: 'lightning', name: '스파크 체인', icon: '⚡', maxLevel: 5, color: 0xffd93d, evolvesWith: 'proj', evolvedId: 'thunderstorm', desc: ['정전기 연쇄 2회', '연쇄 +1', '데미지 +35%', '연쇄 +2, 쿨타임 -20%', '연쇄 +3, 데미지 +60%'] },
  frost: { id: 'frost', name: '냉동 참치캔', icon: '🐟', maxLevel: 5, color: 0x74c0fc, evolvesWith: 'regen', evolvedId: 'blizzard', desc: ['주변 적 이동속도 -30%', '범위 +25%, 감속 -10%', '범위 내 초당 데미지', '감속 -15%, 범위 +25%', '범위 내 동결 확률 추가'] },
  boomerang: { id: 'boomerang', name: '우주 털뭉치', icon: '🧶', maxLevel: 5, color: 0xb69ae8, evolvesWith: 'magnet', evolvedId: 'vortex', desc: ['벽에 튕기는 털뭉치 1개', '털뭉치 +1', '데미지 +30%, 지속시간 UP', '털뭉치 +1, 속도 UP', '털뭉치 +2, 무한 관통'] },
};

export const PASSIVES: Record<string, PassiveDef> = {
  power: { id: 'power', name: '집중 캣닢', icon: '🌿', maxLevel: 5, color: 0x69f0ae, desc: ['공격력 +10%', '+20%', '+30%', '+40%', '+50%'] },
  speed: { id: 'speed', name: '로켓 부츠', icon: '🚀', maxLevel: 5, color: 0xffb347, desc: ['이동속도 +8%', '+16%', '+24%', '+32%', '+40%'] },
  armor: { id: 'armor', name: '우주 갑옷', icon: '🛸', maxLevel: 5, color: 0x868e96, desc: ['받는 데미지 -5%', '-10%', '-15%', '-20%', '-25%'] },
  magnet: { id: 'magnet', name: '중력 코어', icon: '🧲', maxLevel: 5, color: 0x5b9cf6, desc: ['자석 범위 +30%', '+70%', '+120%', '+200%', '화면 전체 흡수'] },
  regen: { id: 'regen', name: '참치 통조림', icon: '🐟', maxLevel: 5, color: 0xff8a8a, desc: ['초당 HP +0.5', '+1', '+1.5', '+2', '+3'] },
  area: { id: 'area', name: '확장 렌즈', icon: '🔭', maxLevel: 5, color: 0xffb347, desc: ['범위 +10%', '+20%', '+30%', '+40%', '+50%'] },
  cooldown: { id: 'cooldown', name: '오버클럭 칩', icon: '⚙️', maxLevel: 5, color: 0x20c997, desc: ['쿨타임 -5%', '-10%', '-15%', '-20%', '-25%'] },
  proj: { id: 'proj', name: '분열 코어', icon: '💎', maxLevel: 5, color: 0xb69ae8, desc: ['투사체 +1', '+1', '+1', '+1', '+2'] },
};

export const EVOLVED_WEAPONS: Record<string, EvolvedWeaponDef> = {
  plasma: { id: 'plasma', name: '냥냥 개틀링', icon: '🌟', desc: '초고속 연사 수리검 기관총', fromWeapon: 'bolt', fromPassive: 'power', color: 0xffd93d },
  stormwall: { id: 'stormwall', name: '은하 배리어', icon: '🌌', desc: '은하수 보호막', fromWeapon: 'shield', fromPassive: 'armor', color: 0x69f0ae },
  swarm: { id: 'swarm', name: '고양이 군단', icon: '😻', desc: '로봇냥 대량 출격', fromWeapon: 'drone', fromPassive: 'speed', color: 0x5b9cf6 },
  meteor: { id: 'meteor', name: '유성 폭격', icon: '☄️', desc: '유성 + 착지 후 번개 연쇄', fromWeapon: 'bomb', fromPassive: 'area', color: 0xff922b },
  deathray: { id: 'deathray', name: '냥냥 광선포', icon: '😾', desc: '초강력 집중 레이저', fromWeapon: 'laser', fromPassive: 'cooldown', color: 0xff6b6b },
  thunderstorm: { id: 'thunderstorm', name: '천둥 폭풍', icon: '🌩️', desc: '화면 전체 낙뢰', fromWeapon: 'lightning', fromPassive: 'proj', color: 0xffd93d },
  blizzard: { id: 'blizzard', name: '극한 빙결', icon: '🧊', desc: '모든 적 빙결 폭풍', fromWeapon: 'frost', fromPassive: 'regen', color: 0x74c0fc },
  vortex: { id: 'vortex', name: '블랙홀 털뭉치', icon: '🌀', desc: '적을 빨아들이며 벽에 무한 반사', fromWeapon: 'boomerang', fromPassive: 'magnet', color: 0xb69ae8 },
};

export const MAX_WEAPONS = 6;
export const MAX_PASSIVES = 6;
