#!/bin/bash
set -euo pipefail

########################
# 基础配置（与 deploy.sh 保持一致）
########################
NAS_USER="millerchu"
NAS_HOST="greennas"

NAS_SSH_DIR="/volume1/Projects/GAK-Web"
HTML_DIR="$NAS_SSH_DIR/html"
BACKUP_DIR="$NAS_SSH_DIR/backup"
CONTAINER_NAME="my-nginx"

TIME=$(date +"%Y%m%d_%H%M%S")

########################
# Banner
########################
echo ""
echo "======================================"
echo " ↩️  NAS Frontend Rollback Script"
echo " Host      : $NAS_HOST"
echo " Html Path : $HTML_DIR"
echo " Container : $CONTAINER_NAME"
echo "======================================"
echo ""

echo "📦 Available backups:"
ssh "${NAS_USER}@${NAS_HOST}" "ls -1 '${BACKUP_DIR}'"
echo ""

########################
# 1. 选择备份包（deploy.sh 生成 backup/html_YYYYMMDD_HHMMSS.tar.gz）
########################
read -r -p "👉 Input backup file name (html_YYYYMMDD_HHMMSS.tar.gz): " BACKUP_NAME
if ! [[ "${BACKUP_NAME}" =~ ^html_[0-9]{8}_[0-9]{6}\.tar\.gz$ ]]; then
  echo "❌ Invalid backup file name: '${BACKUP_NAME}'"
  exit 1
fi

read -r -p "⚠️  Replace ${HTML_DIR} with ${BACKUP_NAME}? [y/N] " CONFIRM
if [[ ! "${CONFIRM}" =~ ^[Yy]$ ]]; then
  echo "Cancelled."
  exit 1
fi

########################
# 2. 远程回滚：先解压到临时目录并校验，再替换，失败时不影响线上目录
########################
ssh "${NAS_USER}@${NAS_HOST}" "set -e
  BACKUP='${BACKUP_DIR}/${BACKUP_NAME}'
  TMP_DIR='${NAS_SSH_DIR}/html_rollback_tmp'
  PREV_DIR='${NAS_SSH_DIR}/html_before_rollback_${TIME}'
  test -f \"\$BACKUP\" || { echo \"backup not found: \$BACKUP\"; exit 1; }
  cd '${NAS_SSH_DIR}'
  rm -rf \"\$TMP_DIR\"
  mkdir -p \"\$TMP_DIR\"
  tar -zxf \"\$BACKUP\" -C \"\$TMP_DIR\" --strip-components=1
  test -f \"\$TMP_DIR/index.html\" || { echo 'backup is missing index.html'; rm -rf \"\$TMP_DIR\"; exit 1; }
  if [ -d '${HTML_DIR}' ]; then mv '${HTML_DIR}' \"\$PREV_DIR\"; fi
  mv \"\$TMP_DIR\" '${HTML_DIR}'
  chmod -R 755 '${HTML_DIR}'
  sudo docker restart '${CONTAINER_NAME}'
  echo \"Rollback success. Previous html kept at \$PREV_DIR\"
"

echo ""
echo "✅ Rollback finished"
echo "======================================"
