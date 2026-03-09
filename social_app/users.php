<?php
require_once 'includes/auth.php';
require_login();

$pageTitle = 'People';
$extraCssFiles = ['css/friends.css'];

include 'includes/header.php';
?>

<section class="card people-page-card">
    <h2>People</h2>
    <p class="people-subtitle">Send friend requests before starting a direct message.</p>

    <label for="userSearchInput">Search Users</label>
    <div class="user-search-row">
        <input type="text" id="userSearchInput" placeholder="Search by username..." autocomplete="off">
        <button type="button" id="searchUsersBtn" class="search-users-btn">Search</button>
    </div>

    <div id="usersGrid" class="users-grid"></div>
</section>

<script>
window.FRIENDS_CONFIG = {
    currentUserId: <?php echo (int) $_SESSION['user_id']; ?>,
    apiBaseUrl: 'https://f839-223-205-127-149.ngrok-free.app/api'
};
</script>
<script src="js/users.js"></script>

<?php include 'includes/footer.php'; ?>
