// server.js — Socket hub para visuales, control y clientes
const express = require('express');
const http = require('http');
const socketIO = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = socketIO(server, {
  // Si usas túneles o dominios distintos y da CORS, habilita:
  // cors: { origin: "*", methods: ["GET", "POST"] }
});

const PORT = process.env.PORT || 3000;

// Servir carpeta pública
app.use(express.static('public'));

// ----- Estado global del sistema -----
let visualsState = 0; // 0: Fase I, 1/2 para tus otras fases
let params = {
  0: { a: 0.60, b: 0.60, c: 0.60 },
  1: { a: 0.50, b: 0.50, c: 0.50 },
  2: { a: 0.50, b: 0.50, c: 0.50 }
};

// Últimos datos recibidos de los clientes
const latest = {
  mobile1:  null,
  mobile2:  null,
  webclient:null
};

// Mapa socket.id -> role (solo para logs/diagnóstico)
const roles = new Map();

// Helper para enviar snapshot de estado a alguien
function sendState(toSocket) {
  toSocket.emit('state:update', { state: visualsState, params });
}
function broadcastState() {
  io.emit('state:update', { state: visualsState, params });
}
function broadcastInputs() {
  io.emit('inputs:update', { latest });
}

// ----- Conexiones -----
io.on('connection', (socket) => {
  console.log('New client connected', socket.id);

  // 1) Registro de rol
  socket.on('register', (role) => {
    roles.set(socket.id, role);
    console.log(`Client ${socket.id} registered as: ${role}`);

    // Al registrarse control o visuals, enviamos sync de estado
    if (role === 'control' || role === 'visuals') {
      sendState(socket);
    }
    // Al registrarse visuals, también mandamos los últimos inputs
    if (role === 'visuals') {
      socket.emit('inputs:update', { latest });
    }
  });

  // 2) Inputs de clientes
  socket.on('mobile1:data', (payload) => {
    latest.mobile1 = payload;
    broadcastInputs();
  });

  socket.on('mobile2:data', (payload) => {
    latest.mobile2 = payload;
    broadcastInputs();
  });

  socket.on('webclient:data', (payload) => {
    latest.webclient = payload;
    broadcastInputs();
  });

  // 3) Control remoto: cambiar estado
  socket.on('control:changeState', ({ state }) => {
    if (typeof state === 'number' && state >= 0 && state <= 2) {
      visualsState = state;
      console.log(`State changed to: ${visualsState}`);
      broadcastState();
    }
  });

  // 4) Control remoto: actualizar parámetro (a/b/c) del estado activo
  socket.on('control:updateParam', ({ state, key, value }) => {
    const validKeys = ['a', 'b', 'c'];
    if (typeof state !== 'number' || !params[state]) return;
    if (!validKeys.includes(key)) return;
    const v = Number(value);
    if (Number.isNaN(v)) return;

    params[state][key] = v;
    // Difunde el estado/params actualizados a todos
    broadcastState();
  });

  // 5) Desconexión
  socket.on('disconnect', () => {
    const role = roles.get(socket.id);
    console.log(`Client disconnected ${socket.id} (${role || 'unknown'})`);
    roles.delete(socket.id);
  });
});

// ----- Arrancar server -----
server.listen(PORT, () => {
  console.log(`Server is listening on http://localhost:${PORT}`);
});
