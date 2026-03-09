<?php
require_once 'includes/auth.php';
require_login();
require_once 'includes/db.php';

$isAjax = (
    (isset($_SERVER['HTTP_X_REQUESTED_WITH']) && strtolower($_SERVER['HTTP_X_REQUESTED_WITH']) === 'xmlhttprequest') ||
    (isset($_SERVER['HTTP_ACCEPT']) && strpos($_SERVER['HTTP_ACCEPT'], 'application/json') !== false)
);

function respond_comment_result($isAjax, $success, $message, $payload = [])
{
    if ($isAjax) {
        header('Content-Type: application/json; charset=UTF-8');
        http_response_code($success ? 200 : 400);
        echo json_encode(array_merge(['success' => $success, 'message' => $message], $payload));
        exit;
    }

    $queryKey = $success ? 'success' : 'error';
    header('Location: home.php?' . $queryKey . '=' . urlencode($message));
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: home.php');
    exit;
}

$userId = (int) $_SESSION['user_id'];
$postId = (int) ($_POST['post_id'] ?? 0);
$commentText = trim($_POST['comment_text'] ?? '');

if ($postId <= 0 || $commentText === '') {
    respond_comment_result($isAjax, false, 'Comment cannot be empty');
}

// Validate that the target post exists
$checkPostSql = 'SELECT id FROM posts WHERE id = ? LIMIT 1';
$checkPostStmt = $conn->prepare($checkPostSql);
$checkPostStmt->bind_param('i', $postId);
$checkPostStmt->execute();
$checkPostStmt->store_result();

if ($checkPostStmt->num_rows === 0) {
    $checkPostStmt->close();
    respond_comment_result($isAjax, false, 'Post not found');
}
$checkPostStmt->close();

// Insert comment with prepared statement
$insertCommentSql = 'INSERT INTO comments (post_id, user_id, comment_text) VALUES (?, ?, ?)';
$insertCommentStmt = $conn->prepare($insertCommentSql);
$insertCommentStmt->bind_param('iis', $postId, $userId, $commentText);

if ($insertCommentStmt->execute()) {
    $insertCommentStmt->close();

    $createdAt = date('Y-m-d H:i:s');
    respond_comment_result($isAjax, true, 'Comment added', [
        'post_id' => $postId,
        'user_id' => $userId,
        'username' => $_SESSION['username'] ?? 'You',
        'comment_text' => $commentText,
        'created_at' => $createdAt
    ]);
}

$insertCommentStmt->close();
respond_comment_result($isAjax, false, 'Failed to add comment');
