<?php
require_once 'includes/auth.php';
require_login();
require_once 'includes/db.php';

$pageTitle = 'Home Feed';

// Read optional status messages from URL query
$error = trim($_GET['error'] ?? '');
$success = trim($_GET['success'] ?? '');

// Fetch newest posts first, with username from users table
$feedSql = 'SELECT posts.id, posts.user_id, posts.content, posts.image, posts.created_at, users.username
            FROM posts
            INNER JOIN users ON posts.user_id = users.id
            ORDER BY posts.created_at DESC';
$feedStmt = $conn->prepare($feedSql);
$feedStmt->execute();
$feedResult = $feedStmt->get_result();

// Fetch all comments with usernames, oldest first
$commentsSql = 'SELECT comments.post_id, comments.comment_text, comments.created_at, users.username
                FROM comments
                INNER JOIN users ON comments.user_id = users.id
                ORDER BY comments.created_at ASC';
$commentsStmt = $conn->prepare($commentsSql);
$commentsStmt->execute();
$commentsResult = $commentsStmt->get_result();

$commentsByPost = [];
while ($comment = $commentsResult->fetch_assoc()) {
    $postId = (int) $comment['post_id'];
    if (!isset($commentsByPost[$postId])) {
        $commentsByPost[$postId] = [];
    }
    $commentsByPost[$postId][] = $comment;
}

include 'includes/header.php';
?>

<section class="card">
    <h2>Create Post</h2>

    <?php if ($error !== ''): ?>
        <div class="message error"><?php echo htmlspecialchars($error); ?></div>
    <?php endif; ?>

    <?php if ($success !== ''): ?>
        <div class="message success"><?php echo htmlspecialchars($success); ?></div>
    <?php endif; ?>

    <form method="POST" action="create_post.php" enctype="multipart/form-data">
        <label for="content">What's on your mind?</label>
        <textarea id="content" name="content" rows="4" placeholder="Write something..."></textarea>

        <label for="image">Upload image (optional)</label>
        <input type="file" id="image" name="image" accept="image/*">

        <button type="submit">Post</button>
    </form>
</section>

<section class="feed-list">
    <h2>News Feed</h2>

    <?php if ($feedResult->num_rows === 0): ?>
        <div class="card">
            <p>No posts yet. Be the first to post something.</p>
        </div>
    <?php else: ?>
        <?php while ($post = $feedResult->fetch_assoc()): ?>
            <?php
            $postId = (int) $post['id'];
            $isMyPost = ((int) $post['user_id'] === (int) $_SESSION['user_id']);
            $postComments = $commentsByPost[$postId] ?? [];
            ?>
            <article class="card post feed-post <?php echo $isMyPost ? 'my-post' : ''; ?>" data-post-id="<?php echo $postId; ?>">
                <div class="post-header">
                    <div class="post-author-wrap">
                        <a class="post-avatar" href="profile/<?php echo rawurlencode($post['username']); ?>" aria-label="View profile of <?php echo htmlspecialchars($post['username']); ?>">👤</a>
                        <div class="post-author-meta">
                            <div class="post-author-line">
                                <a class="post-author-link" href="profile/<?php echo rawurlencode($post['username']); ?>"><strong><?php echo htmlspecialchars($post['username']); ?></strong></a>
                                <?php if ($isMyPost): ?>
                                    <span class="you-label">(You)</span>
                                    <span class="your-post-badge">Your Post</span>
                                <?php endif; ?>
                            </div>
                            <span class="post-time"><?php echo htmlspecialchars($post['created_at']); ?></span>
                        </div>
                    </div>

                    <?php if ($isMyPost): ?>
                        <div class="post-owner-actions" aria-label="Post actions">
                            <button type="button" class="post-action-btn">Edit</button>
                            <button type="button" class="post-action-btn delete">Delete</button>
                        </div>
                    <?php endif; ?>
                </div>

                <p class="post-content"><?php echo nl2br(htmlspecialchars($post['content'])); ?></p>

                <?php if (!empty($post['image'])): ?>
                    <img class="post-image" src="uploads/<?php echo htmlspecialchars($post['image']); ?>" alt="Post image">
                <?php endif; ?>

                <div class="post-action-bar">
                    <button type="button" class="social-action-btn">👍 Like</button>
                    <button type="button" class="social-action-btn comment-focus-btn" data-post-id="<?php echo $postId; ?>">💬 Comment</button>
                </div>

                <section class="comments-section">
                    <h3>Comments (<span class="comment-count"><?php echo count($postComments); ?></span>)</h3>

                    <div class="comments-list" data-comments-list>
                        <?php if (empty($postComments)): ?>
                            <p class="no-comments">No comments yet.</p>
                        <?php else: ?>
                            <?php foreach ($postComments as $comment): ?>
                                <div class="comment-item">
                                    <div class="comment-meta">
                                        <strong><?php echo htmlspecialchars($comment['username']); ?></strong>
                                        <span><?php echo htmlspecialchars($comment['created_at']); ?></span>
                                    </div>
                                    <p><?php echo nl2br(htmlspecialchars($comment['comment_text'])); ?></p>
                                </div>
                            <?php endforeach; ?>
                        <?php endif; ?>
                    </div>

                    <form method="POST" action="create_comment.php" class="comment-form" data-comment-form>
                        <input type="hidden" name="post_id" value="<?php echo $postId; ?>">
                        <label for="comment_text_<?php echo $postId; ?>">Write a comment</label>
                        <textarea id="comment_text_<?php echo $postId; ?>" name="comment_text" rows="2" required></textarea>
                        <button type="submit">Comment</button>
                    </form>
                </section>
            </article>
        <?php endwhile; ?>
    <?php endif; ?>
</section>

<script>
(function () {
    const currentUsername = <?php echo json_encode($_SESSION['username'] ?? 'You'); ?>;

    function escapeHtml(value) {
        const div = document.createElement('div');
        div.textContent = value;
        return div.innerHTML;
    }

    function scrollCommentsToBottom(listEl) {
        listEl.scrollTop = listEl.scrollHeight;
    }

    document.querySelectorAll('[data-comments-list]').forEach((listEl) => {
        scrollCommentsToBottom(listEl);
    });

    document.querySelectorAll('.comment-focus-btn').forEach((button) => {
        button.addEventListener('click', () => {
            const postId = button.getAttribute('data-post-id');
            const target = document.getElementById('comment_text_' + postId);
            if (target) {
                target.focus();
            }
        });
    });

    document.querySelectorAll('[data-comment-form]').forEach((form) => {
        form.addEventListener('submit', async (event) => {
            event.preventDefault();

            const formData = new FormData(form);
            const textarea = form.querySelector('textarea[name="comment_text"]');
            const commentsSection = form.closest('.comments-section');
            const commentsList = commentsSection ? commentsSection.querySelector('[data-comments-list]') : null;
            const commentCountEl = commentsSection ? commentsSection.querySelector('.comment-count') : null;

            if (!textarea || !commentsList || !commentCountEl) {
                form.submit();
                return;
            }

            const text = textarea.value.trim();
            if (text === '') {
                return;
            }

            try {
                const response = await fetch('create_comment.php', {
                    method: 'POST',
                    body: formData,
                    headers: {
                        'X-Requested-With': 'XMLHttpRequest',
                        'Accept': 'application/json'
                    }
                });

                const result = await response.json();

                if (!response.ok || !result.success) {
                    form.submit();
                    return;
                }

                const emptyEl = commentsList.querySelector('.no-comments');
                if (emptyEl) {
                    emptyEl.remove();
                }

                const commentItem = document.createElement('div');
                commentItem.className = 'comment-item';
                commentItem.innerHTML =
                    '<div class="comment-meta">' +
                        '<strong>' + escapeHtml(result.username || currentUsername) + '</strong>' +
                        '<span>' + escapeHtml(result.created_at || '') + '</span>' +
                    '</div>' +
                    '<p>' + escapeHtml(result.comment_text || text).replace(/\n/g, '<br>') + '</p>';

                commentsList.appendChild(commentItem);

                const currentCount = Number(commentCountEl.textContent || '0');
                commentCountEl.textContent = String(currentCount + 1);

                textarea.value = '';
                scrollCommentsToBottom(commentsList);
            } catch (error) {
                form.submit();
            }
        });
    });
})();
</script>

<?php
$commentsStmt->close();
$feedStmt->close();
include 'includes/footer.php';
?>
