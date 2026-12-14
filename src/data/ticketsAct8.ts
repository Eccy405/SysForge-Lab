import type { LabState, TicketDefinition } from '../types/lab';
import {
  canReachLanNode,
  canReachRemoteBranch,
  checkFirewallPort,
  isApipa,
  queryDnsZone,
  resolveDns,
} from '../engine/networkEngine';

const clone = (s: LabState): LabState => JSON.parse(JSON.stringify(s)) as LabState;

export const TICKETS_ACT8: TicketDefinition[] = [
  {
    id: 'tk-91',
    code: 'INC-8001',
    title: 'Tormenta de DNS y Correo: BIND detenido + MX/SPF rotos + hosts alterado',
    priority: 'Crítica',
    category: 'Acto VIII / Crisis DNS & Correo',
    affectedUser: 'Toda la empresa',
    affectedHost: 'SRV-CORE & PC-01',
    symptom:
      'Falló toda la resolución interna, rebotan correos salientes/entrantes y PC-01 resuelve intranet.sysforge.local a una IP falsa.',
    hint: '1) Inicia DNS Server, 2) Restaura MX "@" -> mail.sysforge.local y SPF con 192.168.10.10, 3) Elimina el override en /etc/hosts (Seguridad & NTP).',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.services.dns.status = 'stopped';
      s.dnsZone = s.dnsZone
        .filter((r) => r.type !== 'MX')
        .map((r) => (r.type === 'TXT' && r.host === '@' ? { ...r, value: 'v=spf1 ip4:1.2.3.4 -all' } : r));
      s.security.clientHostsOverride = { 'intranet.sysforge.local': '192.168.10.99' };
      return s;
    },
    validate: (state) => {
      const dnsUp = state.services.dns.status === 'running';
      const mxOk = Boolean(queryDnsZone(state, 'srv-main', 'sysforge.local', 'MX').records?.some((r) => r.value.includes('mail.sysforge.local')));
      const spfOk = state.dnsZone.some((r) => r.type === 'TXT' && r.value.includes('192.168.10.10'));
      const hostsOk = resolveDns(state, 'pc-01', 'intranet.sysforge.local').ip === '192.168.10.10';
      if (dnsUp && mxOk && spfOk && hostsOk) {
        return { ok: true, details: 'BIND activo, MX/SPF válidos y /etc/hosts limpio.' };
      }
      return {
        ok: false,
        details: `${!dnsUp ? 'Inicia DNS. ' : ''}${!mxOk ? 'Agrega MX mail.sysforge.local. ' : ''}${!spfOk ? 'Corrige SPF. ' : ''}${!hostsOk ? 'Limpia /etc/hosts.' : ''}`,
      };
    },
  },
  {
    id: 'tk-92',
    code: 'INC-8002',
    title: 'Apagón en Sucursal Norte: wg0 + UFW 51820 + Ruta + MTU 1500',
    priority: 'Crítica',
    category: 'Acto VIII / Crisis Enlace WAN',
    affectedUser: 'Sede Central & Sucursal Norte',
    affectedHost: 'GW-CORP-01 & SRV-CORE',
    symptom:
      'Sucursal Norte quedó incomunicada tras tormenta eléctrica: VPN caída, puerto 51820/udp bloqueado, ruta ausente y MTU desconfigurado.',
    hint: 'Repara los 4 puntos: habilita ruta 192.168.20.0/24, abre 51820/udp en UFW, levanta wg0 y fija MTU=1420 en Storage & Red.',
    recommendedModule: 'topology',
    setup: (base) => {
      const s = clone(base);
      s.vpnTunnelUp = false;
      s.services.vpn.status = 'stopped';
      s.firewallRules = s.firewallRules.map((r) => (r.port === 51820 ? { ...r, action: 'DENY' } : r));
      s.staticRoutes = s.staticRoutes.map((r) => (r.destination === '192.168.20.0/24' ? { ...r, enabled: false } : r));
      s.enterpriseNetStorage.wgMtu = 1500;
      return s;
    },
    validate: (state) => {
      const branch = canReachRemoteBranch(state, 'pc-01');
      const mtuOk = state.enterpriseNetStorage.wgMtu <= 1420;
      if (branch.reachable && mtuOk) {
        return { ok: true, details: 'Sucursal Norte operativa con wg0, ruta, UFW 51820/udp y MTU 1420.' };
      }
      return { ok: false, details: `${!branch.reachable ? branch.reason + ' ' : ''}${!mtuOk ? 'Ajusta MTU wg0 <= 1420.' : ''}` };
    },
  },
  {
    id: 'tk-93',
    code: 'INC-8003',
    title: 'Contención de Intrusión (Blue Team): cuenta AD, Cron malicioso, Telnet 23 e IP atacante',
    priority: 'Crítica',
    category: 'Acto VIII / Respuesta a Incidentes',
    affectedUser: 'SOC / Seguridad',
    affectedHost: 'SRV-CORE (AD + UFW + Cron + Fail2Ban)',
    symptom:
      'Intrusión detectada: cuenta sospechosa "temp_admin" activa en AD, puerto 23/tcp abierto, cron malicioso "/tmp/beacon.sh" e IP atacante 198.51.100.77 activa.',
    hint: '1) Bloquea "temp_admin" en AD, 2) Bloquea 23/tcp en UFW, 3) Elimina el cron malicioso en Cron & Scripts, 4) Banea 198.51.100.77 en Fail2Ban.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.adUsers.push({
        username: 'temp_admin',
        fullName: 'Cuenta Sospechosa (Backdoor)',
        department: 'Desconocido',
        status: 'active',
        failedAttempts: 0,
        groups: ['TI_Admins'],
        lastPasswordReset: '2026-12-14',
        mappedDrives: {},
      });
      s.firewallRules.push({
        id: 'fw-intrusion-23',
        hostId: 'srv-main',
        port: 23,
        protocol: 'TCP',
        action: 'ALLOW',
        comment: 'Backdoor Telnet',
      });
      s.cronJobs.push({
        id: 'cron-evil',
        schedule: '*/5 * * * *',
        scriptPath: '/tmp/beacon.sh',
        permissions: '-rwxr-xr-x',
        description: 'PERSISTENCIA MALICIOSA DETECTADA',
        lastExitCode: 0,
        lastOutput: 'Beacon sent to 198.51.100.77',
      });
      return s;
    },
    validate: (state) => {
      const userLocked = state.adUsers.find((u) => u.username === 'temp_admin')?.status === 'locked';
      const portClosed = !checkFirewallPort(state, 'srv-main', 23, 'TCP').allowed;
      const cronGone = !state.cronJobs.some((j) => j.id === 'cron-evil');
      const ipBanned = state.security.bannedIps.includes('198.51.100.77');
      if (userLocked && portClosed && cronGone && ipBanned) {
        return { ok: true, details: 'Intrusión contenida al 100%: cuenta bloqueada, 23/tcp cerrado, cron eliminado e IP baneada.' };
      }
      return {
        ok: false,
        details: `${!userLocked ? 'Bloquea temp_admin. ' : ''}${!portClosed ? 'Bloquea 23/tcp. ' : ''}${!cronGone ? 'Elimina cron /tmp/beacon.sh. ' : ''}${!ipBanned ? 'Banea 198.51.100.77.' : ''}`,
      };
    },
  },
  {
    id: 'tk-94',
    code: 'INC-8004',
    title: 'Migración de BD fallida: pg_hba + GRANT + índice faltante + max_connections',
    priority: 'Crítica',
    category: 'Acto VIII / Crisis PostgreSQL',
    affectedUser: 'Toda la empresa',
    affectedHost: 'SRV-CORE (PostgreSQL)',
    symptom:
      'Tras migrar PostgreSQL, K8s (10.244.0.0/16) es rechazado, app_user no tiene GRANT, falta el índice de inventario y max_connections está en 15.',
    hint: 'En Consola Admin > PostgreSQL Admin autoriza 10.244.0.0/16 en pg_hba, otorga GRANT a app_user, crea el índice y sube max_connections >= 100.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.postgresAdmin.pgHbaAllowedCidrs = ['127.0.0.1/32'];
      s.postgresAdmin.appUserGranted = false;
      s.postgresAdmin.hasInventarioIndex = false;
      s.postgresAdmin.maxConnections = 15;
      return s;
    },
    validate: (state) => {
      const p = state.postgresAdmin;
      const ok = p.pgHbaAllowedCidrs.includes('10.244.0.0/16') && p.appUserGranted && p.hasInventarioIndex && p.maxConnections >= 100;
      return {
        ok,
        details: ok
          ? 'PostgreSQL completamente recuperado tras migración.'
          : 'Verifica: pg_hba (10.244.0.0/16), GRANT app_user, índice inventario y max_connections >= 100.',
      };
    },
  },
  {
    id: 'tk-95',
    code: 'INC-8005',
    title: 'Black Friday en Producción: app-02 DOWN + Redis OOM + Nginx 504 + sin Rate-Limit',
    priority: 'Crítica',
    category: 'Acto VIII / Crisis Tráfico Alto',
    affectedUser: 'Clientes & Ventas',
    affectedHost: 'HAProxy / Redis / Nginx',
    symptom:
      'Pico de Black Friday tumbó app-02, llenó Redis en OOM, corta reportes a 5s (504) y falta rate-limiting.',
    hint: 'En Consola Admin > HA, Redis & Nginx: sube app-02 a UP, cambia Redis a allkeys-lru, sube proxy_read_timeout >= 60s y activa rate-limiting.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.haProxy.backends = s.haProxy.backends.map((b) => (b.name === 'app-02' ? { ...b, status: 'DOWN' } : b));
      s.redis.policy = 'noeviction';
      s.redis.oomError = true;
      s.redis.usedMemoryMb = 512;
      s.nginxAdvanced.proxyReadTimeoutSec = 5;
      s.nginxAdvanced.rateLimitingEnabled = false;
      return s;
    },
    validate: (state) => {
      const ok =
        state.haProxy.backends.every((b) => b.status === 'UP') &&
        state.redis.policy === 'allkeys-lru' &&
        !state.redis.oomError &&
        state.nginxAdvanced.proxyReadTimeoutSec >= 60 &&
        state.nginxAdvanced.rateLimitingEnabled;
      return {
        ok,
        details: ok
          ? 'Infraestructura estabilizada para pico de Black Friday.'
          : 'Revisa app-02 UP, Redis allkeys-lru, proxy_read_timeout >= 60s y rate-limiting.',
      };
    },
  },
  {
    id: 'tk-96',
    code: 'INC-8006',
    title: 'Desastre de Almacenamiento: RAID degradado + Inodos 100% + fstab roto + config corrupta',
    priority: 'Crítica',
    category: 'Acto VIII / Crisis Storage',
    affectedUser: 'Infraestructura',
    affectedHost: 'SRV-CORE',
    symptom:
      'Fallo masivo de almacenamiento: /dev/md0 degradado, /tmp al 100% de inodos, /etc/fstab corrupto y /etc/app/config.json dañado.',
    hint: '1) Reemplaza /dev/sdb + Resync en RAID, 2) "rm -rf /tmp/session-spam", 3) Corrige /etc/fstab + "mount -a", 4) Restaura /etc/app/config.json desde /backups.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.raid.state = 'degraded';
      s.raid.disks[1].status = 'faulty';
      s.enterpriseNetStorage.tmpInodePercent = 100;
      s.enterpriseNetStorage.fstabValid = false;
      s.enterpriseNetStorage.backupMounted = false;
      s.appConfigJson = '{ CORRUPTED_STORAGE_EVENT }';
      return s;
    },
    validate: (state) => {
      const raidOk = state.raid.state === 'clean' && state.raid.disks.every((d) => d.status === 'active');
      const inodesOk = state.enterpriseNetStorage.tmpInodePercent < 50;
      const fstabOk = state.enterpriseNetStorage.fstabValid && state.enterpriseNetStorage.backupMounted;
      let cfgOk = false;
      try {
        cfgOk = JSON.parse(state.appConfigJson)?.service === 'sysforge-inventory-api';
      } catch {
        cfgOk = false;
      }
      if (raidOk && inodesOk && fstabOk && cfgOk) {
        return { ok: true, details: 'Desastre de almacenamiento completamente superado.' };
      }
      return {
        ok: false,
        details: `${!raidOk ? 'RAID /dev/md0. ' : ''}${!inodesOk ? 'Inodos /tmp. ' : ''}${!fstabOk ? 'fstab + mount -a. ' : ''}${!cfgOk ? 'Restaurar config.json.' : ''}`,
      };
    },
  },
  {
    id: 'tk-97',
    code: 'INC-8007',
    title: 'Caos de Lunes 8:00 AM: NTP + DHCP agotado + Print Spooler + PC-04 en VLAN 30',
    priority: 'Crítica',
    category: 'Acto VIII / Crisis Oficina',
    affectedUser: 'Toda la oficina',
    affectedHost: 'SRV-CORE / SW-CORE / PC-04',
    symptom:
      'Al iniciar la semana fallan los logins (clock skew), se agotó el DHCP Scope, la impresora está atascada y PC-04 quedó en VLAN 30.',
    hint: '1) chronyc makestep, 2) Limpia DHCP Scope, 3) Reinicia Print Spooler, 4) Pasa PC-04 (Gi0/8) a VLAN 10 y ejecuta ipconfig /renew en PC-04.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.security.ntpOffsetSeconds = 900;
      s.enterpriseNetStorage.dhcpScopeUsed = 50;
      s.services.spooler.status = 'stopped';
      s.services.spooler.stuckJobs = 22;
      s.switchPorts = s.switchPorts.map((p) => (p.nodeId === 'pc-04' ? { ...p, vlan: 30 } : p));
      s.nodes['pc-04'].nic.ip = '169.254.82.114';
      return s;
    },
    validate: (state) => {
      const ntpOk = Math.abs(state.security.ntpOffsetSeconds) < 5;
      const dhcpOk = state.enterpriseNetStorage.dhcpScopeUsed < state.enterpriseNetStorage.dhcpScopeTotal;
      const spoolOk = state.services.spooler.status === 'running' && (state.services.spooler.stuckJobs ?? 0) === 0;
      const pc4Ok =
        state.switchPorts.find((p) => p.nodeId === 'pc-04')?.vlan === 10 &&
        !isApipa(state.nodes['pc-04'].nic.ip) &&
        canReachLanNode(state, 'pc-04', 'srv-main').reachable;
      if (ntpOk && dhcpOk && spoolOk && pc4Ok) {
        return { ok: true, details: '¡Lunes 8:00 AM salvado! NTP, DHCP, Spooler y PC-04 operativos.' };
      }
      return {
        ok: false,
        details: `${!ntpOk ? 'NTP. ' : ''}${!dhcpOk ? 'DHCP Scope. ' : ''}${!spoolOk ? 'Print Spooler. ' : ''}${!pc4Ok ? 'PC-04 VLAN 10 + ipconfig /renew.' : ''}`,
      };
    },
  },
  {
    id: 'tk-98',
    code: 'INC-8008',
    title: 'Despliegue de Viernes 5:00 PM: K8s OOM + targetPort + SSL Ingress + Rollback',
    priority: 'Crítica',
    category: 'Acto VIII / Crisis Despliegue K8s',
    affectedUser: 'Toda la empresa',
    affectedHost: 'Mini-K8s Cluster',
    symptom:
      'El despliegue de último minuto rompió todo: worker-facturas en OOMKilled, api-svc targetPort 8089, Ingress TLS expirado y api-inventario en v3.2 con 500s.',
    hint: '1) Rollback api-inventario ("kubectl rollout undo deployment/api-inventario"), 2) Sube memoria de worker-facturas >= 512Mi, 3) Fija targetPort=8080, 4) Renueva/sincroniza Ingress TLS.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.k8s.deployments = s.k8s.deployments.map((d) => {
        if (d.name === 'worker-facturas') return { ...d, memoryLimitMi: 128, status: 'OOMKilled' };
        if (d.name === 'api-inventario') return { ...d, image: 'sysforge/api-inventario:v3.2.0', badVersion500: true };
        return d;
      });
      s.k8s.serviceTargetPort = 8089;
      s.k8s.ingressTlsValid = false;
      return s;
    },
    validate: (state) => {
      const w = state.k8s.deployments.find((d) => d.name === 'worker-facturas');
      const a = state.k8s.deployments.find((d) => d.name === 'api-inventario');
      const ok = Boolean(
        w && w.memoryLimitMi >= 512 && w.status === 'Running' &&
        a && !a.badVersion500 &&
        state.k8s.serviceTargetPort === 8080 &&
        state.k8s.ingressTlsValid
      );
      return {
        ok,
        details: ok
          ? '¡Despliegue de viernes contenido y cluster K8s 100% estable!'
          : 'Verifica: worker-facturas >= 512Mi, rollback api-inventario, targetPort=8080 e Ingress TLS.',
      };
    },
  },
  {
    id: 'tk-99',
    code: 'INC-8009',
    title: 'Auditoría ISO 27001 / Hardening Total (Puertos, TLS, Fail2Ban, SSH, Proxy, Cron)',
    priority: 'Crítica',
    category: 'Acto VIII / ISO 27001 Hardening',
    affectedUser: 'Auditoría Externa',
    affectedHost: 'SRV-CORE & PC-03',
    symptom:
      '6 hallazgos de auditoría: puertos 21/23 abiertos en UFW, TLSv1.0 sin HSTS, Fail2Ban apagado, authorized_keys en 644, Proxy residual en PC-03 y backup.sh sin +x.',
    hint: 'Cierra 21/tcp y 23/tcp en UFW, sube TLS >= 1.2 + HSTS, activa Fail2Ban, fija authorized_keys a 600, quita Proxy en PC-03 y aplica chmod +x /usr/local/bin/backup.sh.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.firewallRules.push(
        { id: 'fw-iso-21', hostId: 'srv-main', port: 21, protocol: 'TCP', action: 'ALLOW', comment: 'FTP Inseguro' },
        { id: 'fw-iso-23', hostId: 'srv-main', port: 23, protocol: 'TCP', action: 'ALLOW', comment: 'Telnet Inseguro' }
      );
      s.nginxAdvanced.tlsMinVersion = 'TLSv1.0';
      s.nginxAdvanced.hstsEnabled = false;
      s.security.fail2banActive = false;
      s.security.authorizedKeysPerm = '-rw-r--r--';
      s.nodes['pc-03'].nic.proxyEnabled = true;
      s.nodes['pc-03'].nic.proxyAddress = '127.0.0.1:8888';
      s.cronJobs = s.cronJobs.map((j) =>
        j.scriptPath === '/usr/local/bin/backup.sh' ? { ...j, permissions: '-rw-r--r--', lastExitCode: 126 } : j
      );
      return s;
    },
    validate: (state) => {
      const p21 = !checkFirewallPort(state, 'srv-main', 21, 'TCP').allowed;
      const p23 = !checkFirewallPort(state, 'srv-main', 23, 'TCP').allowed;
      const tls = state.nginxAdvanced.tlsMinVersion !== 'TLSv1.0' && state.nginxAdvanced.hstsEnabled;
      const f2b = state.security.fail2banActive;
      const ssh = state.security.authorizedKeysPerm === '-rw-------';
      const prx = !state.nodes['pc-03'].nic.proxyEnabled;
      const crn = Boolean(state.cronJobs.find((j) => j.scriptPath === '/usr/local/bin/backup.sh')?.permissions.includes('x'));
      if (p21 && p23 && tls && f2b && ssh && prx && crn) {
        return { ok: true, details: '¡Certificación ISO 27001 aprobada con 0 hallazgos!' };
      }
      return {
        ok: false,
        details: `${!p21 || !p23 ? 'Cierra 21/23 UFW. ' : ''}${!tls ? 'TLS>=1.2+HSTS. ' : ''}${!f2b ? 'Activa Fail2Ban. ' : ''}${!ssh ? 'SSH 600. ' : ''}${!prx ? 'Quita Proxy PC-03. ' : ''}${!crn ? 'chmod +x backup.sh.' : ''}`,
      };
    },
  },
  {
    id: 'tk-100',
    code: 'INC-9999',
    title: 'OPERACIÓN APOCALIPSIS — Examen Final 100/100 (6 Fallos Encadenados)',
    priority: 'Crítica',
    category: 'Acto VIII / EXAMEN FINAL SRE',
    affectedUser: 'Toda la Organización',
    affectedHost: 'INFRAESTRUCTURA COMPLETA',
    symptom:
      'Caída en cascada tras apagón y despliegue fallido: 1) /dev/md0 degradado y /var al 100%, 2) PostgreSQL detenido con pg_hba bloqueando K8s (10.244.0.0/16), 3) Redis en OOM, 4) api-inventario en CrashLoopBackOff sin JWT_SECRET, 5) HAProxy VIP Keepalived caída, 6) UFW bloqueando 443/tcp.',
    hint: 'Orden SRE: 1) rm /var/log/app-rotated.log + RAID Resync, 2) pg_hba (10.244.0.0/16) + iniciar PostgreSQL, 3) redis-cli config set maxmemory-policy allkeys-lru, 4) Agregar JWT_SECRET + iniciar api-inventario en K8s, 5) Activar Keepalived VIP, 6) ufw allow 443/tcp.',
    recommendedModule: 'chaos',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'srv-main';
      // 1. RAID + /var 100%
      s.raid.state = 'degraded';
      s.raid.disks[1].status = 'faulty';
      s.linuxPartitions = s.linuxPartitions.map((p) => (p.mount === '/var' ? { ...p, usedGb: 40 } : p));
      s.linuxLogFiles.push({
        path: '/var/log/app-rotated.log',
        sizeGb: 28.0,
        permissions: '-rw-r--r--',
        owner: 'root:root',
        removable: true,
      });
      // 2. PostgreSQL + pg_hba
      s.services.postgres.status = 'stopped';
      s.postgresAdmin.pgHbaAllowedCidrs = ['127.0.0.1/32'];
      // 3. Redis OOM
      s.redis.policy = 'noeviction';
      s.redis.oomError = true;
      s.redis.usedMemoryMb = 512;
      // 4. K8s api-inventario CrashLoopBackOff sin JWT_SECRET
      delete s.k8s.secrets.JWT_SECRET;
      s.k8s.deployments = s.k8s.deployments.map((d) =>
        d.name === 'api-inventario'
          ? { ...d, status: 'CrashLoopBackOff', logs: ['FATAL: Missing JWT_SECRET & PostgreSQL unreachable'] }
          : d
      );
      // 5. HAProxy VIP Keepalived caída
      s.haProxy.keepalivedActive = false;
      s.haProxy.vipOwner = 'none';
      // 6. UFW 443/tcp DENY
      s.firewallRules = s.firewallRules.map((r) =>
        r.hostId === 'srv-main' && r.port === 443 ? { ...r, action: 'DENY' } : r
      );
      return s;
    },
    validate: (state) => {
      const raidOk = state.raid.state === 'clean' && state.raid.disks.every((d) => d.status === 'active');
      const varPart = state.linuxPartitions.find((p) => p.mount === '/var');
      const varOk = varPart ? varPart.usedGb / varPart.sizeGb < 0.8 : false;
      const pgOk = state.services.postgres.status === 'running' && state.postgresAdmin.pgHbaAllowedCidrs.includes('10.244.0.0/16');
      const redisOk = state.redis.policy === 'allkeys-lru' && !state.redis.oomError;
      const k8sOk = Boolean(state.k8s.secrets.JWT_SECRET) && state.k8s.deployments.find((d) => d.name === 'api-inventario')?.status === 'Running';
      const haOk = state.haProxy.keepalivedActive && state.haProxy.vipOwner !== 'none';
      const fwOk = checkFirewallPort(state, 'srv-main', 443, 'TCP').allowed;

      if (raidOk && varOk && pgOk && redisOk && k8sOk && haOk && fwOk) {
        return {
          ok: true,
          details: '🏆 ¡OPERACIÓN APOCALIPSIS SUPERADA (100/100)! Toda la infraestructura Enterprise & SRE está al 100% saludable.',
        };
      }
      const pending: string[] = [];
      if (!varOk) pending.push('1a. Liberar /var');
      if (!raidOk) pending.push('1b. RAID /dev/md0 clean');
      if (!pgOk) pending.push('2. PostgreSQL + pg_hba 10.244.0.0/16');
      if (!redisOk) pending.push('3. Redis allkeys-lru');
      if (!k8sOk) pending.push('4. K8s JWT_SECRET + api-inventario Running');
      if (!haOk) pending.push('5. Keepalived VIP activa');
      if (!fwOk) pending.push('6. UFW 443/tcp ALLOW');
      return { ok: false, details: `Pendiente: ${pending.join(' • ')}` };
    },
  },
];
