export type MenuItemId = 'atay' | 'qahwa' | 'nousnous' | 'orange' | 'avocado' | 'msemen' | 'chebakia' | 'kaab';

export interface MenuItem {
  id: MenuItemId;
  kind: 'drink' | 'snack';
  price: number;
  prepMs: number;
  focusMinutes: number;
  name: { en: string; ar: string };
  image: string;
}

const img = (n: string) => `/assets/${n}`;

export const MENU: MenuItem[] = [
  { id: 'atay', kind: 'drink', price: 2, prepMs: 35_000, focusMinutes: 25, name: { en: 'Mint tea', ar: 'أتاي بالنعناع' }, image: img('atay-p8wSTP9m.webp') },
  { id: 'qahwa', kind: 'drink', price: 3, prepMs: 15_000, focusMinutes: 25, name: { en: 'Qahwa (black coffee)', ar: 'قهوة كحلة' }, image: img('qahwa-4Ioi_Xhz.webp') },
  { id: 'nousnous', kind: 'drink', price: 3, prepMs: 20_000, focusMinutes: 25, name: { en: 'Nousnous (half coffee, half milk)', ar: 'نص نص' }, image: img('nousnous-D1_EZvfn.webp') },
  { id: 'orange', kind: 'drink', price: 3, prepMs: 25_000, focusMinutes: 25, name: { en: 'Fresh orange juice', ar: 'عصير الليمون' }, image: img('orange-Wc8wfd7L.webp') },
  { id: 'avocado', kind: 'drink', price: 4, prepMs: 30_000, focusMinutes: 25, name: { en: 'Avocado smoothie', ar: 'عصير لافوكا' }, image: img('avocado-B7DVxwdb.webp') },
  { id: 'msemen', kind: 'snack', price: 3, prepMs: 20_000, focusMinutes: 25, name: { en: 'Msemen with honey', ar: 'مسمن بالعسل' }, image: img('msemen-DqKzzLdf.webp') },
  { id: 'chebakia', kind: 'snack', price: 2, prepMs: 8_000, focusMinutes: 25, name: { en: 'Chebakia', ar: 'شباكية' }, image: img('chebakia-C9WlR-mA.webp') },
  { id: 'kaab', kind: 'snack', price: 3, prepMs: 8_000, focusMinutes: 25, name: { en: 'Gazelle horns', ar: 'كعب غزال' }, image: img('kaab-Cf4wdLL-.webp') },
];

export const MENU_BY_ID = new Map(MENU.map((m) => [m.id, m]));

/** Avatar palette (hex colours) recovered from the original profile schema. */
export const PALETTE = {
  shirt: [0x2f5c4f, 0xb45f3c, 0x3c4f6b, 0xc49a52, 0x7b3f2a, 0xe2d5b8, 0x5a6b4a],
  pants: [0x2b2622, 0x3b4352, 0x5c4a3a, 0x6b6157],
  skin: [0xf1d0b5, 0xe0b48f, 0xc68e63, 0x9c6a45, 0x6f4a32],
  hair: [0x2a1f1a, 0x4a3426, 0x7a5232, 0x1c1c1c, 0xb98d5a],
} as const;

export type BodyType = 'male' | 'female';
export type BagType = 'none' | 'backpack' | 'messenger' | 'tote' | 'briefcase';

export interface AvatarLook {
  body: BodyType;
  /** 0..3 picks the base person model variant. */
  person: number;
  shirt: number;
  pants: number;
  skin: number;
  hair: number;
  bag: BagType;
}

export const BAGS: BagType[] = ['none', 'backpack', 'messenger', 'tote', 'briefcase'];

export function randomLook(body: BodyType): AvatarLook {
  const pick = (n: number) => Math.floor(Math.random() * n);
  return {
    body,
    person: pick(4),
    shirt: pick(PALETTE.shirt.length),
    pants: pick(PALETTE.pants.length),
    skin: pick(PALETTE.skin.length),
    hair: pick(PALETTE.hair.length),
    bag: BAGS[1 + pick(BAGS.length - 1)],
  };
}

/** Deterministic look from a name, used for the offline regulars. */
export function lookFromName(name: string): AvatarLook {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  const at = (len: number, shift: number) => (h >>> shift) % len;
  return {
    shirt: at(PALETTE.shirt.length, 0),
    pants: at(PALETTE.pants.length, 5),
    skin: at(PALETTE.skin.length, 10),
    hair: at(PALETTE.hair.length, 15),
    bag: BAGS[1 + ((h >>> 20) % (BAGS.length - 1))],
    body: (h >>> 25) % 2 === 0 ? 'male' : 'female',
    person: (h >>> 27) % 4,
  };
}

export const FOCUS_REWARD = { xpPerMinute: 2, creditsPer25: 5 };
export const XP_PER_LEVEL = 100;
