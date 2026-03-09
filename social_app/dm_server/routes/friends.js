const express = require('express');
const { pool } = require('../db');

const router = express.Router();

function getStatusPriority(status) {
  if (status === 'accepted') return 3;
  if (status === 'pending') return 2;
  if (status === 'rejected') return 1;
  return 0;
}

async function getFriendRelation(currentUserId, targetUserId) {
  const sql = `
    SELECT id, requester_id, receiver_id, status, created_at
    FROM friends
    WHERE
      (requester_id = ? AND receiver_id = ?)
      OR
      (requester_id = ? AND receiver_id = ?)
    ORDER BY created_at DESC
  `;

  const [relations] = await pool.execute(sql, [currentUserId, targetUserId, targetUserId, currentUserId]);

  let friendStatus = 'none';
  let requestId = null;
  let statusPriority = 0;

  relations.forEach((rel) => {
    const p = getStatusPriority(rel.status);
    if (p < statusPriority) {
      return;
    }

    statusPriority = p;
    requestId = Number(rel.id);

    if (rel.status === 'accepted') {
      friendStatus = 'friends';
    } else if (rel.status === 'pending') {
      friendStatus = Number(rel.requester_id) === currentUserId ? 'request_sent' : 'incoming_request';
    } else {
      friendStatus = 'rejected';
    }
  });

  return { friendStatus, requestId };
}

async function mapUsersWithFriendState(currentUserId, users) {
  return Promise.all(users.map(async (user) => {
    const relation = await getFriendRelation(currentUserId, Number(user.id));
    return {
      id: user.id,
      username: user.username,
      friend_status: relation.friendStatus,
      request_id: relation.requestId
    };
  }));
}

router.get('/users', async (req, res) => {
  try {
    const currentUserId = Number(req.query.currentUserId || 0);
    if (!currentUserId) {
      return res.status(400).json({ error: 'currentUserId is required' });
    }

    const [users] = await pool.execute('SELECT id, username FROM users WHERE id <> ? ORDER BY username ASC', [currentUserId]);
    const mapped = await mapUsersWithFriendState(currentUserId, users);
    return res.json(mapped);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to load users' });
  }
});

router.get('/search-users', async (req, res) => {
  try {
    const currentUserId = Number(req.query.currentUserId || 0);
    const query = String(req.query.q || '').trim();

    if (!currentUserId) {
      return res.status(400).json({ error: 'currentUserId is required' });
    }

    const [users] = await pool.execute(
      `SELECT id, username FROM users WHERE id <> ? AND username LIKE ? ORDER BY username ASC`,
      [currentUserId, `%${query}%`]
    );

    const mapped = await mapUsersWithFriendState(currentUserId, users);
    return res.json(mapped);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to search users' });
  }
});

router.get('/profile/:username', async (req, res) => {
  try {
    const currentUserId = Number(req.query.currentUserId || 0);
    const username = String(req.params.username || '').trim();

    if (!currentUserId || username === '') {
      return res.status(400).json({ error: 'currentUserId and username are required' });
    }

    const [users] = await pool.execute('SELECT id, username FROM users WHERE username = ? LIMIT 1', [username]);
    if (users.length === 0) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    const profileUser = users[0];
    const isSelf = Number(profileUser.id) === currentUserId;
    let relation = { friendStatus: 'self', requestId: null };

    if (!isSelf) {
      relation = await getFriendRelation(currentUserId, Number(profileUser.id));
    }

    return res.json({
      id: profileUser.id,
      username: profileUser.username,
      is_self: isSelf,
      friend_status: relation.friendStatus,
      request_id: relation.requestId
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to load profile' });
  }
});

router.get('/friends', async (req, res) => {
  try {
    const currentUserId = Number(req.query.currentUserId || 0);
    if (!currentUserId) {
      return res.status(400).json({ error: 'currentUserId is required' });
    }

    const sql = `
      SELECT u.id, u.username
      FROM friends f
      INNER JOIN users u ON u.id =
        CASE
          WHEN f.requester_id = ? THEN f.receiver_id
          ELSE f.requester_id
        END
      WHERE (f.requester_id = ? OR f.receiver_id = ?)
        AND f.status = 'accepted'
      ORDER BY u.username ASC
    `;

    const [rows] = await pool.execute(sql, [currentUserId, currentUserId, currentUserId]);
    return res.json(rows);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to load friends' });
  }
});

router.get('/friend-requests', async (req, res) => {
  try {
    const currentUserId = Number(req.query.currentUserId || 0);
    if (!currentUserId) {
      return res.status(400).json({ error: 'currentUserId is required' });
    }

    const sql = `
      SELECT f.id, f.requester_id, f.receiver_id, f.status, f.created_at, u.username AS requester_username
      FROM friends f
      INNER JOIN users u ON u.id = f.requester_id
      WHERE f.receiver_id = ? AND f.status = 'pending'
      ORDER BY f.created_at DESC
    `;

    const [rows] = await pool.execute(sql, [currentUserId]);
    return res.json(rows);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to load friend requests' });
  }
});

router.post('/friend-request', async (req, res) => {
  try {
    const requesterId = Number(req.body.requester_id || 0);
    const receiverId = Number(req.body.receiver_id || 0);

    if (!requesterId || !receiverId || requesterId === receiverId) {
      return res.status(400).json({ error: 'Invalid requester_id/receiver_id' });
    }

    const existingSql = `
      SELECT id, status
      FROM friends
      WHERE
        (
          (requester_id = ? AND receiver_id = ?)
          OR
          (requester_id = ? AND receiver_id = ?)
        )
        AND status IN ('pending', 'accepted')
      LIMIT 1
    `;

    const [existing] = await pool.execute(existingSql, [requesterId, receiverId, receiverId, requesterId]);

    if (existing.length > 0) {
      if (existing[0].status === 'pending') {
        return res.status(409).json({ error: 'Friend request is already pending.' });
      }
      return res.status(409).json({ error: 'You are already friends.' });
    }

    await pool.execute('INSERT INTO friends (requester_id, receiver_id, status) VALUES (?, ?, ?)', [requesterId, receiverId, 'pending']);
    return res.status(201).json({ success: true, status: 'pending' });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to send friend request' });
  }
});

router.post('/friend-accept', async (req, res) => {
  try {
    const requestId = Number(req.body.request_id || 0);
    const currentUserId = Number(req.body.current_user_id || 0);

    if (!requestId || !currentUserId) {
      return res.status(400).json({ error: 'request_id and current_user_id are required' });
    }

    const [result] = await pool.execute(
      `UPDATE friends SET status = 'accepted' WHERE id = ? AND receiver_id = ? AND status = 'pending'`,
      [requestId, currentUserId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Friend request not found' });
    }

    return res.json({ success: true, status: 'accepted' });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to accept request' });
  }
});

router.post('/friend-reject', async (req, res) => {
  try {
    const requestId = Number(req.body.request_id || 0);
    const currentUserId = Number(req.body.current_user_id || 0);

    if (!requestId || !currentUserId) {
      return res.status(400).json({ error: 'request_id and current_user_id are required' });
    }

    const [result] = await pool.execute(
      `UPDATE friends SET status = 'rejected' WHERE id = ? AND receiver_id = ? AND status = 'pending'`,
      [requestId, currentUserId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Friend request not found' });
    }

    return res.json({ success: true, status: 'rejected' });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to reject request' });
  }
});

module.exports = router;
