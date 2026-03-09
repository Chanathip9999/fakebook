const express = require('express');
const { pool, areFriends } = require('../db');

const router = express.Router();

// Get chat history between two users (oldest first)
router.get('/messages/:otherUserId', async (req, res) => {
  try {
    const currentUserId = Number(req.query.currentUserId || 0);
    const otherUserId = Number(req.params.otherUserId || 0);

    if (!currentUserId || !otherUserId) {
      return res.status(400).json({ error: 'currentUserId and otherUserId are required' });
    }

    const canChat = await areFriends(currentUserId, otherUserId);
    if (!canChat) {
      return res.status(403).json({ error: 'You must be friends to view messages' });
    }

    const sql = `
      SELECT
        m.id,
        m.sender_id,
        m.receiver_id,
        m.message,
        m.created_at,
        su.username AS sender_username,
        ru.username AS receiver_username
      FROM messages m
      INNER JOIN users su ON m.sender_id = su.id
      INNER JOIN users ru ON m.receiver_id = ru.id
      WHERE
        (m.sender_id = ? AND m.receiver_id = ?)
        OR
        (m.sender_id = ? AND m.receiver_id = ?)
      ORDER BY m.created_at ASC
    `;

    const [rows] = await pool.execute(sql, [
      currentUserId,
      otherUserId,
      otherUserId,
      currentUserId
    ]);

    return res.json(rows);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to load messages' });
  }
});

// Send a new message
router.post('/messages', async (req, res) => {
  try {
    const senderId = Number(req.body.sender_id || 0);
    const receiverId = Number(req.body.receiver_id || 0);
    const message = String(req.body.message || '').trim();

    if (!senderId || !receiverId || message === '') {
      return res.status(400).json({ error: 'sender_id, receiver_id and message are required' });
    }

    const canChat = await areFriends(senderId, receiverId);
    if (!canChat) {
      return res.status(403).json({ error: 'You must be friends to send messages.' });
    }

    const insertSql = 'INSERT INTO messages (sender_id, receiver_id, message) VALUES (?, ?, ?)';
    const [result] = await pool.execute(insertSql, [senderId, receiverId, message]);

    const [rows] = await pool.execute(
      `
      SELECT
        m.id,
        m.sender_id,
        m.receiver_id,
        m.message,
        m.created_at,
        su.username AS sender_username,
        ru.username AS receiver_username
      FROM messages m
      INNER JOIN users su ON m.sender_id = su.id
      INNER JOIN users ru ON m.receiver_id = ru.id
      WHERE m.id = ?
      LIMIT 1
      `,
      [result.insertId]
    );

    return res.status(201).json(rows[0]);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to send message' });
  }
});

module.exports = router;
