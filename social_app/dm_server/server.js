require('dotenv').config();

const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');

const { initMessagesTable, initFriendsTable, initGroupsTables, areFriends, isGroupMember } = require('./db');
const friendRoutes = require('./routes/friends');
const groupRoutes = require('./routes/groups');
const messageRoutes = require('./routes/messages');

const app = express();
const server = http.createServer(app);

const allowedOrigins = [
  process.env.ALLOWED_ORIGIN || 'http://localhost',
  'http://127.0.0.1:50750'
];

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(new Error('Not allowed by CORS'));
  }
}));
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api', messageRoutes);
app.use('/api', friendRoutes);
app.use('/api', groupRoutes);

const io = new Server(server, {
  cors: {
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error('Not allowed by CORS'));
    }
  }
});

// User joins room by user id for private message routing
io.on('connection', (socket) => {
  socket.on('join', (userId) => {
    const safeUserId = Number(userId || 0);
    if (safeUserId > 0) {
      socket.join(`user_${safeUserId}`);
    }
  });

  socket.on('join_group', async (groupId, userId) => {
    const safeGroupId = Number(groupId || 0);
    const safeUserId = Number(userId || 0);
    if (!safeGroupId || !safeUserId) {
      return;
    }

    const canJoin = await isGroupMember(safeGroupId, safeUserId);
    if (!canJoin) {
      return;
    }

    socket.join(`group_${safeGroupId}`);
  });

  socket.on('send_private_message', async (payload) => {
    const senderId = Number(payload.sender_id || 0);
    const receiverId = Number(payload.receiver_id || 0);
    const message = String(payload.message || '').trim();

    if (!senderId || !receiverId || message === '') {
      return;
    }

    const canChat = await areFriends(senderId, receiverId);
    if (!canChat) {
      return;
    }

    // Real-time delivery to receiver and sender room (for multi-tab sync)
    io.to(`user_${receiverId}`).emit('receive_private_message', payload);
    io.to(`user_${senderId}`).emit('receive_private_message', payload);
  });

  socket.on('send_group_message', async (payload) => {
    const groupId = Number(payload.group_id || 0);
    const senderId = Number(payload.sender_id || 0);
    const message = String(payload.message || '').trim();

    if (!groupId || !senderId || message === '') {
      return;
    }

    const canSend = await isGroupMember(groupId, senderId);
    if (!canSend) {
      return;
    }

    io.to(`group_${groupId}`).emit('receive_group_message', payload);
  });
});

const port = Number(process.env.PORT || 3001);

Promise.all([initMessagesTable(), initFriendsTable(), initGroupsTables()])
  .then(() => {
    server.listen(port, () => {
      console.log(`DM server running on http://localhost:${port}`);
    });
  })
  .catch((error) => {
    console.error('Failed to initialize DM server:', error.message);
    process.exit(1);
  });
