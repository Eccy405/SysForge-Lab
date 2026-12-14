# SysForge Lab

**Academia y Laboratorio Integral de Soporte TI, Redes e Infraestructura (100% Client-Side)**

SysForge Lab es una estación de ingeniería interactiva diseñada para formar técnicos de soporte desde nivel cero hasta Soporte Nivel 2 / Infraestructura. Corre completamente en el navegador (sin backend ni dependencias nativas), lista para desplegar en **Vercel** y estudiar desde cualquier equipo.

---

## Módulos Incluidos (v2.0 — Nivel 1, Nivel 2 y Nivel 3)

1. **Manual Técnico TI Completo (10 Bloques + Exportación `.md`)**
   - Hardware, POST, códigos de pitidos, BIOS/UEFI, MBR/GPT, Secure Boot y BSOD.
   - Cableado estructurado UTP Cat5e/Cat6, normas T568A/T568B, PoE y switches.
   - Redes TCP/IP (IPv4, CIDR, Gateway, DNS, DHCP, NAT, puertos y VLANs).
   - Administración Windows, Active Directory, GPOs, permisos NTFS vs. SMB y Visor de Eventos.
   - Fundamentos de Linux (`chmod`, `systemd`, `/var/log`, procesos y almacenamiento).
   - Periféricos, impresión en red, proxies, VPN y rendimiento.
   - Metodología profesional de troubleshooting (Modelo OSI L1→L7) y exportación a Markdown.
   - **Bloque 8 — Diccionario Completo de Comandos (Windows, AD y Linux):** 36 fichas estructuradas (sintaxis, propósito, funcionamiento interno, parámetros clave y lectura de salida) con buscador rápido por nombre o síntoma y exportación completa a `.md`.
   - **Bloque 9 — Firewalls, VLANs y Segmentación de Red:** UFW, Windows Firewall, políticas `ALLOW`/`DENY`, IEEE 802.1Q, Access vs. Trunk y aislamiento de subredes.
   - **Bloque 10 — DNS Avanzado, SSH/RDP, RAID y Backups 3-2-1:** Registros `A`, `CNAME`, `MX`, `TXT`, diagnóstico SSH/RDP, RAID 0/1/5/10 y recuperación de respaldos.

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

6. **Centro de Tickets Realistas (22 Escenarios Progresivos — L1, L2 y L3)**
   - **Tickets 01–14 (Nivel 1 / Fundamentos):** Capa Física RJ45, BIOS/UEFI, Subred, DNS, IP Duplicada, DHCP/APIPA, Gateway, AD Lockout, Permisos SMB, Print Spooler, Proxy, Fuga CPU/RAM, Disco Linux `/var` al 100% y PostgreSQL detenido.
   - **Tickets 15–22 (Nivel 2 y Nivel 3):** Firewall UFW (`443/tcp`), Switch VLAN 30 aislada, Registro DNS `A` (`intranet.sysforge.local`), Registro DNS `MX` de correo, SSH + Firewall + `chmod 600`, Escritorio Remoto RDP (`3389/tcp`), RAID-1 `/dev/md0` degradado y recuperación de `/etc/app/config.json` desde `/backups`.
   - Validación determinista en vivo, rangos técnicos hasta **Especialista Nivel 2** y **Arquitecto SysAdmin**, tiempos de resolución en `localStorage` y exportación/importación de progreso en JSON.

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
