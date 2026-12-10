# Installation guide

The prototype runs in two modes.

- **Local mode** needs only a static web server. The simulated database is rebuilt in each tester's browser, and that tester's changes are kept in browser storage.
- **Server mode** needs PHP 8.1 or later with `pdo_sqlite`. All testers share one SQLite database, and the server re-checks the ledger.

The first browser that opens a new server builds the simulated data and uploads it. This takes about 5 to 20 seconds.

## A. Laptop with XAMPP (Windows or macOS)

1. Install XAMPP 8.2 or later from apachefriends.org. In `php.ini`, make sure `extension=pdo_sqlite` and `extension=sqlite3` are enabled. They usually are by default.
2. Copy the `cdf-lgmis-prototype` folder to `C:\xampp\htdocs\cdf-lgmis` (Windows) or `/Applications/XAMPP/htdocs/cdf-lgmis` (macOS).
3. Copy `.env.example` to `.env` and set `CDF_ADMIN_TOKEN`.
4. In `httpd.conf`, make sure `AllowOverride All` is set for `htdocs` and that `mod_headers` and `mod_deflate` are loaded. These let `.htaccess` protect the `data` folder and compress data.
5. Start Apache in the XAMPP Control Panel and open http://localhost/cdf-lgmis.
6. To let phones on the same Wi-Fi test the mobile app, open `http://<laptop-IP>/cdf-lgmis/mobile.html`. The camera, GPS and Install features need HTTPS on phones; without HTTPS, the forms fall back to file upload and typed coordinates.

Without XAMPP, any laptop with PHP can run `php -S localhost:8080 router.php` in the folder.

## B. Ubuntu or Debian server (Apache)

```
sudo apt update && sudo apt install -y apache2 php libapache2-mod-php php-sqlite3 unzip
sudo unzip cdf-lgmis-prototype.zip -d /var/www/ && sudo mv /var/www/cdf-lgmis-prototype /var/www/cdf-lgmis
cd /var/www/cdf-lgmis && sudo cp .env.example .env && sudo nano .env          # set CDF_ADMIN_TOKEN
sudo chown -R www-data:www-data /var/www/cdf-lgmis/data
sudo cp config/apache-vhost.conf /etc/apache2/sites-available/cdf-lgmis.conf   # edit ServerName
sudo cp config/php-uat.ini /etc/php/8.3/apache2/conf.d/90-cdf.ini
sudo a2enmod headers deflate rewrite && sudo a2ensite cdf-lgmis && sudo systemctl reload apache2
sudo apt install -y certbot python3-certbot-apache && sudo certbot --apache -d <your-domain>
tests/api-test.sh https://<your-domain>     # after opening the site once
```

For nginx, use `config/nginx.conf` with `php8.3-fpm` instead.

## C. Docker (any server or laptop)

```
cp .env.example .env        # set CDF_ADMIN_TOKEN
docker compose up -d --build
open http://localhost:8080
```

The database is kept in the `cdf-data` volume.
- To reset it, run `docker compose down -v`.
- To change the port, edit `docker-compose.yml`.

## D. GitHub (static UAT site)

1. Create a private or public repository and push this folder to `main`.
2. In Settings > Pages > Source, choose **GitHub Actions**.
3. The workflow in `.github/workflows/pages.yml` runs `tests/run-tests.js` and then publishes the site in local mode.

You can also keep the pages on GitHub and point them at a PHP server:
- Set `apiBase` in `assets/js/config.js` to the full API URL (for example `https://uat.example.mw/api/index.php`).
- Set `CDF_ALLOW_ORIGIN` in the server's `.env` to the Pages address.

## E. Configuration after install

- `assets/js/config.js` sets the mode, API address, USSD code, pilot councils and control rules (thresholds, geofence, tolerances, SLAs).
- `.env` sets the database path, admin token, display name and CORS.
- Administration > Reset rebuilds fresh simulated data:
  - Local mode clears only this browser.
  - Server mode needs the admin token.

## F. Connecting a real USSD code (pilot)

1. Rent a shortcode from a USSD aggregator that serves Airtel and TNM.
2. Set the callback URL to `https://<server>/api/ussd.php`. It accepts `sessionId`, `serviceCode`, `phoneNumber` and `text`, and returns `CON` or `END` text, which is the common aggregator format.
3. Put the server behind HTTPS.
4. Allow only the aggregator's IP addresses to call the callback (firewall or `Require ip` in Apache).

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Banner says server mode is set but the API did not answer | Check http://host/api/index.php?r=health. If it fails, enable pdo_sqlite and make `data/` writable by the web server. |
| "Database already initialised" during the first load | Two browsers initialised at the same time. Reload; the second one loads the data. |
| Camera or GPS buttons do nothing on a phone | Use HTTPS. Browsers block these on plain HTTP except on localhost. |
| Changes disappear in local mode | The browser blocks storage (private mode or some embedded viewers). Use server mode or a normal window. |
| Upload too large | Raise `post_max_size` (see `config/php-uat.ini`). |
