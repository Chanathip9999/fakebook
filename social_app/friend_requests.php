<?php
require_once 'includes/auth.php';
require_login();

$pageTitle = 'Friend Requests';
$extraCssFiles = ['css/friends.css'];

include 'includes/header.php';
?>

<section class="card requests-page-card">
    <h2>Friend Requests</h2>
    <p class="people-subtitle">Accept or reject incoming friend requests.</p>

    <div id="requestsList" class="requests-list"></div>
</section>

<script>
window.FRIEND_REQUESTS_CONFIG = {
    currentUserId: <?php echo (int) $_SESSION['user_id']; ?>,
    apiBaseUrl: 'https://f839-223-205-127-149.ngrok-free.app/api'
};
</script>
<script src="js/friend_requests.js"></script>

<?php include 'includes/footer.php'; ?>
