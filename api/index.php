<?php
/* CDF-LGMIS prototype API.
   GET  ?r=health      service check (the web app uses it to choose server mode)
   GET  ?r=state       every record and the full ledger
   POST ?r=sync        {version, records:[{coll,id,rec}], blocks:[...], init?}  optimistic concurrency
   POST ?r=init_done   marks the simulated database as loaded
   GET  ?r=verify      re-hashes the whole ledger on the server
   GET  ?r=stats       record counts
   POST ?r=reset       {token} wipes the database (needs CDF_ADMIN_TOKEN from .env)
   Prototype only: there is no user authentication. Protect a UAT server with HTTP basic
   authentication or a VPN (see docs/INSTALL.md). */
require __DIR__ . '/bootstrap.php';
cors();
$r = $_GET['r'] ?? 'health';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$body = $method === 'POST' ? (json_decode(file_get_contents('php://input') ?: '{}', true) ?? []) : [];

try {
    switch ($r) {
        case 'health':
            db();
            out(['ok' => true, 'name' => cfg('CDF_NAME', 'CDF-LGMIS UAT server'), 'php' => PHP_VERSION, 'sqlite' => db()->query('select sqlite_version()')->fetchColumn(), 'initialised' => meta_get('initialised') === '1', 'version' => (int)meta_get('version', '0'), 'time' => date('c')]);
        case 'state':
            if (meta_get('initialised') !== '1') out(['initialised' => false]);
            header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store');
            $groups = [];
            foreach (db()->query('SELECT coll, id, json FROM records ORDER BY coll, id') as $row) $groups[$row['coll']][] = json_encode($row['id']) . ':' . $row['json'];
            $parts = []; foreach ($groups as $c => $items) $parts[] = json_encode($c) . ':{' . implode(',', $items) . '}';
            $blocks = []; foreach (db()->query('SELECT i, ts, type, rt, rid, dh, ph, actor, h FROM ledger ORDER BY i') as $b) { $b['i'] = (int)$b['i']; $blocks[] = json_encode($b, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE); }
            echo '{"initialised":true,"version":' . (int)meta_get('version', '0') . ',"records":{' . implode(',', $parts) . '},"ledger":[' . implode(',', $blocks) . ']}';
            exit;
        case 'sync':
            if ($method !== 'POST') out(['error' => 'POST required'], 405);
            $pdo = db(); $pdo->exec('BEGIN IMMEDIATE');
            try {
                $init = !empty($body['init']); $ver = (int)meta_get('version', '0');
                if ($init && meta_get('initialised') === '1') throw new RuntimeException('Database already initialised', 409);
                if (!$init && (int)($body['version'] ?? -1) !== $ver) throw new RuntimeException('Data changed on the server; reload and retry', 409);
                foreach (($body['blocks'] ?? []) as $b) append_block($b);
                $st = $pdo->prepare('INSERT INTO records (coll, id, json, updated) VALUES (?,?,?,?) ON CONFLICT(coll, id) DO UPDATE SET json=excluded.json, updated=excluded.updated');
                $now = date('c');
                foreach (($body['records'] ?? []) as $x) {
                    if (!isset($x['coll'], $x['id'], $x['rec']) || !preg_match('/^[_a-zA-Z]+$/', $x['coll'])) throw new RuntimeException('Bad record', 400);
                    $st->execute([$x['coll'], (string)$x['id'], json_encode($x['rec'], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), $now]);
                }
                $v = $init ? $ver : bump_version();
                $pdo->exec('COMMIT');
                out(['ok' => true, 'version' => $v]);
            } catch (Throwable $e) { $pdo->exec('ROLLBACK'); throw $e; }
        case 'init_done':
            meta_set('initialised', '1'); $v = bump_version(); out(['ok' => true, 'version' => $v]);
        case 'verify':
            $bad = []; $prev = str_repeat('0', 64); $n = 0;
            foreach (db()->query('SELECT i, ts, type, rt, rid, dh, ph, h FROM ledger ORDER BY i') as $b) {
                if ((int)$b['i'] !== $n || $b['ph'] !== $prev || block_hash($b) !== $b['h']) $bad[] = (int)$b['i'];
                $prev = $b['h']; $n++;
            }
            out(['ok' => !$bad, 'blocks' => $n, 'bad' => array_slice($bad, 0, 50), 'checkedBy' => 'PHP ' . PHP_VERSION]);
        case 'stats':
            out(['records' => db()->query('SELECT coll, COUNT(*) n FROM records GROUP BY coll')->fetchAll(PDO::FETCH_KEY_PAIR), 'ledger' => (int)db()->query('SELECT COUNT(*) FROM ledger')->fetchColumn(), 'version' => (int)meta_get('version', '0')]);
        case 'reset':
            $tok = cfg('CDF_ADMIN_TOKEN');
            if ($tok === '' || !hash_equals($tok, (string)($body['token'] ?? ''))) out(['error' => 'Admin token required (CDF_ADMIN_TOKEN in .env)'], 403);
            db()->exec('DELETE FROM records; DELETE FROM ledger; DELETE FROM meta;');
            out(['ok' => true]);
        default:
            out(['error' => 'Unknown route'], 404);
    }
} catch (Throwable $e) {
    $c = (int)$e->getCode(); out(['error' => $e->getMessage()], $c >= 400 && $c < 600 ? $c : 500);
}
