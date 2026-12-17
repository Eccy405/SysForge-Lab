# AI_MEMORY.md — SysForge Lab

> **Memoria Técnica y Arquitectura del Motor de Simulación**
> Proyecto: **SysForge Lab** (Academia y Laboratorio Integral de Soporte TI, Redes e Infraestructura)
> Stack: React 19 + TypeScript + Vite + Tailwind CSS v4 + Lucide Icons (100% Client-Side Estático, listo para Vercel)

---

## 1. Visión y Principios de Arquitectura

> **REGLA PERMANENTE OBLIGATORIA:** PROHIBIDO sobrescribir o eliminar comandos existentes en el parser (`src/engine/terminalEngine.ts`, `src/engine/v4TerminalCommands.ts`) o en el catálogo de comandos rápidos (`src/data/terminalCommands.ts`); toda expansión futura solo puede AÑADIR comandos o categorías nuevas.

SysForge Lab es una estación de ingeniería TI interactiva que simula de forma determinista un entorno corporativo completo en el navegador, sin backend ni dependencias nativas.

### Estética y Sistema de Diseño
- **Fondo principal:** `#09090b` (Obsidian Dark)
- **Superficies / Paneles:** `#12101c` (Deep Space Indigo) con bordes `#272238` / `#3b2d5c`
- **Acentos primarios:** Púrpura neón `#9333ea` y `#a855f7`
- **Telemetría semántica:**
  - Verde (`#22c55e` / `emerald-400`): Enlace activo, servicio `Running`, ping exitoso, ticket resuelto.
  - Ámbar (`#f59e0b` / `amber-400`): Advertencias, latencia, APIPA, discos casi llenos, prioridad media/alta.
  - Cian (`#06b6d4` / `cyan-400`): Datos de red, IP/CIDR, comandos, telemetría informativa.
  - Rojo (`#ef4444` / `rose-500`): Fallas críticas, conflictos IP, servicios detenidos, cuenta bloqueada, BSOD/errores.

---

## 2. Arquitectura del Estado Global (`LabState`)

El estado completo del laboratorio vive en un store React centralizado (`src/context/LabContext.tsx`) con acciones deterministas puras (`src/engine/networkEngine.ts` y `src/engine/terminalEngine.ts`).

### Entidades Principales (`src/types/lab.ts`)

1. **`NetworkNode` (Nodos de Topología)**
   - `router-gw` (Router / Gateway `192.168.10.1/24`, enlace WAN a Internet `8.8.8.8`, `google.com`, `whatsapp.com`, `portal.sysforge.local`)
   - `srv-main` (Servidor Principal `SRV-CORE` — `192.168.10.10/24`, aloja AD, DHCP, DNS, SMB, Spooler, PostgreSQL, VPN y entorno Linux `/var/log`)
   - `sw-core` (Switch Administrable L2 de 24 puertos con indicadores LED de enlace por nodo)
   - `pc-01` a `pc-04` (Estaciones de trabajo Windows 11 Pro en dominio `SYSFORGE.LOCAL`)
   - Cada nodo posee una `NicConfig`:
     - `cableConnected: boolean`
     - `mode: 'dhcp' | 'static'`
     - `ip: string`
     - `subnetMask: string`
     - `gateway: string`
     - `dns: string`
     - `proxyEnabled: boolean`
     - `proxyAddress: string`
     - `mac: string`

2. **`ServiceState` (Gestor de Servicios del Servidor)**
   - `dhcp`: DHCP Server (UDP 67/68)
   - `dns`: DNS Server (UDP/TCP 53)
   - `smb`: SMB File Share (`\\SRV-FILE\Contabilidad`, TCP 445)
   - `spooler`: Print Spooler (`HP-LaserJet-Oficina`, cola de impresión con jobs atascados)
   - `postgres`: PostgreSQL Service (TCP 5432, base de datos de inventario)
   - `vpn`: VPN Gateway (UDP 1194 / 51820)

3. **`AdUser` (Mini Active Directory)**
   - Usuarios corporativos (`mgarcia`, `jlopez`, `arojas`, `csilva`, `admin`) con:
     - `status: 'active' | 'locked'`
     - `failedAttempts: number`
     - `groups: ('Contabilidad' | 'Ventas' | 'TI_Admins' | 'Impresion_Red')[]`
     - `passwordLastReset: string`
     - `mappedDrives: Record<string, string>` (ej. `Z:` -> `\\SRV-FILE\Contabilidad`)

4. **`SystemProcess` & `EventLogEntry` & `LinuxDiskPartition`**
   - Procesos por equipo (`pid`, `name`, `cpuPercent`, `ramMb`, `status`, `user`, `critical`) para diagnosticar fugas de CPU/RAM (`tasklist`, `taskkill /pid`, Administrador de Tareas).
   - Logs del Visor de Eventos (`id`, `eventId`, `level`, `source`, `timestamp`, `message`, `host`).
   - Particiones Linux en `srv-main` (`/`, `/var`, `/home`, `/boot`) con `usedPercent` y archivos de log en `/var/log/syslog` y `/var/log/app-rotated.log` (limpiables vía terminal Linux `rm /var/log/app-rotated.log` o `truncate` / `journalctl --vacuum-size`).

5. **`PhysicalLabState` (Talleres de Capa Física y Arranque)**
   - **RJ45 Simulator:** Norma objetivo (`T568A`, `T568B`, `CROSSOVER`), arreglo de 8 pines para Extremo A y Extremo B, estado de crimpado y resultado del tester de continuidad pin a pin (1..8).
   - **BIOS / UEFI Simulator:** Orden de arranque (`bootOrder`: `['USB-FDD', 'PXE-Network', 'NVMe0-WindowsBootManager', 'DVD-ROM']`), `vtEnabled`, `tpmEnabled`, `secureBootEnabled`, `cpuTempC`, `nvmeDetected`, `saved`.

6. **`TicketProgress` (Centro de Tickets y Persistencia)**
   - 14 tickets progresivos con función `setup(state)` que inyecta la falla real en el simulador, y función `validate(state)` que verifica de forma determinista si el estudiante resolvió la causa raíz.
   - Persistencia en `localStorage` bajo la clave `sysforge_lab_progress_v1`:
     - Tickets completados, tiempo de resolución por ticket, rango técnico (`Aprendiz TI` -> `Soporte Nivel 1` -> `Especialista Redes` -> `Ingeniero Nivel 2` -> `Arquitecto SysForge`), exportación e importación JSON.

---

## 3. Reglas Deterministas del Motor de Simulación (`src/engine/networkEngine.ts`)

1. **Cálculo de Subred (IPv4 + Máscara):**
   - Conversión exacta a entero sin signo de 32 bits (`ipToInt`).
   - Validación de formato IPv4 y máscara contigua.
   - Dos nodos están en la misma subred L2 si y solo si `(ipA & maskA) === (ipB & maskB)` y ambos tienen `cableConnected === true`.
2. **Detección de Conflictos IP:**
   - Si dos o más nodos conectados comparten la misma dirección IPv4 válida (no APIPA `169.254.x.x` ni vacía), el motor marca `hasIpConflict: true` en ambos nodos y genera eventos de conflicto ARP en el Visor de Eventos.
3. **Asignación DHCP / APIPA:**
   - Al ejecutar `ipconfig /renew` o cambiar a modo DHCP:
     - Si `cableConnected === false`: error de medio desconectado.
     - Si el servicio `dhcp` en `srv-main` está `running`: asigna una IP libre del pool `192.168.10.101-150`, máscara `255.255.255.0`, gateway `192.168.10.1` y DNS `192.168.10.10`.
     - Si el servicio `dhcp` está `stopped`: asigna APIPA `169.254.x.y` con máscara `255.255.0.0`, sin gateway ni DNS.
4. **Enrutamiento y Salida a Internet (`canReach`):**
   - Mismo segmento LAN: requiere cable conectado, sin conflicto IP bloqueante en origen/destino, y coincidencia de subred.
   - Destino externo (`8.8.8.8`, `1.1.1.1`, dominios públicos): requiere que el nodo pueda alcanzar su `gateway` configurado, que el `gateway` sea `192.168.10.1` en la misma subred, y que el router tenga WAN activa.
5. **Resolución DNS (`resolveDns`):**
   - Requiere que el nodo tenga `dns` configurado apuntando a un servidor DNS alcanzable (`192.168.10.10` con servicio `dns === 'running'`, o DNS público `8.8.8.8`/`1.1.1.1` si tiene salida a Internet para dominios externos; los dominios `*.sysforge.local` solo los resuelve `192.168.10.10`).
6. **Navegación Web / Proxy:**
   - Si `proxyEnabled === true` y `proxyAddress` apunta a un proxy inexistente o caído (ej. `127.0.0.1:8888` o `10.99.99.5:3128`), las peticiones HTTP/HTTPS del navegador fallan (`ERR_PROXY_CONNECTION_FAILED`), aunque `ping` y `nslookup` funcionen.
7. **Acceso SMB (`net use`):**
   - Requiere servicio `smb === 'running'`, conectividad LAN con `192.168.10.10`, y que el usuario activo del equipo pertenezca al grupo requerido (`Contabilidad` para `\\SRV-FILE\Contabilidad`) y su cuenta esté `active`.

---

## 4. Terminal Híbrida (Salida de Abajo hacia Arriba)

- Los bloques de salida se renderizan en orden cronológico invertido o anclados desde abajo hacia arriba (los resultados más recientes aparecen inmediatamente encima del prompt o empujando los anteriores hacia arriba en un flujo bottom-up con scroll natural hacia el fondo/arriba según modo, manteniendo el prompt fijo y el último comando siempre visible en la parte inferior/superior inmediata).
- Implementaremos el diseño **bottom-up** exacto: la terminal crece de abajo hacia arriba (`flex-col-reverse` en el área de salida o historial con los eventos recientes abajo justo sobre la línea de comandos, y el historial fluyendo hacia arriba), con selector rápido de equipo (`PC-01`..`PC-04` en modo Windows CMD/PowerShell y `SRV-CORE` en modo Linux Bash).
- Comandos soportados:
  - **Windows / Red:** `ipconfig`, `ipconfig /all`, `ipconfig /release`, `ipconfig /renew`, `ping <dest>`, `tracert <dest>`, `nslookup <domain>`, `arp -a`, `netstat -ano`, `net use [unidad] [ruta]`, `netsh winhttp show proxy`, `net user [usuario]`, `net stop|start <servicio>`, `gpupdate /force`, `tasklist`, `taskkill /pid <id>`, `sfc /scannow`, `systeminfo`, `curl <url>` (para probar proxy/web).
  - **Linux (SRV-CORE):** `ip a`, `ss -tulnp`, `systemctl status <svc>`, `systemctl restart <svc>`, `systemctl start <svc>`, `systemctl stop <svc>`, `df -h`, `top`, `tail -n 20 /var/log/syslog`, `ls -lh /var/log`, `rm /var/log/app-rotated.log`, `truncate -s 0 /var/log/syslog`, `chmod <mode> <file>`.
  - **Globales:** `help`, `clear`, historial con `ArrowUp` / `ArrowDown`.

---

## 5. Registro de Avances (Log de Construcción)

- [x] **Fase 1:** Inicialización de repositorio Git, configuración de Vite + React + TypeScript + Tailwind CSS v4 y creación de `AI_MEMORY.md`.
- [x] **Fase 2:** Tipos (`src/types/lab.ts`), motor de red determinista (`src/engine/networkEngine.ts`), motor de terminal híbrida (`src/engine/terminalEngine.ts`), estado base (`src/data/initialState.ts`), 14 tickets (`src/data/tickets.ts`) y contexto global con persistencia (`src/context/LabContext.tsx`).
- [x] **Fase 3:** Módulo 1 — Manual Técnico TI Completo (`src/data/manualData.ts`, `src/components/ManualModule.tsx`) con 7 bloques y exportación Markdown.
- [x] **Fase 4:** Módulo 2 — Talleres de Capa Física RJ45 y BIOS/UEFI (`src/components/WorkshopsModule.tsx`).
- [x] **Fase 5:** Módulo 3 — Topología Interactiva y Editor de NICs (`src/components/TopologyModule.tsx`).
- [x] **Fase 6:** Módulo 4 — Terminal Híbrida Windows / Linux con flujo bottom-up (`src/components/TerminalModule.tsx`).
- [x] **Fase 7:** Módulo 5 — Consola de Administración: AD, Servicios, Visor de Eventos, Task Manager y Particiones Linux (`src/components/AdminConsoleModule.tsx`).
- [x] **Fase 8:** Módulo 6 — Centro de Tickets con 14 escenarios, validación en vivo y persistencia JSON (`src/components/TicketCenterModule.tsx`).
- [x] **Fase 9:** Ensamblado final (`src/App.tsx`), verificación de `npm run build`, `README.md` profesional y `git push` a GitHub.
- [x] **Fase 10 (v1.1):**
  - Agregado **Bloque 8: Diccionario Completo de Comandos (Windows, Active Directory y Linux)** en `src/data/commandDictionary.ts` y `src/components/ManualModule.tsx` con 28 fichas estructuradas en 3 categorías (`8.1 Red Windows`, `8.2 Sistema y AD`, `8.3 Servidor Linux`), buscador rápido por comando/síntoma, chips de filtro y exportación completa integrada en `.md` (por bloque y manual completo).
  - Añadido soporte nativo en `src/engine/terminalEngine.ts` para `netsh winhttp show proxy` y `net stop / net start <servicio>`.
  - Eliminado el botón visual "Renovar DHCP" del Editor de Adaptador NIC (`src/components/TopologyModule.tsx`), reemplazado por una nota técnica realista indicando el uso de `ipconfig /release` e `ipconfig /renew` desde la Terminal.
- [x] **Fix v1.1.1 (`rm` / `truncate` en Terminal Linux — Ticket 13):**
  - Corregido el predicado de búsqueda de archivos en `src/engine/terminalEngine.ts` (antes `targetPath.endsWith('app-rotated.log')` evaluaba `true` sobre el primer archivo `/var/log/syslog` y bloqueaba el borrado).
  - Soporte completo para `rm /var/log/app-rotated.log`, `rm -f /var/log/app-rotated.log` (elimina el archivo y baja `/var` de `40.0G/100%` a `12.0G/30%`) y `truncate -s 0 /var/log/app-rotated.log` (vacía el archivo a `0B` y libera `/var` a `30%`).
  - Mantiene bloqueo únicamente en logs activos del sistema (`/var/log/syslog`, `/var/log/auth.log`, `/var/log/postgresql.log`) y devuelve error estándar Linux (`rm: cannot remove '<archivo>': No such file or directory`) para rutas inexistentes.
- [x] **Expansión v2.0 (Nivel 2 y Nivel 3 — Infraestructura, Seguridad de Red y Servidores):**
  - **Nuevos Simuladores Deterministas (`src/types/lab.ts`, `src/engine/networkEngine.ts`, `src/context/LabContext.tsx`):**
    - *Consola de Firewall (UFW / Windows Firewall):* Tabla editable `firewallRules` por host/puerto/protocolo (`ALLOW`/`DENY`). `testTcpConnection()` evalúa primero conectividad/VLANs, luego el Firewall (`FILTERED / timeout` aunque el servicio esté `running`) y finalmente el servicio/puerto (`22`, `80`, `443`, `445`, `3389`, `5432`, `8080`).
    - *Switch Gestionable con VLANs (802.1Q):* `switchPorts` (`Gi0/1` Trunk, `Gi0/2` VLAN 20 Servidores, `Gi0/5–8` VLAN 10 Corporativa o VLAN 30 Invitados aislada) + toggle `interVlanRouting`. Si un cliente queda en VLAN 30, queda aislado de `SRV-CORE` y del DHCP corporativo.
    - *Editor de Zona DNS (`sysforge.local`):* Tabla editable `dnsZone` con registros `A`, `CNAME`, `MX` y `TXT` consultada directamente por `nslookup` y `dig`.
    - *Gestor de RAID & Backups:* Arreglo `/dev/md0` (RAID-1 con `/dev/sda` y `/dev/sdb`, estados `clean`/`degraded`/`resyncing`) inspeccionable con `mdadm --detail /dev/md0`, más `/backups/*.tar.gz` y `/etc/app/config.json` validado al iniciar `app-backend.service`.
  - **Terminal Híbrida v2.0 (`src/engine/terminalEngine.ts`):** Agregados `ufw status|allow|deny|delete`, `dig <dominio> [A|MX|CNAME|TXT]`, `mdadm --detail /dev/md0`, `ls /backups`, `tar -xzf /backups/<archivo> -C /`, `cat /etc/app/config.json`, `ssh <usuario>@<ip>` (valida firewall, `sshd` y `chmod 600` en llave privada), `telnet <ip> <puerto>` y `tnc / test-netconnection <ip> -port <puerto>`.
  - **Manual Técnico (10 Bloques + `.md`):** Agregados **Bloque 9 (Firewalls, VLANs y Segmentación)** y **Bloque 10 (DNS Avanzado, SSH/RDP, RAID y Backups)**, y ampliado el **Bloque 8** con 8 nuevas fichas de comandos (36 fichas totales).
  - **Centro de Tickets (22 Escenarios + Rangos L3):** Agregados Tickets 15 al 22 (`INC-2001` a `INC-2008`) manteniendo intactos los 14 de v1.0, con escalado de rangos hasta **Especialista Nivel 2** y **Arquitecto SysAdmin**.
- [x] **Expansión v3.0 (Nivel 3+ — SysAdmin Senior, DevOps, Enrutamiento y Modo Caos):**
  - **5 Nuevos Subsistemas Deterministas (`src/types/lab.ts`, `src/engine/networkEngine.ts`, `src/engine/chaosEngine.ts`, `src/components/DevOpsConsoles.tsx`, `src/components/ChaosTelemetryModule.tsx`):**
    - *Consola Nginx & SSL/TLS:* Virtual hosts (`intranet.sysforge.local`, `api.sysforge.local`) con `proxy_pass` editable, `nginx -t`, fechas SSL (`openssl x509 -noout -dates`), renovación `certbot renew` y recarga `systemctl reload nginx`. `testHttpHead()` devuelve errores reales (`502 Bad Gateway` o `SSL certificate expired`) ante desajustes.
    - *Mini-Docker Engine (`SRV-CORE`):* Contenedores `api-inventario` (:8080), `redis-cache` (:6379), `worker-facturas` (:8090) y `portainer-ui` (:9000) con variables de entorno editables, logs y validación de dependencias (`DB_PORT=5432` y PostgreSQL activo).
    - *Enrutamiento Estático, NAT & VPN Site-to-Site:* Tabla `ip route` hacia Sucursal Norte (`192.168.20.0/24` vía `wg0`), túnel WireGuard (`51820/udp` en UFW) y reglas NAT/Port Forwarding (`443 -> 192.168.10.10:443`).
    - *Cron & Scripts:* Tareas programadas (`crontab -l`) con validación de permisos ejecutables (`chmod +x /usr/local/bin/backup.sh`, `exit 126` vs `exit 0`).
    - *Telemetry Watch & Modo Caos Infinito:* Monitoreo SLA en vivo + generador infinito de 1 (Normal), 2 (Difícil) o 3 fallos simultáneos con reloj SLA de 8 minutos (Crisis Total), racha y mejor tiempo guardados en `localStorage`.
  - **Terminal Híbrida v3.0:** Agregados `docker ps [-a]`, `docker logs`, `docker start|restart|stop`, `nginx -t`, `certbot renew`, `openssl x509 -noout -dates`, `ip route`, `crontab -l`, `chmod +x`, `curl -I <url>` y `journalctl -u <servicio>`.
  - **Manual Técnico (13 Bloques + 47 Comandos en Bloque 8):** Agregados Bloques 11, 12 y 13 + 11 fichas nuevas en Bloque 8, todo exportable a `.md`.
  - **Centro de Tickets (32 Escenarios totales):** Agregados Tickets 23 al 32 (`INC-3001` a `INC-3010`) y rangos escalados hasta **Ingeniero DevOps** y **Principal Infrastructure Architect**.
- [x] **Mejora UX v3.1 (Ventana Desplegable Global del Incidente Activo):**
  - Creado `src/components/ActiveIncidentDrawer.tsx` e integrado en el encabezado persistente de `src/App.tsx`.
  - Unifica el banner de los 32 tickets de campaña (borde púrpura) y el de **Modo Caos** (borde rojo con reloj SLA en vivo) en un encabezado clickeable (`Ver detalles ▾` / `Ocultar ▴`) con overlay fijo que no pierde el scroll actual.
  - Incluye metadatos completos, síntomas, pistas opcionales ocultas por defecto, validación inline directa (`Validar Ticket` / `Validar Caos`), salto rápido a la pestaña de origen, cierre con tecla `Escape` y contracción automática al cambiar de pestaña.
- [x] **Pack v3.1 (10 Tickets Avanzados — Tickets 33 al 42 & Escalado 42/42):**
  - Agregada validación de dependencia `redis-cache` → `api-inventario` en `src/engine/terminalEngine.ts` y `src/context/LabContext.tsx`.
  - **Nuevos tickets en `src/data/tickets.ts`:**
    - `tk-33` (`INC-3101`): DNS `CNAME` `portal.sysforge.local → intranet.sysforge.local` + validación HTTP 200.
    - `tk-34` (`INC-3102`): Doble causa `PC-01` en `VLAN 30` + IP estática en otra subred → `VLAN 10` + modo DHCP + `ipconfig /release` & `/renew`.
    - `tk-35` (`INC-3103`): Dependencia Docker (`redis-cache` `Exited` → `api-inventario` CrashLoop) → levantar ambos en orden.
    - `tk-36` (`INC-3104`): Docker + Firewall BD (`5432/tcp` en `DENY` en UFW con PostgreSQL y `api-inventario` activos) → `ufw allow 5432/tcp`.
    - `tk-37` (`INC-3105`): Triple fallo `arojas` (bloqueada en AD + fuera de `Contabilidad` + `SMB` detenido) → desbloquear + grupo + SMB + `net use`.
    - `tk-38` (`INC-3106`): `/var` al 100% + `/usr/local/bin/logclean.sh` en `644` (`exit 126`) → liberar `/var` + `chmod +x /usr/local/bin/logclean.sh`.
    - `tk-39` (`INC-3107`): Caída total Sucursal Norte (`wg0` caído + `51820/udp` `DENY` + ruta `192.168.20.0/24` deshabilitada) → reparar las 3 capas.
    - `tk-40` (`INC-3108`): Portal público caído (NAT `443 → 192.168.10.77` + SSL expirado) → corregir NAT a `192.168.10.10` + `certbot renew` + `systemctl reload nginx`.
    - `tk-41` (`INC-3109`): Estación `PC-03` (`VT-x` desactivado en BIOS + proceso fugado PID `6104` al 94% CPU) → activar VT-x + F10 + `taskkill /pid 6104`.
    - `tk-42` (`INC-3110` — Jefe Final): Auditoría y Hardening (bloquear `23/tcp` Telnet en UFW + quitar proxy en `PC-02` + restaurar `/etc/app/config.json` desde `/backups` + confirmar `nginx`, `postgresql` y `api-inventario` activos).
  - Escalado de rangos sobre **42 tickets totales** con rango máximo **Master Systems Architect** (`42/42`).
- [x] **Expansión v4.0 ("Enterprise & SRE Edition" — Tickets 43 al 100 + 5 Módulos Avanzados):**
  - **5 Nuevas Consolas Enterprise (`src/components/EnterpriseConsoles.tsx`, `src/components/K8sStorageConsoles.tsx`):**
    1. *HAProxy / Keepalived VIP / Redis / Nginx Avanzado:* VIP `192.168.10.5`, backends `app-01`/`app-02`, Sticky Sessions, `X-Forwarded-Proto`, Redis `maxmemory-policy` (`noeviction` vs `allkeys-lru`), `client_max_body_size`, `proxy_read_timeout`, `fullchain.pem`, `rate-limiting`, `CORS`, `TLS 1.3` y `HSTS`.
    2. *Seguridad, WAF, Fail2Ban & NTP:* Jails Fail2Ban (ban/unban), excepciones WAF `403`, `chronyc` clock skew, `sudoers`, `authorized_keys` (`600`), GPO de scripts y overrides `/etc/hosts`.
    3. *PostgreSQL Admin:* `pg_stat_activity` (terminar PIDs bloqueantes / `idle in transaction`), `max_connections`, `pg_hba.conf`, `GRANT`, réplica WAL, `CREATE INDEX` y archivado `pg_wal`.
    4. *Mini-Kubernetes & CI/CD:* Nodos (`Ready`/`NotReady`/`Cordoned`), Deployments (`ImagePullBackOff`, `OOMKilled`, `CrashLoopBackOff`, `Pending`, Liveness Probe, Rollback), Secrets (`JWT_SECRET`), Service (`selector`/`targetPort`), Ingress + TLS, NetworkPolicy y Pipeline CI/CD.
    5. *Storage Avanzado & Red Enterprise:* LVM (`lvextend` + `resize2fs`), Inodos `/tmp` (`df -i`), `/etc/fstab` (`mount -a`), NFS `/etc/exports` (`rw` + `exportfs -ra`), STP, Trunk 802.1Q VLAN 20, MTU `wg0` y DHCP Scope.
  - **Comandos v4.0 (`src/engine/v4TerminalCommands.ts`):** `ping -f -l 1472`, `chronyc tracking|makestep`, `fail2ban-client`, `gpresult /r`, `df -i`, `rm -rf /tmp/session-spam`, `lvextend`, `resize2fs`, `mount -a`, `exportfs -ra`, `cat /etc/fstab|/etc/hosts`, `psql -c` (`pg_stat_activity`, `pg_terminate_backend`, `CREATE INDEX`, `GRANT`), `kubectl` (`get pods|nodes`, `describe`, `logs`, `rollout undo`, `uncordon`) y `redis-cli`.
  - **58 Nuevos Tickets Modulares por Acto (43–100):** `src/data/ticketsAct4.ts` (43–54), `ticketsAct5.ts` (55–66), `ticketsAct6.ts` (67–78), `ticketsAct7.ts` (79–90) y `ticketsAct8.ts` (91–100, incluyendo **Operación Apocalipsis 100/100**).
  - **UX de 100 Tickets (`src/components/TicketCenterModule.tsx`):** Pestañas por Acto (I–VIII), filtros por estado y prioridad, buscador instantáneo, paginación limpia y escala de rangos hasta **Staff SRE & Principal Architect (100/100)**.
  - **Manual Técnico (18 Bloques + 57 Comandos en Bloque 8):** Agregados Bloques 14 al 18 y 10 fichas nuevas en Bloque 8, todo exportable a `.md`.
- [x] **Refactorización v4.0.1 (Registro Centralizado de Comandos — Antirregresión):**
  - Creado `src/data/terminalCommands.ts` como única fuente de verdad (Single Source of Truth) para todos los comandos rápidos (v1.0 a v4.0) y la salida de `help` / `help <categoria>`.
  - Organizado en 8 categorías Linux (`sistema`, `servicios`, `seguridad`, `web`, `docker`, `storage`, `db`, `k8s`) y 2 categorías Windows (`red`, `sistema`).
  - Actualizado `src/components/TerminalModule.tsx` con buscador compacto, chips de filtro por categoría y acordeones con scroll interno para que todos los comandos históricos y nuevos permanezcan siempre accesibles.
  - Conectado `help [categoria]` en `src/engine/terminalEngine.ts` a `formatHelpOutput()` de `src/data/terminalCommands.ts`.
- [x] **Navegación Real con History API & Persistencia de Bandeja de Tickets (v4.1):**
  - Creado `src/utils/navigation.ts` con sincronización sobre la raíz (`/?tab=...&sub=...&act=...&page=...&ticket=...`) para evitar errores `404` al recargar (`F5`) en Vercel.
  - Integrado en `src/context/LabContext.tsx` (`nav`, `navigateTab`, `navigateAdminSub`, `navigateWorkshopSub`, `navigateManualSub`, `updateTicketsView`):
    - Cambios de pestaña principal (`tab`) y subpestaña (`sub` en Admin, Talleres y Manual) registran entradas con `window.history.pushState(...)` y restauran exactamente el estado al recibir `window.addEventListener('popstate', ...)` (botones Atrás/Adelante del navegador).
    - Cambios menores en la bandeja de Tickets (acto, página, filtro de estado/prioridad, búsqueda, ticket seleccionado) usan `window.history.replaceState(...)` para no contaminar el historial pero conservar la vista exacta ante `F5` o al navegar de regreso desde otras consolas.
    - Respaldo automático en `sessionStorage` (`sysforge_lab_nav_v1`) para conservar la sección incluso al entrar a la raíz limpia.
- [x] **Ajuste UX v4.1.1 (Manual TI y Diccionario de Comandos fijados al inicio):**
  - En `src/App.tsx`, la pestaña `Manual TI (18 Bloques)` pasa a ser la primera pestaña fijada (`Pin`) del menú superior.
  - En `src/components/ManualModule.tsx`, el **Bloque 08 — Diccionario Completo de Comandos** queda fijado en la primera posición del sidebar del Manual con insignia `Fijado`.
  - En `src/utils/navigation.ts`, el estado inicial por defecto (`createDefaultNavState()`) apunta a `tab: 'manual'` y `manualSub: 'bloque-8-diccionario-comandos'`.
