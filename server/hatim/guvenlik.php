<?php
// Namaz Yolu sunucu uçları için ortak güvenlik yardımcıları.
// Doğrudan çağrılmaz; api.php, camiler.php ve altin.php içinden require edilir.

declare(strict_types=1);

/** Hata ayrıntıları istemciye sızmasın; güvenlik başlıklarını ve CORS'u ayarla. */
function guvenlik_basliklari(bool $cors = true): void
{
    @ini_set('display_errors', '0');
    @ini_set('html_errors', '0');
    error_reporting(E_ALL);
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: no-referrer');
    header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
    header('Cross-Origin-Resource-Policy: cross-origin');
    header_remove('X-Powered-By');
    if ($cors) {
        // Mobil uygulama CORS'a tabi değildir; tarayıcıdan yalnızca kendi sitemiz çağırabilir.
        header('Access-Control-Allow-Origin: https://namazyolu.com');
        header('Vary: Origin');
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type');
        header('Access-Control-Max-Age: 600');
    }
}

/** İstemci adresinin anahtarlanmış özeti (ham IP saklanmaz). */
function istemci_ozeti(string $tuz, string $ek = ''): string
{
    return substr(hash_hmac('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|' . $ek, $tuz), 0, 32);
}

/**
 * Basit sabit pencereli hız sınırı. Sınır aşılırsa 429 döner ve çıkar.
 * Veritabanı yoksa ($db === null) sınır uygulanmaz.
 */
function hiz_siniri(?PDO $db, string $tuz, string $kova, int $en_fazla, int $pencere_sn): void
{
    if (!$db) return;
    try {
        $bayrak = __DIR__ . '/.hiz-kurulu';
        if (!file_exists($bayrak)) {
            $db->exec("CREATE TABLE IF NOT EXISTS rate_limit (
                k CHAR(32) NOT NULL,
                win INT UNSIGNED NOT NULL,
                n INT UNSIGNED NOT NULL DEFAULT 0,
                PRIMARY KEY (k, win)
            ) ENGINE=InnoDB DEFAULT CHARSET=ascii");
            @file_put_contents($bayrak, date('c'));
        }
        $pencere = intdiv(time(), $pencere_sn);
        $k = istemci_ozeti($tuz, $kova);
        $db->prepare('INSERT INTO rate_limit (k, win, n) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE n = n + 1')->execute([$k, $pencere]);
        $st = $db->prepare('SELECT n FROM rate_limit WHERE k = ? AND win = ?');
        $st->execute([$k, $pencere]);
        $n = (int)$st->fetchColumn();
        if (random_int(1, 200) === 1) {
            $db->exec('DELETE FROM rate_limit WHERE win < ' . (intdiv(time(), $pencere_sn) - 2));
        }
        if ($n > $en_fazla) {
            header('Retry-After: ' . $pencere_sn);
            http_response_code(429);
            echo json_encode(['ok' => false, 'error' => 'rate_limit'], JSON_UNESCAPED_UNICODE);
            exit;
        }
    } catch (Throwable $e) {
        // Sınırlayıcı arızalanırsa hizmeti durdurma
    }
}
