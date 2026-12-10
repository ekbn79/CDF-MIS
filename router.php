<?php
/* Router for PHP's built-in server (laptop testing without Apache):
   php -S localhost:8080 router.php
   Applies the same protections as .htaccess: no access to data, tests, config or secrets. */
$p = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (preg_match('#^/(data|tests|config|\.github)/|/\.(env|git)|^/(Dockerfile|docker-compose\.yml|package\.json)$#', $p)) { http_response_code(404); echo 'Not found'; return true; }
if (substr($p, -12) === '.webmanifest') { header('Content-Type: application/manifest+json'); readfile(__DIR__ . $p); return true; }
return false;
