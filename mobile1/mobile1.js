// Conexión socket y registro del rol
const s1 = io({ transports: ['websocket','polling'] });

s1.on('connect', () => {
  console.log('[mobile1] connected', s1.id);
  s1.emit('register','mobile1');
  document.getElementById('status').textContent = `Estado: conectado (${s1.id})`;
});

s1.on('disconnect', (reason)=>{
  console.warn('[mobile1] disconnect', reason);
  document.getElementById('status').textContent = `Estado: desconectado (${reason})`;
});

s1.on('connect_error', (err)=>{
  console.error('[mobile1] connect_error', err);
});

// Estado local que enviaremos
const state1 = {
  accel: { x:0, y:0, z:0 },
  gyro:  { alpha:0, beta:0, gamma:0 },
  touch: { x:0, y:0, active:false }
};

const $acc = document.getElementById('acc');
const $gyr = document.getElementById('gyr');
const $tou = document.getElementById('tou');

function send() {
  s1.emit('mobile1:data', state1);
  $acc.textContent = `accel x:${fmt(state1.accel.x)} y:${fmt(state1.accel.y)} z:${fmt(state1.accel.z)}`;
  $gyr.textContent =  `gyro  a:${fmt(state1.gyro.alpha)} b:${fmt(state1.gyro.beta)} g:${fmt(state1.gyro.gamma)}`;
  $tou.textContent =  `touch x:${state1.touch.x|0} y:${state1.touch.y|0} active:${state1.touch.active}`;
}
function fmt(v){ return (v||0).toFixed(2); }

// DeviceMotion (acelerómetro)
function onMotion(e){
  const a = e.accelerationIncludingGravity || e.acceleration || {x:0,y:0,z:0};
  state1.accel = { x:a.x||0, y:a.y||0, z:a.z||0 };
  send();
}

// DeviceOrientation (giroscopio/orientación)
function onOrient(e){
  state1.gyro = { alpha:e.alpha||0, beta:e.beta||0, gamma:e.gamma||0 };
  send();
}

// Touch
addEventListener('touchstart', ev=>{
  const t = ev.touches[0];
  state1.touch = { x:t.clientX, y:t.clientY, active:true };
  send();
}, {passive:true});

addEventListener('touchmove', ev=>{
  const t = ev.touches[0];
  state1.touch = { x:t.clientX, y:t.clientY, active:true };
  send();
}, {passive:true});

addEventListener('touchend', ()=>{
  state1.touch.active = false;
  send();
}, {passive:true});

// Botón de permisos (iOS requiere gesto del usuario)
document.getElementById('perm').onclick = async () => {
  try {
    if (window.DeviceMotionEvent && DeviceMotionEvent.requestPermission) {
      await DeviceMotionEvent.requestPermission();
    }
    if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) {
      await DeviceOrientationEvent.requestPermission();
    }
    document.getElementById('status').textContent = 'Estado: permisos concedidos ✅';
  } catch (err) {
    console.error('Permisos rechazados', err);
    document.getElementById('status').textContent = 'Estado: permisos rechazados ❌';
  }
};

// Suscribirse a eventos de sensores
addEventListener('devicemotion', onMotion);
addEventListener('deviceorientation', onOrient);
