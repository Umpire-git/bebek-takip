#!/bin/sh
# app.html (artifact gövdesi) -> index.html (tek başına çalışan tam sayfa)
cd "$(dirname "$0")"
{
  echo '<!doctype html>'
  echo '<html lang="tr"><head><meta charset="utf-8">'
  echo '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">'
  cat app.html
  echo '</html>'
} > index.html
echo "index.html oluşturuldu"
