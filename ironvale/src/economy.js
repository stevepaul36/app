// The rules of the property war. Pure data and logic: no graphics, so every rule can be tested.

export const DISTRICTS = [
  { name: 'Rustyard', color: '#a8673f', base: 200 },
  { name: 'Canal Row', color: '#4aa8c9', base: 320 },
  { name: 'Market End', color: '#d85c94', base: 440 },
  { name: 'Foundry', color: '#e58a2e', base: 580 },
  { name: 'Uptown', color: '#d9433f', base: 760 },
  { name: 'The Crown', color: '#5b6fe0', base: 1000 },
  { name: 'Old Willowvale', color: '#7fb069', base: 380 },
  { name: 'Bluewater', color: '#3f8fae', base: 520 },
];
// Willowvale's blocks, tied to buildings on its own map
const TOWN = [['home-1', 6, 'Mosslight Cottage'], ['home-5', 6, 'Clover House'], ['library', 6, 'Fernhill Library'], ['cafe', 6, 'Little Acorn Café'], ['theatre', 7, 'The Lantern Theatre'], ['home-10', 7, 'Acorn Court'], ['marina', 7, 'Bluewater Marina'], ['home-11', 7, 'Marina View Villa']];
// F Fang HQ, C Claw HQ, G Guard station, P plaza, A armoury, B black market, M clinic, K garage, X park, 0-5 districts
export const CITY = ['F00X33', '00A33K', '11XP44', '11GX44', 'B22M55', 'X2255C'];
const NAMES = [
  ['Scrapper Yard', 'Bolt Street Flats', 'The Crusher', 'Oxide Works'], ['Lock Keeper Lofts', 'Ferry Rooms', 'Bargeman Arms', 'Towpath House'],
  ['Spice Arcade', 'Neon Bazaar', 'Night Kitchen', 'The Exchange'], ['Smelter One', 'Hammer Hall', 'Furnace Lofts', 'Anvil Club'],
  ['Regent Tower', 'The Velvet Room', 'Marble Court', 'Opera Heights'], ['Crown Tower', 'Skyline Casino', 'The Vault', 'Ironvale Grand'],
];
export const RIVALS = { fang: { name: 'Iron Fangs', color: '#8f1f2b', boss: 'Vex' }, claw: { name: 'Gilded Claw', color: '#c79a2b', boss: 'Mirelle' } };
export const GO_PAY = 200, MAX_LEVEL = 4;
const LEVEL_RENT = [1, 1.9, 3.1, 4.6, 6.5];

export function newEconomy() {
  const props = [], seen = {};
  CITY.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch < '0' || ch > '5') return;
    const d = +ch, n = seen[d] = (seen[d] ?? -1) + 1;
    props.push({ id: props.length, name: NAMES[d][n], d, r, c, price: DISTRICTS[d].base + n * 40, owner: null, level: 0, guards: 0 });
  }));
  TOWN.forEach(([town, d, name], k) => props.push({ id: props.length, name, d, r: -1, c: -1, town, price: DISTRICTS[d].base + (k % 4) * 40, owner: null, level: 0, guards: 0 }));
  const E = { props, money: { you: 600, fang: 1400, claw: 1700 }, war: { fang: false, claw: false }, out: { fang: false, claw: false }, honor: 0, day: 1, stats: { ko: 0, captured: 0, defended: 0, helped: 0, rent: 0 } };
  for (const [who, d, count] of [['fang', 0, 2], ['fang', 3, 1], ['claw', 5, 2], ['claw', 4, 1], ['fang', 6, 1], ['claw', 7, 1]]) props.filter(p => p.d === d).slice(0, count).forEach(p => { p.owner = who; p.level = 1; });
  return E;
}
export const owned = (E, who) => E.props.filter(p => p.owner === who);
export const ownsSet = (E, who, d) => !!who && E.props.filter(p => p.d === d).every(p => p.owner === who);
export function rentOf(E, p) { return Math.round(p.price * 0.11 * LEVEL_RENT[p.level] * (ownsSet(E, p.owner, p.d) ? 2 : 1)); }
export const upgradeCost = p => Math.round(p.price * 0.55);
export const sellValue = p => Math.round(p.price * 0.5 + p.level * upgradeCost(p) * 0.5);
/** People give a trusted name better prices; a feared one pays more. */
export const buyPrice = (E, p) => Math.round(p.price * (1 - clampHonor(E.honor) * 0.0015));
export const clampHonor = h => Math.max(-100, Math.min(100, h));
export const RANKS = [[60, 'Hero of Ironvale'], [25, 'Protector'], [-24, 'Drifter'], [-59, 'Outlaw'], [-101, 'Kingpin']];
export const rankOf = h => RANKS.find(([min]) => h >= min)[1];

export function buy(E, id, who = 'you') {
  const p = E.props[id], cost = who === 'you' ? buyPrice(E, p) : p.price;
  if (p.owner) return { ok: false, why: 'Already owned' };
  if (E.money[who] < cost) return { ok: false, why: 'Not enough cash' };
  E.money[who] -= cost; p.owner = who; p.level = 0; p.guards = 0;
  return { ok: true, cost };
}
/** Build evenly: like a street of houses, no block may run more than one level ahead of its district. */
export function canUpgrade(E, id, who = 'you') {
  const p = E.props[id];
  if (p.owner !== who) return 'Not yours';
  if (p.level >= MAX_LEVEL) return 'Fully built';
  if (p.level >= 1 && !ownsSet(E, who, p.d)) return 'Own the whole district to build higher';
  if (p.level >= 1 && E.props.some(q => q.d === p.d && q.level < p.level)) return 'Build the rest of the district first';
  return E.money[who] < upgradeCost(p) ? 'Not enough cash' : '';
}
export function upgrade(E, id, who = 'you') {
  const why = canUpgrade(E, id, who); if (why) return { ok: false, why };
  const p = E.props[id], cost = upgradeCost(p); E.money[who] -= cost; p.level++;
  return { ok: true, cost };
}
export function sell(E, id) {
  const p = E.props[id]; if (p.owner !== 'you') return { ok: false, why: 'Not yours' };
  const gain = sellValue(p); E.money.you += gain; p.owner = null; p.level = 0; p.guards = 0;
  return { ok: true, gain };
}
/** Taken by force: the building is damaged and its hired guards are gone. */
export function capture(E, id, who) {
  const p = E.props[id], from = p.owner; p.owner = who; p.level = Math.max(0, p.level - 1); p.guards = 0;
  if (who === 'you') E.stats.captured++;
  return from;
}
/** Rent due when you step onto someone else's ground. At war nobody pays. */
export function rentDue(E, p) { return p.owner && p.owner !== 'you' && !E.war[p.owner] ? rentOf(E, p) : 0; }
export function payRent(E, p) {
  const due = rentDue(E, p); if (!due) return { paid: 0, short: false };
  const paid = Math.min(due, E.money.you); E.money.you -= paid; E.money[p.owner] += paid;
  return { paid, short: paid < due };
}
/** Everyone collects from their tenants, then the rivals spend. Returns what happened. */
export function payday(E, rnd = Math.random) {
  const news = []; E.day++;
  for (const who of ['you', 'fang', 'claw']) {
    if (who !== 'you' && E.out[who]) continue;
    const sum = owned(E, who).reduce((n, p) => n + rentOf(E, p), 0); E.money[who] += sum;
    if (who === 'you') { E.stats.rent += sum; news.push({ kind: 'rent', sum }); }
  }
  for (const who of ['fang', 'claw']) {
    if (E.out[who]) continue;
    const mine = owned(E, who), free = E.props.filter(p => !p.owner && p.price <= E.money[who] * 0.7).sort((a, b) => mine.filter(p => p.d === b.d).length - mine.filter(p => p.d === a.d).length);
    const up = mine.find(p => !canUpgrade(E, p.id, who));
    if (free.length && rnd() < 0.55) { buy(E, free[0].id, who); news.push({ kind: 'bought', who, p: free[0] }); }
    else if (up && rnd() < 0.6) { upgrade(E, up.id, who); news.push({ kind: 'built', who, p: up }); }
  }
  return news;
}
/** Which of your blocks a gang would hit: the richest one with the thinnest defence. */
export function raidTarget(E, rnd = Math.random) {
  const mine = owned(E, 'you'); if (!mine.length) return null;
  return mine.map(p => [p, rentOf(E, p) / (1 + p.guards) * (0.6 + rnd() * 0.8)]).sort((a, b) => b[1] - a[1])[0][0];
}
/** A beaten boss loses everything: their blocks go back on the open market. */
export function bankrupt(E, who) { E.out[who] = true; E.war[who] = false; for (const p of owned(E, who)) { p.owner = null; p.level = 0; } E.money.you += Math.round(E.money[who] * 0.5); const loot = Math.round(E.money[who] * 0.5); E.money[who] = 0; return loot; }
export const trucePrice = (E, who) => 300 + owned(E, who).length * 120;

export const CHANCE = [
  { t: 'An old debt gets paid back.', cash: 250 }, { t: 'You find a stash behind a wall.', cash: 180 }, { t: 'City tax. The Guard wants its share.', cash: -120 },
  { t: 'A friend in the Guard drops you a crate of ammunition.', ammo: true }, { t: 'A builder owes you one: a free upgrade.', build: true },
  { t: 'Someone talked. Go straight to the lock-up.', jail: true }, { t: 'Armour, still in its wrapping.', armor: true }, { t: 'Two hired hands join you for free.', crew: 2 },
];
