#!/usr/bin/env bash
set -euo pipefail

DB_NAME="house_of_tailors"
DB_USER="hot_admin"
DB_PASS="${1:-}"

if [ -z "$DB_PASS" ]; then
  echo "Usage: bash setup-remote-db.sh <NEW_DB_PASSWORD>"
  exit 1
fi

apt-get update && apt-get install -y postgresql postgresql-contrib

sudo -u postgres psql <<EOF
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${DB_USER}') THEN
    CREATE USER ${DB_USER} WITH PASSWORD '${DB_PASS}';
  END IF;
END
\$\$;
SELECT 'CREATE DATABASE ${DB_NAME} OWNER ${DB_USER}'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '${DB_NAME}')\gexec
GRANT ALL PRIVILEGES ON DATABASE ${DB_NAME} TO ${DB_USER};
EOF

PG_CONF=$(find /etc/postgresql -name postgresql.conf | head -n 1)
PG_HBA=$(find /etc/postgresql -name pg_hba.conf | head -n 1)

if [ -n "$PG_CONF" ]; then
  sed -i "s/^#*listen_addresses.*/listen_addresses = '*'/" "$PG_CONF"
fi
if [ -n "$PG_HBA" ] && ! grep -q "${DB_NAME}" "$PG_HBA"; then
  echo "host    ${DB_NAME}    ${DB_USER}    0.0.0.0/0    scram-sha-256" >> "$PG_HBA"
fi

systemctl restart postgresql
if command -v ufw >/dev/null 2>&1; then
  ufw allow 5432/tcp || true
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PGPASSWORD="${DB_PASS}" psql -h 127.0.0.1 -U "${DB_USER}" -d "${DB_NAME}" -f "${SCRIPT_DIR}/schema.sql"

echo "PostgreSQL database '${DB_NAME}' is ready!"
