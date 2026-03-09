const express = require('express');
const { pool, areFriends, isGroupMember } = require('../db');

const router = express.Router();

router.post('/create-group', async (req, res) => {
  const connection = await pool.getConnection();

  try {
    const creatorId = Number(req.body.creator_id || 0);
    const groupName = String(req.body.name || '').trim();
    const memberIds = Array.isArray(req.body.member_ids)
      ? req.body.member_ids.map((id) => Number(id)).filter((id) => id > 0)
      : [];

    if (!creatorId || groupName === '') {
      return res.status(400).json({ error: 'creator_id and group name are required' });
    }

    const uniqueMembers = [...new Set(memberIds.filter((id) => id !== creatorId))];

    for (const memberId of uniqueMembers) {
      const ok = await areFriends(creatorId, memberId);
      if (!ok) {
        return res.status(403).json({ error: 'You can add only accepted friends to a group.' });
      }
    }

    await connection.beginTransaction();

    const [groupResult] = await connection.execute(
      'INSERT INTO groups (name, creator_id) VALUES (?, ?)',
      [groupName, creatorId]
    );

    const groupId = Number(groupResult.insertId);

    await connection.execute(
      'INSERT INTO group_members (group_id, user_id) VALUES (?, ?)',
      [groupId, creatorId]
    );

    for (const memberId of uniqueMembers) {
      await connection.execute(
        'INSERT INTO group_members (group_id, user_id) VALUES (?, ?)',
        [groupId, memberId]
      );
    }

    await connection.commit();

    return res.status(201).json({
      success: true,
      group: {
        id: groupId,
        name: groupName,
        creator_id: creatorId
      }
    });
  } catch (error) {
    try {
      await connection.rollback();
    } catch (_ignored) {
      // ignore rollback errors
    }
    return res.status(500).json({ error: 'Failed to create group' });
  } finally {
    connection.release();
  }
});

router.get('/groups', async (req, res) => {
  try {
    const currentUserId = Number(req.query.currentUserId || 0);
    if (!currentUserId) {
      return res.status(400).json({ error: 'currentUserId is required' });
    }

    const sql = `
      SELECT g.id, g.name, g.creator_id, g.created_at
      FROM groups g
      INNER JOIN group_members gm ON gm.group_id = g.id
      WHERE gm.user_id = ?
      ORDER BY g.created_at DESC
    `;

    const [rows] = await pool.execute(sql, [currentUserId]);
    return res.json(rows);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to load groups' });
  }
});

router.get('/group-messages/:groupId', async (req, res) => {
  try {
    const currentUserId = Number(req.query.currentUserId || 0);
    const groupId = Number(req.params.groupId || 0);

    if (!currentUserId || !groupId) {
      return res.status(400).json({ error: 'currentUserId and groupId are required' });
    }

    const canView = await isGroupMember(groupId, currentUserId);
    if (!canView) {
      return res.status(403).json({ error: 'You are not a member of this group.' });
    }

    const sql = `
      SELECT gm.id, gm.group_id, gm.sender_id, gm.message, gm.created_at, u.username AS sender_username
      FROM group_messages gm
      INNER JOIN users u ON gm.sender_id = u.id
      WHERE gm.group_id = ?
      ORDER BY gm.created_at ASC
    `;

    const [rows] = await pool.execute(sql, [groupId]);
    return res.json(rows);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to load group messages' });
  }
});

router.post('/group-message', async (req, res) => {
  try {
    const groupId = Number(req.body.group_id || 0);
    const senderId = Number(req.body.sender_id || 0);
    const message = String(req.body.message || '').trim();

    if (!groupId || !senderId || message === '') {
      return res.status(400).json({ error: 'group_id, sender_id and message are required' });
    }

    const canSend = await isGroupMember(groupId, senderId);
    if (!canSend) {
      return res.status(403).json({ error: 'You are not a member of this group.' });
    }

    const [result] = await pool.execute(
      'INSERT INTO group_messages (group_id, sender_id, message) VALUES (?, ?, ?)',
      [groupId, senderId, message]
    );

    const [rows] = await pool.execute(
      `
      SELECT gm.id, gm.group_id, gm.sender_id, gm.message, gm.created_at, u.username AS sender_username
      FROM group_messages gm
      INNER JOIN users u ON gm.sender_id = u.id
      WHERE gm.id = ?
      LIMIT 1
      `,
      [result.insertId]
    );

    return res.status(201).json(rows[0]);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to send group message' });
  }
});

module.exports = router;
