# SysForge Lab

**Academia y Laboratorio Integral de Soporte TI, Redes e Infraestructura (100% Client-Side)**

SysForge Lab es una estación de ingeniería interactiva diseñada para formar técnicos de soporte desde nivel cero hasta Soporte Nivel 2 / Infraestructura. Corre completamente en el navegador (sin backend ni dependencias nativas), lista para desplegar en **Vercel** y estudiar desde cualquier equipo.

---

## Módulos Incluidos (v3.0 — Nivel 1, Nivel 2, Nivel 3+ DevOps & Modo Caos)

1. **Manual Técnico TI Completo (13 Bloques + Exportación `.md`)**
   - Bloques 1–7: Hardware/BIOS, Cableado UTP, Redes TCP/IP, Windows/AD, Linux, Impresión/Proxy y Troubleshooting OSI.
   - **Bloque 8 — Diccionario Completo de Comandos (Windows, AD, Linux y DevOps):** 47 fichas estructuradas con buscador rápido por nombre o síntoma.
   - **Bloque 9 — Firewalls, VLANs y Segmentación de Red (802.1Q).**
   - **Bloque 10 — DNS Avanzado, SSH/RDP, RAID y Backups 3-2-1.**
   - **Bloque 11 — Reverse Proxy (Nginx), Certificados SSL/TLS y Errores HTTP (`502`, `504`, `403`, `certbot`).**
   - **Bloque 12 — Contenedores (Docker) y Automatización (Cron / Scripts).**
   - **Bloque 13 — Enrutamiento Estático (`ip route`), NAT, VPN Site-to-Site y Monitoreo (SLA).**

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

6. **Centro de Tickets Realistas (42 Escenarios Progresivos — L1 a L3+ Master) + Telemetry Watch & Modo Caos Infinito**
   - **Tickets 01–14 (Nivel 1):** Capa Física RJ45, BIOS/UEFI, Subred, DNS, IP Duplicada, DHCP/APIPA, Gateway, AD Lockout, Permisos SMB, Print Spooler, Proxy, Fuga CPU/RAM, Disco Linux `/var` al 100% y PostgreSQL.
   - **Tickets 15–22 (Nivel 2 y Nivel 3):** Firewall UFW, Switch VLAN 30, DNS `A` y `MX`, SSH + `chmod 600`, RDP 3389, RAID-1 `/dev/md0` degradado y recuperación de `/etc/app/config.json` desde `/backups`.
   - **Tickets 23–32 (Nivel 3+ DevOps & Crisis):** Nginx 502 Bad Gateway, SSL Expirado + `certbot renew`, Docker CrashLoop (`worker-facturas`), Docker + UFW doble causa (`portainer-ui`), Ruta estática a Sucursal Norte (`192.168.20.10`), VPN Site-to-Site `wg0`, Cron `exit 126`, NAT Port Forwarding, Incidente Multi-Capa y Simulacro Final Crisis de Producción.
   - **Tickets 33–42 (Pack v3.1 Avanzado & Jefe Final):** DNS `CNAME` + Nginx, VLAN + DHCP doble causa (`PC-01`), Dependencia Docker (`redis-cache` → `api-inventario`), Firewall BD (`5432/tcp`), Triple fallo AD/Grupo/SMB (`arojas`), Disco `/var` + Cron `logclean.sh`, Caída total Sucursal Norte (VPN+UFW+Ruta), Portal Público (NAT+SSL), BIOS VT-x + fuga CPU (`PC-03`) y Jefe Final de Auditoría & Hardening (Telnet 23/tcp, Proxy, Backup y recuperación).
   - **Ventana Desplegable Global, Telemetry Watch & Modo Caos Infinito:** Consulta síntomas, pistas y valida desde cualquier pestaña + generador infinito (**Normal**, **Difícil**, **Crisis Total con reloj SLA de 8 min**) y rangos hasta **Master Systems Architect (42/42)**.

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
