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
  } else {
    div.innerHTML = `<strong>${msg.username}:</strong> ${msg.text}`;
  }
  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
}

// Handle send message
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

    // Close sidebar on mobile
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
