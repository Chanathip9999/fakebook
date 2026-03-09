<?php
require_once 'includes/auth.php';
require_login();
require_once 'includes/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: home.php');
    exit;
}

$content = trim($_POST['content'] ?? '');
$userId = (int) $_SESSION['user_id'];
$imageName = null;

if ($content === '' && (!isset($_FILES['image']) || $_FILES['image']['error'] === UPLOAD_ERR_NO_FILE)) {
    header('Location: home.php?error=Post%20content%20or%20image%20is%20required');
    exit;
}

// Optional image upload handling
if (isset($_FILES['image']) && $_FILES['image']['error'] !== UPLOAD_ERR_NO_FILE) {
    if ($_FILES['image']['error'] !== UPLOAD_ERR_OK) {
        header('Location: home.php?error=Image%20upload%20failed');
        exit;
    }

    $allowedMimeTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    $fileTmpPath = $_FILES['image']['tmp_name'];
    $detectedMime = mime_content_type($fileTmpPath);

    if (!in_array($detectedMime, $allowedMimeTypes, true)) {
        header('Location: home.php?error=Only%20JPG,%20PNG,%20GIF,%20WEBP%20are%20allowed');
        exit;
    }

    $extension = strtolower(pathinfo($_FILES['image']['name'], PATHINFO_EXTENSION));
    $safeExtension = preg_replace('/[^a-z0-9]/', '', $extension);
    $imageName = 'post_' . $userId . '_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $safeExtension;
    $destination = __DIR__ . '/uploads/' . $imageName;

    if (!move_uploaded_file($fileTmpPath, $destination)) {
        header('Location: home.php?error=Could%20not%20save%20uploaded%20image');
        exit;
    }
}

// Insert new post into database with prepared statement
$sql = 'INSERT INTO posts (user_id, content, image) VALUES (?, ?, ?)';
$stmt = $conn->prepare($sql);
$stmt->bind_param('iss', $userId, $content, $imageName);

if ($stmt->execute()) {
    header('Location: home.php?success=Post%20created%20successfully');
    exit;
}

header('Location: home.php?error=Failed%20to%20create%20post');
exit;
