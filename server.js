// server.js
const multer = require('multer');

const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);


// Serve static frontend files from "public"
app.use(express.static(path.join(__dirname, 'public')));
// Multer setup for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'), // make sure this folder exists
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 } // 20 MB max
});

// Serve uploaded files statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));


// In-memory storage for last N messages (simple history)
const MAX_HISTORY = 200;
const messageHistory = []; // { username, text, time, room }

function addMessage(msg) {
  messageHistory.push(msg);
  if (messageHistory.length > MAX_HISTORY) messageHistory.shift();
}

// Optional: API endpoint to fetch recent messages (could be used by frontend)
app.get('/api/history', (req, res) => {
  const room = req.query.room || null;
  if (room) {
    return res.json(messageHistory.filter(m => m.room === room));
  }
  res.json(messageHistory);
});
app.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  // Return file URL for frontend
  res.json({ url: `/uploads/${req.file.filename}` });
});


io.on('connection', (socket) => {
  socket.on('chatMessage', (data) => {
  let msg;

  if (typeof data === 'string') {
    // normal text message
    msg = {
      username: socket.data.username,
      text: data,
      time: new Date().toISOString(),
      room: socket.data.room
    };
  } else if (data.type === 'file') {
    // file message
    msg = {
      username: socket.data.username,
      text: '',
      fileUrl: data.url,
      type: 'file',
      time: new Date().toISOString(),
      room: socket.data.room
    };
  }

  // store message in history
  messageHistory.push(msg);
  if (messageHistory.length > MAX_HISTORY) messageHistory.shift();

  if (msg.room) io.to(msg.room).emit('chatMessage', msg);
  else io.emit('chatMessage', msg);
});

  // attach default meta
  socket.data.username = 'Anonymous';
  socket.data.room = null;

  // Client sets username
  socket.on('setUsername', (username) => {
    socket.data.username = String(username).slice(0, 30) || 'Anonymous';
  });

  // Join room
  socket.on('joinRoom', (roomName, ack) => {
    if (socket.data.room) {
      socket.leave(socket.data.room);
      io.to(socket.data.room).emit('systemMessage', `${socket.data.username} left the room.`);
    }

    if (roomName) {
      socket.join(roomName);
      socket.data.room = roomName;
      io.to(roomName).emit('systemMessage', `${socket.data.username} joined the room.`);
      // send recent history for this room
      const history = messageHistory.filter(m => m.room === roomName);
      ack && ack(history);
    } else {
      socket.data.room = null;
      ack && ack([]);
    }
  });

  // Regular chat message
  socket.on('chatMessage', (text) => {
    const trimmed = String(text).slice(0, 2000);
    const msg = {
      username: socket.data.username || 'Anonymous',
      text: trimmed,
      time: new Date().toISOString(),
      room: socket.data.room // null or string
    };
    addMessage(msg);
    if (msg.room) {
      io.to(msg.room).emit('chatMessage', msg);
    } else {
      io.emit('chatMessage', msg);
    }
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    if (socket.data.room) {
      io.to(socket.data.room).emit('systemMessage', `${socket.data.username} disconnected.`);
    }
  });
});

const DEFAULT_PORT = process.env.PORT || 3000;

function startServer(port) {
  server.listen(port, () => {
    console.log(`✅ Server running on http://localhost:${port}`);
  });

  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.warn(`⚠️ Port ${port} in use, trying ${port + 1}...`);
      startServer(port + 1);
    } else {
      console.error("Server error:", err);
    }
  });
}

startServer(DEFAULT_PORT);
