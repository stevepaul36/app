export const WEAPONS = {
  fists: { name: 'Fists', dmg: 26, rate: 0.42, range: 2.2, melee: true },
  pistol: { name: 'Pistol', dmg: 26, rate: 0.2, mag: 12, spread: 0.011, range: 90, reload: 1.1, kick: 0.016, price: 0, ammoCost: 30, semi: true },
  duals: { name: 'Twin pistols', dmg: 25, rate: 0.11, mag: 24, spread: 0.02, range: 85, reload: 1.7, kick: 0.012, price: 300, ammoCost: 45, semi: true },
  smg: { name: 'SMG', dmg: 15, rate: 0.075, mag: 34, spread: 0.026, range: 70, reload: 1.5, kick: 0.009, price: 450, ammoCost: 60 },
  shotgun: { name: 'Shotgun', dmg: 12, pellets: 8, rate: 0.75, mag: 6, spread: 0.062, range: 38, reload: 1.9, kick: 0.05, price: 650, ammoCost: 70, semi: true },
  rifle: { name: 'Rifle', dmg: 31, rate: 0.115, mag: 30, spread: 0.012, range: 140, reload: 1.8, kick: 0.014, price: 1300, ammoCost: 90 },
  sniper: { name: 'Marksman', dmg: 120, rate: 1.1, mag: 5, spread: 0.001, range: 260, reload: 2.4, kick: 0.07, price: 1700, ammoCost: 110, zoom: 4, semi: true },
  launcher: { name: 'Launcher', dmg: 170, rate: 1.4, mag: 1, spread: 0.004, range: 160, reload: 2.2, kick: 0.09, price: 2400, ammoCost: 180, rocket: true, semi: true },
};
export const ORDER = Object.keys(WEAPONS);
