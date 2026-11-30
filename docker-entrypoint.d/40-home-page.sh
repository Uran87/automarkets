#!/bin/sh
# Настраивает базовый путь приложения при старте контейнера.
# HOME_PAGE — URL-префикс, например "/" или "/automarkets/".
set -eu

home="${HOME_PAGE:-/}"

# Нормализуем префикс: ведущий и завершающий слэш.
case "$home" in
  http://*|https://*)
    echo "HOME_PAGE должен быть URL-путём, а не полным адресом: $home" >&2
    exit 1
    ;;
  /*) ;;
  *) home="/$home" ;;
esac
case "$home" in
  */) ;;
  *) home="$home/" ;;
esac

home_no_slash="${home%/}"

if [ "$home" = "/" ]; then
  home_locations=""
else
  home_locations="location = ${home_no_slash} {
        return 301 ${home};
    }

    location ${home} {
        rewrite ^${home}(.*)\$ /\$1 last;
    }"
fi

# Прописываем <base>, чтобы относительные ссылки на assets и presentation
# одинаково работали и на корне, и на вложенном пути.
index="/usr/share/nginx/html/index.html"
if grep -q '<base ' "$index"; then
  sed -i "s#<base [^>]*>#<base href=\"${home}\">#" "$index"
else
  sed -i "s#<head>#<head><base href=\"${home}\">#" "$index"
fi

export HOME_PAGE="$home"
export HOME_PAGE_LOCATIONS="$home_locations"

envsubst '${HOME_PAGE} ${HOME_PAGE_LOCATIONS}' \
  < /etc/nginx/automarkets/nginx.conf.template \
  > /etc/nginx/conf.d/default.conf

echo "automarkets: HOME_PAGE=${home}"
