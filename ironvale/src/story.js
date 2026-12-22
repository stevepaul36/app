// Everything the narrator says. Pages are drawn from the live world and inked.
export const NARRATION = {
  mug: 'Two against one, in a doorway with the light out. In this city that counts as a business meeting.', buy: 'A signature, a key, a leaking roof. I had owned nothing for so long that even the leak felt like mine.',
  lost: 'They hung their colours before the dust came down. You can hate a flag a lot faster than you can hate a man.', held: 'The street went quiet the way a street does when everyone is behind a door, counting.',
  dive: 'You leave the ground and time forgets about you for a second. It is the only honest second of the day.', law: 'Sirens. The Guard is slow to help and quick to arrive.',
};
const plaza = c => c.spots.plaza;
export const PAGES = {
  start: [
    { hour: 21.6, rain: 1, at: (c) => ({ cam: [0, 26, 78, 0, 9, -30, 46] }), t: ['Ironvale, after dark. The rain never cleaned this city. It only moved the dirt around.'] },
    { hour: 21.6, rain: 1, at: (c) => { const [x, z] = c.spots.fang, [gx, gz] = c.spots.fangGate, dx = Math.sign(gx - x) || 0, dz = Math.sign(gz - z) || 0, yaw = Math.atan2(-dx, -dz), nx = gx + dx * 1.5, nz = gz + dz * 1.5; return { cam: [nx + dx * 4.2 + dz * 1.6, 1.1, nz + dz * 4.2 + dx * 1.6, nx, 1.35, nz, 44], cast: [['fang', nx, nz, yaw, 'smg', {}], ['fang', nx + dz * 1.4 - dx * 0.8, nz - dx * 1.4 - dz * 0.8, yaw - 0.3, 'shotgun', {}]] }; }, t: ['Two gangs cut it down the middle. The Fangs took the furnaces. The Claw took the penthouses.', 'The rest of us got the bill.'] },
    { hour: 18.4, at: (c, p, T) => { const [x, z] = T(22, 22); return { cam: [x + 13, 1.7, z + 15, x - 14, 6.5, z - 14, 52] }; }, t: ['Willowvale is an hour’s walk over the hill. Clock tower, fountain, my mother’s street.', 'Last spring they started buying that too.'] },
    { hour: 21.6, rain: 1, at: (c) => { const [x, z] = plaza(c); return { cam: [x + 1.3, 1.25, z - 3, x - 0.1, 1.4, z, 40], you: [x, z, 0.15], aim: true }; }, t: { good: ['Somebody had to say no. I looked round the room, and it was only me in it.'], bad: ['I had no quarrel with rent. I just decided the wrong people were collecting it.'] } },
  ],
  town: [
    { hour: 18.2, at: (c, p, T) => { const [x, z] = T(22, 26); return { cam: [x + 2, 2, z + 14, x - 10, 6, z - 26, 50] }; }, t: ['Home. Same clock, same cobbles, same bakery smell. New flags on the library.'] },
    { hour: 18.2, at: (c, p, T) => { const [x, z] = T(20.5, 24.5); return { cam: [x + 2.2, 1.5, z + 3.4, x, 1.35, z, 44], cast: [['folk', x, z, Math.PI - 0.5, 'fists', { idle: 'talk' }], ['folk', x - 1.3, z + 0.3, Math.PI - 1.6, 'fists', {}]] }; }, t: ['Nobody asked where I had been. They asked whether I had come to buy or to fight.', 'I said I was still working that out.'] },
  ],
  war: [
    { hour: 21.8, rain: 1, at: (c) => { const [x, z] = c.spots.fang; return { cam: [x + 2.2, 0.7, z + 3.4, x, 1.5, z, 42], cast: [['fang', x, z, Math.PI + 0.5, 'shotgun', { aim: true }], ['fang', x - 1.5, z - 1, Math.PI + 0.2, 'smg', {}], ['fang', x + 1.6, z - 1.3, Math.PI - 0.1, 'rifle', {}]] }; }, t: ['Three blocks. That was the number at which Vex learned my name.'] },
    { hour: 21.8, rain: 1, at: (c) => { const [x, z] = plaza(c); return { cam: [x + 2.6, 0.75, z - 2.4, x, 0.95, z, 46], you: [x, z, 0.5], aim: true, dive: true }; }, t: ['He sent people who were paid by the hour.', 'I intended to keep it a short day.'] },
  ],
  fang: [{ hour: 6.3, at: () => ({ cam: [-60, 30, 60, 10, 6, -40, 48] }), t: ['Vex went down like his city did: loudly, and owing money.', 'The furnaces were still warm. Someone would have to run them. Someone would have to be better at it.'] }],
  claw: [{ hour: 19, at: (c, p, T) => { const [x, z] = T(30, 30); return { cam: [x + 26, 9, z + 24, x - 40, 5, z - 40, 48] }; }, t: ['Mirelle never raised her voice. At the end she only asked who would keep the books.', 'I told her I would.'] }],
};
