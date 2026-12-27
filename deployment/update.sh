#!/bin/sh
# Installs the newest version from GitHub, once its checks have passed there. Does nothing if there is none.
# Run it every few minutes on the server (README: Automatic Updates).
set -eu
cd "$(dirname "$0")/.."
exec 9> deployment/.update.lock
flock -n 9 || exit 0

IMAGES=ghcr.io/adi2329002/bharatdocs
compose() { docker compose -f deployment/docker-compose.yml "$@"; }

git fetch -q origin main
old=$(sed -n 's/^IMAGE_TAG=//p' deployment/.env)
new=$(git rev-parse FETCH_HEAD)
[ "$old" != "$new" ] || exit 0
# Published last, and only after every check has passed. Until then, try again next time.
docker manifest inspect "$IMAGES-translator:$new" > /dev/null 2>&1 || exit 0

echo "$(date '+%F %T') Updating to $new"
before=$(git rev-parse HEAD)
git merge -q --ff-only "$new"
export IMAGE_TAG="$new"
compose pull -q

# A copy of the database from before each update; the newest 7 are kept. Trying the same update again makes no new one.
mkdir -p deployment/backups
backup=deployment/backups/$(date +%F-%H%M%S)-before-$new.sql
if [ -z "$(find deployment/backups -name "*-before-$new.sql.gz")" ] && compose ps -q --status running postgres | grep -q .; then
  (umask 077 && compose exec -T postgres pg_dump -U bharatdocs bharatdocs > "$backup")
  gzip "$backup"
  find deployment/backups -name '*.sql.gz' | sort -r | tail -n +8 | xargs -r rm --
fi

compose up -d --no-build --remove-orphans --wait --wait-timeout 180
git diff --quiet "$before" "$new" -- deployment/nginx.conf || compose up -d --no-build --no-deps --force-recreate nginx

# Remember the version, so that starting by hand uses it too.
sed -i '/^IMAGE_TAG=/d' deployment/.env
echo "IMAGE_TAG=$new" >> deployment/.env
# Remove older versions, but keep the one that was just replaced.
docker images --format '{{.Repository}}:{{.Tag}}' | grep "^$IMAGES-" | grep -v -e ":$new\$" -e ":${old:-none}\$" | xargs -r docker rmi > /dev/null || true
echo "$(date '+%F %T') Done"
