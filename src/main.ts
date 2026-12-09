import { sampleTravel, world, clamp, smooth, foot, doorwayNod } from './walking';
import { NOREN_COST, LUCKY_CAT_COST, REGULAR_TIP, CHAIR_TUCK_TICKS, STAND_TICKS, GOODBYE_BOW_TICKS, FIRST_BITE_TICK, WAVE_TICKS, CLEANING_TICKS, TABLE_CALL_TICKS, HANDOFF_TICKS, Simulation, recipes } from './simulation';
import type { Travel } from './simulation';
import { entrance, pickup, same, type Point } from './navigation';
import { load as loadSave, save as persistSave, clear as clearSave } from './save';
import { EmoteTracker, emoteForEvent } from './emotes';
import { SoundEngine } from './audio';
import { windowMoment } from './window-seat';
import { platePeek } from './plate-peek';
import { drawLuckyCat } from './lucky-cat';
import { drawPickupRail, pickupTicket } from './pickup-ticket';
import { teaMoment, drawSteam, type TeaMoment } from './tea';
import { drawNoren } from './noren';
import './style.css';

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
<main><header><div><p class="eyebrow">A LITTLE PLACE TO SLOW DOWN</p><h1>Little Sushi Shop <span>寿司</span></h1><p>Warm rice. Happy guests. A shop with a life of its own.</p></div><div class="badge">AUTONOMOUS PROTOTYPE · 0.1</div></header>
<section class="dashboard" aria-label="Restaurant controls"><div><small>SHOP WALLET</small><strong id="coins">100 coins</strong></div><div><small>HAPPY GUESTS</small><strong id="served">0 served</strong></div><div><small>SHOP CLOCK</small><strong id="clock">00:00</strong></div><div class="controls"><button id="pause">Pause</button><button id="speed" aria-label="Change simulation speed">1× speed</button><button id="restart">Restart</button></div></section>
<div class="layout"><section class="scene"><div class="scene-title"><span>☀ A quiet afternoon</span><span id="activity">The doors are open</span></div><canvas width="1000" height="720" aria-label="Animated sushi restaurant with autonomous guests, a chef, and a server"></canvas><p class="caption">Guests find a seat. Our team takes care of the rest.</p></section><aside><section class="card"><img class="hana-portrait" src="./art/hana.webp" alt="Chef Hana holding sushi"><h2>A sharper knife</h2><p>A little upgrade for chef Hana. New orders prepare 35% faster.</p><button id="upgrade">Upgrade · 75 coins</button></section><section class="card"><h2>Lucky cat</h2><p>Regulars leave a ${REGULAR_TIP}-coin tip for this little counter cat.</p><button id="cat">Place lucky cat · ${LUCKY_CAT_COST} coins</button></section><section class="card"><h2>Indigo noren</h2><p>A cloth curtain that parts as guests cross the welcome mat.</p><button id="noren">Hang noren · ${NOREN_COST} coins</button></section><section class="card"><h2>On the menu</h2>${recipes.map(r=>`<div class="menu"><i style="background:${r.color}"></i><span>${r.name}</span><b>${r.price}</b></div>`).join('')}</section><section class="card"><h2>Little moments</h2><ol id="events"></ol></section></aside></div>
<footer>Watch the flow, improve the shop. <span>Prototype artwork · Progress saves automatically</span></footer></main>`;
const canvas = document.querySelector('canvas')!;
const ctx = canvas.getContext('2d')!;
const hana = new Image();
hana.src = `./art/hana.webp`;
const wavingHana = new Image();
wavingHana.src = './art/hana-wave.webp';
const preparation = new Image();
preparation.src = './art/hana-prepares.webp';
const cleaning = new Image();
cleaning.src = './art/mochi-cleaning.webp';
let sim = new Simulation(), speed = 1;
// Restore persistent shop progress.
const savedShop = loadSave();
sim.norenOwned = savedShop.norenOwned === true;
sim.luckyCatOwned = savedShop.luckyCatOwned === true;
sim.coins = savedShop.coins; sim.upgraded = savedShop.chefsKnifeOwned; sim.served = savedShop.totalGuestsServed;
let lastSaved = { coins: sim.coins, upgraded: sim.upgraded, cat: sim.luckyCatOwned, noren: sim.norenOwned, served: sim.served };
const sound = new SoundEngine();
const unlockAudio = () => sound.resume();
addEventListener('pointerdown', unlockAudio, { once: true });
addEventListener('keydown', unlockAudio, { once: true });
// Emote bubbles: guest-state transitions are diffed each tick in trackEvents().
let emotes = new EmoteTracker();
const emotePoses = new Map<number, { x: number; y: number }>();
const prevStates = new Map<number, string>();
let prevArrivalIds = new Set<number>();
const biteFlagged = new Set<number>();
const longWaitFlagged = new Set<number>();
let prevEarned = sim.earned;
function spawnEmote(actorId: number, event: string) {
  const kind = emoteForEvent(event);
  if (kind) emotes.spawn(actorId, kind, sim.ticks);
}
const $ = (id: string) => document.getElementById(id)!;
$('pause').onclick = () => { sound.playClick(); sim.paused = !sim.paused; $('pause').textContent = sim.paused ? 'Resume' : 'Pause'; };
$('speed').onclick = () => { sound.playClick(); speed = speed === 1 ? 3 : 1; $('speed').textContent = `${speed}× speed`; };
$('restart').onclick = () => {
  clearSave();
  sim = new Simulation(); captions.clear();
  emotes = new EmoteTracker(); emotePoses.clear(); prevStates.clear();
  prevArrivalIds = new Set(); biteFlagged.clear(); longWaitFlagged.clear();
  prevEarned = sim.earned;
  lastSaved = { coins: sim.coins, upgraded: sim.upgraded, cat: sim.luckyCatOwned, noren: sim.norenOwned, served: sim.served };
  $('pause').textContent = 'Pause';
};
$('upgrade').onclick = () => { if (sim.buyUpgrade()) sound.playClick(); };
$('noren').onclick = () => {
  if (sim.buyNoren()) { sound.playClick(); trackEvents(); }
};
$('cat').onclick = () => { if (sim.buyLuckyCat()) sound.playClick(); };
function round(x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke(); }
}
function ellipse(x: number, y: number, rx: number, ry: number, color: string) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); }
function text(value: string, x: number, y: number, size = 16, color = '#695044') { ctx.font = `600 ${size}px system-ui`; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.fillText(value, x, y); }

const atlas = new Image();
atlas.src = './art/shop-cast.webp';
// Tight source rectangles in the transparent atlas, in pixels.
const sprites = {
  courier: [33, 2, 173, 252], mapmaker: [270, 2, 180, 252], potter: [537, 2, 126, 252],
  server: [43, 258, 153, 252], table: [242, 317, 236, 133], chair: [493, 258, 213, 252],
  salmon: [2, 554, 236, 172], tuna: [242, 553, 236, 173], california: [482, 556, 236, 168],
} as const;
const guests = ['courier', 'mapmaker', 'potter'] as const;
const dishes = ['salmon', 'tuna', 'california'] as const;
// Canvas units at the dining tables. The chef artwork is a waist-up portrait.
const adultHeight = 128;
const depthScale = (floorY: number) => 1 + (floorY - 430) / 1800;
const plateHeight = 21;
const tablePlateSlot = (table: Point): Point => ({ x: table.x - 10, y: table.y - 12 });

function handoffImage(pose: string) {
  const image = new Image();
  image.src = `./art/mochi-handoff-${pose}.webp`;
  return image;
}

// Pixel coordinates from mochi.json. The release pose has an empty tray.
const mochiHandoff = {
  width: 153, height: 252, foot: { x: 92, y: 244 }, detachTick: 4,
  frames: [
    { endTick: 2, image: handoffImage('lean'), trayCenter: { x: 52, y: 128 } },
    { endTick: 5, image: handoffImage('extend'), trayCenter: { x: 46, y: 141 } },
    { endTick: HANDOFF_TICKS, image: handoffImage('release'), trayCenter: null },
  ],
} as const;
function sprite(name: keyof typeof sprites, x: number, bottom: number, height: number) {
  if (!atlas.complete || !atlas.naturalWidth) return;
  const [sx, sy, sw, sh] = sprites[name];
  const width = height * sw / sh;
  ctx.drawImage(atlas, sx, sy, sw, sh, x - width / 2, bottom - height, width, height);
}
const walking = new Image();
walking.src = './art/walking.webp';
const walkRows = { courier: 0, mapmaker: 1, potter: 2, server: 3 } as const;
type Art = keyof typeof walkRows;
type Pose = ReturnType<typeof sampleTravel> & { nod?: number };
type Layer = { y: number; draw: () => void };
type Label = { x: number; y: number; value: string; opacity: number };
const captions = new Map<string, { value: string; since: number }>();
const strides = new WeakMap<object, { edge?: Travel; base: number }>();

function strideDistance(actor: object, edge: Travel | undefined, pose: Pose) {
  const last = strides.get(actor);
  let base = last?.base ?? 0;
  if (last?.edge && last.edge !== edge) {
    const a = world(last.edge.from), b = world(last.edge.to);
    base += Math.hypot(b.x - a.x, b.y - a.y);
  }
  strides.set(actor, { edge, base });
  return base + pose.along;
}

function shadow(x: number, y: number, width: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width, width * 0.27);
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  shade.addColorStop(0, '#553c3260'); shade.addColorStop(1, '#553c3200');
  ctx.fillStyle = shade; ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

// Deform the existing artwork from the waist down. All offsets are in canvas
// units so the planted foot counters the body's actual screen displacement.
function gait(art: Art, pose: Pose, distance: number, height: number, bottom: number) {
  const scale = height / 160, step = height * 0.135;
  const motion = pose.moving ? 1 : 0;
  const breath = Math.sin(sim.visualTick * 0.22) * 0.7;
  const bob = motion ? -1.6 * Math.sin(Math.PI * distance / step) ** 2 : breath;
  const column = pose.dy < 0 ? 4 : pose.dx ? 2 : 0;
  const sx = column * 116, sy = walkRows[art] * 160;
  ctx.save();
  ctx.translate(pose.x, bottom);
  if (pose.dx < 0) ctx.scale(-1, 1);
  ctx.scale(scale, scale);
  const torso = bob / scale;
  const dip = 12 * (pose.nod ?? 0);
  if (!pose.moving) {
    // Anchor the soles as the chest rises and falls.
    ctx.drawImage(walking, sx, sy, 116, 160, -58, -160 + torso + dip, 116, 160 - torso - dip);
    ctx.restore();
    return;
  }
  ctx.drawImage(walking, sx, sy, 116, 58, -58, -160 + torso + dip, 116, 58 - dip);
  for (let side = 0; side < 2; side++) {
    const limb = foot(distance, step, side === 1);
    function offset(row: number) {
      const leg = smooth((row - 101) / 55);
      const arm = Math.sin(Math.PI * clamp((row - 58) / 47));
      const swing = motion * limb.reach / scale;
      return {
        x: Math.abs(pose.dx) * swing * leg - swing * arm * 0.22,
        y: torso * (1 - leg) + motion * (pose.dy * limb.reach - limb.lift) / scale * leg,
      };
    }
    // Each horizontal strip meets its neighbour at the same displaced boundary.
    for (let row = 58; row < 160; row += 3) {
      const end = Math.min(row + 3, 160), a = offset(row), b = offset(end);
      const x = side * 58;
      // Keep the garment joined along the centre seam above the knees.
      const seam = a.x * smooth((row - 120) / 18);
      const left = side === 0 ? a.x : seam;
      const right = side === 0 ? seam : a.x;
      ctx.drawImage(walking, sx + x, sy + row, 58, end - row,
        x - 58 + left, row - 160 + a.y, 58 + right - left, end - row + b.y - a.y + 0.4);
    }
  }
  ctx.restore();
}

const biteArt = new Image();
biteArt.src = './art/bites.webp';

type SeatedLook = { turn: number; tilt: number; direction: number };

function drawActor(art: Art, pose: Pose, distance: number, sitting: number, mealTick?: number, handoffImage?: HTMLImageElement, look?: SeatedLook, tea?: TeaMoment) {
  const height = adultHeight * depthScale(pose.y), bottom = pose.y + 8 + 16 * sitting;
  shadow(pose.x, pose.y + 7, height * 0.22);
  if (handoffImage) {
    const scale = height / mochiHandoff.height;
    ctx.drawImage(handoffImage, pose.x - mochiHandoff.foot.x * scale, bottom - mochiHandoff.foot.y * scale,
      mochiHandoff.width * scale, height);
    return;
  }
  if (mealTick !== undefined && art !== 'server' && biteArt.complete && biteArt.naturalWidth) {
    // Reach, lift, then linger on the happy expression. The simulation clock
    // freezes the gesture on pause and scales it along with service at 3×.
    const phase = mealTick % 20;
    const frame = phase < 6 ? 0 : phase < 12 ? 1 : 2;
    const size = height * 0.56;
    const nod = frame === 2 ? 1.8 * Math.sin((phase - 12) * Math.PI / 4) : 0;
    ctx.drawImage(biteArt, frame * 128, walkRows[art] * 128, 128, 128,
      pose.x - size / 2, bottom - height + nod, size, size);
    return;
  }
  if (tea && atlas.complete && atlas.naturalWidth) {
    // Rotate around the painted bowl rim (37, 100) inside the 126 × 252 potter sprite.
    const scale = height / sprites.potter[3];
    const rimX = pose.x + (37 - sprites.potter[2] / 2) * scale;
    const rimY = bottom - height + 100 * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(pose.x - height, bottom - height - 3, height * 2, height * 0.72 + 3);
    ctx.clip();
    ctx.translate(rimX, rimY);
    ctx.rotate(-0.13 * tea.breath);
    ctx.scale(1, 1 - 0.07 * tea.breath);
    sprite('potter', pose.x - rimX, bottom - rimY, height);
    ctx.restore();
    ctx.save();
    ctx.translate(rimX, rimY);
    ctx.scale(height / adultHeight, height / adultHeight);
    drawSteam(ctx, tea);
    ctx.restore();
    return;
  }
  const ready = walking.complete && walking.naturalWidth > 0;
  ctx.save();
  if (sitting > 0) {
    ctx.beginPath();
    ctx.rect(pose.x - height, bottom - height - 3, height * 2, height * (1 - 0.28 * sitting) + 3);
    ctx.clip();
  }
  if (ready && sitting < 1) {
    ctx.globalAlpha = 1 - sitting;
    gait(art, pose, distance, height, bottom);
  }
  if (!ready || sitting > 0) {
    const turn = ready && look ? look.turn : 0;
    ctx.globalAlpha = (ready ? sitting : 1) * (1 - turn);
    sprite(art, pose.x, bottom, height + 0.7 * Math.sin(sim.visualTick * 0.22));
    if (turn && look) {
      ctx.globalAlpha = turn;
      ctx.translate(pose.x, bottom - height * 0.30);
      ctx.rotate(look.tilt);
      ctx.scale(look.direction, 1);
      ctx.drawImage(walking, 232, walkRows[art] * 160, 116, 160,
        -height * 116 / 320, -height * 0.70, height * 116 / 160, height);
    }
  }
  ctx.restore();
}

// Keep the feet planted and hinge the upper body at the sash. A profile
// makes the dip legible at table scale; use the back view for the center seat.
function drawFarewell(pose: Pose, elapsed: number) {
  const height = adultHeight * depthScale(pose.y);
  const sinceStand = elapsed - STAND_TICKS;
  const tucking = sinceStand < CHAIR_TUCK_TICKS;
  const direction = tucking ? 1 : Math.sign(world(pickup).x - pose.x);
  const phase = clamp((sinceStand - CHAIR_TUCK_TICKS) / GOODBYE_BOW_TICKS);
  const push = smooth(sinceStand / 3) * smooth((CHAIR_TUCK_TICKS - sinceStand) / 3);
  const dip = tucking ? push * 0.62 : smooth(phase / 0.38) * smooth((1 - phase) / 0.4);
  const sx = (direction === 0 ? 4 : 2) * 116;
  const sy = walkRows.potter * 160;
  const hip = 105;
  shadow(pose.x, pose.y + 7, height * 0.22);
  ctx.save();
  ctx.translate(pose.x, pose.y + 8);
  ctx.scale((direction < 0 ? -1 : 1) * height / 160, height / 160);
  ctx.drawImage(walking, sx, sy + hip, 116, 160 - hip, -58, hip - 160, 116, 160 - hip);
  ctx.translate(0, hip - 160);
  ctx.transform(1, 0, direction === 0 ? 0 : -0.36 * dip, 1 - 0.24 * dip, 0, 0);
  ctx.drawImage(walking, sx, sy, 116, hip, -58, -hip, 116, hip);
  ctx.restore();
}

// Pivot about Mochi's soles so the cloth follows a low arc over the table.
function polishTable(pose: Pose, progress: number) {
  const height = adultHeight * depthScale(pose.y);
  const width = height * cleaning.naturalWidth / cleaning.naturalHeight;
  shadow(pose.x, pose.y + 7, height * 0.22);
  ctx.save();
  ctx.translate(pose.x, pose.y + 8);
  const stroke = Math.sin(Math.PI * clamp(progress / 0.8) * 2) ** 2;
  ctx.rotate(-0.23 - 0.24 * stroke);
  ctx.drawImage(cleaning, -width * 0.55, -height, width, height);
  ctx.restore();
}

function drawTableTag(pose: Pose, table: number, age: number, side: number) {
  // Give Mochi a beat to speak, then lift the loop from the guest's sleeve.
  const lift = smooth((age - 3) / 4) * smooth((TABLE_CALL_TICKS - age) / 4);
  if (lift <= 0) return;
  const scale = depthScale(pose.y);
  ctx.save();
  ctx.translate(pose.x, pose.y + 8);
  ctx.scale(scale, scale);
  ctx.translate(side * (22 + lift * 7), -adultHeight * 0.43 - lift * 13);
  ctx.rotate(side * (0.22 - lift * 0.28 + 0.12 * Math.sin((age - 3) * 0.7)));
  ctx.globalAlpha = lift;
  ctx.beginPath();
  ctx.ellipse(0, 1, 3, 6, 0, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#984933';
  ctx.stroke();
  round(-11, 4, 22, 25, 5, '#f5d39b', '#744d36');
  text(String(table), 0, 23, 17, '#613a2e');
  ctx.restore();
}

function shine(x: number, y: number, size: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.quadraticCurveTo(x + 1, y - 1, x + size * 0.72, y);
  ctx.quadraticCurveTo(x + 1, y + 1, x, y + size);
  ctx.quadraticCurveTo(x - 1, y + 1, x - size * 0.72, y);
  ctx.quadraticCurveTo(x - 1, y - 1, x, y - size);
  ctx.fillStyle = '#fff5cc'; ctx.fill();
}

function caption(labels: Label[], id: string, value: string, pose: Pose) {
  let entry = captions.get(id);
  if (!entry || entry.value !== value) {
    entry = { value, since: sim.visualTick }; captions.set(id, entry);
  }
  const opacity = clamp((30 - (sim.visualTick - entry.since)) / 9);
  if (opacity) labels.push({ x: pose.x, y: pose.y - adultHeight * depthScale(pose.y) - 9, value, opacity });
}

function drawLabels(labels: Label[]) {
  const placed: { x: number; y: number; width: number }[] = [];
  for (const label of labels.sort((a, b) => b.y - a.y)) {
    ctx.font = '600 10px system-ui';
    const width = Math.ceil(ctx.measureText(label.value).width) + 14;
    const x = Math.max(width / 2, Math.min(1000 - width / 2, label.x));
    let y = label.y;
    while (placed.some(p => Math.abs(x - p.x) < (width + p.width) / 2 + 3 && Math.abs(y - p.y) < 18)) y -= 18;
    placed.push({ x, y, width });
    ctx.save(); ctx.globalAlpha = label.opacity;
    round(x - width / 2, y - 9, width, 16, 8, '#fffdf4ed');
    text(label.value, x, y + 3, 10); ctx.restore();
  }
}
function drawMapleLeaf(leaf: NonNullable<ReturnType<typeof windowMoment>>) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(104, 79, 137, 117, 5);
  ctx.clip();
  ctx.translate(leaf.x, leaf.y);
  ctx.rotate(leaf.angle);
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.quadraticCurveTo(-7, 6, -12, 1);
  ctx.lineTo(-7, 1); ctx.lineTo(-10, -7); ctx.lineTo(-3, -4);
  ctx.quadraticCurveTo(-3, -9, 0, -15);
  ctx.quadraticCurveTo(3, -9, 3, -4);
  ctx.lineTo(10, -8); ctx.lineTo(7, 0); ctx.lineTo(12, -1);
  ctx.quadraticCurveTo(8, 5, 0, 8);
  ctx.fillStyle = '#cc603b'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-1, 13); ctx.quadraticCurveTo(1, 6, 0, -9);
  ctx.strokeStyle = '#854730'; ctx.lineWidth = 1.3; ctx.stroke();
  ctx.restore();
}
function render() {
  ctx.clearRect(0, 0, 1000, 720);
  round(35, 25, 930, 645, 50, '#efe0c6');
  round(50, 38, 900, 225, 34, '#f9eed8');
  for (let y = 300; y < 660; y += 48) { ctx.beginPath(); ctx.moveTo(52, y); ctx.lineTo(948, y); ctx.strokeStyle = '#d8bd962f'; ctx.lineWidth = 3; ctx.stroke(); }
  // Paper windows, wooden trim, and softly glowing lanterns.
  const windowGuest = sim.customers.find(c => c.seat === 0);
  const leaf = windowMoment(windowGuest, sim.visualTick - sim.ticks);
  for (const x of [95, 745]) {
    round(x, 70, 155, 135, 10, '#cda47f');
    round(x + 9, 79, 137, 117, 5, '#f6f0d6');
    if (x === 95 && leaf) drawMapleLeaf(leaf);
    for (let i = 1; i < 4; i++) round(x + 9 + i * 32, 79, 4, 117, 1, '#d4b48d');
    round(x + 9, 135, 137, 4, 1, '#d4b48d');
  }
  round(340, 58, 320, 78, 14, '#46645c'); text('Little Sushi Shop', 500, 106, 28, '#fff3d8');
  for (const x of [290, 710]) { round(x - 1, 38, 2, 88, 1, '#ae8d66'); ellipse(x, 146, 24, 32, '#f1bd81'); text('寿', x, 153, 22, '#945e44'); }
  const chefHeight = adultHeight * depthScale(260) * 0.58;
  const chef = sim.chef;
  const waving = !chef && sim.visualTick < sim.waveUntil;
  const welcoming = waving && sim.waveKind === 'welcome';
  shadow(500, 256, 22);
  if (chef && preparation.complete && preparation.naturalWidth) {
    const progress = clamp((chef.duration - chef.remaining - 1 + sim.visualTick - sim.ticks) / chef.duration);
    const stage = progress < 0.32 ? 0 : progress < 0.74 ? 1 : 2;
    const press = stage === 1 ? 1.8 * Math.sin((progress - 0.32) / 0.42 * Math.PI) : 0;
    const width = chefHeight * 192 / 256;
    ctx.drawImage(preparation, stage * 192, 0, 192, 256,
      500 - width / 2, 258 - chefHeight + press, width, chefHeight);
    if (stage === 2) sprite(dishes[chef.recipe], 501, 258 - chefHeight * 0.24, chefHeight * 0.17);
  } else if (waving && wavingHana.complete && wavingHana.naturalWidth) {
    const progress = clamp(1 - (sim.waveUntil - sim.visualTick) / WAVE_TICKS);
    const sway = Math.sin(progress * Math.PI * 4) * Math.sin(progress * Math.PI);
    const width = chefHeight * wavingHana.naturalWidth / wavingHana.naturalHeight;
    ctx.save();
    ctx.translate(500, 258);
    ctx.rotate(sway * 0.055);
    ctx.drawImage(wavingHana, -width / 2, -chefHeight, width, chefHeight);
    ctx.restore();
  } else if (hana.complete && hana.naturalWidth) {
    const width = chefHeight * hana.naturalWidth / hana.naturalHeight;
    const breath = Math.sin(sim.visualTick * 0.22) * 0.7;
    ctx.drawImage(hana, 500 - width / 2, 258 - chefHeight + breath, width, chefHeight);
  }
  if (waving) {
    const greeting = welcoming ? 'Irasshaimase!' : 'My pleasure!';
    round(448, 258 - chefHeight - 20, 104, 18, 9, '#fffaf0');
    text(greeting, 500, 258 - chefHeight - 7, 12);
  }
  const tickets = sim.seats.map(seat => pickupTicket(
    sim.orders.find(order => order.customer === seat.owner), sim.visualTick));
  drawPickupRail(ctx, tickets);
  round(205, 265, 590, 55, 17, '#bb815c', '#9c6a4d'); round(192, 250, 616, 34, 16, '#dfb187', '#a87754');
  if (sim.luckyCatOwned) {
    const age = sim.lastTipTick === null ? Infinity : sim.visualTick - sim.lastTipTick;
    drawLuckyCat(ctx, 307, 264, age);
  }
  const ready = sim.orders.filter(order => order.status === 'ready');
  ready.forEach((order, i) => sprite(dishes[order.recipe], 500 + i * 40, 270, plateHeight * depthScale(260)));
  text('PICKUP', 635, 273, 12, '#805744');
  round(422, 595, 156, 44, 12, '#a8b8a0'); text('WELCOME', 500, 623, 16, '#ffffff');
  const layers: Layer[] = [], labels: Label[] = [];
  if (sim.norenOwned) {
    const fraction = clamp(sim.visualTick - sim.ticks);
    const opening = sim.previousCurtainOpening + (sim.curtainOpening - sim.previousCurtainOpening) * fraction;
    layers.push({ y: 609, draw: () => drawNoren(ctx, opening) });
  }
  const server = sim.server, task = server.task;
  const polishing = task?.kind === 'clean' && server.phase === 'target';
  const wipe = clamp((server.timer + sim.visualTick - sim.ticks) / CLEANING_TICKS);
  const recipient = task?.kind === 'deliver' && server.phase !== 'pickup'
    ? sim.customers.find(c => c.id === task.target) : undefined;
  const handoffElapsed = server.phase === 'handoff'
    ? HANDOFF_TICKS - server.handoff + Math.max(0, sim.visualTick - sim.ticks) : 0;
  const handoffProgress = clamp(handoffElapsed / HANDOFF_TICKS);
  const handoffTick = Math.floor(handoffElapsed);
  // Use the existing pose and dish path together if any part of the set is missing.
  const handoffFrame = server.phase === 'handoff' && mochiHandoff.frames.every(f => f.image.complete && f.image.naturalWidth > 0)
    ? mochiHandoff.frames.find(f => handoffTick < f.endTick) : undefined;
  for (const [index, seat] of sim.seats.entries()) {
    const p = world(seat.position);
    const slide = seat.chairSlide;
    const progress = slide ? smooth((sim.visualTick - slide.start) / (slide.tucked ? CHAIR_TUCK_TICKS : STAND_TICKS)) : 0;
    const tucked = slide && !slide.tucked ? 1 - progress : progress;
    const chairY = p.y + 9 + 14 * tucked;
    layers.push({ y: chairY, draw: () => {
      ctx.save();
      ctx.translate(p.x + 8 * tucked, chairY);
      ctx.rotate(-0.09 * Math.sin(Math.PI * progress));
      sprite('chair', 0, 0, 70);
      ctx.restore();
    } });
    layers.push({ y: p.y + 28, draw: () => {
      sprite('table', p.x, p.y + 28, 69);
      const customer = sim.customers.find(c => c.id === seat.owner);
      const slot = tablePlateSlot(p);
      if (customer?.state === 'eating') sprite(dishes[customer.recipe], slot.x, slot.y, plateHeight);
      else if (seat.dirty) {
        const cleaningHere = polishing && task.target === index;
        if (!cleaningHere) ellipse(slot.x, slot.y, 15, 5, '#eee5d7');
        else if (wipe > 0.56) {
          const flash = Math.sin(Math.PI * (wipe - 0.56) / 0.44);
          shine(p.x + 4, p.y - 22, 10 * flash);
          shine(p.x - 6, p.y - 14, 4 * flash);
        }
      }
      text(polishing && task.target === index ? 'Polishing' : seat.dirty ? 'Cleaning soon' : `Table ${index + 1}`, p.x, p.y + 43, 12, '#96795e');
    } });
  }
  const live = new Set<string>();
  function actor(id: string, entity: { position: Point }, art: Art, value: string, sitting = 0, mealTick?: number, emoteId?: number, bowElapsed?: number, look?: SeatedLook, tea?: TeaMoment, nod = 0) {
    const edge = sim.travel.get(entity);
    const pose: Pose = { ...sampleTravel(entity.position, edge, sim.visualTick), nod };
    if (emoteId !== undefined) emotePoses.set(emoteId, { x: pose.x, y: pose.y });
    if (entity === server && server.phase === 'handoff') {
      // All three service points are one tile east of the seated guest.
      pose.dx = -1; pose.dy = 0;
    }
    const distance = strideDistance(entity, edge, pose);
    live.add(id); caption(labels, id, value, pose);
    if (bowElapsed !== undefined && walking.complete && walking.naturalWidth > 0) {
      layers.push({ y: pose.y + 8, draw: () => drawFarewell(pose, bowElapsed) });
    } else if (entity === server && polishing && cleaning.complete && cleaning.naturalWidth > 0) {
      // The cloth passes over the near edge of the tabletop.
      layers.push({ y: pose.y + 29, draw: () => polishTable(pose, wipe) });
    } else {
      layers.push({ y: pose.y + 8 + 16 * sitting, draw: () =>
        drawActor(art, pose, distance, sitting, mealTick, entity === server ? handoffFrame?.image : undefined,
          look, tea) });
    }
    return pose;
  }
  for (const [index, guest] of sim.arrivals.entries()) {
    const position = { x: 10.6 + index * 1.55, y: 10.6 };
    actor(`line-${guest.id}`, { position }, guests[(guest.id - 1) % guests.length], `Waiting · ${index + 1}`, 0, undefined, guest.id);
  }
  for (const c of sim.customers) {
    const elapsed = c.timer + sim.visualTick - sim.ticks;
    const inChair = same(c.position, sim.seats[c.seat].position);
    let sitting = 0;
    if (c.state === 'waiting') sitting = smooth(elapsed / 4);
    if (c.state === 'eating') sitting = 1;
    if (c.state === 'leaving' && inChair) sitting = 1 - smooth(elapsed / STAND_TICKS);
    const sayingThanks = c.personality === 'Foodie' && c.state === 'eating' &&
      c.timer >= FIRST_BITE_TICK && c.timer < FIRST_BITE_TICK + 20;
    const peek = platePeek(c, sim.customers, sim.visualTick - sim.ticks);
    const watchingLeaf = c === windowGuest && leaf && leaf.turn > 0.25;
    const bowElapsed = c.farewellBow && inChair && elapsed >= STAND_TICKS ? elapsed : undefined;
    const tucking = bowElapsed !== undefined && bowElapsed < STAND_TICKS + CHAIR_TUCK_TICKS;
    const admiring = peek && peek.turn > 0.25 && !watchingLeaf;
    const look = c === windowGuest && leaf ? { ...leaf, direction: -1 } : peek;
    const tea = teaMoment(c, sim.visualTick - sim.ticks, c === recipient ? handoffProgress : 0);
    const answering = welcoming && c.state === 'walking' && sim.waveUntil - sim.visualTick <= WAVE_TICKS / 2;
    const nod = c.state === 'walking' || c.state === 'leaving' ? doorwayNod(c.doorGreeting?.tick, sim.visualTick) : 0;
    const greeting = nod > 0 ? (c.doorGreeting?.reply ? 'Hi there!' : 'Hello!') : undefined;
    const status = greeting ?? (tea && tea.breath > 0.35 ? 'Fuuu…' : answering ? 'Hello, Hana!' : admiring ? recipes[peek.recipe].name + '… yum!' : tucking ? 'Tucking in the chair' : bowElapsed !== undefined ? 'See you tomorrow!' : watchingLeaf ? 'A maple leaf!' : sayingThanks ? 'Thank you, Hana!' : c.state === 'waiting' ? recipes[c.recipe].name : c.state === 'eating' ? 'So delicious!' : c.personality);
    const reaching = c === recipient && handoffProgress > 0.5;
    const mealTick = reaching ? 0 : c.state === 'eating' ? elapsed : undefined;
    const guestPose = actor(String(c.id), c, guests[(c.id - 1) % guests.length], status, sitting, mealTick, c.id, bowElapsed, look, tea, nod);
    const call = sim.tableCall;
    if (call?.guest === c.id && c.state === 'walking') {
      const side = sim.seats[c.seat].position.x < entrance.x ? -1 : 1;
      layers.push({ y: guestPose.y + 8, draw: () =>
        drawTableTag(guestPose, call.seat + 1, sim.visualTick - call.tick, side) });
    }
  }
  const serverStatus = sim.tableCall ? `Table ${sim.tableCall.seat + 1}, this way!`
    : task?.kind === 'clean' ? 'Mochi · tidying' : task ? 'Mochi · serving' : 'Mochi · ready';
  const pose = actor('server', server, 'server', serverStatus);
  if (recipient) {
    const scale = depthScale(pose.y);
    // The front-facing carry uses Mochi's raised right hand (screen left),
    // keeping the dish in place when Mochi turns toward the table.
    let handX = pose.x + (pose.dx > 0 ? 27 : -27) * scale;
    let handY = pose.y + 8 - adultHeight * scale * 0.52;
    if (handoffFrame) {
      const tray = handoffFrame.trayCenter ?? mochiHandoff.frames[1].trayCenter;
      const pixelScale = adultHeight * scale / mochiHandoff.height;
      handX = pose.x + (tray.x - mochiHandoff.foot.x) * pixelScale;
      // sprite() positions a dish by its bottom edge. Center the dish on the tray.
      handY = pose.y + 8 + (tray.y - mochiHandoff.foot.y) * pixelScale + plateHeight * scale / 2;
    }
    const table = world(sim.seats[recipient.seat].position), slot = tablePlateSlot(table);
    const onTray = handoffFrame && handoffTick < mochiHandoff.detachTick;
    const t = onTray ? 0 : smooth(handoffProgress);
    // Draw the carried dish above the tabletop as it lands. On the completion
    // tick the eating guest's table takes over at exactly the same slot and size.
    layers.push({ y: server.phase === 'handoff' ? table.y + 28 : pose.y + 8, draw: () =>
      sprite(dishes[recipient.recipe], handX + (slot.x - handX) * t, handY + (slot.y - handY) * t,
        plateHeight * (scale + (1 - scale) * t)) });
  }
  for (const layer of layers.sort((a, b) => a.y - b.y)) layer.draw();
  drawLabels(labels);
  // Emote bubbles float above the guest's head at their last drawn position.
  for (const emote of emotes.activeAt(sim.ticks)) {
    const pose = emotePoses.get(emote.actorId);
    if (!pose) continue;
    const y = pose.y - adultHeight * depthScale(pose.y) - 36;
    ctx.save();
    round(pose.x - 15, y - 13, 30, 26, 13, '#fffdf4ed');
    text(emote.kind, pose.x, y + 5, 15);
    ctx.restore();
  }
  for (const id of captions.keys()) if (!live.has(id)) captions.delete(id);
  $('coins').textContent = `${sim.coins} coins`; $('served').textContent = `${sim.served} served`;
  const seconds = Math.floor(sim.ticks / 10); $('clock').textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  $('activity').textContent = sim.paused ? 'Taking a little break' : `${sim.customers.length} inside · ${sim.arrivals.length} in line`;
  const upgrade = $('upgrade') as HTMLButtonElement; upgrade.disabled = sim.upgraded || sim.coins < 75; upgrade.textContent = sim.upgraded ? 'Upgraded · happy chopping!' : 'Upgrade · 75 coins';
  const curtainButton = $('noren') as HTMLButtonElement;
  curtainButton.disabled = sim.norenOwned || sim.coins < NOREN_COST;
  curtainButton.textContent = sim.norenOwned ? 'Hung at the entrance' : `Hang noren · ${NOREN_COST} coins`;
  const catButton = $('cat') as HTMLButtonElement;
  catButton.disabled = sim.luckyCatOwned || sim.coins < LUCKY_CAT_COST;
  catButton.textContent = sim.luckyCatOwned ? 'On the counter' : `Place lucky cat · ${LUCKY_CAT_COST} coins`;
  $('events').innerHTML = sim.events.map(event => `<li>${event}</li>`).join('');
}
// Diff guest states after each advance: fire emote bubbles and sounds on
// transitions, and persist the wallet whenever it changes.
function trackEvents() {
  for (const c of sim.customers) {
    const prev = prevStates.get(c.id);
    if (prev === 'walking' && c.state === 'waiting') spawnEmote(c.id, 'seated');
    if (prev === 'waiting' && c.state === 'eating') { spawnEmote(c.id, 'served'); sound.playServed(); }
    if (c.state === 'eating' && c.timer >= FIRST_BITE_TICK && !biteFlagged.has(c.id)) { biteFlagged.add(c.id); spawnEmote(c.id, 'first-bite'); }
    if (c.state === 'waiting' && c.timer > 300 && !longWaitFlagged.has(c.id)) { longWaitFlagged.add(c.id); spawnEmote(c.id, 'waiting-long'); }
    if (prev === 'eating' && c.state === 'leaving') spawnEmote(c.id, 'leaving-happy');
    prevStates.set(c.id, c.state);
  }
  const customerIds = new Set(sim.customers.map(c => c.id));
  for (const id of [...prevStates.keys()]) {
    if (!customerIds.has(id)) { prevStates.delete(id); biteFlagged.delete(id); longWaitFlagged.delete(id); }
  }
  const arrivalIds = new Set(sim.arrivals.map(g => g.id));
  for (const id of prevArrivalIds) {
    if (!arrivalIds.has(id) && !customerIds.has(id)) spawnEmote(id, 'turned-away');
  }
  prevArrivalIds = arrivalIds;
  if (sim.earned > prevEarned) sound.playCoin();
  prevEarned = sim.earned;
  emotes.prune(sim.ticks);
  if (sim.coins !== lastSaved.coins || sim.upgraded !== lastSaved.upgraded || sim.luckyCatOwned !== lastSaved.cat || sim.norenOwned !== lastSaved.noren || sim.served !== lastSaved.served) {
    persistSave({ coins: sim.coins, chefsKnifeOwned: sim.upgraded, luckyCatOwned: sim.luckyCatOwned, norenOwned: sim.norenOwned, totalGuestsServed: sim.served });
    lastSaved = { coins: sim.coins, upgraded: sim.upgraded, cat: sim.luckyCatOwned, noren: sim.norenOwned, served: sim.served };
  }
}
let previous = performance.now();
function frame(now: number) { sim.advance(Math.min((now - previous) / 1000 * speed, 0.5)); trackEvents(); previous = now; render(); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
