const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const multer = require('multer');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Serve frontend
app.use(express.static(path.join(__dirname, 'public')));

// Multer setup for uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } }); // 20MB max

// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// File upload endpoint
app.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  res.json({ url: `/uploads/${req.file.filename}` });
});

// In-memory message history
const MAX_HISTORY = 200;
const messageHistory = [];
function addMessage(msg) {
  messageHistory.push(msg);
  if (messageHistory.length > MAX_HISTORY) messageHistory.shift();
}

// Socket.IO events
io.on('connection', (socket) => {
  socket.data.username = 'Anonymous';
  socket.data.room = null;

  socket.on('setUsername', (username) => {
    socket.data.username = username || 'Anonymous';
  });

  socket.on('joinRoom', (roomName, ack) => {
    if (socket.data.room) {
      socket.leave(socket.data.room);
      // 🔔 Notify previous room
      io.to(socket.data.room).emit('systemMessage', `${socket.data.username} left the room.`);
    }

    if (roomName) {
      socket.join(roomName);
      socket.data.room = roomName;

      // 🔔 Notify new room
      io.to(roomName).emit('systemMessage', `${socket.data.username} joined the room.`);

      ack && ack([]); // No history on rejoin
    }
  });

  socket.on('chatMessage', (data) => {
    let msg;
    if (typeof data === 'string') {
      msg = {
        username: socket.data.username,
        text: data,
        type: 'text',
        time: new Date().toISOString(),
        room: socket.data.room
      };
    } else if (data.type === 'file') {
      msg = {
        username: socket.data.username,
        fileUrl: data.url,
        type: 'file',
        time: new Date().toISOString(),
        room: socket.data.room
      };
    }
    addMessage(msg);
    if (msg.room) io.to(msg.room).emit('chatMessage', msg);
    else io.emit('chatMessage', msg);
  });

  socket.on('disconnect', () => {
    if (socket.data.room) {
      // 🔔 Notify current room on disconnect
      io.to(socket.data.room).emit('systemMessage', `${socket.data.username} disconnected.`);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
