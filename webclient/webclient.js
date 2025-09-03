// Conexión y registro
const sw = io({ transports: ['websocket','polling'] });

sw.on('connect', () => {
  console.log('[webclient] connected', sw.id);
  sw.emit('register','webclient');
});

// Estado a enviar
const stateW = {
  mouse: { x: 0, y: 0 },
  keys: {},
  audioLevel: 0,   // 0..1
  videoMotion: 0   // 0..1
};

function sendW(){ sw.emit('webclient:data', stateW); }

// Mouse y teclado
addEventListener('mousemove', e => {
  stateW.mouse = { x: e.clientX, y: e.clientY }; sendW();
}, { passive:true });

addEventListener('click', () => {
  stateW.keys.click = (stateW.keys.click||0) + 1; sendW();
});

addEventListener('keydown', e => { stateW.keys[e.key] = true; sendW(); });
addEventListener('keyup',   e => { delete stateW.keys[e.key]; sendW(); });

// UI
const $m = document.getElementById('m');
const $k = document.getElementById('k');
const $a = document.getElementById('a');
const $vm= document.getElementById('vm');

// Refrescar UI simple
setInterval(() => {
  $m.textContent = `mouse: ${stateW.mouse.x|0},${stateW.mouse.y|0}`;
  $k.textContent = `keys: ${Object.keys(stateW.keys).join(' ') || '—'}`;
  $a.textContent = `audio: ${stateW.audioLevel.toFixed(3)}`;
  $vm.textContent= `motion: ${stateW.videoMotion.toFixed(3)}`;
}, 200);

// Audio (RMS simple)
let audioCtx, analyser, dataArray;
async function enableMic(){
  try{
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const src = audioCtx.createMediaStreamSource(stream);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 2048;
    dataArray = new Uint8Array(analyser.frequencyBinCount);
    src.connect(analyser);
    loopAudio();
  }catch(e){
    console.error('Mic error', e);
  }
}
function loopAudio(){
  if (!analyser) return;
  analyser.getByteTimeDomainData(dataArray);
  let sum = 0;
  for (let i=0;i<dataArray.length;i++){
    const v = (dataArray[i]-128)/128;
    sum += v*v;
  }
  const rms = Math.sqrt(sum/dataArray.length);
  stateW.audioLevel = Math.min(1, rms*3);
  sendW();
  requestAnimationFrame(loopAudio);
}
document.getElementById('mic').onclick = enableMic;

// Video (frame diff para motion)
const video  = document.getElementById('v');
const canvas = document.getElementById('vc');
const vctx   = canvas.getContext('2d');
let prev;

async function enableCam(){
  try{
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    video.srcObject = stream; video.style.display = 'block';
    loopVideo();
  }catch(e){
    console.error('Cam error', e);
  }
}
function loopVideo(){
  if (video.videoWidth){
    canvas.width  = video.videoWidth;
    canvas.height = video.videoHeight;
    vctx.drawImage(video, 0, 0);
    const frame = vctx.getImageData(0, 0, canvas.width, canvas.height);
    if (prev){
      let diff = 0;
      const a = frame.data, b = prev.data;
      for (let i=0; i<a.length; i+=4) {
        diff += Math.abs(a[i]-b[i]) + Math.abs(a[i+1]-b[i+1]) + Math.abs(a[i+2]-b[i+2]);
      }
      const norm = diff / (a.length * 3 * 255);
      stateW.videoMotion = Math.min(1, norm * 50);
      sendW();
    }
    prev = frame;
  }
  requestAnimationFrame(loopVideo);
}
document.getElementById('cam').onclick = enableCam;
