// The mountains you can ski. home: the lift the base area gathers around. views: places to fly to.
const BASES = { 'Pacific Crest': 'West base', 'Triple 60': 'Central base' };
const SUMMIT_SNACKS = [['Summit West Base Lodge', 'West Lodge'], ['Summit Central Base Lodge', 'Central Lodge']];   // name on the map, name on the sign
export const MOUNTAINS = {
  alpental: { name: 'Alpental', data: 'alpental', snacks: [['Alpental Lodge', 'Alpental Lodge']], bases: { 'Armstrong Express': 'Base' }, blurb: 'Steep and wild. 5 chairlifts', home: 'Armstrong Express', starts: ['Sessel', 'Armstrong Express', 'Internationale', 'Edelweiss'],
    views({ map, V, on, by, down, L }) { const [lx, lz] = map.places.lodge, [rx, rz] = map.places.rainier, E = L['Edelweiss'], A = L['Armstrong Express'], I = L['Internationale']; return [
      ['Parking lot', on(...map.places.lot, 8), on(I.top.x + 500, I.top.z + 150, 40)],
      ['Trail map view', V(1750, 2050, -1500), on(-350, 150, -120)],
      ['Top of Armstrong', down(A, 70, 9, 17), on(lx, lz, 60)],
      ['Top of Edelweiss', by(E, 70, -40, 22), on(lx + 100, lz + 60, -150)],
      ['Top of Internationale', by(I, 30, 15, 8), on(lx, lz + 40, 40)],
      ['Mt. Rainier', by(E, 60, -160, 260), V(rx, 3000, rz)]]; } },
  // West and Central share one map, joined by the real crossover trails
  west: { name: 'Summit West', blurb: 'Wide and friendly. 5 chairlifts', data: 'summit', snacks: SUMMIT_SNACKS, home: 'Pacific Crest', bases: BASES, starts: ["Julie's", 'Pacific Crest', 'Dodge Ridge', 'Little Thunder', 'Wildside'],
    views({ map, V, on, by, down, L }) { const [lx, lz] = map.places.lodge, P = L['Pacific Crest'], W = L['Wildside'], D = L['Dodge Ridge']; return [
      ['Parking lot', on(...map.places.lot, 8), on((P.base.x + P.top.x) / 2, (P.base.z + P.top.z) / 2, 40)],
      ['Trail map view', on(lx + 900, lz + 300, 520), on((D.base.x + D.top.x) / 2, (D.base.z + D.top.z) / 2 + 120, 0)],
      ['Top of Pacific Crest', down(P, 40, 14, 16), on(lx, lz, 40)],
      ['Top of Wildside', down(W, 40, 14, 16), on(W.base.x, W.base.z, 40)],
      ['Mt. Rainier', by(P, 60, -160, 420), V(map.places.rainier[0], 3000, map.places.rainier[1])]]; } },
  central: { name: 'Summit Central', blurb: 'Long cruisers. 7 chairlifts', data: 'summit', snacks: SUMMIT_SNACKS, home: 'Triple 60', bases: BASES, starts: ['Holiday', 'Gallery', 'Triple 60', 'Central Express', "Reggie's", 'Easy Street', 'Silver Fir'],
    views({ map, V, on, by, down, L }) { const [lx, lz] = map.places.lodge2, C = L['Central Express'], T = L['Triple 60'], F = L['Silver Fir']; return [
      ['Parking lot', on(...map.places.lot2, 8), on((T.base.x + T.top.x) / 2, (T.base.z + T.top.z) / 2, 40)],
      ['Trail map view', on(lx + 1100, lz + 500, 560), on((C.base.x + C.top.x) / 2, (C.base.z + C.top.z) / 2, 0)],
      ['Top of Triple 60', down(T, 40, 14, 16), on(lx, lz, 40)],
      ['Top of Central Express', down(C, 40, 14, 16), on(C.base.x, C.base.z, 40)],
      ['Top of Silver Fir', down(F, 40, 14, 16), on(F.base.x, F.base.z, 40)],
      ['Mt. Rainier', by(C, 60, -160, 420), V(map.places.rainier[0], 3000, map.places.rainier[1])]]; } },
  alpine: { name: 'Alpine Meadows', blurb: 'Big bowls above Lake Tahoe. 11 chairlifts', data: 'alpine', sierra: true, snacks: [['Alpine Lodge', 'Alpine Lodge'], ['The Chalet', 'The Chalet'], ['Hébert des montagnes', 'Hébert des montagnes']], home: 'Roundhouse Express', bases: { 'Roundhouse Express': 'Base' }, starts: ['Summit Express', 'Roundhouse Express', 'Treeline Cirque', 'Sherwood Express', 'Alpine Bowl', 'Scott', 'Lakeview', 'Kangaroo'],
    views({ map, V, on, by, down, L }) { const [lx, lz] = map.places.lodge, S = L['Summit Express'], R = L['Roundhouse Express'], K = L['Lakeview'], W = L['Sherwood Express'], C = L['Scott']; return [
      ['Parking lot', on(...map.places.lot, 8), on(R.top.x, R.top.z, 60)],
      ['Trail map view', on(lx - 60, lz - 900, 760), on(R.top.x + 150, R.top.z, 0)],
      ['Top of Summit', down(S, 40, 14, 16), on(lx, lz, 40)],
      ['Back side', on(W.base.x + 350, W.base.z + 450, 420), on(W.top.x, W.top.z, 0)],
      ['Top of Scott', down(C, 30, 14, 14), on(lx, lz, 40)],
      ['Lake Tahoe', by(K, -60, 10, 40), V(12000, 1900, K.top.z + 2500)],
      ['Broccoli Tree', on(828, -1322, 7), on(841, -1362, 7)]]; } },
  olympic: { name: 'Olympic Valley', blurb: 'KT-22 and a gondola to Alpine. 23 lifts', data: 'olympic', sierra: true, snacks: [['Olympic House', 'Olympic House'], ['Gold Coast Lodge', 'Gold Coast Lodge'], ['High Camp', 'High Camp']], home: 'KT22 Express', bases: { 'KT22 Express': 'Base' }, starts: ['KT22 Express', 'Gold Coast Funitel', 'Aerial Tram', 'Headwall Express', 'Siberia Express', 'Granite Chief', 'Shirley Lake Express', 'Red Dog Express'],
    views({ map, V, on, by, down, L }) { const [lx, lz] = map.places.lodge, K = L['KT22 Express'], H = L['Headwall Express'], G = L['Granite Chief'], A = L['Aerial Tram'], B = L['Base to Base Gondola'], X = L['Shirley Lake Express']; return [
      ['Parking lot', on(1560, -1180, 48), on(K.top.x, K.top.z, 60)],
      ['Trail map view', on(lx + 500, lz - 1300, 900), on(H.top.x + 500, H.top.z - 300, 0)],
      ['Top of KT-22', down(K, 30, 14, 14), on(lx, lz, 40)],
      ['Five Lakes', on(900, 700, 130), on(250, 1420, 0)],
      ['Gondola to Alpine', on(790, 560, 60), on(1100, 1900, 0)],
      ['High Camp', on(A.top.x + 260, A.top.z - 260, 150), on(A.top.x, A.top.z, 0)],
      ['Shirley Lake', on(X.base.x - 250, X.base.z + 450, 260), on(X.base.x, X.base.z, 0)],
      ['Top of Granite Chief', down(G, 30, 14, 14), on(lx, lz, 40)],
      ['Lake Tahoe', by(K, 30, 30, 60), V(12000, 1900, 2500)]]; } },
  stevens: { name: 'Stevens Pass', blurb: 'Two sides of one mountain. 10 chairlifts', data: 'stevens', snacks: [['Granite Peaks Lodge', 'Granite Peaks Lodge'], ['Pacific Crest Lodge', 'Pacific Crest Lodge'], ['Tye Creek Lodge', 'Tye Creek Lodge']], home: 'Skyline Express', bases: { 'Skyline Express': 'Base' }, starts: ['Daisy', 'Hogsback Express', 'Skyline Express', 'Brooks Express', "Kehr's Chair", 'Tye Mill', '7th Heaven', 'Double Diamond', 'Jupiter Express', 'Southern Cross'],
    views({ map, V, on, by, down, L }) { const [lx, lz] = map.places.lodge, K = L['Skyline Express'], H = L['Hogsback Express'], J = L['Jupiter Express'], X = L['Southern Cross'], D = L['7th Heaven']; return [
      ['Parking lot', on(...map.places.lot, 8), on(H.top.x, H.top.z, 60)],
      ['Trail map view', on(lx + 250, lz - 700, 640), on(H.top.x + 100, H.top.z, 0)],
      ['Top of Skyline', down(K, 40, 14, 16), on(lx, lz, 40)],
      ['Top of 7th Heaven', down(D, 20, 10, 12), on(lx, lz, 40)],
      ['Mill Valley', on(J.base.x + 250, J.base.z + 400, 420), on((J.top.x + X.top.x) / 2, (J.top.z + X.top.z) / 2, 0)],
      ['Top of Southern Cross', down(X, 30, 14, 14), on(X.base.x, X.base.z, 40)]]; } },
  crystal: { name: 'Crystal Mountain', blurb: 'Huge, with Mt. Rainier next door. 9 chairlifts and a gondola', data: 'crystal', snacks: [['Mountain Commons Lodge', 'Mountain Commons'], ['Campbell Basin Lodge', 'Campbell Basin Lodge'], ['Summit House', 'Summit House']], home: 'Chinook Express', bases: { 'Chinook Express': 'Base' }, starts: ['Mt. Rainier Gondola', 'Chinook Express', 'Rainier Express', 'Forest Queen Express', 'Green Valley', 'Northway', 'Chair 6', 'Quicksilver'],
    views({ map, V, on, by, down, L }) { const [lx, lz] = map.places.lodge, G = L['Mt. Rainier Gondola'], C = L['Chair 6'], Q = L['Forest Queen Express'], N = L['Northway'], Y = L['Green Valley'], [rx, rz] = map.places.rainier; return [
      ['Parking lot', on(...map.places.lot, 8), on(G.top.x + 300, G.top.z, 60)],
      ['Trail map view', on(lx + 1500, lz + 100, 900), on(G.top.x + 500, G.top.z + 250, 0)],
      ['Mt. Rainier', by(G, -70, 30, 25), V(rx, 3000, rz)],
      ['Campbell Basin', on(Q.base.x + 100, Q.base.z - 150, 330), on(C.top.x, C.top.z, 0)],
      ['Green Valley', on(Y.base.x + 250, Y.base.z - 200, 160), on(Y.top.x, Y.top.z, 0)],
      ['Northway', on(N.base.x + 500, N.base.z - 100, 420), on(N.top.x, N.top.z, 0)],
      ['Top of Chair 6', down(C, 30, 14, 14), on(lx, lz, 40)]]; } },
};
// Pick from the address (#west) or the main screen. "Change mountain" comes back here.
export function choose(players) {
  const id = location.hash.slice(1); if (MOUNTAINS[id]) return Promise.resolve(id);
  const box = document.getElementById('pick'), load = document.getElementById('loading'); load.classList.add('picking');
  const me = document.getElementById('me'), say = () => { me.firstChild.textContent = players.now.name; me.style.setProperty('--c', players.now.coat); }; say(); me.onclick = () => players.open(say);
  return new Promise(done => { for (const [k, m] of Object.entries(MOUNTAINS)) { const b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('span'); n.textContent = m.name; s.textContent = m.blurb; b.append(n, s); b.onclick = () => { load.classList.remove('picking'); try { history.replaceState(null, '', '#' + k); } catch {} done(k); }; box.append(b); } box.firstElementChild.focus({ focusVisible: false }); });
}
export function change() { try { history.replaceState(null, '', location.pathname + location.search); } catch {} location.reload(); }
