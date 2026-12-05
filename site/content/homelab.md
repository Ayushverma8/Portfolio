---
title: "Homelab"
description: "What runs at home, and why."
---

My homelab is one small-form-factor PC under a desk running [Proxmox VE](https://www.proxmox.com/). It's where I learn by breaking things that only I depend on, before I touch anything other people depend on.

{{< homelab-diagram >}}

## What runs

| service | what it does | why this one |
|---|---|---|
| Proxmox VE | hypervisor for VMs and LXC containers | snapshots before every risky change |
| AdGuard Home | DNS and ad blocking for the house | local names, fewer trackers |
| Caddy | reverse proxy with HTTPS | automatic certs from a private CA |
| Tailscale | reach home from anywhere | no ports open to the internet |
| Homepage | one dashboard for everything | I forget what I run |
| Jellyfin | media server | self-hosted, works on the TV |
| Kavita | e-book and comic library | reads well on a phone |
| ntfy | push notifications | scripts can ping my phone |
| Terraform | provisions VMs on Proxmox | rebuild instead of remember |

## Rules I try to follow

- **Nothing is exposed to the public internet.** Remote access goes through Tailscale.
- **Every container does one job.** Small blast radius, easy to rebuild.
- **Snapshot first, then change.** Rollback should take seconds.
- **Write it down.** If it isn't in my notes, it doesn't exist.

## Still to do

- TODO: backups off-site (3-2-1)
- TODO: move more of the setup into Terraform
- TODO: monitoring and alerts beyond "the TV stopped working"

Write-ups about the lab will go on the [blog](/blog/).
