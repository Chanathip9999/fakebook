(function () {
    const config = window.FRIENDS_CONFIG || {};
    const currentUserId = Number(config.currentUserId || 0);
    const apiBaseUrl = config.apiBaseUrl || 'http://localhost:3001/api';
    const usersGridEl = document.getElementById('usersGrid');
    const userSearchInputEl = document.getElementById('userSearchInput');
    const searchUsersBtnEl = document.getElementById('searchUsersBtn');
    let searchTimer = null;
    const apiHeaders = { 'ngrok-skip-browser-warning': 'true' };

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    if (userSearchInputEl) {
        userSearchInputEl.addEventListener('input', () => {
            if (searchTimer) {
                clearTimeout(searchTimer);
            }

            searchTimer = setTimeout(() => {
                loadUsers().catch(() => {
                    usersGridEl.innerHTML = '<div class="empty-box">Failed to load users.</div>';
                });
            }, 250);
        });
    }

    if (searchUsersBtnEl) {
        searchUsersBtnEl.addEventListener('click', () => {
            loadUsers().catch(() => {
                usersGridEl.innerHTML = '<div class="empty-box">Failed to load users.</div>';
            });
        });
    }

    function statusLabel(status) {
        if (status === 'friends') return 'Friends';
        if (status === 'request_sent') return 'Request Sent';
        if (status === 'incoming_request') return 'Sent you a request';
        if (status === 'rejected') return 'Request Rejected';
        return 'Not friends yet';
    }

    function buttonState(status) {
        if (status === 'friends') {
            return { text: 'Friends', className: 'friend-btn friends', disabled: true };
        }
        if (status === 'request_sent' || status === 'incoming_request') {
            return { text: 'Request Sent', className: 'friend-btn pending', disabled: true };
        }
        return { text: 'Add Friend', className: 'friend-btn', disabled: false };
    }

    function profileUrl(username) {
        return `profile/${encodeURIComponent(username)}`;
    }

    async function sendFriendRequest(receiverId) {
        const res = await fetch(`${apiBaseUrl}/friend-request`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...apiHeaders },
            body: JSON.stringify({ requester_id: currentUserId, receiver_id: receiverId })
        });

        if (!res.ok) {
            const error = await res.json().catch(() => ({}));
            alert(error.error || 'Cannot send friend request');
            return false;
        }

        return true;
    }

    async function loadUsers() {
        const query = userSearchInputEl ? userSearchInputEl.value.trim() : '';
        const endpoint = query === ''
            ? `${apiBaseUrl}/users?currentUserId=${currentUserId}`
            : `${apiBaseUrl}/search-users?currentUserId=${currentUserId}&q=${encodeURIComponent(query)}`;

        const res = await fetch(endpoint, { headers: apiHeaders });
        const users = await res.json();

        usersGridEl.innerHTML = '';

        if (!Array.isArray(users) || users.length === 0) {
            usersGridEl.innerHTML = '<div class="empty-box">No users found.</div>';
            return;
        }

        users.forEach((user) => {
            const card = document.createElement('article');
            card.className = 'user-card';

            const state = buttonState(user.friend_status);
            const userProfileUrl = profileUrl(user.username);

            card.innerHTML = `
                <div class="user-main">
                    <a href="${userProfileUrl}" class="user-avatar" aria-label="View profile of ${escapeHtml(user.username)}">👤</a>
                    <div>
                        <a href="${userProfileUrl}" class="user-name">${escapeHtml(user.username)}</a>
                        <div class="friend-status">${escapeHtml(statusLabel(user.friend_status))}</div>
                    </div>
                </div>
                <div class="user-actions">
                    <a href="${userProfileUrl}" class="view-profile-btn">View Profile</a>
                    <button type="button" class="${state.className}" ${state.disabled ? 'disabled' : ''}>${state.text}</button>
                </div>
            `;

            const btn = card.querySelector('button');
            if (!state.disabled) {
                btn.addEventListener('click', async () => {
                    const ok = await sendFriendRequest(Number(user.id));
                    if (ok) {
                        loadUsers();
                    }
                });
            }

            usersGridEl.appendChild(card);
        });
    }

    loadUsers().catch(() => {
        usersGridEl.innerHTML = '<div class="empty-box">Failed to load users.</div>';
    });
})();
