const socket = io();
let currentRoom = "global";

// Elements
const roomList = document.getElementById("roomList");
const chatBox = document.getElementById("chatBox");
const messageInput = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");
const roomTitle = document.getElementById("roomTitle");
const sidebar = document.getElementById("sidebar");
const menuBtn = document.getElementById("menuBtn");

// File upload elements
const uploadForm = document.getElementById("uploadForm");
const fileInput = document.getElementById("fileInput");

// Ask username
let username = prompt("Enter your name:") || "Anonymous";
socket.emit("setUsername", username);

// Function to render messages
function addMessage(msg, type = "user") {
  const div = document.createElement("div");
  div.classList.add("message");

  if (type === "system") {
    div.classList.add("system");
    div.textContent = msg;
  } else if (msg.type === "file" && msg.fileUrl) {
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

// Handle send text message
sendBtn.addEventListener("click", () => {
  const text = messageInput.value.trim();
  if (text) {
    socket.emit("chatMessage", text);
    messageInput.value = "";
  }
});

messageInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") sendBtn.click();
});

// Handle file upload
uploadForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const file = fileInput.files[0];
  if (!file) return;

  const formData = new FormData();
  formData.append('file', file);

  try {
    const res = await fetch('/upload', { method: 'POST', body: formData });
    const data = await res.json();
    if (data.url) {
      socket.emit("chatMessage", { type: 'file', url: data.url });
    }
    fileInput.value = "";
  } catch (err) {
    console.error("File upload failed:", err);
  }
});

// Switch room
roomList.addEventListener("click", (e) => {
  if (e.target.tagName === "LI") {
    document.querySelectorAll("#roomList li").forEach(li => li.classList.remove("active"));
    e.target.classList.add("active");

    currentRoom = e.target.dataset.room;
    roomTitle.textContent = e.target.textContent;

    socket.emit("joinRoom", currentRoom, (history) => {
      chatBox.innerHTML = "";
      history.forEach(m => addMessage(m));
    });

    sidebar.classList.remove("active");
  }
});

// Sidebar toggle (for mobile)
menuBtn.addEventListener("click", () => {
  sidebar.classList.toggle("active");
});

// Socket.io events
socket.on("chatMessage", (msg) => addMessage(msg));
socket.on("systemMessage", (msg) => addMessage(msg, "system"));

// Join default room on load
socket.emit("joinRoom", currentRoom, (history) => {
  chatBox.innerHTML = "";
  history.forEach(m => addMessage(m));
});
