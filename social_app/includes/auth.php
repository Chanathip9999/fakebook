<?php
// Start session once for authentication state
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// Check if a user is logged in
function is_logged_in()
{
    return isset($_SESSION['user_id']);
}

function app_base_path()
{
    $scriptName = (string) ($_SERVER['SCRIPT_NAME'] ?? '');
    $marker = '/social_app/';
    $position = strpos($scriptName, $marker);

    if ($position === false) {
        return '/';
    }

    return substr($scriptName, 0, $position + strlen($marker));
}

// Block access for guests
function require_login()
{
    if (!is_logged_in()) {
        header('Location: ' . app_base_path() . 'login.php');
        exit;
    }
}

// Block access for logged-in users
function require_guest()
{
    if (is_logged_in()) {
        header('Location: ' . app_base_path() . 'home.php');
        exit;
    }
}
