(function () {
    const config = window.CHAT_CONFIG || {};
    const currentUserId = Number(config.currentUserId || 0);
    const currentUsername = config.currentUsername || 'You';
    const apiBaseUrl = config.apiBaseUrl || 'http://localhost:3001/api';
    const socketUrl = config.socketUrl || 'http://localhost:3001';

    const usersListEl = document.getElementById('usersList');
    const groupsListEl = document.getElementById('groupsList');
    const chatHeaderEl = document.getElementById('chatHeader');
    const chatModeBadgeEl = document.getElementById('chatModeBadge');
    const chatRestrictionMessageEl = document.getElementById('chatRestrictionMessage');
    const messagesContainerEl = document.getElementById('messagesContainer');
    const messageFormEl = document.getElementById('messageForm');
    const messageInputEl = document.getElementById('messageInput');
    const createGroupBtnEl = document.getElementById('createGroupBtn');
    const createGroupFormEl = document.getElementById('createGroupForm');
    const groupNameInputEl = document.getElementById('groupNameInput');
    const groupMembersSelectEl = document.getElementById('groupMembersSelect');
    const cancelGroupBtnEl = document.getElementById('cancelGroupBtn');
    const apiHeaders = { 'ngrok-skip-browser-warning': 'true' };

    let selectedUser = null;
    let selectedGroup = null;
    let friendsCache = [];

    const socket = io(socketUrl, { transports: ['websocket', 'polling'] });

    socket.on('connect', () => {
        socket.emit('join', currentUserId);
    });

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function autoScrollToBottom() {
        messagesContainerEl.scrollTop = messagesContainerEl.scrollHeight;
    }

    function setComposerEnabled(enabled, message) {
        messageInputEl.disabled = !enabled;
        messageFormEl.querySelector('button[type="submit"]').disabled = !enabled;
        chatRestrictionMessageEl.textContent = enabled ? '' : (message || 'You must be friends to send messages.');
        chatRestrictionMessageEl.style.display = enabled ? 'none' : 'block';
    }

    function resetSelectionStyles() {
        document.querySelectorAll('#usersList li, #groupsList li').forEach((node) => node.classList.remove('active'));
    }

    function formatDmMeta(messageObj, isMine) {
        const senderLabel = isMine ? `${currentUsername} (You)` : (messageObj.sender_username || 'User');
        const receiverLabel = isMine ? (messageObj.receiver_username || 'User') : `${currentUsername} (You)`;
        return `${senderLabel} → ${receiverLabel} · ${messageObj.created_at}`;
    }

    function formatGroupMeta(messageObj, isMine) {
        const senderLabel = isMine ? `${currentUsername} (You)` : (messageObj.sender_username || 'Member');
        return `${senderLabel} · ${messageObj.created_at}`;
    }

    function appendMessage(messageObj, mode) {
        const isMine = Number(messageObj.sender_id) === currentUserId;
        const row = document.createElement('div');
        row.className = `message-row ${isMine ? 'mine' : ''}`;

        const metaText = mode === 'group'
            ? formatGroupMeta(messageObj, isMine)
            : formatDmMeta(messageObj, isMine);

        row.innerHTML = `
            <div class="message-bubble">
                <div class="message-meta">${escapeHtml(metaText)}</div>
                <div class="message-text">${escapeHtml(messageObj.message || '')}</div>
            </div>
        `;

        messagesContainerEl.appendChild(row);
        autoScrollToBottom();
    }

    function setModeBadge(label) {
        chatModeBadgeEl.textContent = label;
    }

    async function loadFriends() {
        const res = await fetch(`${apiBaseUrl}/friends?currentUserId=${currentUserId}`, { headers: apiHeaders });
        const friends = await res.json();

        usersListEl.innerHTML = '';
        friendsCache = Array.isArray(friends) ? friends : [];

        if (friendsCache.length === 0) {
            usersListEl.innerHTML = '<li>No friends yet</li>';
            chatHeaderEl.textContent = 'Add friends first to start chatting';
            setModeBadge('No Chat Selected');
            messagesContainerEl.innerHTML = '<p>You can send messages only to accepted friends.</p>';
            setComposerEnabled(false, 'You must be friends to send messages.');
            renderGroupMemberOptions();
            return;
        }

        friendsCache.forEach((user) => {
            const li = document.createElement('li');
            li.textContent = user.username;
            li.addEventListener('click', () => {
                resetSelectionStyles();
                li.classList.add('active');

                selectedGroup = null;
                selectedUser = { id: Number(user.id), username: user.username };

                chatHeaderEl.textContent = `Chat with ${selectedUser.username}`;
                setModeBadge('Direct Message');
                setComposerEnabled(true);
                loadDirectMessages();
            });

            usersListEl.appendChild(li);
        });

        renderGroupMemberOptions();
    }

    function renderGroupMemberOptions() {
        groupMembersSelectEl.innerHTML = '';
        if (friendsCache.length === 0) {
            groupMembersSelectEl.innerHTML = '<p>No friends available for group.</p>';
            return;
        }

        friendsCache.forEach((friend) => {
            const option = document.createElement('label');
            option.className = 'group-member-option';
            option.innerHTML = `<input type="checkbox" value="${friend.id}"> <span>${escapeHtml(friend.username)}</span>`;
            groupMembersSelectEl.appendChild(option);
        });
    }

    async function loadGroups() {
        const res = await fetch(`${apiBaseUrl}/groups?currentUserId=${currentUserId}`, { headers: apiHeaders });
        const groups = await res.json();

        groupsListEl.innerHTML = '';

        if (!Array.isArray(groups) || groups.length === 0) {
            groupsListEl.innerHTML = '<li>No groups yet</li>';
            return;
        }

        groups.forEach((group) => {
            const li = document.createElement('li');
            li.textContent = `# ${group.name}`;
            li.addEventListener('click', () => {
                resetSelectionStyles();
                li.classList.add('active');

                selectedUser = null;
                selectedGroup = { id: Number(group.id), name: group.name };

                chatHeaderEl.textContent = `Group: ${selectedGroup.name}`;
                setModeBadge('Group Chat');
                setComposerEnabled(true);
                socket.emit('join_group', selectedGroup.id, currentUserId);
                loadGroupMessages();
            });

            groupsListEl.appendChild(li);
        });
    }

    async function loadDirectMessages() {
        if (!selectedUser) return;

        const res = await fetch(`${apiBaseUrl}/messages/${selectedUser.id}?currentUserId=${currentUserId}`, { headers: apiHeaders });
        if (res.status === 403) {
            setComposerEnabled(false, 'You must be friends to send messages.');
            messagesContainerEl.innerHTML = '<p>You must be friends to send messages.</p>';
            return;
        }

        const messages = await res.json();
        messagesContainerEl.innerHTML = '';

        if (!Array.isArray(messages) || messages.length === 0) {
            messagesContainerEl.innerHTML = '<p>No messages yet. Start the conversation.</p>';
            return;
        }

        messages.forEach((messageObj) => appendMessage(messageObj, 'direct'));
    }

    async function loadGroupMessages() {
        if (!selectedGroup) return;

        const res = await fetch(`${apiBaseUrl}/group-messages/${selectedGroup.id}?currentUserId=${currentUserId}`, { headers: apiHeaders });
        const messages = await res.json();
        messagesContainerEl.innerHTML = '';

        if (!res.ok) {
            messagesContainerEl.innerHTML = `<p>${escapeHtml(messages.error || 'Failed to load group messages.')}</p>`;
            setComposerEnabled(false, 'You are not a member of this group.');
            return;
        }

        if (!Array.isArray(messages) || messages.length === 0) {
            messagesContainerEl.innerHTML = '<p>No group messages yet.</p>';
            return;
        }

        messages.forEach((messageObj) => appendMessage(messageObj, 'group'));
    }

    async function createGroup(name, memberIds) {
        const res = await fetch(`${apiBaseUrl}/create-group`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...apiHeaders },
            body: JSON.stringify({ creator_id: currentUserId, name, member_ids: memberIds })
        });

        const result = await res.json();
        if (!res.ok) {
            throw new Error(result.error || 'Failed to create group');
        }

        return result.group;
    }

    createGroupBtnEl.addEventListener('click', () => {
        createGroupFormEl.style.display = 'block';
    });

    cancelGroupBtnEl.addEventListener('click', () => {
        createGroupFormEl.style.display = 'none';
        createGroupFormEl.reset();
    });

    createGroupFormEl.addEventListener('submit', async (event) => {
        event.preventDefault();
        const groupName = groupNameInputEl.value.trim();
        const selectedMembers = Array.from(groupMembersSelectEl.querySelectorAll('input[type="checkbox"]:checked'))
            .map((node) => Number(node.value));

        if (groupName === '') {
            alert('Group name is required');
            return;
        }

        try {
            const group = await createGroup(groupName, selectedMembers);
            createGroupFormEl.style.display = 'none';
            createGroupFormEl.reset();
            await loadGroups();

            selectedUser = null;
            selectedGroup = group;
            chatHeaderEl.textContent = `Group: ${group.name}`;
            setModeBadge('Group Chat');
            setComposerEnabled(true);
            socket.emit('join_group', Number(group.id), currentUserId);
            loadGroupMessages();
        } catch (error) {
            alert(error.message);
        }
    });

    messageFormEl.addEventListener('submit', async (event) => {
        event.preventDefault();
        const text = messageInputEl.value.trim();
        if (text === '') {
            return;
        }

        if (selectedGroup) {
            const res = await fetch(`${apiBaseUrl}/group-message`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...apiHeaders },
                body: JSON.stringify({ group_id: selectedGroup.id, sender_id: currentUserId, message: text })
            });

            const savedMessage = await res.json();
            if (!res.ok) {
                alert(savedMessage.error || 'Failed to send group message');
                return;
            }

            socket.emit('send_group_message', savedMessage);
            messageInputEl.value = '';
            return;
        }

        if (!selectedUser) {
            alert('Please select a friend or group first.');
            return;
        }

        const res = await fetch(`${apiBaseUrl}/messages`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...apiHeaders },
            body: JSON.stringify({ sender_id: currentUserId, receiver_id: selectedUser.id, message: text })
        });

        const savedMessage = await res.json();
        if (!res.ok) {
            if (res.status === 403) {
                setComposerEnabled(false, 'You must be friends to send messages.');
            }
            alert(savedMessage.error || 'Failed to send message');
            return;
        }

        socket.emit('send_private_message', savedMessage);
        messageInputEl.value = '';
    });

    socket.on('receive_private_message', (messageObj) => {
        if (!selectedUser || selectedGroup) {
            return;
        }

        const isCurrentChat =
            (Number(messageObj.sender_id) === currentUserId && Number(messageObj.receiver_id) === selectedUser.id) ||
            (Number(messageObj.sender_id) === selectedUser.id && Number(messageObj.receiver_id) === currentUserId);

        if (isCurrentChat) {
            appendMessage(messageObj, 'direct');
        }
    });

    socket.on('receive_group_message', (messageObj) => {
        if (!selectedGroup) {
            return;
        }

        if (Number(messageObj.group_id) === Number(selectedGroup.id)) {
            appendMessage(messageObj, 'group');
        }
    });

    setComposerEnabled(false, 'Select a friend or group to start messaging.');
    setModeBadge('No Chat Selected');

    Promise.all([loadFriends(), loadGroups()]).catch(() => {
        usersListEl.innerHTML = '<li>Failed to load users</li>';
        groupsListEl.innerHTML = '<li>Failed to load groups</li>';
    });
})();
