(function () {
    const config = window.FRIEND_REQUESTS_CONFIG || {};
    const currentUserId = Number(config.currentUserId || 0);
    const apiBaseUrl = config.apiBaseUrl || 'http://localhost:3001/api';
    const requestsListEl = document.getElementById('requestsList');
    const apiHeaders = { 'ngrok-skip-browser-warning': 'true' };

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    async function updateRequest(requestId, action) {
        const endpoint = action === 'accept' ? 'friend-accept' : 'friend-reject';
        const res = await fetch(`${apiBaseUrl}/${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...apiHeaders },
            body: JSON.stringify({ request_id: requestId, current_user_id: currentUserId })
        });

        if (!res.ok) {
            const error = await res.json().catch(() => ({}));
            alert(error.error || 'Failed to update request');
            return false;
        }

        return true;
    }

    async function loadRequests() {
        const res = await fetch(`${apiBaseUrl}/friend-requests?currentUserId=${currentUserId}`, { headers: apiHeaders });
        const requests = await res.json();

        requestsListEl.innerHTML = '';

        if (!Array.isArray(requests) || requests.length === 0) {
            requestsListEl.innerHTML = '<div class="empty-box">No pending friend requests.</div>';
            return;
        }

        requests.forEach((request) => {
            const card = document.createElement('article');
            card.className = 'request-card';
            card.innerHTML = `
                <div class="request-text">${escapeHtml(request.requester_username)} wants to be your friend.</div>
                <div class="request-actions">
                    <button type="button" class="request-btn">Accept</button>
                    <button type="button" class="request-btn reject">Reject</button>
                </div>
            `;

            const [acceptBtn, rejectBtn] = card.querySelectorAll('button');
            acceptBtn.addEventListener('click', async () => {
                const ok = await updateRequest(Number(request.id), 'accept');
                if (ok) {
                    loadRequests();
                }
            });

            rejectBtn.addEventListener('click', async () => {
                const ok = await updateRequest(Number(request.id), 'reject');
                if (ok) {
                    loadRequests();
                }
            });

            requestsListEl.appendChild(card);
        });
    }

    loadRequests().catch(() => {
        requestsListEl.innerHTML = '<div class="empty-box">Failed to load requests.</div>';
    });
})();
