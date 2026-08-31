#!/usr/bin/env bash
set -euo pipefail

# Installs only host-level deployment prerequisites. Application Python, R,
# Node.js, ML, and agent dependencies are reproducibly installed by Dockerfiles.

if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
  echo "Run this script as root (or with sudo)." >&2
  exit 1
fi

if [[ ! -r /etc/os-release ]]; then
  echo "Unsupported host: /etc/os-release is unavailable." >&2
  exit 1
fi

# shellcheck disable=SC1091
. /etc/os-release

install_docker_debian() {
  apt-get update
  apt-get install -y ca-certificates curl git gnupg
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL "https://download.docker.com/linux/${ID}/gpg" \
    -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  dpkg_arch="$(dpkg --print-architecture)"
  codename="${VERSION_CODENAME:-$(. /etc/os-release && echo "$VERSION_CODENAME")}"
  echo "deb [arch=${dpkg_arch} signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/${ID} ${codename} stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update
  apt-get install -y docker-ce docker-ce-cli containerd.io \
    docker-buildx-plugin docker-compose-plugin
}

install_docker_rhel() {
  yum install -y ca-certificates curl git yum-utils
  if [[ ! -f /etc/yum.repos.d/docker-ce.repo ]]; then
    yum-config-manager --add-repo \
      https://download.docker.com/linux/centos/docker-ce.repo
  fi
  yum install -y docker-ce docker-ce-cli containerd.io \
    docker-buildx-plugin docker-compose-plugin
}

if ! command -v docker >/dev/null 2>&1; then
  case "$ID" in
    ubuntu|debian) install_docker_debian ;;
    centos|rhel|rocky|almalinux) install_docker_rhel ;;
    *)
      echo "Unsupported distribution for automatic Docker installation: $ID" >&2
      exit 1
      ;;
  esac
else
  case "$ID" in
    ubuntu|debian)
      apt-get update
      apt-get install -y ca-certificates curl git
      ;;
    centos|rhel|rocky|almalinux)
      yum install -y ca-certificates curl git
      ;;
  esac
fi

systemctl enable --now docker

if ! docker compose version >/dev/null 2>&1; then
  echo "Docker Compose v2 is required but was not found." >&2
  exit 1
fi

# ML/R image builds can exceed a small server's physical memory. Add an
# idempotent swap file when total RAM is below 6 GiB and no swap exists.
memory_kib="$(awk '/MemTotal/ {print $2}' /proc/meminfo)"
swap_kib="$(awk '/SwapTotal/ {print $2}' /proc/meminfo)"
if (( memory_kib < 6291456 && swap_kib == 0 )); then
  swap_path="/var/swap/mlomics.swap"
  mkdir -p "$(dirname "$swap_path")"
  if [[ ! -f "$swap_path" ]]; then
    if command -v fallocate >/dev/null 2>&1; then
      fallocate -l 4G "$swap_path"
    else
      dd if=/dev/zero of="$swap_path" bs=1M count=4096 status=progress
    fi
    chmod 600 "$swap_path"
    mkswap "$swap_path"
  fi
  swapon "$swap_path"
  if ! grep -Fq "$swap_path" /etc/fstab; then
    echo "$swap_path none swap sw 0 0" >> /etc/fstab
  fi
fi

docker --version
docker compose version
echo "Server deployment dependencies are ready."
