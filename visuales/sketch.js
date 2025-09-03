// VISUALES — Fase I (PÉRDIDA) optimizada
// Integra clientes: mobile1, mobile2, webclient y remoto (a,b,c). Rol: 'visuals'.

// ---------- Socket ----------
const socket = io({ transports: ['websocket', 'polling'] });
socket.on('connect', () => { console.log('[visuales] connected', socket.id); socket.emit('register','visuals'); });

let visualsState = 0; // 0 = PÉRDIDA (fase I). Estados 1/2 los integrarás luego.
let params = {
  0: { a: 0.6, b: 0.6, c: 0.6 }, // a: opacidad, b: lerp+densidad, c: velocidad fade
  1: { a: 0.5, b: 0.5, c: 0.5 },
  2: { a: 0.5, b: 0.5, c: 0.5 }
};

let latest = {
  mobile1:  { accel:{x:0,y:0,z:0}, gyro:{alpha:0,beta:0,gamma:0}, touch:{x:0,y:0,active:false} },
  mobile2:  { orientation:{alpha:0,beta:0,gamma:0}, touch:{x:0,y:0,active:false}, mag:{x:0,y:0,z:0} },
  webclient:{ mouse:{x:0,y:0}, keys:{}, audioLevel:0, videoMotion:0 }
};

socket.on('state:update', ({ state, params:p }) => { visualsState = state; params = p; });
socket.on('inputs:update', (payload) => { latest = payload.latest; });

// ---------- Escena Fase I ----------
const SEPIA = { r: 68, g: 54, b: 45 };
const VIGNETTE_ALPHA = 90;

// Pool fijo de polvo (MEJOR RENDIMIENTO)
const MAX_DUST = 500;       // ajusta a 400–700 según tu equipo
let dust = new Array(MAX_DUST);
let dustCount = 240;        // cuántas partículas dibujo (se suaviza con easing)

let artifacts = [];

// ---------- Setup ----------
function setup(){
  createCanvas(window.innerWidth, window.innerHeight);
  pixelDensity(1);       // 🔥 reduce carga en pantallas HiDPI
  noStroke();

  // Inicializa el pool una sola vez
  for (let i = 0; i < MAX_DUST; i++){
    dust[i] = {
      x: random(width),
      y: random(height),
      a: random(35, 90),  // alpha más bajo: menos overdraw
      s: random(1, 4),    // partículas pequeñas: más barato
      n: random(1000)
    };
  }

  // “Objetos” simbólicos (placas), puedes reemplazar por sprites luego
  artifacts = [
    new Artifact('Biblia',  -140, -30,  1.1),
    new Artifact('Carta',     20,  60, -0.7),
    new Artifact('Foto',     140, -10,  0.6)
  ];
}

function windowResized(){
  resizeCanvas(window.innerWidth, window.innerHeight);
  // Reubicar partículas a pantalla nueva sin recrear el pool
  for (let i = 0; i < MAX_DUST; i++){
    dust[i].x = random(width);
    dust[i].y = random(height);
  }
}

// ---------- Clases ----------
class Artifact{
  constructor(label, ox, oy, rotSpeed){
    this.label = label; this.ox = ox; this.oy = oy;
    this.rot = random(TWO_PI); this.rotSpeed = rotSpeed * 0.002; // rad/frame
    this.alpha = 0; this.target = 0; this.scale = random(0.9, 1.2);
  }
  update(dt, fadeSpeed){ this.rot += this.rotSpeed * dt; this.alpha = lerp(this.alpha, this.target, fadeSpeed); }
  draw(cx, cy, parallax){
    push();
    translate(cx + this.ox + parallax.x, cy + this.oy + parallax.y);
    rotate(this.rot);
    const w = 180*this.scale, h = 110*this.scale;
    // placa
    fill(210,190,170, this.alpha*0.8); rectMode(CENTER); rect(0,0,w,h,12);
    // borde
    noFill(); stroke(255, this.alpha*0.6); strokeWeight(1.5); rect(0,0,w,h,12); noStroke();
    // título
    fill(50, this.alpha); textAlign(CENTER,CENTER); textSize(16); text(this.label, 0, 0);
    pop();
  }
}

// ---------- Draw ----------
function draw(){
  if (visualsState !== 0){
    // Placeholder para estados 1/2 hasta que los integres
    background(10);
    fill(255); textSize(14); noStroke();
    text('Estados 1 y 2 se integrarán más adelante.', 12, 24);
    return;
  }

  // --- Inputs ---
  const m1 = latest.mobile1||{}, g1 = m1.gyro||{}, a1 = m1.accel||{};
  const t1 = !!m1.touch?.active;
  const m2 = latest.mobile2||{}, o2 = m2.orientation||{}, mag = m2.mag||{};
  const t2 = !!m2.touch?.active;
  const wc = latest.webclient||{};
  const mx = wc.mouse?.x ?? width/2, my = wc.mouse?.y ?? height/2;
  const audio = wc.audioLevel || 0;        // 0..1
  const mot   = wc.videoMotion || 0;       // 0..1

  const p = params[0] || { a:.6, b:.6, c:.6 };
  const opacityBase = map(p.a,0,1, 0.20,0.75);
  const lerpToMouse = map(p.b,0,1, 0.00,0.18);
  const fadeSpeed   = map(p.c,0,1, 0.03,0.20);

  // Fondo sepia + viñeta
  background(SEPIA.r, SEPIA.g, SEPIA.b);
  drawVignette(VIGNETTE_ALPHA + mot*120);

  // Centro (Mobile1 tilt) mezclado hacia mouse
  const tiltX = (g1.beta||0)/90, tiltY = (g1.gamma||0)/90;
  const cx0 = width*(0.5 + tiltY*0.25), cy0 = height*(0.5 + tiltX*0.18);
  const cx = lerp(cx0, mx, lerpToMouse), cy = lerp(cy0, my, lerpToMouse);

  // Parallax (Mobile2)
  const parallax = { x:(o2.gamma||0)*0.4, y:(o2.beta||0)*0.3 };

  // ---- Polvo (densidad capada y pool fijo) ----
  const magStrength = Math.min(20, Math.hypot(mag.x||0, mag.y||0, mag.z||0));

  // objetivo de densidad (cap y easing)
  const targetCount = constrain(
    Math.floor(120 + (p.b)*180 + audio*140), // moderado
    80,                                      // mínimo
    MAX_DUST                                 // máximo
  );
  dustCount += (targetCount - dustCount) * 0.15; // suavizado
  const N = Math.floor(dustCount);

  const t = millis() * 0.00012;
  const speedBase = 0.12 + (magStrength * 0.015);

  for (let i = 0; i < N; i++){
    const d = dust[i];
    // Campo barato: una llamada a noise por partícula
    const ang = noise(d.n, d.x*0.001, d.y*0.001 + t) * TWO_PI;
    d.x += Math.cos(ang) * speedBase;
    d.y += Math.sin(ang) * speedBase;

    if (d.x < 0) d.x += width; else if (d.x > width) d.x -= width;
    if (d.y < 0) d.y += height; else if (d.y > height) d.y -= height;

    const alpha = d.a * (0.45 + p.a*0.4) * (0.6 + audio*0.6) * (t2 ? 1.15 : 1.0);
    fill(220, 200, 180, alpha);
    circle(d.x, d.y, d.s);
  }

  // Objetos — aparecen con audio o touch de Mobile1 (acento) y se desvanecen con c
  const trigger = (audio > 0.06) || t1;
  artifacts.forEach((art, idx)=>{
    const localTarget = trigger && (sin(millis()*0.006 + idx) > -0.2) ? 220 : 0;
    art.target = localTarget;
    art.update(1, fadeSpeed);
    art.draw(cx, cy, parallax);
  });

  // Halo (eco roto: videoMotion + audio) — más liviano
  const halo = 50 + mot * 120 + audio * 120;
  fill(255, 240, 220, 18 + audio*30);
  circle(cx + parallax.x*0.4, cy + parallax.y*0.4, halo);

  // Borde polvoriento (Mobile2 touch intensifica)
  if (t2){
    stroke(240,200,170,70);
    strokeWeight(2 + magStrength*0.3);
    noFill(); rectMode(CORNER); rect(18,18,width-36,height-36,8);
    noStroke();
  }

  // HUD
  drawHUD(cx, cy, audio, a1.z||0, p);
}

// ---------- Helpers ----------
function drawVignette(a){
  push(); noStroke();
  fill(0, a*0.25); rect(0, 0, width, height);
  fill(0, a*0.25); rect(0, 0, width, 80);
  fill(0, a*0.25); rect(0, height-80, width, 80);
  fill(0, a*0.25); rect(0, 0, 80, height);
  fill(0, a*0.25); rect(width-80, 0, 80, height);
  pop();
}

function drawHUD(cx, cy, audio, accelZ, p){
  const hud = document.getElementById('hud');
  hud.textContent =
    `Fase I — PÉRDIDA | audio:${audio.toFixed(2)} | accelZ:${accelZ.toFixed(2)} | a:${p.a.toFixed(2)} b:${p.b.toFixed(2)} c:${p.c.toFixed(2)}
Centro (${cx|0},${cy|0}) — Abre también /clientem1, /clientem2 y /cliente1 para ver respuestas.`;
}
