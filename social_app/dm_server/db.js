const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'social_app',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4'
});

async function initMessagesTable() {
  const sql = `
    CREATE TABLE IF NOT EXISTS messages (
      id INT AUTO_INCREMENT PRIMARY KEY,
      sender_id INT NOT NULL,
      receiver_id INT NOT NULL,
      message TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_messages_sender
        FOREIGN KEY (sender_id) REFERENCES users(id)
        ON DELETE CASCADE,
      CONSTRAINT fk_messages_receiver
        FOREIGN KEY (receiver_id) REFERENCES users(id)
        ON DELETE CASCADE
    ) ENGINE=InnoDB
  `;

  await pool.query(sql);
}

async function initGroupsTables() {
  const groupsSql = `
    CREATE TABLE IF NOT EXISTS groups (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      creator_id INT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_groups_creator
        FOREIGN KEY (creator_id) REFERENCES users(id)
        ON DELETE CASCADE
    ) ENGINE=InnoDB
  `;

  const membersSql = `
    CREATE TABLE IF NOT EXISTS group_members (
      id INT AUTO_INCREMENT PRIMARY KEY,
      group_id INT NOT NULL,
      user_id INT NOT NULL,
      CONSTRAINT fk_group_members_group
        FOREIGN KEY (group_id) REFERENCES groups(id)
        ON DELETE CASCADE,
      CONSTRAINT fk_group_members_user
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE CASCADE,
      UNIQUE KEY uniq_group_user (group_id, user_id)
    ) ENGINE=InnoDB
  `;

  const messagesSql = `
    CREATE TABLE IF NOT EXISTS group_messages (
      id INT AUTO_INCREMENT PRIMARY KEY,
      group_id INT NOT NULL,
      sender_id INT NOT NULL,
      message TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_group_messages_group
        FOREIGN KEY (group_id) REFERENCES groups(id)
        ON DELETE CASCADE,
      CONSTRAINT fk_group_messages_sender
        FOREIGN KEY (sender_id) REFERENCES users(id)
        ON DELETE CASCADE
    ) ENGINE=InnoDB
  `;

  await pool.query(groupsSql);
  await pool.query(membersSql);
  await pool.query(messagesSql);
}

async function initFriendsTable() {
  const sql = `
    CREATE TABLE IF NOT EXISTS friends (
      id INT AUTO_INCREMENT PRIMARY KEY,
      requester_id INT NOT NULL,
      receiver_id INT NOT NULL,
      status ENUM('pending', 'accepted', 'rejected') NOT NULL DEFAULT 'pending',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_friends_requester
        FOREIGN KEY (requester_id) REFERENCES users(id)
        ON DELETE CASCADE,
      CONSTRAINT fk_friends_receiver
        FOREIGN KEY (receiver_id) REFERENCES users(id)
        ON DELETE CASCADE
    ) ENGINE=InnoDB
  `;

  await pool.query(sql);
}

async function areFriends(userA, userB) {
  const sql = `
    SELECT id
    FROM friends
    WHERE status = 'accepted'
      AND (
        (requester_id = ? AND receiver_id = ?)
        OR
        (requester_id = ? AND receiver_id = ?)
      )
    LIMIT 1
  `;

  const [rows] = await pool.execute(sql, [userA, userB, userB, userA]);
  return rows.length > 0;
}

async function isGroupMember(groupId, userId) {
  const sql = 'SELECT id FROM group_members WHERE group_id = ? AND user_id = ? LIMIT 1';
  const [rows] = await pool.execute(sql, [groupId, userId]);
  return rows.length > 0;
}

module.exports = {
  pool,
  initMessagesTable,
  initFriendsTable,
  initGroupsTables,
  areFriends,
  isGroupMember
};
