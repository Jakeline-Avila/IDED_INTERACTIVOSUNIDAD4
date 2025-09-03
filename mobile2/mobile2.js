const s2 = io({ transports: ['websocket','polling'] });

s2.on('connect', () => {
  console.log('[mobile2] connected', s2.id);
  s2.emit('register','mobile2');
  document.getElementById('status').textContent = `Estado: conectado (${s2.id})`;
});
s2.on('disconnect', r=>{
  document.getElementById('status').textContent = `Estado: desconectado (${r})`;
});

const state2 = {
  orientation: { alpha:0, beta:0, gamma:0 },
  touch:       { x:0, y:0, active:false },
  mag:         { x:0, y:0, z:0 } // simulado
};

const $ori = document.getElementById('ori');
const $mag = document.getElementById('mag');
const $tou = document.getElementById('tou');

function send2(){
  s2.emit('mobile2:data', state2);
  $ori.textContent = `ori a:${fmt(state2.orientation.alpha)} b:${fmt(state2.orientation.beta)} g:${fmt(state2.orientation.gamma)}`;
  $mag.textContent = `mag x:${fmt(state2.mag.x)} y:${fmt(state2.mag.y)} z:${fmt(state2.mag.z)}`;
  $tou.textContent = `touch x:${state2.touch.x|0} y:${state2.touch.y|0} active:${state2.touch.active}`;
}
function fmt(v){ return (v||0).toFixed(2); }

// Orientación
addEventListener('deviceorientation', (e)=>{
  state2.orientation = { alpha:e.alpha||0, beta:e.beta||0, gamma:e.gamma||0 };
  send2();
}, { passive:true });

// Magnetómetro simulado a partir de orientación (proxy simple)
setInterval(()=>{
  const o = state2.orientation;
  state2.mag = { x:(o.alpha||0)/10, y:(o.beta||0)/10, z:(o.gamma||0)/10 };
  send2();
}, 120);

// Touch
addEventListener('touchstart', ev=>{
  const t = ev.touches[0];
  state2.touch = { x:t.clientX, y:t.clientY, active:true }; send2();
}, {passive:true});
addEventListener('touchmove', ev=>{
  const t = ev.touches[0];
  state2.touch = { x:t.clientX, y:t.clientY, active:true }; send2();
}, {passive:true});
addEventListener('touchend', ()=>{
  state2.touch.active = false; send2();
}, {passive:true});

// Botón de permisos (iOS)
document.getElementById('perm2').onclick = async ()=>{
  try{
    if (window.DeviceOrientationEvent?.requestPermission) {
      await DeviceOrientationEvent.requestPermission();
    }
    document.getElementById('status').textContent = 'Estado: permisos concedidos ✅';
  }catch(e){
    document.getElementById('status').textContent = 'Estado: permisos rechazados ❌';
  }
};
