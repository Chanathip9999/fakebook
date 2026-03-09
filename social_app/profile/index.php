<?php
require_once '../includes/auth.php';
require_login();
require_once '../includes/db.php';

$pageTitle = 'Profile';
$pathPrefix = '../';
$extraCssFiles = ['css/profile.css'];

$usernameFromPath = '';
if (isset($_GET['username'])) {
    $usernameFromPath = trim((string) $_GET['username']);
}

if ($usernameFromPath === '' && isset($_SERVER['PATH_INFO'])) {
    $usernameFromPath = trim((string) $_SERVER['PATH_INFO'], '/');
}

if ($usernameFromPath === '') {
    $requestPath = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
    if (is_string($requestPath) && preg_match('#/social_app/profile/([^/]+)$#', $requestPath, $matches)) {
        $usernameFromPath = trim((string) $matches[1]);
    }
}

$usernameFromPath = urldecode($usernameFromPath);
if ($usernameFromPath === '') {
    header('Location: ../users.php');
    exit;
}

$profileUserSql = 'SELECT id, username FROM users WHERE username = ? LIMIT 1';
$profileUserStmt = $conn->prepare($profileUserSql);
$profileUserStmt->bind_param('s', $usernameFromPath);
$profileUserStmt->execute();
$profileUser = $profileUserStmt->get_result()->fetch_assoc();
$profileUserStmt->close();

if (!$profileUser) {
    include '../includes/header.php';
    echo '<section class="card"><p>User not found.</p></section>';
    include '../includes/footer.php';
    exit;
}

$profileUserId = (int) $profileUser['id'];
$isSelf = ($profileUserId === (int) $_SESSION['user_id']);
$currentUserId = (int) $_SESSION['user_id'];
$pageTitle = $profileUser['username'] . ' Profile';

$friendStatus = 'none';
$friendRequestId = null;

if (!$isSelf) {
    $friendSql = 'SELECT id, requester_id, receiver_id, status
                  FROM friends
                  WHERE
                    (requester_id = ? AND receiver_id = ?)
                    OR
                    (requester_id = ? AND receiver_id = ?)
                  ORDER BY created_at DESC';
    $friendStmt = $conn->prepare($friendSql);
    $friendStmt->bind_param('iiii', $currentUserId, $profileUserId, $profileUserId, $currentUserId);
    $friendStmt->execute();
    $friendResult = $friendStmt->get_result();

    while ($row = $friendResult->fetch_assoc()) {
        $status = (string) $row['status'];

        if ($status === 'accepted') {
            $friendStatus = 'friends';
            $friendRequestId = (int) $row['id'];
            break;
        }

        if ($status === 'pending') {
            $friendRequestId = (int) $row['id'];
            $friendStatus = ((int) $row['requester_id'] === $currentUserId) ? 'request_sent' : 'incoming_request';
            break;
        }
    }

    $friendStmt->close();
}

$postsSql = 'SELECT id, content, image, created_at FROM posts WHERE user_id = ? ORDER BY created_at DESC';
$postsStmt = $conn->prepare($postsSql);
$postsStmt->bind_param('i', $profileUserId);
$postsStmt->execute();
$postsResult = $postsStmt->get_result();

include '../includes/header.php';
?>

<section class="card profile-hero">
    <div class="profile-avatar" aria-hidden="true">👤</div>
    <div>
        <h2><?php echo htmlspecialchars($profileUser['username']); ?></h2>
        <?php if ($isSelf): ?>
            <p class="profile-subtitle">Your Profile</p>
        <?php else: ?>
            <p class="profile-subtitle">User Profile</p>
        <?php endif; ?>
    </div>

    <?php if (!$isSelf): ?>
        <div id="profileFriendActions" class="profile-friend-actions">
            <?php if ($friendStatus === 'friends'): ?>
                <span class="friend-state-tag friends">Friends</span>
            <?php elseif ($friendStatus === 'request_sent'): ?>
                <span class="friend-state-tag pending">Request Sent</span>
            <?php elseif ($friendStatus === 'incoming_request' && $friendRequestId !== null): ?>
                <button type="button" class="profile-action-btn" data-action="accept" data-request-id="<?php echo $friendRequestId; ?>">Accept</button>
                <button type="button" class="profile-action-btn reject" data-action="reject" data-request-id="<?php echo $friendRequestId; ?>">Reject</button>
            <?php else: ?>
                <button type="button" class="profile-action-btn" data-action="add">Add Friend</button>
            <?php endif; ?>
        </div>
    <?php endif; ?>
</section>

<section class="profile-posts">
    <h3>Posts</h3>

    <?php if ($postsResult->num_rows === 0): ?>
        <div class="card">
            <p>No posts yet.</p>
        </div>
    <?php else: ?>
        <?php while ($post = $postsResult->fetch_assoc()): ?>
            <article class="card profile-post-card">
                <div class="post-meta-time"><?php echo htmlspecialchars($post['created_at']); ?></div>
                <p class="profile-post-content"><?php echo nl2br(htmlspecialchars($post['content'])); ?></p>
                <?php if (!empty($post['image'])): ?>
                    <img class="profile-post-image" src="../uploads/<?php echo htmlspecialchars($post['image']); ?>" alt="Post image">
                <?php endif; ?>
            </article>
        <?php endwhile; ?>
    <?php endif; ?>
</section>

<?php $postsStmt->close(); ?>

<script>
window.PROFILE_CONFIG = {
    currentUserId: <?php echo $currentUserId; ?>,
    profileUserId: <?php echo $profileUserId; ?>,
    profileUsername: <?php echo json_encode($profileUser['username']); ?>,
    isSelf: <?php echo $isSelf ? 'true' : 'false'; ?>,
    friendStatus: <?php echo json_encode($friendStatus); ?>,
    requestId: <?php echo $friendRequestId !== null ? (int) $friendRequestId : 'null'; ?>,
    apiBaseUrl: 'https://f839-223-205-127-149.ngrok-free.app/api'
};
</script>
<script src="../js/profile.js"></script>

<?php include '../includes/footer.php'; ?>
