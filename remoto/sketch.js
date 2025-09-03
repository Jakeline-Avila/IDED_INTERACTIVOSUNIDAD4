// REMOTO (Control) — registra 'control', cambia estado y actualiza a/b/c
const sock = io({ transports: ['websocket','polling'] });

let currentState = 0;
let params = {
  0: { a: 0.60, b: 0.60, c: 0.60 },
  1: { a: 0.50, b: 0.50, c: 0.50 },
  2: { a: 0.50, b: 0.50, c: 0.50 }
};

const $status = document.getElementById('status');
const $stateLabel = document.getElementById('stateLabel');
const $pa = document.getElementById('pa'), $pa_v = document.getElementById('pa_v');
const $pb = document.getElementById('pb'), $pb_v = document.getElementById('pb_v');
const $pc = document.getElementById('pc'), $pc_v = document.getElementById('pc_v');

function setStatus(t){ $status.textContent = t; }
function fmt(v){ return (v||0).toFixed(2); }

sock.on('connect', () => {
  setStatus(`Conectado (${sock.id})`);
  sock.emit('register','control');

  // (Opcional) pedir sync al server si tienes un handler
  // sock.emit('control:requestSync');
});

sock.on('disconnect', (r) => setStatus(`Desconectado (${r})`));
sock.on('connect_error', (e) => setStatus(`Error: ${e.message}`));

// Escuchar lo que emite el server a todos para reflejar cambios
sock.on('state:update', ({ state, params: p }) => {
  if (typeof state === 'number') currentState = state;
  if (p) params = p;
  refreshUI();
});

// -------- UI: cambiar estado
document.querySelectorAll('.state-buttons button').forEach(btn => {
  btn.addEventListener('click', () => {
    const s = Number(btn.dataset.state);
    if (currentState !== s){
      currentState = s;
      // notificar al server
      sock.emit('control:changeState', { state: currentState });
      refreshUI();
    }
  });
});

// -------- UI: sliders a/b/c
function bindSlider(el, label, key){
  el.addEventListener('input', () => {
    const v = Number(el.value);
    document.getElementById(label).textContent = v.toFixed(2);
    params[currentState][key] = v;
    // notificar al server
    sock.emit('control:updateParam', { state: currentState, key, value: v });
  });
}
bindSlider($pa, 'pa_v', 'a');
bindSlider($pb, 'pb_v', 'b');
bindSlider($pc, 'pc_v', 'c');

// -------- Acciones rápidas (presets por estado activo)
document.querySelectorAll('button[data-preset]').forEach(btn => {
  btn.addEventListener('click', () => {
    const preset = btn.dataset.preset;
    let a,b,c;
    if (preset === 'calm')    { a = 0.45; b = 0.35; c = 0.40; }
    if (preset === 'neutral') { a = 0.60; b = 0.60; c = 0.60; }
    if (preset === 'strong')  { a = 0.80; b = 0.75; c = 0.80; }
    params[currentState] = { a,b,c };
    // enviar los tres juntos (útil si tu server acepta un batch)
    sock.emit('control:updateParam', { state: currentState, key: 'a', value: a });
    sock.emit('control:updateParam', { state: currentState, key: 'b', value: b });
    sock.emit('control:updateParam', { state: currentState, key: 'c', value: c });
    refreshUI();
  });
});

// -------- Pintar UI acorde al estado y params
function refreshUI(){
  // estados
  document.querySelectorAll('.state-buttons button').forEach(b => {
    b.classList.toggle('active', Number(b.dataset.state) === currentState);
  });
  $stateLabel.textContent = currentState;

  // sliders del estado activo
  const p = params[currentState] || { a:0.5, b:0.5, c:0.5 };
  $pa.value = p.a; $pa_v.textContent = fmt(p.a);
  $pb.value = p.b; $pb_v.textContent = fmt(p.b);
  $pc.value = p.c; $pc_v.textContent = fmt(p.c);
}

// inicial
refreshUI();
