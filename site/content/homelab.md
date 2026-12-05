---
title: "Homelab"
description: "Design notes for a single-node Proxmox homelab: capacity, network and trust boundaries, backups with a tested restore, monitoring, and what's next."
layout: "homelab"
wide: true
summary: "A single-node Proxmox cluster I run like production: least privilege, no inbound exposure, encrypted off-site backups with a tested restore, and monitoring that pages my phone."
spec:
  - { k: "host",    v: "Dell OptiPlex 7070" }
  - { k: "cpu",     v: "Intel i7-9700T · 8 cores" }
  - { k: "memory",  v: "32 GB" }
  - { k: "storage", v: "256 GB NVMe + 1 TB USB (data)" }
  - { k: "network", v: "1 GbE wired" }
  - { k: "stack",   v: "Proxmox VE 9 · Debian 13" }
guests:
  - { role: "dns",       sw: "AdGuard Home",              kind: "LXC", cpu: "1", ram: "512 MB", disk: "4 GB" }
  - { role: "proxy",     sw: "Caddy + internal CA",       kind: "LXC", cpu: "1", ram: "256 MB", disk: "4 GB" }
  - { role: "vpn",       sw: "Tailscale subnet router",   kind: "LXC", cpu: "1", ram: "256 MB", disk: "4 GB" }
  - { role: "dashboard", sw: "Homepage (Docker)",         kind: "LXC", cpu: "1", ram: "1.5 GB", disk: "8 GB" }
  - { role: "notify",    sw: "ntfy + ops bot (Docker)",   kind: "LXC", cpu: "",  ram: "",       disk: "",     shared: "shares the dashboard container" }
  - { role: "media",     sw: "Jellyfin",                  kind: "LXC", cpu: "",  ram: "",       disk: "" }
  - { role: "files",     sw: "Samba · Time Machine target", kind: "LXC", cpu: "", ram: "",      disk: "" }
  - { role: "dev-vm",    sw: "Debian · Docker Compose",   kind: "VM",  cpu: "6", ram: "16 GB",  disk: "64 GB" }
---

## Design decisions

### Containers by default, a VM only when it earns it
Every service runs in its own **unprivileged LXC container**, sized to what it actually uses (256 MB to 1.5 GB). The one VM is the dev box, which needs its own kernel for Docker and experiments.

> **Trade-off:** containers share the host kernel, so isolation is weaker than with VMs. That's acceptable for trusted, single-tenant services. Anything untrusted gets a VM; see the sandbox below.

### No inbound exposure
Nothing is port-forwarded on the router. Remote access goes through a **Tailscale subnet router**, so the tailnet sees the home network without any open ports. The Proxmox firewall limits SSH and the web UI to a single admin machine, SSH is key-only, and the reverse proxy answers only the home network and tailnet (everything else gets `403`).

> **Trade-off:** when the lab is down, devices that use it for DNS over Tailscale lose name resolution. It's documented, with a one-tap fallback.

### Private PKI instead of public certificates
Internal services get real HTTPS from a **private ECC root CA** run by Caddy (valid to 2036). The root is trusted on my devices, and the CA key never leaves the proxy container. Internal names never appear in public DNS or certificate transparency logs.

> **Trade-off:** every new device needs the root certificate installed once.

### Split-horizon DNS with encrypted upstreams
AdGuard Home resolves internal names through DNS rewrites, forwards everything else over **DNS-over-HTTPS** (Quad9 and Cloudflare) with **DNSSEC**, and filters about 400k blocklist rules. It's also the tailnet's DNS, so the same filtering follows my phone off Wi-Fi.

### Single node on purpose
HA, corosync and NFS are switched off. Swappiness is set to 10, logs are capped, Debian security patches apply daily, and Proxmox upgrades are manual.

> **Trade-off:** one box is one failure domain. I mitigate it with backups I've actually restored, rather than pretending to have redundancy.

## Backup and recovery

| | |
|---|---|
| schedule | nightly at 02:00, every guest (vzdump) |
| local retention | last 3 per guest |
| off-site | encrypted copy to Azure Blob (Canada Central) after every job |
| encryption | rclone crypt on the host: contents **and** file names. The cloud never sees plaintext |
| protection | 7-day soft delete against overwrite or deletion |
| host config | Proxmox, network, SSH and backup settings are copied with the guests |
| cost | about 7 GB, roughly $0.15 / month |
| **RPO** | **24 h** |
| restore test | 29 Oct 2026: pulled a guest from Azure, restored it as a temporary container, verified it served |

There are two runbooks: *host still works* (pull one archive and restore it) and *host is gone* (rebuild Proxmox, recreate the crypt remote, restore host config, then guests).

## Monitoring and alerting

- **Checks every 5 minutes** (systemd timers): guest state and the result and age of the last backup task through the Proxmox API, disk usage against a 90% threshold, TCP probes for each service, failed systemd units, and the off-site job's result.
- **Alerting without noise:** a failure has to appear on **two consecutive runs** before it pages me on Telegram, and I get a recovery message when it clears. A Sunday report summarises the week.
- **Ops bot:** a Telegram bot handles `/status`, `/backup` and a few fixed commands. It long-polls, so there's no inbound port, and it has no shell.
- **A dead-man's switch:** the checker can't report the host itself being off. The live status on this page covers that gap: the lab pushes an allowlisted summary here, and if the pushes stop, the panel turns amber.

## Infrastructure as code

VMs are provisioned with **Terraform** (Proxmox provider) as linked clones of a cloud-init Ubuntu 24.04 template. The containers are still built by hand from written runbooks, and moving them into code is the next step.

## Isolation for untrusted code

To take apart a scam Android app, I built a **throwaway VM on a dedicated bridge with no physical uplink**. The host decides every outbound connection, so the sample could be observed without touching the home network. When I was done, the VM, its snapshots and the bridge were destroyed.

## Known limitations

- Single host, single disk and a consumer ISP router: no hardware redundancy.
- The USB data drive is outside the backup set. Only the containers that serve it are backed up.
- Terraform covers VMs, not the containers yet.
