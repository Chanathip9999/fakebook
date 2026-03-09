<?php
require_once 'includes/auth.php';
require_login();

$pageTitle = 'Direct Messages';
$extraCssFiles = ['css/chat.css'];

include 'includes/header.php';
?>

<section class="card chat-page-card">
    <h2>Direct Messages</h2>
    <p class="chat-subtitle">1-to-1 chat in real-time (Messenger style).</p>

    <div class="chat-layout">
        <aside class="chat-users-panel">
            <div class="chat-panel-head">
                <h3>Friends</h3>
                <button type="button" id="createGroupBtn" class="create-group-btn">Create Group</button>
            </div>
            <ul id="usersList" class="users-list"></ul>

            <h3 class="groups-heading">Groups</h3>
            <ul id="groupsList" class="users-list groups-list"></ul>

            <form id="createGroupForm" class="create-group-form" style="display: none;" autocomplete="off">
                <label for="groupNameInput">Group Name</label>
                <input type="text" id="groupNameInput" placeholder="Enter group name" required>
                <label>Select Friends</label>
                <div id="groupMembersSelect" class="group-members-select"></div>
                <div class="group-form-actions">
                    <button type="submit">Create</button>
                    <button type="button" id="cancelGroupBtn" class="secondary-btn">Cancel</button>
                </div>
            </form>
        </aside>

        <section class="chat-main-panel">
            <div id="chatHeader" class="chat-header">Select a user to start chatting</div>
            <div id="chatModeBadge" class="chat-mode-badge"></div>
            <div id="chatRestrictionMessage" class="chat-restriction-message"></div>
            <div id="messagesContainer" class="messages-container"></div>

            <form id="messageForm" class="message-form" autocomplete="off">
                <input type="text" id="messageInput" placeholder="Type a message..." required>
                <button type="submit">Send</button>
            </form>
        </section>
    </div>
</section>

<script>
window.CHAT_CONFIG = {
    currentUserId: <?php echo (int) $_SESSION['user_id']; ?>,
    currentUsername: <?php echo json_encode($_SESSION['username'] ?? ''); ?>,
    apiBaseUrl: 'https://f839-223-205-127-149.ngrok-free.app/api',
    socketUrl: 'https://f839-223-205-127-149.ngrok-free.app'
};
</script>
<script src="https://f839-223-205-127-149.ngrok-free.app/socket.io/socket.io.js"></script>
<script src="js/chat.js"></script>

<?php include 'includes/footer.php'; ?>
