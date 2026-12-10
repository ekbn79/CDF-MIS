<?php
/* USSD gateway callback (Africa's Talking style). The aggregator POSTs sessionId, serviceCode,
   phoneNumber and text (all answers so far joined by "*"); we reply with plain text starting
   "CON " (show menu, wait for input) or "END " (close session). Mirrors assets/js/ussd.js. */
require __DIR__ . '/bootstrap.php';
cors();
header('Content-Type: text/plain; charset=utf-8');
$text = (string)($_POST['text'] ?? $_GET['text'] ?? '');
$phone = (string)($_POST['phoneNumber'] ?? $_GET['phoneNumber'] ?? '');
function con(string $m): void { echo 'CON ' . $m; exit; }
function fin(string $m): void { echo 'END ' . $m; exit; }
function money($n): string { return 'MK' . number_format((float)$n, 0, '.', ','); }
const CATS = ['Poor workmanship', 'Stalled works', 'Payment issue', 'Corruption or fraud', 'Exclusion or unfairness', 'Safety'];
const SECTORS = ['Education', 'Health', 'Water', 'Roads and bridges', 'Agriculture', 'Markets', 'Youth and sports'];
function cons_list(string $code): array { $l = rec_where('constituencies', 'councilId', $code); usort($l, fn($a, $b) => strcmp($a['id'], $b['id'])); return $l; }
function cons_menu(string $code): string { $o = []; foreach (cons_list($code) as $i => $c) $o[] = ($i + 1) . '. ' . $c['name']; return implode("\n", $o); }
function contract_of(string $pid): ?array { foreach (rec_where('contracts', 'projectId', $pid) as $k) return $k; return null; }
function paid_on(string $kid): float { $s = 0; foreach (rec_where('payments', 'contractId', $kid) as $p) if ($p['status'] === 'Paid') $s += $p['amount']; return $s; }
function last_insp(string $kid): ?array { $l = rec_where('inspections', 'contractId', $kid); usort($l, fn($a, $b) => strcmp($a['date'], $b['date'])); return $l ? end($l) : null; }
function notify(string $to, string $msg, string $ref): void { rec_put('notifications', ['id' => next_id('notifications', 'N', 6), 'ts' => date('Y-m-d\TH:i:s'), 'channel' => 'sms', 'to' => $to, 'text' => $msg, 'ref' => $ref]); }
function audit_log(string $action, string $detail): void { rec_put('audit', ['id' => next_id('audit', 'A', 6), 'ts' => date('Y-m-d\TH:i:s'), 'user' => 'ussd', 'role' => 'citizen', 'action' => $action, 'ref' => '', 'detail' => $detail]); }

if (meta_get('initialised') !== '1') fin('Service not ready. Open the web system once to load the simulated data.');
$t = $text === '' ? [] : explode('*', $text); $n = count($t); $a = $t[0] ?? '';
if ($n === 0) con("CDF Malawi\n1. Track a project\n2. Report a problem\n3. Suggest a project\n4. Projects in my area\n5. Verify a payment");

if ($a === '1') {
    if ($n === 1) con("Enter project number\n(e.g. CDF-KAR-2026-0001)");
    $p = rec_get('projects', strtoupper(trim($t[1]))); if (!$p) fin('Project ' . $t[1] . ' not found. Check the number on the project signboard.');
    $k = contract_of($p['id']); $li = $k ? last_insp($k['id']) : null;
    fin($p['id'] . "\n" . $p['title'] . "\nStatus: " . $p['status'] . "\nBudget: " . money($p['costEstimate']) . ($k ? "\nPaid: " . money(paid_on($k['id'])) . ($li ? "\nProgress: " . $li['progress'] . '%' : '') : '') . "\nDial again, option 2, to report a problem.");
}
if ($a === '2') {
    if ($n === 1) con("Is it about a project?\n1. Yes, I have the number\n2. No, general issue");
    $pid = ''; $cons = null;
    if ($t[1] === '1') { if ($n === 2) con('Enter project number'); $pp = rec_get('projects', strtoupper(trim($t[2]))); if (!$pp) fin('Project not found.'); $pid = $pp['id']; $cons = rec_get('constituencies', $pp['constituencyId']); $off = 3; }
    else { if ($n === 2) con("Enter council code\n(e.g. KAR Karonga, DED Dedza, ZOD Zomba)"); $code = strtoupper(trim($t[2])); if (!rec_get('councils', $code)) fin('Unknown council code ' . $t[2] . '.'); if ($n === 3) con("Choose constituency\n" . cons_menu($code)); $cons = cons_list($code)[(int)$t[3] - 1] ?? null; if (!$cons) fin('Invalid choice.'); $off = 4; }
    if ($n === $off) { $o = []; foreach (CATS as $i => $c) $o[] = ($i + 1) . '. ' . $c; con("Type of problem\n" . implode("\n", $o)); }
    $cat = CATS[(int)$t[$off] - 1] ?? null; if (!$cat) fin('Invalid choice.');
    if ($n === $off + 1) con('Describe the problem briefly');
    if ($n === $off + 2) con("Keep your identity hidden?\n1. Yes (anonymous)\n2. No, reply to my phone");
    $anon = $t[$off + 2] === '1'; $desc = trim($t[$off + 1]);
    if (strlen($desc) <= 3) fin('Sorry: Describe the problem');
    $pdo = db(); $pdo->exec('BEGIN IMMEDIATE');
    try {
        $id = next_id('grievances', 'GRV-', 5); $sla = $cat === 'Safety' ? 2 : 14;
        $g = ['id' => $id, 'constituencyId' => $cons['id'], 'councilId' => $cons['councilId'], 'projectId' => $pid, 'category' => $cat, 'text' => $desc, 'anonymous' => $anon, 'phone' => $anon ? '' : $phone, 'channel' => 'USSD', 'received' => date('Y-m-d'), 'due' => date('Y-m-d', strtotime("+$sla days")), 'status' => 'Received', 'routedTo' => $cat === 'Corruption or fraud' ? 'Internal Audit and ACB focal point' : 'Council secretariat', 'responses' => []];
        rec_put('grievances', $g); anchor('GRIEVANCE_RECEIVED', 'Grievance', ['id' => $id, 'category' => $cat, 'text' => $desc], 'citizen');
        if (!$anon && $phone) notify($phone, "CDF: complaint $id received. Reply due by {$g['due']}.", $id);
        audit_log('grievance.create', "Grievance $id logged; routed to {$g['routedTo']}"); bump_version(); $pdo->exec('COMMIT');
    } catch (Throwable $e) { $pdo->exec('ROLLBACK'); fin('Sorry, please try again later.'); }
    fin("Complaint $id received.\nRouted to {$g['routedTo']}.\nReply due by {$g['due']}.");
}
if ($a === '3') {
    if ($n === 1) con("Enter council code\n(e.g. KAR, DED, ZOD)"); $code = strtoupper(trim($t[1])); if (!rec_get('councils', $code)) fin('Unknown council code.');
    if ($n === 2) con("Choose constituency\n" . cons_menu($code)); $c = cons_list($code)[(int)$t[2] - 1] ?? null; if (!$c) fin('Invalid choice.');
    if ($n === 3) { $o = []; foreach (SECTORS as $i => $s) $o[] = ($i + 1) . '. ' . $s; con("Sector\n" . implode("\n", $o)); } $sec = SECTORS[(int)$t[3] - 1] ?? null; if (!$sec) fin('Invalid choice.');
    if ($n === 4) con('What is needed and where?');
    $desc = trim($t[4]); if (strlen($desc) <= 5) fin('Sorry: Describe the need');
    $pdo = db(); $pdo->exec('BEGIN IMMEDIATE');
    try {
        $id = next_id('needs', 'NEED-', 5);
        rec_put('needs', ['id' => $id, 'constituencyId' => $c['id'], 'councilId' => $c['councilId'], 'sector' => $sec, 'description' => $desc, 'beneficiaries' => 0, 'phone' => $phone, 'lat' => $c['lat'], 'lng' => $c['lng'], 'channel' => 'USSD', 'status' => 'Submitted', 'rank' => null, 'submittedOn' => date('Y-m-d'), 'by' => 'ussd']);
        anchor('NEED_SUBMITTED', 'Need', ['id' => $id, 'constituencyId' => $c['id'], 'sector' => $sec, 'description' => $desc], 'citizen');
        if ($phone) notify($phone, "CDF: your request $id was received for {$c['name']}. Reply STOP to opt out.", $id);
        audit_log('need.submit', "Need $id submitted"); bump_version(); $pdo->exec('COMMIT');
    } catch (Throwable $e) { $pdo->exec('ROLLBACK'); fin('Sorry, please try again later.'); }
    fin("Request $id received for {$c['name']}. Your VDC will rank it at its next meeting. We will SMS you.");
}
if ($a === '4') {
    if ($n === 1) con("Enter council code\n(e.g. KAR, DED, ZOD)"); $code = strtoupper(trim($t[1])); if (!rec_get('councils', $code)) fin('Unknown council code.');
    if ($n === 2) con("Choose constituency\n" . cons_menu($code)); $c = cons_list($code)[(int)$t[2] - 1] ?? null; if (!$c) fin('Invalid choice.');
    $P = rec_where('projects', 'constituencyId', $c['id']); usort($P, fn($x, $y) => strcmp($x['id'], $y['id'])); $P = array_slice($P, -5); $o = [];
    foreach ($P as $p) $o[] = substr($p['id'], -9) . ' ' . substr($p['title'], 0, 22) . ': ' . $p['status'];
    fin($c['name'] . " CDF projects:\n" . ($o ? implode("\n", $o) : 'None yet'));
}
if ($a === '5') {
    if ($n === 1) con("Enter payment reference\n(e.g. IFMIS-1A2B3C4D5E)");
    $ref = strtoupper(trim($t[1])); $pv = rec_where('payments', 'bankRef', $ref)[0] ?? null;
    if (!$pv) fin("No payment with reference $ref.");
    $view = ['id' => $pv['id'], 'ref' => $pv['certificateId'] ?? $pv['releaseId'] ?? null, 'amount' => $pv['amount'], 'supplierId' => $pv['supplierId'], 'bankAccount' => $pv['bankAccount'], 'bankRef' => $pv['bankRef'] ?? null];
    $s = db()->prepare("SELECT dh FROM ledger WHERE rt='Payment' AND rid=? ORDER BY i DESC LIMIT 1"); $s->execute([$pv['id']]); $dh = $s->fetchColumn();
    $ok = $dh && hash_equals($dh, hash('sha256', canon($view)));
    fin("Payment $ref\n" . money($pv['amount']) . ' paid ' . $pv['paidOn'] . "\nProject " . $pv['projectId'] . "\nLedger: " . ($ok ? 'MATCH, genuine' : 'MISMATCH, report it'));
}
fin('Invalid choice.');
