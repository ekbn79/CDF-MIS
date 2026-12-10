<?php
/* CDF-LGMIS prototype API: shared configuration, database and ledger helpers.
   Storage is one SQLite file. Every record is kept as JSON keyed by (collection, id); the
   ledger is a separate table whose blocks the server re-hashes before accepting them. */
declare(strict_types=1);
date_default_timezone_set('Africa/Blantyre');

function env_load(string $file): void {
    if (!is_readable($file)) return;
    foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
        if ($line[0] === '#' || strpos($line, '=') === false) continue;
        [$k, $v] = array_map('trim', explode('=', $line, 2));
        if (getenv($k) === false) putenv("$k=" . trim($v, "\"'"));
    }
}
env_load(__DIR__ . '/../.env');
function cfg(string $k, string $d = ''): string { $v = getenv($k); return ($v === false || $v === '') ? $d : $v; }

function out($data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}
function cors(): void {
    $o = cfg('CDF_ALLOW_ORIGIN');
    if ($o !== '') { header('Access-Control-Allow-Origin: ' . $o); header('Access-Control-Allow-Headers: Content-Type'); header('Access-Control-Allow-Methods: GET, POST, OPTIONS'); }
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }
}

function db(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    $path = cfg('CDF_DB_PATH', __DIR__ . '/../data/cdf-lgmis.sqlite');
    if ($path[0] !== '/' && !preg_match('/^[A-Za-z]:/', $path)) $path = __DIR__ . '/../' . $path;
    $dir = dirname($path);
    if (!is_dir($dir)) @mkdir($dir, 0775, true);
    $pdo = new PDO('sqlite:' . $path, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
    $pdo->exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=8000;');
    $pdo->exec('CREATE TABLE IF NOT EXISTS records (coll TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, updated TEXT NOT NULL, PRIMARY KEY (coll, id));
      CREATE TABLE IF NOT EXISTS ledger (i INTEGER PRIMARY KEY, ts TEXT NOT NULL, type TEXT NOT NULL, rt TEXT NOT NULL, rid TEXT NOT NULL, dh TEXT NOT NULL, ph TEXT NOT NULL, actor TEXT, h TEXT NOT NULL UNIQUE);
      CREATE INDEX IF NOT EXISTS ledger_rid ON ledger (rt, rid);
      CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);');
    return $pdo;
}
function meta_get(string $k, string $d = ''): string { $s = db()->prepare('SELECT v FROM meta WHERE k=?'); $s->execute([$k]); $v = $s->fetchColumn(); return $v === false ? $d : (string)$v; }
function meta_set(string $k, string $v): void { db()->prepare('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v')->execute([$k, $v]); }
function bump_version(): int { $v = (int)meta_get('version', '0') + 1; meta_set('version', (string)$v); return $v; }

/* ---- ledger: identical to engine.js blockHash and canon ---- */
function block_hash(array $b): string { return hash('sha256', implode('|', [$b['i'], $b['ts'], $b['type'], $b['rt'], $b['rid'], $b['dh'], $b['ph']])); }
function canon($o): string {
    $f = JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE;
    if (is_array($o)) {
        if (array_is_list($o) && $o !== []) return '[' . implode(',', array_map('canon', $o)) . ']';
        ksort($o, SORT_STRING); $p = [];
        foreach ($o as $k => $v) $p[] = json_encode((string)$k, $f) . ':' . canon($v);
        return '{' . implode(',', $p) . '}';
    }
    return json_encode($o, $f);
}
function last_block(): ?array { $r = db()->query('SELECT * FROM ledger ORDER BY i DESC LIMIT 1')->fetch(); return $r ?: null; }
function append_block(array $b): void {
    $last = last_block();
    $expectI = $last ? (int)$last['i'] + 1 : 0; $expectPh = $last ? $last['h'] : str_repeat('0', 64);
    if ((int)$b['i'] !== $expectI) throw new RuntimeException("Block index {$b['i']} does not follow $expectI", 409);
    if ($b['ph'] !== $expectPh) throw new RuntimeException("Block {$b['i']} does not link to the previous hash", 409);
    if (block_hash($b) !== $b['h']) throw new RuntimeException("Block {$b['i']} hash is wrong", 422);
    db()->prepare('INSERT INTO ledger (i, ts, type, rt, rid, dh, ph, actor, h) VALUES (?,?,?,?,?,?,?,?,?)')->execute([(int)$b['i'], $b['ts'], $b['type'], $b['rt'], $b['rid'], $b['dh'], $b['ph'], $b['actor'] ?? 'system', $b['h']]);
}
/* server-side anchoring (used by the USSD gateway) */
function anchor(string $type, string $rt, array $view, string $actor): array {
    $last = last_block();
    $b = ['i' => $last ? (int)$last['i'] + 1 : 0, 'ts' => date('Y-m-d\TH:i:s'), 'type' => $type, 'rt' => $rt, 'rid' => $view['id'], 'dh' => hash('sha256', canon($view)), 'ph' => $last ? $last['h'] : str_repeat('0', 64), 'actor' => $actor];
    $b['h'] = block_hash($b); append_block($b); return $b;
}
function rec_get(string $coll, string $id): ?array { $s = db()->prepare('SELECT json FROM records WHERE coll=? AND id=?'); $s->execute([$coll, $id]); $j = $s->fetchColumn(); return $j === false ? null : json_decode($j, true); }
function rec_put(string $coll, array $rec): void { db()->prepare('INSERT INTO records (coll, id, json, updated) VALUES (?,?,?,?) ON CONFLICT(coll, id) DO UPDATE SET json=excluded.json, updated=excluded.updated')->execute([$coll, $rec['id'], json_encode($rec, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), date('c')]); }
function rec_where(string $coll, string $field, string $value): array { $s = db()->prepare("SELECT json FROM records WHERE coll=? AND json_extract(json, ?)=?"); $s->execute([$coll, '$.' . $field, $value]); return array_map(fn($j) => json_decode($j, true), $s->fetchAll(PDO::FETCH_COLUMN)); }
function next_id(string $coll, string $prefix, int $w): string {
    $s = db()->prepare('SELECT id FROM records WHERE coll=? AND id LIKE ? ORDER BY id DESC LIMIT 1'); $s->execute([$coll, $prefix . '%']);
    $last = $s->fetchColumn(); $n = $last ? (int)substr((string)$last, strlen($prefix)) : 0;
    return $prefix . str_pad((string)($n + 1), $w, '0', STR_PAD_LEFT);
}
