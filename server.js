const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  maxHttpBufferSize: 5e6
});

app.use(express.static(path.join(__dirname, 'public')));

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

const PORT = 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`HTTP Server running on http://192.168.1.3:${PORT}`);
});