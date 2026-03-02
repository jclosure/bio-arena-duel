const canvas = document.getElementById('arena');
const ctx = canvas.getContext('2d');
const logEl = document.getElementById('eventLog');
const scoreboardEl = document.getElementById('scoreboard');
const pantheonEl = document.getElementById('pantheon');

const seedEl = document.getElementById('seed');
const chaosEl = document.getElementById('chaos');
const speedEl = document.getElementById('speed');
const newGameBtn = document.getElementById('newGame');
const pauseBtn = document.getElementById('pauseBtn');

const W = canvas.width, H = canvas.height;
const MID_Y = H / 2;
const BASE_A = { x: 80, y: MID_Y };
const BASE_B = { x: W - 80, y: MID_Y };

const HEROES = {
  Vanguard: { hp: 280, mana: 80, atk: 20, range: 22, speed: 1.0, color: '#66d7ff', role: 'Frontline', qCd: 4, wCd: 9 },
  Arcanist: { hp: 170, mana: 200, atk: 14, range: 90, speed: 1.1, color: '#b08dff', role: 'Burst Mage', qCd: 3, wCd: 10 },
  Shade: { hp: 160, mana: 120, atk: 24, range: 26, speed: 1.6, color: '#8cf0c2', role: 'Assassin', qCd: 5, wCd: 12 },
  Warden: { hp: 250, mana: 140, atk: 16, range: 55, speed: 1.0, color: '#ffb26f', role: 'Controller', qCd: 6, wCd: 13 },
  Oracle: { hp: 180, mana: 220, atk: 12, range: 70, speed: 1.05, color: '#ffd47e', role: 'Support', qCd: 5, wCd: 11 }
};

const TEAM_COMP = ['Vanguard', 'Arcanist', 'Shade', 'Warden', 'Oracle'];

let rng = mkRng(1337);
let state;
let paused = false;
let last = performance.now();

function mkRng(seed) {
  let x = (seed >>> 0) || 1;
  return () => (x ^= x << 13, x ^= x >>> 17, x ^= x << 5, (x >>> 0) / 4294967296);
}

function id() { return Math.random().toString(36).slice(2, 9); }
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

function log(msg, cls = '') {
  const d = document.createElement('div');
  if (cls) d.className = cls;
  d.textContent = `${new Date().toLocaleTimeString()} — ${msg}`;
  logEl.prepend(d);
  while (logEl.children.length > 220) logEl.removeChild(logEl.lastChild);
}

function spawnHero(team, archetype, laneOffset = 0) {
  const p = HEROES[archetype];
  const base = team === 0 ? BASE_A : BASE_B;
  const x = base.x + (team === 0 ? 1 : -1) * (20 + rng() * 40);
  const y = base.y + laneOffset;
  return {
    id: id(), team, archetype,
    name: `${archetype}-${team === 0 ? 'A' : 'B'}${Math.floor(rng() * 90)}`,
    x, y,
    vx: 0, vy: 0,
    hp: p.hp, hpMax: p.hp,
    mana: p.mana, manaMax: p.mana,
    qCd: 0, wCd: 0, atkCd: 0,
    alive: true, respawn: 0,
    level: 1,
    aggro: 0,
    targetId: null,
    buffs: { shield: 0, haste: 0 }
  };
}

function newMatch() {
  rng = mkRng(Number(seedEl.value) || 1337);
  state = {
    t: 0,
    chaos: Number(chaosEl.value),
    speed: Number(speedEl.value),
    teams: [
      { name: 'Azure', baseHp: 1800, kills: 0, color: '#6fd4ff' },
      { name: 'Crimson', baseHp: 1800, kills: 0, color: '#ff8ca5' }
    ],
    heroes: [],
    projectiles: [],
    zones: [],
    particles: [],
    winner: null
  };

  const lanes = [-140, -60, 0, 60, 140];
  for (let i = 0; i < 5; i++) {
    state.heroes.push(spawnHero(0, TEAM_COMP[i], lanes[i]));
    state.heroes.push(spawnHero(1, TEAM_COMP[i], lanes[i]));
  }

  logEl.innerHTML = '';
  log('Aether Rift ignites. Two AI teams enter the arena.');
  renderPantheon();
}

function nearestEnemy(hero) {
  let best = null, bd = 1e9;
  for (const h of state.heroes) {
    if (!h.alive || h.team === hero.team) continue;
    const d = dist(hero, h);
    if (d < bd) { bd = d; best = h; }
  }
  return [best, bd];
}

function nearestAlly(hero) {
  let best = null, bd = 1e9;
  for (const h of state.heroes) {
    if (!h.alive || h.team !== hero.team || h.id === hero.id) continue;
    const d = dist(hero, h);
    if (d < bd) { bd = d; best = h; }
  }
  return [best, bd];
}

function fireProjectile(from, to, dmg, color, speed = 7) {
  const a = Math.atan2(to.y - from.y, to.x - from.x);
  state.projectiles.push({ x: from.x, y: from.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, dmg, team: from.team, ttl: 2.2, color, radius: 4 });
}

function castQ(hero, target) {
  const kit = HEROES[hero.archetype];
  if (hero.qCd > 0 || hero.mana < 24 || !target) return false;
  hero.qCd = kit.qCd;
  hero.mana -= 24;

  if (hero.archetype === 'Arcanist') {
    fireProjectile(hero, target, 34 + hero.level * 3, '#d1b3ff', 9);
    log(`${hero.name} conjures Arc Bolt.`, 'logCast');
  } else if (hero.archetype === 'Shade') {
    hero.x += clamp(target.x - hero.x, -46, 46);
    hero.y += clamp(target.y - hero.y, -46, 46);
    target.hp -= 42 + hero.level * 2;
    hero.buffs.haste = 1.4;
    log(`${hero.name} blinks and executes Shadow Cut.`, 'logCast');
  } else if (hero.archetype === 'Vanguard') {
    state.zones.push({ x: hero.x, y: hero.y, r: 34, ttl: 1.6, team: hero.team, type: 'slam' });
    log(`${hero.name} slams the ground.`, 'logCast');
  } else if (hero.archetype === 'Warden') {
    state.zones.push({ x: target.x, y: target.y, r: 46, ttl: 2.4, team: hero.team, type: 'snare' });
    log(`${hero.name} deploys a binding sigil.`, 'logCast');
  } else if (hero.archetype === 'Oracle') {
    const [ally] = nearestAlly(hero);
    if (ally) {
      ally.hp = Math.min(ally.hpMax, ally.hp + 36 + hero.level * 2);
      ally.buffs.shield = Math.max(ally.buffs.shield, 34);
      log(`${hero.name} channels restorative light on ${ally.name}.`, 'logCast');
    }
  }
  return true;
}

function castW(hero) {
  const kit = HEROES[hero.archetype];
  if (hero.wCd > 0 || hero.mana < 38) return false;
  hero.wCd = kit.wCd;
  hero.mana -= 38;

  if (hero.archetype === 'Arcanist') {
    state.zones.push({ x: hero.x, y: hero.y, r: 86, ttl: 2.2, team: hero.team, type: 'nova' });
    log(`${hero.name} releases Star Nova.`, 'logCast');
  } else if (hero.archetype === 'Shade') {
    hero.buffs.haste = 2.4;
    log(`${hero.name} enters Phantom Surge.`, 'logCast');
  } else if (hero.archetype === 'Vanguard') {
    hero.buffs.shield = 70;
    log(`${hero.name} fortifies with Iron Bulwark.`, 'logCast');
  } else if (hero.archetype === 'Warden') {
    state.zones.push({ x: hero.x, y: hero.y, r: 110, ttl: 2.8, team: hero.team, type: 'storm' });
    log(`${hero.name} calls a control storm.`, 'logCast');
  } else if (hero.archetype === 'Oracle') {
    for (const a of state.heroes) {
      if (!a.alive || a.team !== hero.team) continue;
      if (dist(a, hero) < 140) a.hp = Math.min(a.hpMax, a.hp + 24);
    }
    log(`${hero.name} invokes Sanctuary Pulse.`, 'logCast');
  }
  return true;
}

function applyDamage(target, dmg, attackerTeam) {
  if (!target.alive) return;
  if (target.buffs.shield > 0) {
    const absorbed = Math.min(target.buffs.shield, dmg);
    target.buffs.shield -= absorbed;
    dmg -= absorbed;
  }
  if (dmg <= 0) return;

  target.hp -= dmg;
  if (target.hp <= 0) {
    target.alive = false;
    target.respawn = 6 + target.level * 1.2;
    state.teams[attackerTeam].kills += 1;
    log(`${target.name} was slain.`, 'logKill');
    spawnParticles(target.x, target.y, 14, '#ffd37f');
  }
}

function spawnParticles(x, y, n, color) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const s = 1 + rng() * 3;
    state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, ttl: 0.8 + rng() * 0.8, color });
  }
}

function heroAI(hero, dt) {
  if (!hero.alive) {
    hero.respawn -= dt;
    if (hero.respawn <= 0) {
      const spawn = hero.team === 0 ? BASE_A : BASE_B;
      hero.alive = true;
      hero.hp = hero.hpMax;
      hero.mana = hero.manaMax;
      hero.x = spawn.x + (hero.team === 0 ? 30 : -30);
      hero.y = spawn.y + (rng() - 0.5) * 180;
      log(`${hero.name} has respawned.`);
    }
    return;
  }

  hero.qCd = Math.max(0, hero.qCd - dt);
  hero.wCd = Math.max(0, hero.wCd - dt);
  hero.atkCd = Math.max(0, hero.atkCd - dt);
  hero.buffs.haste = Math.max(0, hero.buffs.haste - dt);
  hero.mana = Math.min(hero.manaMax, hero.mana + dt * 8);

  const [enemy, d] = nearestEnemy(hero);
  if (!enemy) return;

  const panic = hero.hp / hero.hpMax < 0.28;
  const aggressive = (0.55 + state.chaos * 0.45) + (hero.archetype === 'Shade' ? 0.2 : 0);

  if (!panic && rng() < 0.02 + state.chaos * 0.04) castW(hero);
  if (!panic && d < 140 && rng() < 0.09 + state.chaos * 0.08) castQ(hero, enemy);

  const k = HEROES[hero.archetype];
  const desired = panic ? 100 : (k.range + (aggressive > 0.7 ? -6 : 22));

  let tx = enemy.x, ty = enemy.y;
  if (panic) {
    const base = hero.team === 0 ? BASE_A : BASE_B;
    tx = base.x; ty = base.y + (rng() - 0.5) * 70;
  }

  const ang = Math.atan2(ty - hero.y, tx - hero.x);
  const haste = 1 + hero.buffs.haste * 0.55;
  const moveSpd = k.speed * haste * 60 * dt;

  if (d > desired) {
    hero.vx = Math.cos(ang) * moveSpd;
    hero.vy = Math.sin(ang) * moveSpd;
  } else if (d < desired - 14) {
    hero.vx = -Math.cos(ang) * moveSpd * 0.6;
    hero.vy = -Math.sin(ang) * moveSpd * 0.6;
  } else {
    hero.vx *= 0.75; hero.vy *= 0.75;
  }

  const side = (rng() - 0.5) * (state.chaos * 26);
  hero.x += hero.vx + Math.cos(ang + Math.PI / 2) * side * dt;
  hero.y += hero.vy + Math.sin(ang + Math.PI / 2) * side * dt;

  hero.x = clamp(hero.x, 24, W - 24);
  hero.y = clamp(hero.y, 24, H - 24);

  if (d <= k.range + 4 && hero.atkCd <= 0) {
    hero.atkCd = 0.55;
    applyDamage(enemy, k.atk + hero.level * 1.5, hero.team);
    spawnParticles(enemy.x, enemy.y, 4, '#ff9ea8');
  }

  // pressure enemy base if lane is open
  const enemyBase = hero.team === 0 ? BASE_B : BASE_A;
  if (dist(hero, enemyBase) < 36) {
    state.teams[1 - hero.team].baseHp -= (k.atk * 0.22 + 4) * dt * 6;
  }
}

function updateProjectiles(dt) {
  for (const p of state.projectiles) {
    p.ttl -= dt;
    p.x += p.vx * dt * 60;
    p.y += p.vy * dt * 60;

    const hit = state.heroes.find(h => h.alive && h.team !== p.team && dist(h, p) < 10);
    if (hit) {
      applyDamage(hit, p.dmg, p.team);
      p.ttl = -1;
      spawnParticles(p.x, p.y, 5, p.color);
    }
  }
  state.projectiles = state.projectiles.filter(p => p.ttl > 0 && p.x > -20 && p.x < W + 20 && p.y > -20 && p.y < H + 20);
}

function updateZones(dt) {
  for (const z of state.zones) {
    z.ttl -= dt;
    for (const h of state.heroes) {
      if (!h.alive) continue;
      const inZone = dist(h, z) < z.r;
      if (!inZone) continue;
      if (z.type === 'slam' && h.team !== z.team) applyDamage(h, 26 * dt * 3.5, z.team);
      if (z.type === 'snare' && h.team !== z.team) { h.vx *= 0.78; h.vy *= 0.78; applyDamage(h, 10 * dt * 2, z.team); }
      if (z.type === 'nova' && h.team !== z.team) applyDamage(h, 18 * dt * 3.2, z.team);
      if (z.type === 'storm' && h.team !== z.team) applyDamage(h, 13 * dt * 3, z.team);
    }
  }
  state.zones = state.zones.filter(z => z.ttl > 0);
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.ttl -= dt;
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.96;
    p.vy *= 0.96;
  }
  state.particles = state.particles.filter(p => p.ttl > 0);
}

function maybeLevelUps(dt) {
  for (const h of state.heroes) {
    if (!h.alive) continue;
    if (rng() < 0.012 * dt * 60) {
      h.level = Math.min(18, h.level + 1);
      h.hpMax += 8;
      h.hp = Math.min(h.hpMax, h.hp + 10);
      h.manaMax += 4;
    }
  }
}

function update(dt) {
  if (!state || state.winner) return;
  state.t += dt;
  state.speed = Number(speedEl.value);
  state.chaos = Number(chaosEl.value);

  for (const h of state.heroes) heroAI(h, dt * state.speed);
  updateProjectiles(dt * state.speed);
  updateZones(dt * state.speed);
  updateParticles(dt * state.speed);
  maybeLevelUps(dt * state.speed);

  if (state.teams[0].baseHp <= 0 || state.teams[1].baseHp <= 0) {
    const w = state.teams[0].baseHp > state.teams[1].baseHp ? 0 : 1;
    state.winner = w;
    log(`${state.teams[w].name} wins the match!`, 'logKill');
  }
}

function drawMap() {
  ctx.clearRect(0, 0, W, H);

  ctx.fillStyle = '#1a2a5f';
  ctx.fillRect(40, MID_Y - 30, W - 80, 60);

  ctx.strokeStyle = 'rgba(255,255,255,.15)';
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(W / 2, 20); ctx.lineTo(W / 2, H - 20); ctx.stroke();
  ctx.setLineDash([]);

  drawBase(BASE_A, state.teams[0].color, state.teams[0].baseHp);
  drawBase(BASE_B, state.teams[1].color, state.teams[1].baseHp);
}

function drawBase(pos, color, hp) {
  ctx.fillStyle = hexToRgba(color, .25);
  ctx.beginPath(); ctx.arc(pos.x, pos.y, 42, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(pos.x, pos.y, 28, 0, Math.PI * 2); ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '12px sans-serif';
  ctx.fillText(`${Math.max(0, Math.round(hp))} HP`, pos.x - 24, pos.y + 4);
}

function drawZones() {
  for (const z of state.zones) {
    const col = z.team === 0 ? '#79d8ff' : '#ff9bb4';
    ctx.strokeStyle = hexToRgba(col, 0.35);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawHeroes() {
  for (const h of state.heroes) {
    if (!h.alive) continue;
    const def = HEROES[h.archetype];

    ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.arc(h.x, h.y, 10, 0, Math.PI * 2); ctx.fill();

    // conjure aura
    ctx.strokeStyle = hexToRgba(def.color, 0.5);
    ctx.beginPath();
    ctx.arc(h.x, h.y, 14 + Math.sin(state.t * 6 + h.level) * 1.5, 0, Math.PI * 2);
    ctx.stroke();

    // HP bar
    ctx.fillStyle = '#2a365f';
    ctx.fillRect(h.x - 14, h.y - 18, 28, 4);
    ctx.fillStyle = '#67f0a1';
    ctx.fillRect(h.x - 14, h.y - 18, 28 * (h.hp / h.hpMax), 4);
  }
}

function drawProjectiles() {
  for (const p of state.projectiles) {
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill();
  }
}

function drawParticles() {
  for (const p of state.particles) {
    ctx.fillStyle = hexToRgba(p.color, p.ttl);
    ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI * 2); ctx.fill();
  }
}

function draw() {
  drawMap();
  drawZones();
  drawProjectiles();
  drawHeroes();
  drawParticles();
}

function renderScoreboard() {
  const [a, b] = state.teams;
  const aliveA = state.heroes.filter(h => h.team === 0 && h.alive).length;
  const aliveB = state.heroes.filter(h => h.team === 1 && h.alive).length;

  scoreboardEl.innerHTML = `
    <h3>Scoreboard</h3>
    <div class='team'>
      <div><strong style='color:${a.color}'>${a.name}</strong> <span class='pill'>Kills ${a.kills}</span></div>
      <div class='small'>Base HP: ${Math.max(0,Math.round(a.baseHp))} · Alive Heroes: ${aliveA}</div>
    </div>
    <hr>
    <div class='team'>
      <div><strong style='color:${b.color}'>${b.name}</strong> <span class='pill'>Kills ${b.kills}</span></div>
      <div class='small'>Base HP: ${Math.max(0,Math.round(b.baseHp))} · Alive Heroes: ${aliveB}</div>
    </div>
    <hr>
    <div class='small'>Chaos: ${state.chaos.toFixed(2)} · Speed: ${state.speed.toFixed(2)}x</div>
    ${state.winner !== null ? `<div style='margin-top:8px'><strong>Winner: ${state.teams[state.winner].name}</strong></div>` : ''}
  `;

  const rows = state.heroes
    .sort((x, y) => x.team - y.team || y.level - x.level)
    .map(h => {
      const def = HEROES[h.archetype];
      return `<div class='heroRow'>
        <div>
          <div><strong>${h.name}</strong> <span class='small'>${h.archetype}</span></div>
          <div class='hpBar'><div class='hpFill' style='width:${(h.hp / h.hpMax) * 100}%'></div></div>
          <div class='hpBar' style='margin-top:3px'><div class='manaFill' style='width:${(h.mana / h.manaMax) * 100}%'></div></div>
        </div>
        <span class='small'>L${h.level}</span>
        <span class='pill' style='background:${h.team===0?'#244d73':'#6a2747'}'>${h.team===0?'A':'B'}</span>
      </div>`;
    }).join('');

  scoreboardEl.innerHTML += `<h4>Heroes</h4>${rows}`;
}

function renderPantheon() {
  pantheonEl.innerHTML = `<h3>Pantheon</h3><div class='pantheonGrid'>${Object.entries(HEROES).map(([k,v]) => `
    <div class='card'>
      <div><strong>${k}</strong> <span class='small'>${v.role}</span></div>
      <div class='small'>HP ${v.hp} · Mana ${v.mana}</div>
      <div class='small'>ATK ${v.atk} · RNG ${v.range} · SPD ${v.speed}</div>
      <div class='small'>Q ${v.qCd}s · W ${v.wCd}s</div>
    </div>`).join('')}</div>`;
}

function hexToRgba(hex, a) {
  const c = hex.replace('#', '');
  const n = parseInt(c, 16);
  return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},${a})`;
}

function loop(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!paused) update(dt);
  if (state) { draw(); renderScoreboard(); }
  requestAnimationFrame(loop);
}

newGameBtn.onclick = () => newMatch();
pauseBtn.onclick = () => { paused = !paused; pauseBtn.textContent = paused ? 'Resume' : 'Pause'; };

newMatch();
requestAnimationFrame(loop);
