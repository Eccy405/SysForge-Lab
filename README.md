# SysForge Lab

**Academia y Laboratorio Integral de Soporte TI, Redes e Infraestructura (100% Client-Side)**

SysForge Lab es una estación de ingeniería interactiva diseñada para formar técnicos de soporte desde nivel cero hasta Soporte Nivel 2 / Infraestructura. Corre completamente en el navegador (sin backend ni dependencias nativas), lista para desplegar en **Vercel** y estudiar desde cualquier equipo.

---

## Módulos Incluidos (v1.0 MVP)

1. **Manual Técnico TI Completo (8 Bloques + Exportación `.md`)**
   - Hardware, POST, códigos de pitidos, BIOS/UEFI, MBR/GPT, Secure Boot y BSOD.
   - Cableado estructurado UTP Cat5e/Cat6, normas T568A/T568B, PoE y switches.
   - Redes TCP/IP (IPv4, CIDR, Gateway, DNS, DHCP, NAT, puertos y VLANs).
   - Administración Windows, Active Directory, GPOs, permisos NTFS vs. SMB y Visor de Eventos.
   - Fundamentos de Linux (`chmod`, `systemd`, `/var/log`, procesos y almacenamiento).
   - Periféricos, impresión en red, proxies, VPN y rendimiento.
   - Metodología profesional de troubleshooting (Modelo OSI L1→L7) y exportación a Markdown.
   - **Bloque 8 — Diccionario Completo de Comandos (Windows, AD y Linux):** 28 fichas estructuradas (sintaxis, propósito, funcionamiento interno, parámetros clave y lectura de salida) con buscador rápido por nombre o síntoma y exportación completa a `.md`.

2. **Talleres Interactivos de Capa Física y Arranque**
   - **Simulador de Ponchado RJ45:** ordenamiento visual de los 8 hilos (`T568A`, `T568B` y `Cable Cruzado`), crimpado y tester virtual de continuidad pin a pin (1–8).
   - **Simulador de BIOS / UEFI:** ajuste de *Boot Priority*, *VT-x/AMD-V*, *TPM 2.0*, *Secure Boot*, sensores de temperatura CPU y detección NVMe.

3. **Motor de Red Realista & Topología Interactiva**
   - Nodos editables: Router/Gateway (`192.168.10.1`), Servidor Principal (`192.168.10.10`), Switch L2 y estaciones `PC-01` a `PC-04`.
   - Validación determinista de subredes IPv4, conflictos de IP duplicada, leases DHCP/APIPA (`169.254.x.x`), resolución DNS y proxy HTTP.

4. **Terminal Híbrida Windows / Linux (Salida Bottom-Up)**
   - Conectada en tiempo real al estado de red, servicios, procesos y discos del laboratorio.
   - **Windows:** `ipconfig` (`/all`, `/release`, `/renew`), `ping`, `tracert`, `nslookup`, `arp -a`, `netstat -ano`, `net use`, `net user`, `gpupdate /force`, `tasklist`, `taskkill /pid`, `sfc /scannow`, `systeminfo`, `curl`.
   - **Linux (`SRV-CORE`):** `ip a`, `ss -tulnp`, `systemctl status|start|stop|restart`, `df -h`, `ls -lh /var/log`, `rm`, `top`, `tail -n 20 /var/log/syslog`, `chmod`.

5. **Consola de Administración Corporativa**
   - **Mini Active Directory:** desbloqueo de cuentas, restablecimiento de contraseñas y asignación de grupos (`Contabilidad`, `Ventas`, `TI_Admins`, `Impresion_Red`).
   - **Gestor de Servicios:** `DHCP Server`, `DNS Server`, `SMB File Share`, `Print Spooler`, `PostgreSQL Service` y `VPN Gateway`.
   - **Visor de Eventos y Administrador de Tareas:** Event IDs reales (`4625`, `4740`, `4199`, `5145`, `7031`, `2004`, `2013`), finalización de procesos fugados y monitoreo de particiones Linux.

6. **Centro de Tickets Realistas (14 Escenarios Progresivos)**
   - Inyección real de fallas en el simulador (Capa Física, BIOS/UEFI, Subred, DNS, IP Duplicada, DHCP/APIPA, Gateway, AD Lockout, Permisos SMB, Print Spooler, Proxy, Fuga CPU/RAM, Disco Linux `/var` al 100% y PostgreSQL detenido).
   - Validación determinista en vivo, rangos técnicos, tiempos de resolución en `localStorage` y exportación/importación de progreso en JSON.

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
