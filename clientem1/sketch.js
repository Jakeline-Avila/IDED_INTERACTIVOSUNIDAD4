// CLIENTE M1 (mobile1): acel/gyro/touch → envía 'mobile1:data' al servidor

// 1) Conexión y registro del rol
const s1 = io({ transports: ['websocket','polling'] });
s1.on('connect', () => {
  console.log('[clientem1] connected', s1.id);
  s1.emit('register','mobile1');
  setStatus(`Conectado (${s1.id})`);
});
s1.on('disconnect', r => setStatus(`Desconectado (${r})`));
s1.on('connect_error', err => setStatus(`Error conexión: ${err.message}`));

// 2) Estado que enviaremos
const state1 = {
  accel: { x:0, y:0, z:0 },
  gyro:  { alpha:0, beta:0, gamma:0 },
  touch: { x:0, y:0, active:false }
};

// 3) Utilidades UI
const $acc = document.getElementById('acc');
const $gyr = document.getElementById('gyr');
const $tou = document.getElementById('tou');
function setStatus(t){ document.getElementById('status').textContent = `Estado: ${t}`; }

function send() {
  s1.emit('mobile1:data', state1);
  $acc.textContent = `acc x:${fmt(state1.accel.x)} y:${fmt(state1.accel.y)} z:${fmt(state1.accel.z)}`;
  $gyr.textContent = `gyro a:${fmt(state1.gyro.alpha)} b:${fmt(state1.gyro.beta)} g:${fmt(state1.gyro.gamma)}`;
  $tou.textContent = `touch x:${state1.touch.x|0} y:${state1.touch.y|0} active:${state1.touch.active}`;
}
function fmt(v){ return (v||0).toFixed(2); }

// 4) Sensores
function onMotion(e){
  const a = e.accelerationIncludingGravity || e.acceleration || {x:0,y:0,z:0};
  state1.accel = { x:a.x||0, y:a.y||0, z:a.z||0 };
  send();
}
function onOrient(e){
  state1.gyro = { alpha:e.alpha||0, beta:e.beta||0, gamma:e.gamma||0 };
  send();
}
addEventListener('devicemotion', onMotion);
addEventListener('deviceorientation', onOrient);

// 5) Touch
addEventListener('touchstart', ev=>{
  const t = ev.touches[0];
  state1.touch = { x:t.clientX, y:t.clientY, active:true }; send();
},{passive:true});
addEventListener('touchmove', ev=>{
  const t = ev.touches[0];
  state1.touch = { x:t.clientX, y:t.clientY, active:true }; send();
},{passive:true});
addEventListener('touchend', ()=>{
  state1.touch.active = false; send();
},{passive:true});

// 6) Permisos (iOS requiere gesto del usuario)
document.getElementById('perm').onclick = async ()=>{
  try{
    if (window.DeviceMotionEvent?.requestPermission) {
      await DeviceMotionEvent.requestPermission();
    }
    if (window.DeviceOrientationEvent?.requestPermission) {
      await DeviceOrientationEvent.requestPermission();
    }
    setStatus('Permisos concedidos ✅');
  }catch(e){
    console.error(e);
    setStatus('Permisos rechazados ❌');
  }
};

// 7) p5 mínimo (no dibuja nada; mantenemos por estructura)
function setup(){ createCanvas(1,1); noLoop(); }
