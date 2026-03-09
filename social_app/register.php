<?php
require_once 'includes/auth.php';
require_guest();
require_once 'includes/db.php';

$pageTitle = 'Register';
$error = '';
$success = '';

// Handle registration form submission
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $username = trim($_POST['username'] ?? '');
    $email = trim($_POST['email'] ?? '');
    $password = $_POST['password'] ?? '';

    if ($username === '' || $email === '' || $password === '') {
        $error = 'All fields are required.';
    } elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $error = 'Please enter a valid email address.';
    } else {
        // Check if username or email already exists
        $checkSql = 'SELECT id FROM users WHERE username = ? OR email = ? LIMIT 1';
        $checkStmt = $conn->prepare($checkSql);
        $checkStmt->bind_param('ss', $username, $email);
        $checkStmt->execute();
        $checkStmt->store_result();

        if ($checkStmt->num_rows > 0) {
            $error = 'Username or email is already in use.';
        } else {
            // Hash password before storing in database
            $hashedPassword = password_hash($password, PASSWORD_DEFAULT);

            $insertSql = 'INSERT INTO users (username, email, password) VALUES (?, ?, ?)';
            $insertStmt = $conn->prepare($insertSql);
            $insertStmt->bind_param('sss', $username, $email, $hashedPassword);

            if ($insertStmt->execute()) {
                $success = 'Registration successful. You can now login.';
            } else {
                $error = 'Registration failed. Please try again.';
            }

            $insertStmt->close();
        }

        $checkStmt->close();
    }
}

include 'includes/header.php';
?>

<section class="card auth-card">
    <h2>Create Account</h2>

    <?php if ($error !== ''): ?>
        <div class="message error"><?php echo htmlspecialchars($error); ?></div>
    <?php endif; ?>

    <?php if ($success !== ''): ?>
        <div class="message success"><?php echo htmlspecialchars($success); ?></div>
    <?php endif; ?>

    <form method="POST" action="register.php">
        <label for="username">Username</label>
        <input type="text" id="username" name="username" maxlength="50" required>

        <label for="email">Email</label>
        <input type="email" id="email" name="email" maxlength="120" required>

        <label for="password">Password</label>
        <input type="password" id="password" name="password" minlength="6" required>

        <button type="submit">Register</button>
    </form>

    <p>Already have an account? <a href="login.php">Login here</a>.</p>
</section>

<?php include 'includes/footer.php'; ?>
