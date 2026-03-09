<?php
// Database connection file (update credentials to your MySQL setup)
$host = 'localhost';
$dbUser = 'root';
$dbPass = '';
$dbName = 'social_app';

$conn = new mysqli($host, $dbUser, $dbPass);

if ($conn->connect_error) {
    die('Database connection failed: ' . $conn->connect_error);
}

// Use UTF-8 for proper character handling
$conn->set_charset('utf8mb4');

// Create database if it does not exist, then select it
$createDbSql = "CREATE DATABASE IF NOT EXISTS `$dbName` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci";
if (!$conn->query($createDbSql)) {
    die('Database initialization failed: ' . $conn->error);
}

if (!$conn->select_db($dbName)) {
    die('Database selection failed: ' . $conn->error);
}

// Ensure required tables exist for first-time setup
$createUsersTableSql = "
    CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(50) NOT NULL UNIQUE,
        email VARCHAR(120) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB
";

$createGroupsTableSql = "
    CREATE TABLE IF NOT EXISTS `groups` (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        creator_id INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_groups_creator
            FOREIGN KEY (creator_id) REFERENCES users(id)
            ON DELETE CASCADE
    ) ENGINE=InnoDB
";

$createGroupMembersTableSql = "
    CREATE TABLE IF NOT EXISTS group_members (
        id INT AUTO_INCREMENT PRIMARY KEY,
        group_id INT NOT NULL,
        user_id INT NOT NULL,
        CONSTRAINT fk_group_members_group
            FOREIGN KEY (group_id) REFERENCES `groups`(id)
            ON DELETE CASCADE,
        CONSTRAINT fk_group_members_user
            FOREIGN KEY (user_id) REFERENCES users(id)
            ON DELETE CASCADE,
        UNIQUE KEY uniq_group_user (group_id, user_id)
    ) ENGINE=InnoDB
";

$createGroupMessagesTableSql = "
    CREATE TABLE IF NOT EXISTS group_messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        group_id INT NOT NULL,
        sender_id INT NOT NULL,
        message TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_group_messages_group
            FOREIGN KEY (group_id) REFERENCES `groups`(id)
            ON DELETE CASCADE,
        CONSTRAINT fk_group_messages_sender
            FOREIGN KEY (sender_id) REFERENCES users(id)
            ON DELETE CASCADE
    ) ENGINE=InnoDB
";

$createFriendsTableSql = "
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
";

$createCommentsTableSql = "
    CREATE TABLE IF NOT EXISTS comments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        post_id INT NOT NULL,
        user_id INT NOT NULL,
        comment_text TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_comments_post
            FOREIGN KEY (post_id) REFERENCES posts(id)
            ON DELETE CASCADE,
        CONSTRAINT fk_comments_user
            FOREIGN KEY (user_id) REFERENCES users(id)
            ON DELETE CASCADE
    ) ENGINE=InnoDB
";

$createPostsTableSql = "
    CREATE TABLE IF NOT EXISTS posts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        content TEXT,
        image VARCHAR(255) DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_posts_user
            FOREIGN KEY (user_id) REFERENCES users(id)
            ON DELETE CASCADE
    ) ENGINE=InnoDB
";

if (!$conn->query($createUsersTableSql)) {
    die('Users table initialization failed: ' . $conn->error);
}

if (!$conn->query($createPostsTableSql)) {
    die('Posts table initialization failed: ' . $conn->error);
}

if (!$conn->query($createCommentsTableSql)) {
    die('Comments table initialization failed: ' . $conn->error);
}

if (!$conn->query($createFriendsTableSql)) {
    die('Friends table initialization failed: ' . $conn->error);
}

if (!$conn->query($createGroupsTableSql)) {
    die('Groups table initialization failed: ' . $conn->error);
}

if (!$conn->query($createGroupMembersTableSql)) {
    die('Group members table initialization failed: ' . $conn->error);
}

if (!$conn->query($createGroupMessagesTableSql)) {
    die('Group messages table initialization failed: ' . $conn->error);
}
