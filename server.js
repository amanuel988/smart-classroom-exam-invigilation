const express = require('express');
const http = require('http');
const os = require('os');
const path = require('path');
const QRCode = require('qrcode');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  maxHttpBufferSize: 5e6
});

const PORT = process.env.PORT || 3000;

function getLanIp() {
  const interfaces = os.networkInterfaces();
  const candidates = [];

  for (const name of Object.keys(interfaces)) {
    const nets = interfaces[name] || [];
    for (const net of nets) {
      if (net.family === 'IPv4' && !net.internal) {
        candidates.push({ name, address: net.address });
      }
    }
  }

  const preferred = candidates.find(
    (c) =>
      c.address.startsWith('192.168.') ||
      c.address.startsWith('10.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(c.address)
  );

  return preferred ? preferred.address : (candidates[0]?.address || 'localhost');
}

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/network-info', async (req, res) => {
  try {
    const ip = getLanIp();
    const baseUrl = `http://${ip}:${PORT}`;
    const cameraUrl = `${baseUrl}/camera.html`;
    const viewerUrl = `${baseUrl}/viewer.html`;

    const [cameraQr, viewerQr] = await Promise.all([
      QRCode.toDataURL(cameraUrl, { width: 200, margin: 1 }),
      QRCode.toDataURL(viewerUrl, { width: 200, margin: 1 })
    ]);

    res.json({
      ip,
      port: PORT,
      baseUrl,
      cameraUrl,
      viewerUrl,
      cameraQr,
      viewerQr
    });
  } catch (err) {
    console.error('QR generation failed:', err);
    res.status(500).json({ error: 'Failed to generate QR codes' });
  }
});

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('join-role', (role) => {
    socket.join(role);
    console.log(`${socket.id} joined as ${role}`);
  });

  socket.on('webrtc-offer', (data) => {
    socket.to('viewer').emit('webrtc-offer', data);
  });

  socket.on('webrtc-answer', (data) => {
    socket.to('camera').emit('webrtc-answer', data);
  });

  socket.on('ice-candidate', (data) => {
    socket.to(data.targetRole).emit('ice-candidate', data.candidate);
  });

  socket.on('switch-camera', () => {
    socket.to('camera').emit('switch-camera');
  });

  socket.on('toggle-sound-watch', (enabled) => {
    socket.to('camera').emit('toggle-sound-watch', enabled);
  });

  socket.on('camera-telemetry', (telemetryData) => {
    socket.to('viewer').emit('camera-telemetry', telemetryData);
  });

  socket.on('motion-detected', (eventData) => {
    socket.to('viewer').emit('motion-detected', eventData);
  });

  socket.on('noise-detected', (noiseData) => {
    socket.to('viewer').emit('noise-detected', noiseData);
  });

  socket.on('instructor-audio', (audioData) => {
    socket.to('camera').emit('instructor-audio', audioData);
  });

  socket.on('quick-voice', (msgText) => {
    socket.to('camera').emit('quick-voice', msgText);
  });

  socket.on('exam-timer-sync', (timerData) => {
    socket.to('camera').emit('exam-timer-sync', timerData);
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  const ip = getLanIp();
  console.log(`HTTP Server running on http://${ip}:${PORT}`);
  console.log(`Camera URL: http://${ip}:${PORT}/camera.html`);
  console.log(`Viewer URL: http://${ip}:${PORT}/viewer.html`);
});