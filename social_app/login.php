<?php
require_once 'includes/auth.php';
require_guest();
require_once 'includes/db.php';

$pageTitle = 'Login';
$error = '';

// Handle login form submission
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $loginInput = trim($_POST['login_input'] ?? '');
    $password = $_POST['password'] ?? '';

    if ($loginInput === '' || $password === '') {
        $error = 'Please fill in all fields.';
    } else {
        // Allow login by username or email
        $sql = 'SELECT id, username, password FROM users WHERE username = ? OR email = ? LIMIT 1';
        $stmt = $conn->prepare($sql);
        $stmt->bind_param('ss', $loginInput, $loginInput);
        $stmt->execute();
        $result = $stmt->get_result();
        $user = $result->fetch_assoc();

        if ($user && password_verify($password, $user['password'])) {
            // Save authentication data in session
            $_SESSION['user_id'] = (int) $user['id'];
            $_SESSION['username'] = $user['username'];

            header('Location: home.php');
            exit;
        }

        $error = 'Invalid credentials.';
        $stmt->close();
    }
}

include 'includes/header.php';
?>

<section class="card auth-card">
    <h2>Login</h2>

    <?php if ($error !== ''): ?>
        <div class="message error"><?php echo htmlspecialchars($error); ?></div>
    <?php endif; ?>

    <form method="POST" action="login.php">
        <label for="login_input">Username or Email</label>
        <input type="text" id="login_input" name="login_input" required>

        <label for="password">Password</label>
        <input type="password" id="password" name="password" required>

        <button type="submit">Login</button>
    </form>

    <p>No account yet? <a href="register.php">Register here</a>.</p>
</section>

<?php include 'includes/footer.php'; ?>
