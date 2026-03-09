<?php
// Entry point: send users to feed if logged in, otherwise to login page
require_once 'includes/auth.php';

if (is_logged_in()) {
    header('Location: home.php');
    exit;
}

header('Location: login.php');
exit;
