<?php
// Shared page header
if (!isset($pageTitle)) {
    $pageTitle = 'Social App';
}

if (!isset($pathPrefix)) {
    $pathPrefix = '';
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?php echo htmlspecialchars($pageTitle); ?></title>
    <link rel="stylesheet" href="<?php echo htmlspecialchars($pathPrefix . 'css/style.css'); ?>">
    <?php if (isset($extraCssFiles) && is_array($extraCssFiles)): ?>
        <?php foreach ($extraCssFiles as $cssFile): ?>
            <link rel="stylesheet" href="<?php echo htmlspecialchars($pathPrefix . ltrim($cssFile, '/')); ?>">
        <?php endforeach; ?>
    <?php endif; ?>
</head>
<body>
<header class="site-header">
    <div class="container header-inner">
        <h1 class="logo">Social App</h1>
        <nav>
            <?php if (isset($_SESSION['user_id'])): ?>
                <a href="<?php echo htmlspecialchars($pathPrefix . 'home.php'); ?>">Home</a>
                <a href="<?php echo htmlspecialchars($pathPrefix . 'users.php'); ?>">People</a>
                <a href="<?php echo htmlspecialchars($pathPrefix . 'friend_requests.php'); ?>">Friend Requests</a>
                <a href="<?php echo htmlspecialchars($pathPrefix . 'chat.php'); ?>">Chat</a>
                <a href="<?php echo htmlspecialchars($pathPrefix . 'logout.php'); ?>">Logout</a>
            <?php else: ?>
                <a href="<?php echo htmlspecialchars($pathPrefix . 'login.php'); ?>">Login</a>
                <a href="<?php echo htmlspecialchars($pathPrefix . 'register.php'); ?>">Register</a>
            <?php endif; ?>
        </nav>
    </div>
</header>
<main class="container">
