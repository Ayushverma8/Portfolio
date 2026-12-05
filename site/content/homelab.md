---
title: "Homelab"
description: "One small PC under a desk: what runs on it, how it stays up, and its live status."
layout: "homelab"
wide: true
services:
  - { role: "dns",       tech: "AdGuard Home", why: "Local names and fewer trackers for the whole house." }
  - { role: "proxy",     tech: "Caddy",        why: "HTTPS everywhere, with certs from my own private CA." }
  - { role: "vpn",       tech: "Tailscale",    why: "Reach home from anywhere with zero open ports." }
  - { role: "dashboard", tech: "Homepage",     why: "One page for everything, because I forget what I run." }
  - { role: "media",     tech: "Jellyfin",     why: "Self-hosted media that plays on the TV." }
  - { role: "files",     tech: "SMB share",    why: "One place for files, reachable from every device." }
  - { role: "notify",    tech: "ntfy",         why: "Any script can ping my phone." }
  - { role: "dev-vm",    tech: "Docker · k3s", why: "Throwaway sandboxes for whatever I'm learning." }
also: "Also on the box: Kavita for books, and Terraform to provision VMs on Proxmox."
care:
  - { t: "Snapshots first",   d: "Every risky change starts with a Proxmox snapshot, so rollback takes seconds." }
  - { t: "Nightly backups",   d: "Proxmox backs up every guest each night, and a copy goes off-site." }
  - { t: "Alerts to my phone", d: "A checker runs every 5 minutes and messages me when something breaks, and again when it recovers." }
  - { t: "Status on this page", d: "The same checker pushes a small, anonymised summary here. Nothing on the internet can reach in." }
hardware: "Dell OptiPlex 7070 · Proxmox VE · 1 VM, 7 containers"
projects:
  - name: "morning"
    title: "A morning briefing, written by my lab"
    body: "At 6:00 my phone gets weather, calm headlines, a quote and a memory from my rides. A daily one-liner about my riding is written by an AI model, and rejected automatically if it contains a single number that isn't in the real stats."
    tags: ["python", "systemd", "ntfy", "llm"]
  - name: "bot"
    title: "An ops bot in my pocket"
    body: "A Telegram bot for /status, /backup, reminders, and saving any note, photo or file I send it. It polls instead of listening, so no port is open, and it has no shell."
    tags: ["telegram", "proxmox api", "sqlite"]
  - name: "alerts"
    title: "Alerts that don't cry wolf"
    body: "A checker runs every 5 minutes. A problem has to show up twice before it pings me, and I hear again when it's fixed. Sundays bring a weekly report, including how much the DNS blocked."
    tags: ["monitoring", "systemd timers"]
  - name: "backups"
    title: "Encrypted off-site backups"
    body: "Every guest is backed up nightly, then encrypted on the box before a copy leaves the house. The cloud only ever sees scrambled file names and contents."
    tags: ["proxmox", "encryption", "3-2-1"]
  - name: "sandbox"
    title: "A cage for suspicious apps"
    body: "A throwaway VM on a network bridge with no physical port, where every outbound connection is decided by the host. Built to take apart a scam Android app safely."
    tags: ["security", "networking", "reverse engineering"]
  - name: "ca"
    title: "My own certificate authority"
    body: "Every service at home gets real HTTPS from a private root CA that my devices trust, so there are no browser warnings and no public DNS."
    tags: ["pki", "caddy", "tls"]
log:
  - { d: "Dec 2026", t: "Wired the lab's health checks to a live status panel on this website." }
  - { d: "29 Nov",   t: "Added Jellyfin for media; tuned TV streaming speed." }
  - { d: "28 Nov",   t: "Tore down the APK sandbox after the investigation." }
  - { d: "22 Nov",   t: "Cleaned up the dev VM: fewer things running, less to patch." }
  - { d: "10 Nov",   t: "Tested 852 free TV streams from home: 623 played, the rest were cut." }
  - { d: "Oct 2026", t: "Started the lab notes. If it isn't written down, it doesn't exist." }
rules:
  - { t: "Nothing exposed", d: "No ports open to the internet. Remote access goes through Tailscale." }
  - { t: "One job per container", d: "Small blast radius, easy to rebuild." }
  - { t: "Rebuild, don't remember", d: "If it isn't in code or my notes, it doesn't exist." }
  - { t: "Break it at home first", d: "The lab is where mistakes are cheap." }
---

One small-form-factor PC under a desk running [Proxmox VE](https://www.proxmox.com/). It's where I learn by breaking things only I depend on, before I touch anything other people depend on.
