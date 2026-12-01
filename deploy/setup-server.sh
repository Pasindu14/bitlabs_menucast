#!/usr/bin/env bash
# One-time hardening + Docker install for a fresh Ubuntu 24.04 VPS. Run as root.
set -euo pipefail
apt-get update && apt-get -y upgrade
apt-get install -y ca-certificates curl git ufw fail2ban unattended-upgrades
curl -fsSL https://get.docker.com | sh
ufw default deny incoming && ufw default allow outgoing
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw allow 443/udp
ufw --force enable
# Disable password SSH login. Make sure your SSH key works BEFORE running this script.
sed -i 's/^#\?PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config
systemctl restart ssh || systemctl restart sshd
dpkg-reconfigure -f noninteractive unattended-upgrades
echo "Done. Next: clone the repo, fill deploy/.env, run: docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build"
