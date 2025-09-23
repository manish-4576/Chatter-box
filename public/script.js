const socket = io();
let currentRoom = "global";

// Elements
const chatBox = document.getElementById('chatBox');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const fileInput = document.getElementById('fileInput');
const roomList = document.getElementById('roomList');
const roomTitle = document.getElementById('roomTitle');
const sidebar = document.getElementById('sidebar');
const menuBtn = document.getElementById('menuBtn');

// Ask username
let username = prompt("Enter your name:") || "Anonymous";
socket.emit("setUsername", username);

// Function to render messages
function addMessage(msg) {
  const div = document.createElement('div');
  div.classList.add('message');

  if (msg.type === 'file') {
    const ext = msg.fileUrl.split('.').pop().toLowerCase();
    if (['png','jpg','jpeg','gif'].includes(ext)) {
      div.innerHTML = `<strong>${msg.username}:</strong><br><img src="${msg.fileUrl}" style="max-width:200px;">`;
    } else if (['mp4','webm'].includes(ext)) {
      div.innerHTML = `<strong>${msg.username}:</strong><br><video controls src="${msg.fileUrl}" style="max-width:200px;"></video>`;
    } else if (['mp3','wav'].includes(ext)) {
      div.innerHTML = `<strong>${msg.username}:</strong><br><audio controls src="${msg.fileUrl}"></audio>`;
    } else {
      div.innerHTML = `<strong>${msg.username}:</strong><br><a href="${msg.fileUrl}" target="_blank">Download file</a>`;
    }
  } else {
    div.innerHTML = `<strong>${msg.username}:</strong> ${msg.text}`;
  }

  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
}

// Send text messages
sendBtn.addEventListener('click', () => {
  const text = messageInput.value.trim();
  if (!text) return;
  socket.emit('chatMessage', text);
  messageInput.value = '';
});

messageInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') sendBtn.click();
});

// Send file when selected
fileInput.addEventListener('change', async () => {
  const file = fileInput.files[0];
  if (!file) return;

  const formData = new FormData();
  formData.append('file', file);

  try {
    const res = await fetch('/upload', { method: 'POST', body: formData });
    const data = await res.json();
    if (data.url) socket.emit('chatMessage', { type: 'file', url: data.url });
    fileInput.value = ''; // reset file input
  } catch (err) {
    console.error('File upload failed', err);
  }
});

// Room switching
roomList.addEventListener('click', (e) => {
  if (e.target.tagName === 'LI') {
    document.querySelectorAll('#roomList li').forEach(li => li.classList.remove('active'));
    e.target.classList.add('active');

    currentRoom = e.target.dataset.room;
    roomTitle.textContent = e.target.textContent;

    socket.emit('joinRoom', currentRoom, (history) => {
      chatBox.innerHTML = '';
      history.forEach(m => addMessage(m));
    });

    sidebar.classList.remove('active'); // close sidebar on mobile
  }
});

// Sidebar toggle for mobile
menuBtn.addEventListener('click', () => {
  sidebar.classList.toggle('active');
});

// Socket.io events
socket.on('chatMessage', (msg) => addMessage(msg));
socket.on('systemMessage', (msg) => addMessage({ text: msg, username: 'System' }));

// Join default room on load
socket.emit('joinRoom', currentRoom, (history) => {
  chatBox.innerHTML = '';
  history.forEach(m => addMessage(m));
});
