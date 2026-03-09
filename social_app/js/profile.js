(function () {
    const config = window.PROFILE_CONFIG || {};
    const currentUserId = Number(config.currentUserId || 0);
    const profileUserId = Number(config.profileUserId || 0);
    const profileUsername = String(config.profileUsername || '');
    const isSelf = Boolean(config.isSelf);
    const initialFriendStatus = String(config.friendStatus || 'none');
    const initialRequestId = config.requestId === null ? null : Number(config.requestId || 0);
    const apiBaseUrl = config.apiBaseUrl || 'http://localhost:3001/api';
    const apiHeaders = { 'ngrok-skip-browser-warning': 'true' };

    if (isSelf) {
        return;
    }

    const actionRoot = document.getElementById('profileFriendActions');
    if (!actionRoot) {
        return;
    }

    function button(label, className, onClick) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = className;
        btn.textContent = label;
        btn.addEventListener('click', onClick);
        return btn;
    }

    async function callApi(endpoint, payload) {
        const res = await fetch(`${apiBaseUrl}/${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...apiHeaders },
            body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.error || 'Request failed');
        }
        return data;
    }

    function renderActions(profile) {
        actionRoot.innerHTML = '';

        if (!profile || profile.is_self) {
            return;
        }

        if (profile.friend_status === 'friends') {
            const info = document.createElement('span');
            info.className = 'friend-state-tag friends';
            info.textContent = 'Friends';
            actionRoot.appendChild(info);
            return;
        }

        if (profile.friend_status === 'request_sent') {
            const info = document.createElement('span');
            info.className = 'friend-state-tag pending';
            info.textContent = 'Request Sent';
            actionRoot.appendChild(info);
            return;
        }

        if (profile.friend_status === 'incoming_request' && profile.request_id) {
            actionRoot.appendChild(button('Accept', 'profile-action-btn', async () => {
                try {
                    await callApi('friend-accept', { request_id: Number(profile.request_id), current_user_id: currentUserId });
                    await loadProfileState();
                } catch (error) {
                    alert(error.message);
                }
            }));

            actionRoot.appendChild(button('Reject', 'profile-action-btn reject', async () => {
                try {
                    await callApi('friend-reject', { request_id: Number(profile.request_id), current_user_id: currentUserId });
                    await loadProfileState();
                } catch (error) {
                    alert(error.message);
                }
            }));
            return;
        }

        actionRoot.appendChild(button('Add Friend', 'profile-action-btn', async () => {
            try {
                await callApi('friend-request', { requester_id: currentUserId, receiver_id: Number(profile.id || profileUserId) });
                await loadProfileState();
            } catch (error) {
                alert(error.message);
            }
        }));
    }

    async function loadProfileState() {
        const endpoint = `${apiBaseUrl}/profile/${encodeURIComponent(profileUsername)}?currentUserId=${currentUserId}`;
        const res = await fetch(endpoint, { headers: apiHeaders });
        const profile = await res.json().catch(() => null);

        if (!res.ok || !profile) {
            // Keep current rendered buttons as fallback when API is temporarily unavailable.
            return;
        }

        renderActions(profile);
    }

    renderActions({
        id: profileUserId,
        is_self: false,
        friend_status: initialFriendStatus,
        request_id: initialRequestId
    });

    loadProfileState();
})();
