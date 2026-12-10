# CDF-LGMIS prototype: Apache + PHP 8.3 + SQLite in one container.
FROM php:8.3-apache
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-eng && rm -rf /var/lib/apt/lists/* \
 && a2enmod headers deflate rewrite \
 && sed -i 's/AllowOverride None/AllowOverride All/g' /etc/apache2/apache2.conf
COPY config/php-uat.ini /usr/local/etc/php/conf.d/cdf-uat.ini
COPY . /var/www/html/
RUN mkdir -p /var/www/html/data && chown -R www-data:www-data /var/www/html/data
VOLUME ["/var/www/html/data"]
HEALTHCHECK --interval=30s --timeout=5s CMD curl -fs http://localhost/api/index.php?r=health || exit 1
EXPOSE 80
