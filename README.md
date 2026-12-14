# SysForge Lab

**Academia y Laboratorio Integral de Soporte TI, Redes e Infraestructura (100% Client-Side)**

SysForge Lab es una estación de ingeniería interactiva diseñada para formar técnicos de soporte desde nivel cero hasta Soporte Nivel 2 / Infraestructura. Corre completamente en el navegador (sin backend ni dependencias nativas), lista para desplegar en **Vercel** y estudiar desde cualquier equipo.

---

## Módulos Incluidos (v4.0 — Enterprise & SRE Edition • 100 Tickets)

1. **Manual Técnico TI Completo (18 Bloques + Exportación `.md`)**
   - Bloques 1–7: Hardware/BIOS, Cableado UTP, Redes TCP/IP, Windows/AD, Linux, Impresión/Proxy y Troubleshooting OSI.
   - **Bloque 8 — Diccionario Completo de Comandos (Windows, AD, Linux, DevOps & SRE):** 57 fichas estructuradas con buscador rápido por nombre o síntoma.
   - **Bloques 9–13:** Firewalls/VLANs 802.1Q, DNS Avanzado/SSH/RDP/RAID/Backups, Nginx/SSL, Docker/Cron y Routing/NAT/VPN.
   - **Bloques 14–18 (Enterprise & SRE):** Redes Enterprise (STP, Trunk, MTU, NTP, SPF/DMARC), Storage LVM/Inodos/NFS & PostgreSQL Admin, HAProxy/Keepalived/Redis/WAF, Kubernetes & CI/CD y Gestión de Crisis SRE.

2. **Talleres Interactivos de Capa Física y Arranque**
   - **Simulador de Ponchado RJ45:** ordenamiento visual de los 8 hilos (`T568A`, `T568B` y `Cable Cruzado`), crimpado y tester virtual de continuidad pin a pin (1–8).
   - **Simulador de BIOS / UEFI:** ajuste de *Boot Priority*, *VT-x/AMD-V*, *TPM 2.0*, *Secure Boot*, sensores de temperatura CPU y detección NVMe.

3. **Motor de Red Realista, Topología Interactiva & Switch con VLANs (802.1Q)**
   - Nodos editables: Router/Gateway (`192.168.10.1`), Servidor Principal (`192.168.10.10`), Switch L2/L3 gestionable (`VLAN 10 - Corporativa`, `VLAN 20 - Servidores`, `VLAN 30 - Invitados`) y estaciones `PC-01` a `PC-04` (con control RDP 3389).
   - Validación determinista de subredes IPv4, aislamiento VLAN, conflictos de IP duplicada, leases DHCP/APIPA (`169.254.x.x`), reglas de Firewall, resolución DNS y proxy HTTP.

4. **Terminal Híbrida Windows / Linux (Salida Bottom-Up)**
   - Conectada en tiempo real al estado de red, VLANs, firewall, zona DNS, servicios, procesos, RAID y backups del laboratorio.
   - **Windows:** `ipconfig` (`/all`, `/release`, `/renew`), `ping`, `tracert`, `nslookup`, `dig`, `arp -a`, `netstat -ano`, `net use`, `netsh winhttp show proxy`, `telnet`, `tnc` / `test-netconnection`, `ssh`, `net user`, `net stop/start`, `gpupdate /force`, `tasklist`, `taskkill /pid`, `sfc /scannow`, `systeminfo`, `curl`.
   - **Linux (`SRV-CORE`):** `ip a`, `ss -tulnp`, `ufw status|allow|deny|delete`, `dig`, `systemctl status|start|stop|restart`, `df -h`, `mdadm --detail /dev/md0`, `ls -lh /var/log`, `ls /backups`, `cat /etc/app/config.json`, `tar -xzf`, `rm`, `truncate -s 0`, `top`, `tail -n 20 /var/log/syslog`, `chmod`.

5. **Consola de Administración Corporativa**
   - **Mini Active Directory:** desbloqueo de cuentas, restablecimiento de contraseñas y asignación de grupos (`Contabilidad`, `Ventas`, `TI_Admins`, `Impresion_Red`).
   - **Gestor de Servicios:** `DHCP`, `DNS`, `SMB`, `Print Spooler`, `PostgreSQL`, `VPN`, `Nginx`, `OpenSSH` y `App Backend API`.
   - **Firewall (UFW / Puertos):** reglas editables `ALLOW`/`DENY` para `SRV-CORE` y clientes.
   - **Editor de Zona DNS (`sysforge.local`):** registros reales `A`, `CNAME`, `MX` y `TXT`.
   - **Gestor de RAID & Backups:** arreglo `/dev/md0` (RAID-1), reemplazo de disco, resync y respaldos `/backups/*.tar.gz`.
   - **Visor de Eventos y Administrador de Tareas:** Event IDs reales, finalización de procesos fugados y monitoreo de particiones Linux.

6. **Centro de Tickets Realistas (100 Escenarios Progresivos — Actos I al VIII) + Telemetry Watch & Modo Caos Infinito**
   - **Actos I–III (Tickets 01–42):** Fundamentos L1, Redes/AD/Linux, L2/L3 DevOps (UFW, VLANs, DNS, SSH/RDP, RAID, Backups, Nginx/SSL, Docker, VPN, Cron, NAT y Hardening).
   - **Acto IV (Tickets 43–54):** DHCP Scope, Clock Skew NTP/Kerberos, MTU, STP, Trunk 802.1Q, SPF/DMARC, `/etc/hosts`, Fail2Ban, GPO, Inodos y SSH/Sudoers.
   - **Acto V (Tickets 55–66):** LVM Online (`lvextend`/`resize2fs`), `/etc/fstab`, NFS, PostgreSQL (`max_connections`, deadlocks, `pg_hba.conf`, `GRANT`, réplica, índices y `pg_wal`).
   - **Acto VI (Tickets 67–78):** HAProxy, Keepalived VIP, Sticky Sessions, Redis OOM (`allkeys-lru`), Nginx `413`/`504`/CORS/TLS 1.3/HSTS, WAF y DDoS L7.
   - **Acto VII (Tickets 79–90):** Mini-Kubernetes (`ImagePullBackOff`, `OOMKilled`, `CrashLoopBackOff`, Service, `Pending`/`Cordoned`, Liveness Probe, Ingress, CI/CD, Rollback y NetworkPolicies).
   - **Acto VIII (Tickets 91–100):** 10 Simulacros de Crisis Empresarial (Blue Team, Black Friday, Desastre Storage, ISO 27001 y **Operación Apocalipsis 100/100**).
   - **UX de 100 Tickets, Ventana Desplegable Global, Telemetry Watch & Modo Caos:** Pestañas por Acto, filtros, paginación y progresión hasta **Staff SRE & Principal Architect (100/100)**.

---

## Stack Tecnológico

- **React 19** + **TypeScript**
- **Vite 6**
- **Tailwind CSS v4**
- **Lucide React**

## Desarrollo Local y Build

```bash
npm install
npm run dev
npm run build
```

## Despliegue en Vercel

El proyecto es 100% estático (`dist/`). Solo conecta el repositorio en Vercel con:
- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
