import type { DnsRecordType, LabState, NodeId, ServiceKey } from '../types/lab';
import {
  canBrowseWeb,
  canReachLanNode,
  detectIpConflicts,
  maskToCidr,
  pingTarget,
  queryDnsZone,
  requestDhcpLease,
  resolveDns,
  testHttpHead,
  testTcpConnection,
} from './networkEngine';
import { executeV4Command } from './v4TerminalCommands';

export interface CommandExecutionResult {
  output: string;
  status: 'ok' | 'error' | 'warn' | 'info';
  nextState?: LabState;
  clear?: boolean;
}

function cloneState(state: LabState): LabState {
  return JSON.parse(JSON.stringify(state)) as LabState;
}

function resolveServiceAlias(raw: string): ServiceKey | null {
  const s = raw.toLowerCase().replace('.service', '');
  if (s === 'dhcp' || s === 'isc-dhcp-server' || s === 'dhcpd') return 'dhcp';
  if (s === 'dns' || s === 'bind9' || s === 'named') return 'dns';
  if (s === 'smb' || s === 'smbd' || s === 'samba') return 'smb';
  if (s === 'spooler' || s === 'cups' || s === 'print') return 'spooler';
  if (s === 'postgres' || s === 'postgresql') return 'postgres';
  if (s === 'vpn' || s === 'wg-quick@wg0' || s === 'wireguard') return 'vpn';
  if (s === 'nginx' || s === 'web' || s === 'https') return 'nginx';
  if (s === 'ssh' || s === 'sshd' || s === 'openssh') return 'sshd';
  if (s === 'app-backend' || s === 'backend' || s === 'app') return 'app-backend';
  return null;
}

export function executeCommand(
  state: LabState,
  hostId: NodeId,
  rawInput: string
): CommandExecutionResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { output: '', status: 'info' };
  }

  const node = state.nodes[hostId];
  const isLinux = hostId === 'srv-main';
  const parts = trimmed.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const args = parts.slice(1);

  if (cmd === 'clear' || cmd === 'cls') {
    return { output: '', status: 'info', clear: true };
  }

  // Comandos Enterprise & SRE v4.0 (chronyc, fail2ban, kubectl, psql, redis-cli, lvm, df -i, etc.)
  const v4Result = executeV4Command(state, hostId, cmd, args, trimmed);
  if (v4Result) return v4Result;

  if (cmd === 'help') {
    if (isLinux) {
      return {
        status: 'info',
        output: [
          '=== SysForge Linux Shell (SRV-CORE / Debian 12) ===',
          '  ip a | ip route                    Interfaces IPv4 y tabla de enrutamiento',
          '  ss -tulnp                          Lista puertos TCP/UDP en escucha (servicios + Docker)',
          '  ufw status | allow|deny <port/tcp> | delete <num>  Gestiona Firewall UFW',
          '  docker ps [-a] | logs|start|restart <cont>         Contenedores Docker en SRV-CORE',
          '  nginx -t | certbot renew | openssl x509 -noout -dates  Proxy Nginx & SSL/TLS',
          '  crontab -l | chmod +x <script>     Tareas programadas Cron y permisos de scripts',
          '  journalctl -u <servicio>           Logs detallados de unidades systemd',
          '  curl -I <url>                      Inspecciona cabeceras HTTP/HTTPS y errores 502/SSL',
          '  dig <dominio> [A|MX|CNAME|TXT]     Consulta avanzada de registros DNS',
          '  systemctl status|start|stop|restart|reload <svc>   Controla servicios del servidor',
          '  df -h                              Uso de disco por partición',
          '  mdadm --detail /dev/md0            Inspecciona estado del arreglo RAID-1',
          '  ls -lh /var/log | ls /backups      Lista logs o respaldos .tar.gz',
          '  cat /etc/app/config.json           Muestra configuración del backend',
          '  tar -xzf /backups/<archivo> -C /   Restaura un backup comprimido',
          '  rm /var/log/app-rotated.log        Elimina log rotado que llena /var',
          '  truncate -s 0 <archivo>            Vacía archivo a 0B sin borrar inodo',
          '  top                                Muestra procesos activos en servidor',
          '  tail -n 20 /var/log/syslog         Muestra últimas líneas de syslog',
          '  chmod <modo> <archivo>             Cambia permisos (ej. chmod 600 /root/.ssh/id_rsa)',
          '  ping <ip|dominio>                  Prueba conectividad ICMP',
          '  nslookup <dominio>                 Consulta resolución DNS',
          '  clear                              Limpia la consola',
        ].join('\n'),
      };
    }
    return {
      status: 'info',
      output: [
        `=== SysForge Windows Terminal (${node.name} / Windows 11 Pro) ===`,
        '  RED:',
        '    ipconfig [/all | /release | /renew]  Gestión de adaptador IPv4',
        '    ping <ip|dominio>                    Prueba conectividad ICMP',
        '    tracert <destino>                    Traza ruta de saltos L3',
        '    nslookup <dominio>                   Resolución de nombres DNS',
        '    arp -a                               Tabla ARP de vecinos LAN',
        '    netstat -ano                         Conexiones y puertos activos',
        '    net use [Z: \\\\SRV-FILE\\Contabilidad] Mapeo de recursos SMB',
        '    netsh winhttp show proxy             Consulta configuración de proxy HTTP',
        '    telnet <ip> <puerto>                 Prueba apertura de puerto TCP (ej. 443, 3389, 22)',
        '    tnc <ip> -port <puerto>              Test-NetConnection para puertos TCP',
        '    ssh <usuario>@<ip>                   Conecta por SSH a SRV-CORE (puerto 22)',
        '    dig <dominio> [A|MX|CNAME]           Consulta registros DNS avanzados',
        '    curl <url>                           Prueba HTTP/HTTPS y proxy',
        '  SISTEMA & ACTIVE DIRECTORY:',
        '    net user [usuario]                   Consulta usuarios y estado en AD',
        '    net stop|start <servicio>            Detiene o inicia un servicio (spooler, dhcp, dns, smb, postgresql)',
        '    gpupdate /force                      Fuerza actualización de directivas GPO',
        '    tasklist                             Lista procesos en ejecución',
        '    taskkill /pid <id>                   Finaliza un proceso por PID',
        '    sfc /scannow                         Verifica integridad de archivos de Windows',
        '    systeminfo                           Resumen de hardware, OS y red',
        '    clear / cls                          Limpia la consola',
      ].join('\n'),
    };
  }

  // ==================== IPCONFIG ====================
  if (cmd === 'ipconfig') {
    const flag = (args[0] || '').toLowerCase();
    if (flag === '/release') {
      const next = cloneState(state);
      next.nodes[hostId].nic.ip = '0.0.0.0';
      next.nodes[hostId].nic.subnetMask = '0.0.0.0';
      next.nodes[hostId].nic.gateway = '';
      return {
        status: 'warn',
        nextState: next,
        output: `Configuración IP de Windows\n\nAdaptador de Ethernet Ethernet0:\n   Dirección IPv4 liberada (0.0.0.0).`,
      };
    }
    if (flag === '/renew') {
      const lease = requestDhcpLease(state, hostId);
      const next = cloneState(state);
      next.nodes[hostId].nic.mode = 'dhcp';
      next.nodes[hostId].nic.ip = lease.ip;
      next.nodes[hostId].nic.subnetMask = lease.subnetMask;
      next.nodes[hostId].nic.gateway = lease.gateway;
      next.nodes[hostId].nic.dns = lease.dns;
      return {
        status: lease.isApipa || lease.ip === '0.0.0.0' ? 'warn' : 'ok',
        nextState: next,
        output: [
          'Configuración IP de Windows',
          '',
          lease.message,
          `   Dirección IPv4. . . . . . : ${lease.ip}`,
          `   Máscara de subred . . . . : ${lease.subnetMask}`,
          `   Puerta de enlace predet.  : ${lease.gateway || '(ninguna)'}`,
          `   Servidor DNS. . . . . . . : ${lease.dns || '(ninguno)'}`,
        ].join('\n'),
      };
    }

    const nic = node.nic;
    if (!nic.cableConnected) {
      return {
        status: 'error',
        output: `Configuración IP de Windows\n\nAdaptador de Ethernet Ethernet0:\n   Estado de los medios. . . . . . : medios desconectados`,
      };
    }
    const conflicts = detectIpConflicts(state.nodes);
    const conflictNote = conflicts[nic.ip]
      ? `\n   [!] ALERTA: Conflicto de IP duplicada detectado (${nic.ip})`
      : '';

    if (flag === '/all') {
      return {
        status: conflictNote ? 'warn' : 'ok',
        output: [
          'Configuración IP de Windows',
          '',
          `   Nombre de host. . . . . . . . : ${node.name}`,
          '   Sufijo DNS principal. . . . . : sysforge.local',
          '',
          'Adaptador de Ethernet Ethernet0:',
          `   Descripción . . . . . . . . . : Intel(R) Ethernet Connection I219-LM`,
          `   Dirección física. . . . . . . : ${nic.mac}`,
          `   DHCP habilitado . . . . . . . : ${nic.mode === 'dhcp' ? 'Sí' : 'No'}`,
          `   Dirección IPv4. . . . . . . . : ${nic.ip}`,
          `   Máscara de subred . . . . . . : ${nic.subnetMask}`,
          `   Puerta de enlace predet.. . . : ${nic.gateway || '(vacía)'}`,
          `   Servidores DNS. . . . . . . . : ${nic.dns || '(vacío)'}`,
          `   Proxy HTTP Manual . . . . . . : ${nic.proxyEnabled ? `ACTIVO (${nic.proxyAddress})` : 'Desactivado'}`,
          conflictNote,
        ]
          .filter(Boolean)
          .join('\n'),
      };
    }

    return {
      status: conflictNote ? 'warn' : 'ok',
      output: [
        'Configuración IP de Windows',
        '',
        'Adaptador de Ethernet Ethernet0:',
        `   Dirección IPv4. . . . . . . . : ${nic.ip}`,
        `   Máscara de subred . . . . . . : ${nic.subnetMask}`,
        `   Puerta de enlace predet.. . . : ${nic.gateway || '(vacía)'}`,
        conflictNote,
      ]
        .filter(Boolean)
        .join('\n'),
    };
  }

  // ==================== PING ====================
  if (cmd === 'ping') {
    const target = args[0];
    if (!target) {
      return { status: 'error', output: 'Uso: ping <dirección_ip | dominio>' };
    }
    const res = pingTarget(state, hostId, target);
    if (!res.reachable) {
      return {
        status: 'error',
        output: [
          `Haciendo ping a ${target} con 32 bytes de datos:`,
          `Fallo: ${res.reason}`,
          '',
          `Estadísticas de ping para ${target}:`,
          '    Paquetes: enviados = 4, recibidos = 0, perdidos = 4 (100% perdidos)',
        ].join('\n'),
      };
    }
    const ms = res.latencyMs ?? 2;
    const ipShow = res.targetIp ?? target;
    return {
      status: 'ok',
      output: [
        `Haciendo ping a ${target} [${ipShow}] con 32 bytes de datos:`,
        `Respuesta desde ${ipShow}: bytes=32 tiempo=${ms}ms TTL=64`,
        `Respuesta desde ${ipShow}: bytes=32 tiempo=${ms + 1}ms TTL=64`,
        `Respuesta desde ${ipShow}: bytes=32 tiempo=${ms}ms TTL=64`,
        `Respuesta desde ${ipShow}: bytes=32 tiempo=${ms}ms TTL=64`,
        '',
        `Estadísticas de ping para ${ipShow}:`,
        '    Paquetes: enviados = 4, recibidos = 4, perdidos = 0 (0% perdidos)',
      ].join('\n'),
    };
  }

  // ==================== TRACERT ====================
  if (cmd === 'tracert' || cmd === 'traceroute') {
    const target = args[0];
    if (!target) return { status: 'error', output: 'Uso: tracert <destino>' };
    const res = pingTarget(state, hostId, target);
    if (!res.reachable) {
      return {
        status: 'error',
        output: [
          `Traza a la dirección ${target} sobre un máximo de 30 saltos:`,
          '  1     *        *        *     Tiempo de espera agotado para esta solicitud.',
          `Motivo: ${res.reason}`,
        ].join('\n'),
      };
    }
    const hops = res.hops ?? [res.targetIp ?? target];
    const lines = [`Traza a la dirección ${target} [${res.targetIp}] sobre un máximo de 30 saltos:`, ''];
    hops.forEach((h, i) => {
      const ms = (i + 1) * 5;
      lines.push(`  ${i + 1}    ${ms} ms    ${ms + 1} ms    ${ms} ms  ${h}`);
    });
    lines.push('', 'Traza completa.');
    return { status: 'ok', output: lines.join('\n') };
  }

  // ==================== NSLOOKUP ====================
  if (cmd === 'nslookup') {
    const domain = args[0];
    if (!domain) return { status: 'error', output: 'Uso: nslookup <dominio>' };
    const res = resolveDns(state, hostId, domain);
    if (!res.resolved) {
      return {
        status: 'error',
        output: [
          `Servidor:  ${res.serverUsed}`,
          `Address:   ${res.serverUsed}`,
          '',
          res.error || 'No se pudo resolver el dominio.',
        ].join('\n'),
      };
    }
    return {
      status: 'ok',
      output: [
        `Servidor:  ${res.serverUsed === '192.168.10.10' ? 'srv-core.sysforge.local' : 'dns.public'}`,
        `Address:   ${res.serverUsed}`,
        '',
        `Nombre:    ${domain}`,
        `Address:   ${res.ip}`,
      ].join('\n'),
    };
  }

  // ==================== ARP -A ====================
  if (cmd === 'arp') {
    const lines = [
      `Interfaz: ${node.nic.ip} --- 0x6`,
      '  Dirección de Internet      Dirección física          Tipo',
    ];
    for (const other of Object.values(state.nodes)) {
      if (other.id === hostId || other.role === 'switch') continue;
      if (canReachLanNode(state, hostId, other.id).reachable) {
        lines.push(`  ${other.nic.ip.padEnd(26)} ${other.nic.mac.toLowerCase().padEnd(25)} dinámico`);
      }
    }
    if (lines.length === 2) {
      lines.push('  (No se encontraron entradas ARP alcanzables en la subred local)');
    }
    return { status: 'info', output: lines.join('\n') };
  }

  // ==================== NETSTAT / SS ====================
  if (cmd === 'netstat' || cmd === 'ss') {
    const showServerPorts = isLinux;
    if (showServerPorts) {
      const header =
        cmd === 'ss'
          ? 'Netid  State   Recv-Q Send-Q Local Address:Port      Process'
          : '  Proto  Dirección local        Estado          PID';
      const rows = [header];
      for (const svc of Object.values(state.services)) {
        if (svc.status === 'running') {
          if (cmd === 'ss') {
            rows.push(
              `${svc.protocol.slice(0, 3).toLowerCase().padEnd(6)} LISTEN  0      128    0.0.0.0:${String(svc.port).padEnd(15)} users:(("${svc.linuxUnit.split('.')[0]}"))`
            );
          } else {
            rows.push(
              `  ${svc.protocol.slice(0, 3).padEnd(6)} 0.0.0.0:${String(svc.port).padEnd(15)} LISTENING       1450`
            );
          }
        }
      }
      for (const c of state.containers) {
        if (c.status === 'Up') {
          if (cmd === 'ss') {
            rows.push(
              `tcp    LISTEN  0      128    0.0.0.0:${String(c.port).padEnd(15)} users:(("docker-proxy:${c.name}"))`
            );
          } else {
            rows.push(`  TCP    0.0.0.0:${String(c.port).padEnd(15)} LISTENING       docker:${c.name}`);
          }
        }
      }
      if (state.services.postgres.status === 'stopped') {
        rows.push('\n  [!] Nota: Puerto TCP/5432 (PostgreSQL) NO está en escucha.');
      }
      return { status: 'info', output: rows.join('\n') };
    }
    return {
      status: 'info',
      output: [
        'Conexiones activas',
        '  Proto  Dirección local        Dirección remota       Estado          PID',
        `  TCP    ${node.nic.ip}:51422   192.168.10.10:445      ${state.services.smb.status === 'running' ? 'ESTABLISHED' : 'SYN_SENT   '}     4`,
        `  TCP    ${node.nic.ip}:51488   192.168.10.10:5432     ${state.services.postgres.status === 'running' ? 'ESTABLISHED' : 'CLOSE_WAIT '}     2140`,
        `  UDP    0.0.0.0:68             *:*                                    1024`,
      ].join('\n'),
    };
  }

  // ==================== CURL (WEB / PROXY / NGINX / SSL TEST) ====================
  if (cmd === 'curl') {
    const isHead = args.some((a) => a === '-I' || a === '-i' || a === '--head');
    const rawUrl = args.find((a) => !a.startsWith('-')) || 'google.com';
    const domain = rawUrl.replace(/^https?:\/\//, '').split('/')[0];
    if (isHead || domain.endsWith('.sysforge.local') || domain.startsWith('192.168.10.10')) {
      const head = testHttpHead(state, hostId, rawUrl);
      return {
        status: head.ok ? 'ok' : 'error',
        output: head.headers.length > 0 ? [...head.headers, '', head.summary].join('\n') : head.summary,
      };
    }
    const web = canBrowseWeb(state, hostId, domain);
    return {
      status: web.ok ? 'ok' : 'error',
      output: web.ok
        ? `curl: Conectado a ${domain}\n${web.reason}`
        : `curl: (7) Fallo al conectar a ${domain}\n${web.reason}`,
    };
  }

  // ==================== NET USE / NET USER ====================
  if (cmd === 'net') {
    const sub = (args[0] || '').toLowerCase();
    if (sub === 'use') {
      const currentUser = state.adUsers.find((u) => u.username === node.assignedUser) || state.adUsers[0];
      if (args.length === 1) {
        const drives = Object.entries(currentUser.mappedDrives);
        if (drives.length === 0) {
          return { status: 'info', output: 'No hay entradas en la lista de unidades de red mapeadas.' };
        }
        return {
          status: 'ok',
          output: [
            'Estado       Local     Remoto                         Red',
            '-----------------------------------------------------------------------',
            ...drives.map(([d, p]) => `OK           ${d.padEnd(9)} ${p.padEnd(30)} Microsoft Windows Network`),
          ].join('\n'),
        };
      }
      const drive = args[1].toUpperCase();
      const share = args[2] || '';
      if (state.services.smb.status !== 'running') {
        return { status: 'error', output: 'Error de sistema 53: No se encontró la ruta de acceso de la red (SMB File Share detenido).' };
      }
      const reach = canReachLanNode(state, hostId, 'srv-main');
      if (!reach.reachable) {
        return { status: 'error', output: `Error de sistema 53: No se puede contactar a SRV-FILE (${reach.reason}).` };
      }
      if (currentUser.status === 'locked') {
        return { status: 'error', output: `Error de sistema 1909: La cuenta ${currentUser.username} está bloqueada en Active Directory.` };
      }
      if (share.toLowerCase().includes('contabilidad') && !currentUser.groups.includes('Contabilidad')) {
        return {
          status: 'error',
          output: `Error de sistema 5.\n\nAcceso denegado. El usuario "${currentUser.username}" no pertenece al grupo de seguridad "Contabilidad".`,
        };
      }
      const next = cloneState(state);
      const uNext = next.adUsers.find((u) => u.username === currentUser.username);
      if (uNext) {
        uNext.mappedDrives[drive] = share || '\\\\SRV-FILE\\Contabilidad';
      }
      return {
        status: 'ok',
        nextState: next,
        output: `Se ha completado el comando correctamente.\nUnidad ${drive} mapeada hacia ${share || '\\\\SRV-FILE\\Contabilidad'} como ${currentUser.username}.`,
      };
    }

    if (sub === 'user') {
      const targetUser = args[1]?.toLowerCase();
      if (!targetUser) {
        return {
          status: 'info',
          output: [
            'Cuentas de usuario en \\\\SRV-CORE (SYSFORGE.LOCAL)',
            '----------------------------------------------------------------',
            ...state.adUsers.map(
              (u) => `${u.username.padEnd(14)} ${u.status === 'active' ? '[ACTIVA]   ' : '[BLOQUEADA]'} Grupos: ${u.groups.join(', ')}`
            ),
          ].join('\n'),
        };
      }
      const found = state.adUsers.find((u) => u.username.toLowerCase() === targetUser);
      if (!found) {
        return { status: 'error', output: `No se encuentra el nombre de usuario "${targetUser}".` };
      }
      return {
        status: found.status === 'locked' ? 'warn' : 'ok',
        output: [
          `Nombre de usuario            ${found.username}`,
          `Nombre completo              ${found.fullName}`,
          `Departamento                 ${found.department}`,
          `Cuenta activa                ${found.status === 'active' ? 'Sí' : 'No (BLOQUEADA)'}`,
          `Intentos fallidos            ${found.failedAttempts}`,
          `Último cambio de contraseña  ${found.lastPasswordReset}`,
          `Grupos de seguridad          ${found.groups.join(', ')}`,
        ].join('\n'),
      };
    }
    if (sub === 'stop' || sub === 'start') {
      const svcRaw = args[1] || '';
      const svcKey = resolveServiceAlias(svcRaw);
      if (!svcKey) {
        return {
          status: 'error',
          output: `El nombre de servicio "${svcRaw || '<servicio>'}" no es válido.\nServicios soportados: spooler, dhcp, dns, smb, postgresql, vpn`,
        };
      }
      const next = cloneState(state);
      const svc = next.services[svcKey];
      if (sub === 'stop') {
        svc.status = 'stopped';
        return {
          status: 'warn',
          nextState: next,
          output: `El servicio de ${svc.name} se detuvo correctamente.`,
        };
      }
      svc.status = 'running';
      if (svcKey === 'spooler') svc.stuckJobs = 0;
      return {
        status: 'ok',
        nextState: next,
        output: `El servicio de ${svc.name} se inició correctamente.${svcKey === 'spooler' ? ' Cola de impresión limpia.' : ''}`,
      };
    }

    return { status: 'error', output: 'Subcomando no reconocido. Usa: net use | net user <usuario> | net stop/start <servicio>' };
  }

  // ==================== NETSH WINHTTP SHOW PROXY ====================
  if (cmd === 'netsh') {
    const joined = args.join(' ').toLowerCase();
    if (joined.includes('winhttp') && joined.includes('proxy')) {
      if (node.nic.proxyEnabled) {
        return {
          status: 'warn',
          output: [
            'Configuración actual de proxy WinHTTP:',
            '',
            `    Servidor(es) proxy :  ${node.nic.proxyAddress || '127.0.0.1:8888'}`,
            '    Lista de omisión   :  (ninguna)',
          ].join('\n'),
        };
      }
      return {
        status: 'ok',
        output: [
          'Configuración actual de proxy WinHTTP:',
          '',
          '    Acceso directo (sin servidor proxy).',
        ].join('\n'),
      };
    }
    return { status: 'error', output: 'Uso soportado: netsh winhttp show proxy' };
  }

  // ==================== GPUPDATE / SFC / SYSTEMINFO ====================
  if (cmd === 'gpupdate') {
    const reach = canReachLanNode(state, hostId, 'srv-main');
    if (!reach.reachable) {
      return { status: 'error', output: `No se pudo actualizar la directiva de grupo: controlador de dominio inalcanzable (${reach.reason}).` };
    }
    return {
      status: 'ok',
      output: [
        'Actualizando directiva...',
        '',
        'La actualización de directiva de equipo se completó correctamente.',
        'La actualización de directiva de usuario se completó correctamente.',
      ].join('\n'),
    };
  }

  if (cmd === 'sfc') {
    return {
      status: 'ok',
      output: [
        'Iniciando examen en el sistema. Este proceso tardará algún tiempo.',
        'Comprobación 100% completada.',
        'Protección de recursos de Windows no encontró ninguna infracción de integridad.',
      ].join('\n'),
    };
  }

  if (cmd === 'systeminfo') {
    return {
      status: 'info',
      output: [
        `Nombre de host:              ${node.name}`,
        `Nombre del sistema operativo:${node.os}`,
        `Dominio:                     SYSFORGE.LOCAL`,
        `Usuario asignado:            ${node.assignedUser || 'root'}`,
        `Tarjeta de red:              Intel I219-LM (${node.nic.mac})`,
        `Dirección IP:                ${node.nic.ip}/${maskToCidr(node.nic.subnetMask)}`,
        `Procesos activos:            ${state.processes.filter((p) => p.hostId === hostId).length}`,
      ].join('\n'),
    };
  }

  // ==================== TASKLIST / TASKKILL ====================
  if (cmd === 'tasklist') {
    const procs = state.processes.filter((p) => p.hostId === hostId);
    return {
      status: 'info',
      output: [
        'Nombre de imagen             PID    CPU%   Memoria     Estado',
        '===========================  =====  =====  ==========  ===============',
        ...procs.map(
          (p) =>
            `${p.name.padEnd(27)}  ${String(p.pid).padEnd(5)}  ${String(p.cpuPercent + '%').padEnd(5)}  ${String(p.ramMb + ' MB').padEnd(10)}  ${p.status}`
        ),
      ].join('\n'),
    };
  }

  if (cmd === 'taskkill') {
    const pidIdx = args.findIndex((a) => a.toLowerCase() === '/pid');
    const pidStr = pidIdx >= 0 ? args[pidIdx + 1] : args[0];
    const pid = Number(pidStr);
    if (!pid || Number.isNaN(pid)) {
      return { status: 'error', output: 'Uso: taskkill /pid <numero_pid>' };
    }
    const target = state.processes.find((p) => p.hostId === hostId && p.pid === pid);
    if (!target) {
      return { status: 'error', output: `ERROR: No se encontró el proceso con PID ${pid} en ${node.name}.` };
    }
    if (target.critical) {
      return { status: 'error', output: `ERROR: Acceso denegado. "${target.name}" (PID ${pid}) es un proceso crítico del sistema.` };
    }
    const next = cloneState(state);
    next.processes = next.processes.filter((p) => !(p.hostId === hostId && p.pid === pid));
    return {
      status: 'ok',
      nextState: next,
      output: `CORRECTO: se terminó el proceso "${target.name}" con PID ${pid}.`,
    };
  }

  // ==================== LINUX COMMANDS ====================
  if (cmd === 'ip' && args[0] === 'route') {
    const lines = state.staticRoutes
      .filter((r) => r.enabled)
      .map((r) =>
        r.destination === '0.0.0.0/0'
          ? `default via ${r.gateway} dev ${r.iface} metric ${r.metric}`
          : r.gateway === '0.0.0.0'
          ? `${r.destination} dev ${r.iface} proto kernel scope link metric ${r.metric}`
          : `${r.destination} via ${r.gateway} dev ${r.iface} metric ${r.metric}  # ${r.comment}`
      );
    return { status: 'info', output: lines.join('\n') };
  }

  if (cmd === 'ip' && args[0] === 'a') {
    return {
      status: 'info',
      output: [
        '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN',
        '    inet 127.0.0.1/8 scope host lo',
        `2: eth0: <BROADCAST,MULTICAST,${node.nic.cableConnected ? 'UP,LOWER_UP' : 'NO-CARRIER'}> mtu 1500 state ${node.nic.cableConnected ? 'UP' : 'DOWN'}`,
        `    link/ether ${node.nic.mac.toLowerCase()} brd ff:ff:ff:ff:ff:ff`,
        `    inet ${node.nic.ip}/${maskToCidr(node.nic.subnetMask)} brd 192.168.10.255 scope global eth0`,
      ].join('\n'),
    };
  }

  if (cmd === 'systemctl') {
    const action = (args[0] || '').toLowerCase();
    const svcRaw = args[1] || '';
    const svcKey = resolveServiceAlias(svcRaw);
    if (!svcKey) {
      return {
        status: 'error',
        output: `Unit ${svcRaw || '<servicio>'} could not be found.\nServicios disponibles: dhcp, dns, smbd, cups, postgresql, vpn`,
      };
    }
    const svc = state.services[svcKey];
    if (action === 'status') {
      return {
        status: svc.status === 'running' ? 'ok' : 'error',
        output: [
          `● ${svc.linuxUnit} - ${svc.name}`,
          `     Loaded: loaded (/lib/systemd/system/${svc.linuxUnit}; enabled)`,
          `     Active: ${svc.status === 'running' ? 'active (running)' : 'inactive (dead)'}`,
          `     Port:   ${svc.protocol}/${svc.port}`,
        ].join('\n'),
      };
    }
    if (action === 'start' || action === 'restart' || action === 'reload') {
      if (svcKey === 'app-backend') {
        try {
          JSON.parse(state.appConfigJson);
        } catch {
          const nextErr = cloneState(state);
          nextErr.syslogLines.push(
            'Dec 14 14:12:00 srv-core app-backend[3410]: FATAL: SyntaxError parsing /etc/app/config.json — cannot start service.'
          );
          return {
            status: 'error',
            nextState: nextErr,
            output: `Job for app-backend.service failed because the control process exited with error code.\nMotivo: /etc/app/config.json contiene JSON corrupto. Restaura un respaldo desde /backups.`,
          };
        }
      }
      const next = cloneState(state);
      next.services[svcKey].status = 'running';
      if (svcKey === 'spooler') next.services.spooler.stuckJobs = 0;
      if (svcKey === 'vpn') next.vpnTunnelUp = true;
      if (svcKey === 'nginx') {
        next.nginxVhosts = next.nginxVhosts.map((v) => ({ ...v, needsReload: false }));
      }
      next.syslogLines.push(`Dec 14 14:45:00 srv-core systemd[1]: ${action === 'reload' ? 'Reloaded' : 'Started'} ${svc.name} (${svc.linuxUnit}).`);
      return {
        status: 'ok',
        nextState: next,
        output: `[OK] Servicio ${svc.linuxUnit} (${svc.name}) -> active (running)${action === 'reload' ? ' (configuración recargada)' : ''}.`,
      };
    }
    if (action === 'stop') {
      const next = cloneState(state);
      next.services[svcKey].status = 'stopped';
      return {
        status: 'warn',
        nextState: next,
        output: `[WARN] Servicio ${svc.linuxUnit} (${svc.name}) detenido.`,
      };
    }
    return { status: 'error', output: 'Uso: systemctl <status|start|stop|restart> <servicio>' };
  }

  if (cmd === 'df') {
    const lines = ['Filesystem      Size  Used Avail Use% Mounted on'];
    for (const p of state.linuxPartitions) {
      const avail = Math.max(0, p.sizeGb - p.usedGb);
      const pct = Math.round((p.usedGb / p.sizeGb) * 100);
      lines.push(
        `${p.filesystem.padEnd(15)} ${String(p.sizeGb + 'G').padEnd(5)} ${String(p.usedGb.toFixed(1) + 'G').padEnd(5)} ${String(avail.toFixed(1) + 'G').padEnd(5)} ${String(pct + '%').padEnd(4)} ${p.mount}`
      );
    }
    return {
      status: state.linuxPartitions.some((p) => p.usedGb / p.sizeGb >= 0.95) ? 'warn' : 'ok',
      output: lines.join('\n'),
    };
  }

  if (cmd === 'ls') {
    const joined = args.join(' ').toLowerCase();
    if (joined.includes('/backups')) {
      const lines = [
        `total ${state.backups.reduce((a, b) => a + b.sizeKb, 0)}K`,
        ...state.backups.map(
          (b) => `-rw-r----- 1 root root ${String(b.sizeKb + 'K').padEnd(6)} ${b.date} /backups/${b.filename}`
        ),
      ];
      return { status: 'info', output: lines.join('\n') };
    }
    if (joined.includes('.ssh')) {
      return {
        status: state.sshKeyPermissions === '-rw-------' ? 'ok' : 'warn',
        output: [
          'total 8.0K',
          `${state.sshKeyPermissions} 1 root root 1.8K Dec 14 09:00 /root/.ssh/id_rsa`,
          '-rw-r--r-- 1 root root  412 Dec 14 09:00 /root/.ssh/id_rsa.pub',
        ].join('\n'),
      };
    }
    const lines = [
      'total ' + state.linuxLogFiles.reduce((a, f) => a + f.sizeGb, 0).toFixed(1) + 'G',
      ...state.linuxLogFiles.map((f) => {
        const sizeLabel = f.sizeGb === 0 ? '0B' : `${f.sizeGb.toFixed(1)}G`;
        return `${f.permissions} 1 ${f.owner.padEnd(12)} ${sizeLabel.padEnd(6)} Dec 14 11:20 ${f.path}`;
      }),
    ];
    return { status: 'info', output: lines.join('\n') };
  }

  if (cmd === 'rm' || cmd === 'truncate') {
    let rawTarget = '';
    if (cmd === 'rm') {
      rawTarget = args.find((a) => !a.startsWith('-')) || '';
      if (!rawTarget) {
        return { status: 'error', output: 'rm: missing operand' };
      }
    } else {
      for (let i = 0; i < args.length; i++) {
        if (args[i] === '-s') {
          i++; // skip size value (e.g. 0)
          continue;
        }
        if (args[i].startsWith('-')) continue;
        rawTarget = args[i];
        break;
      }
      if (!rawTarget) {
        return { status: 'error', output: 'truncate: missing file operand' };
      }
    }

    const fileIdx = state.linuxLogFiles.findIndex(
      (f) => f.path === rawTarget || f.path.split('/').pop() === rawTarget
    );
    if (fileIdx === -1) {
      return {
        status: 'error',
        output:
          cmd === 'rm'
            ? `rm: cannot remove '${rawTarget}': No such file or directory`
            : `truncate: cannot open '${rawTarget}': No such file or directory`,
      };
    }

    const targetFile = state.linuxLogFiles[fileIdx];
    if (!targetFile.removable) {
      return {
        status: 'error',
        output: `Operación bloqueada: ${targetFile.path} está en uso por el sistema.`,
      };
    }

    const freedGb = targetFile.sizeGb;
    const next = cloneState(state);
    if (cmd === 'rm') {
      next.linuxLogFiles = next.linuxLogFiles.filter((_, idx) => idx !== fileIdx);
    } else {
      next.linuxLogFiles = next.linuxLogFiles.map((f, idx) =>
        idx === fileIdx ? { ...f, sizeGb: 0 } : f
      );
    }
    next.linuxPartitions = next.linuxPartitions.map((p) =>
      p.mount === '/var' ? { ...p, usedGb: Math.max(4, +(p.usedGb - freedGb).toFixed(1)) } : p
    );

    const updatedVar = next.linuxPartitions.find((p) => p.mount === '/var');
    const newPct = updatedVar ? Math.round((updatedVar.usedGb / updatedVar.sizeGb) * 100) : 0;
    const actionVerb = cmd === 'rm' ? 'Removed' : 'Truncated';
    next.syslogLines.push(
      `Dec 14 11:46:10 srv-core root: ${actionVerb} ${targetFile.path} (${freedGb.toFixed(1)}G freed on /var -> ${newPct}%).`
    );

    return {
      status: 'ok',
      nextState: next,
      output:
        cmd === 'rm'
          ? `Archivo ${targetFile.path} eliminado. Se liberaron ${freedGb.toFixed(1)} GB en /var (uso actual: ${updatedVar?.usedGb.toFixed(1)}G / ${updatedVar?.sizeGb}G — ${newPct}%).`
          : `Archivo ${targetFile.path} vaciado a 0B. Se liberaron ${freedGb.toFixed(1)} GB en /var (uso actual: ${updatedVar?.usedGb.toFixed(1)}G / ${updatedVar?.sizeGb}G — ${newPct}%).`,
    };
  }

  if (cmd === 'top') {
    const procs = state.processes.filter((p) => p.hostId === hostId);
    return {
      status: 'info',
      output: [
        `top - 11:42:10 up 14 days,  3:22,  1 user,  load average: 0.24, 0.18, 0.15`,
        '  PID USER      %CPU  MEM(MB)  COMMAND',
        ...procs.map(
          (p) => `${String(p.pid).padStart(5)} ${p.user.padEnd(9)} ${String(p.cpuPercent.toFixed(1)).padStart(4)}  ${String(p.ramMb).padStart(7)}  ${p.name}`
        ),
      ].join('\n'),
    };
  }

  if (cmd === 'tail') {
    return {
      status: 'info',
      output: state.syslogLines.slice(-20).join('\n'),
    };
  }

  if (cmd === 'chmod') {
    if (args.length < 2) {
      return { status: 'error', output: 'Uso: chmod <modo_octal|+x> <ruta_archivo> (ej. chmod +x /usr/local/bin/backup.sh)' };
    }
    const [mode, path] = args;
    const permMap: Record<string, string> = {
      '600': '-rw-------',
      '640': '-rw-r-----',
      '644': '-rw-r--r--',
      '755': '-rwxr-xr-x',
      '+x': '-rwxr-xr-x',
    };
    const nextPerm = permMap[mode] || '-rw-r-----';
    const next = cloneState(state);
    if (path.includes('id_rsa') || path.includes('.ssh')) {
      next.sshKeyPermissions = nextPerm;
      return {
        status: 'ok',
        nextState: next,
        output: `Permisos de clave SSH '${path}' actualizados a ${mode} (${nextPerm}).`,
      };
    }
    const cronMatch = next.cronJobs.find((j) => j.scriptPath === path);
    if (cronMatch) {
      cronMatch.permissions = nextPerm;
      if (nextPerm.includes('x')) {
        cronMatch.lastExitCode = 0;
        cronMatch.lastOutput = `OK: Script ${path} ejecutado correctamente tras aplicar ${mode}.`;
      }
      return {
        status: 'ok',
        nextState: next,
        output: `Permisos de '${path}' actualizados a ${mode} (${nextPerm}). Prueba de ejecución Cron -> exit 0.`,
      };
    }
    const f = next.linuxLogFiles.find((item) => item.path === path);
    if (f) {
      f.permissions = nextPerm;
    }
    return {
      status: 'ok',
      nextState: next,
      output: `Permisos de '${path}' actualizados a modo ${mode} (${nextPerm}).`,
    };
  }

  // ==================== DOCKER (MINI-DOCKER EN SRV-CORE) ====================
  if (cmd === 'docker') {
    const sub = (args[0] || '').toLowerCase();
    if (sub === 'ps') {
      const showAll = args.includes('-a');
      const list = showAll ? state.containers : state.containers.filter((c) => c.status === 'Up');
      const lines = [
        'CONTAINER ID   NAME              IMAGE                            STATUS        PORTS',
        ...list.map(
          (c) =>
            `${c.id.padEnd(14)} ${c.name.padEnd(17)} ${c.image.padEnd(32)} ${c.status.padEnd(13)} 0.0.0.0:${c.port}->${c.port}/tcp`
        ),
      ];
      return { status: 'info', output: lines.join('\n') };
    }
    if (sub === 'logs') {
      const name = args[1] || '';
      const c = state.containers.find((x) => x.name === name || x.id === name);
      if (!c) {
        return { status: 'error', output: `Error: No such container: ${name || '<nombre>'}` };
      }
      return { status: c.status === 'Up' ? 'info' : 'warn', output: c.logs.join('\n') };
    }
    if (sub === 'start' || sub === 'restart' || sub === 'stop') {
      const name = args[1] || '';
      const idx = state.containers.findIndex((x) => x.name === name || x.id === name);
      if (idx === -1) {
        return { status: 'error', output: `Error: No such container: ${name || '<nombre>'}` };
      }
      const next = cloneState(state);
      const target = next.containers[idx];
      if (sub === 'stop') {
        target.status = 'Exited';
        target.logs.push(`[2026-12-14 14:55:00] INFO  Container ${target.name} stopped by admin.`);
        return { status: 'warn', nextState: next, output: `Contenedor ${target.name} detenido (Exited).` };
      }
      // Validar dependencias antes de levantar
      if (target.name === 'worker-facturas' && target.env.DB_PORT !== '5432') {
        target.status = 'Restarting';
        target.logs.push(
          `[2026-12-14 14:55:10] ERROR ECONNREFUSED 127.0.0.1:${target.env.DB_PORT} — DB_PORT debe ser 5432.`
        );
        return {
          status: 'error',
          nextState: next,
          output: `Contenedor ${target.name} reiniciado, pero volvió a CrashLoop (Restarting).\nMotivo: DB_PORT=${target.env.DB_PORT} en lugar de 5432. Edita la variable en Consola Admin > Docker.`,
        };
      }
      if (target.name === 'api-inventario' && state.services.postgres.status !== 'running') {
        target.status = 'Restarting';
        target.logs.push('[2026-12-14 14:55:12] FATAL Cannot connect to PostgreSQL (127.0.0.1:5432).');
        return {
          status: 'error',
          nextState: next,
          output: `Contenedor ${target.name} falló al arrancar: PostgreSQL Service está detenido. Levanta PostgreSQL primero.`,
        };
      }
      if (target.name === 'api-inventario') {
        const redis = state.containers.find((x) => x.name === 'redis-cache');
        if (redis && redis.status !== 'Up') {
          target.status = 'Restarting';
          target.logs.push('[2026-12-14 15:40:12] ERROR ECONNREFUSED 127.0.0.1:6379 — redis-cache no está en ejecución.');
          return {
            status: 'error',
            nextState: next,
            output: `Contenedor ${target.name} entró en CrashLoop: redis-cache está detenido (${redis.status}). Inicia redis-cache primero.`,
          };
        }
      }
      target.status = 'Up';
      target.logs.push(`[2026-12-14 14:55:15] INFO  ${target.name} started successfully on port ${target.port}.`);
      return {
        status: 'ok',
        nextState: next,
        output: `[OK] Contenedor ${target.name} -> Up (0.0.0.0:${target.port}->${target.port}/tcp).`,
      };
    }
    return { status: 'error', output: 'Uso: docker ps [-a] | docker logs <nombre> | docker start|restart|stop <nombre>' };
  }

  // ==================== NGINX -T / CERTBOT / OPENSSL ====================
  if (cmd === 'nginx') {
    const allOk = state.nginxVhosts.every((v) => v.syntaxOk);
    return {
      status: allOk ? 'ok' : 'error',
      output: allOk
        ? 'nginx: the configuration file /etc/nginx/nginx.conf syntax is ok\nnginx: configuration file /etc/nginx/nginx.conf test is successful'
        : 'nginx: [emerg] configuration file /etc/nginx/nginx.conf test failed',
    };
  }

  if (cmd === 'certbot') {
    const next = cloneState(state);
    next.nginxVhosts = next.nginxVhosts.map((v) => ({
      ...v,
      sslValid: true,
      sslIssuedAt: '2026-12-14',
      sslExpiresAt: '2027-06-15',
      needsReload: true,
    }));
    next.syslogLines.push('Dec 14 14:56:00 srv-core certbot[4120]: Renewed SSL certificates for *.sysforge.local (valid until 2027-06-15).');
    return {
      status: 'ok',
      nextState: next,
      output: [
        'Processing /etc/letsencrypt/renewal/sysforge.local.conf',
        'Congratulations, all renewals succeeded:',
        '  /etc/letsencrypt/live/sysforge.local/fullchain.pem (valid until 2027-06-15)',
        'Nota: Recarga Nginx con "systemctl reload nginx" para aplicar el nuevo certificado.',
      ].join('\n'),
    };
  }

  if (cmd === 'openssl') {
    const lines = state.nginxVhosts.map(
      (v) =>
        `[${v.serverName}] notBefore=${v.sslIssuedAt} 00:00:00 GMT | notAfter=${v.sslExpiresAt} 23:59:59 GMT (${
          v.sslValid ? 'VALID' : 'EXPIRED'
        })`
    );
    const anyExpired = state.nginxVhosts.some((v) => !v.sslValid);
    return { status: anyExpired ? 'error' : 'ok', output: lines.join('\n') };
  }

  // ==================== CRONTAB -L ====================
  if (cmd === 'crontab') {
    const lines = [
      '# m h dom mon dow  command  (perms / last_exit)',
      ...state.cronJobs.map(
        (j) =>
          `${j.schedule.padEnd(14)} ${j.scriptPath.padEnd(28)} [${j.permissions}] exit=${j.lastExitCode}  # ${j.lastOutput}`
      ),
    ];
    const anyFail = state.cronJobs.some((j) => j.lastExitCode !== 0);
    return { status: anyFail ? 'warn' : 'ok', output: lines.join('\n') };
  }

  // ==================== JOURNALCTL -U ====================
  if (cmd === 'journalctl') {
    const uIdx = args.findIndex((a) => a === '-u');
    const unit = uIdx >= 0 ? (args[uIdx + 1] || '').toLowerCase() : '';
    const filtered = unit
      ? state.syslogLines.filter((l) => l.toLowerCase().includes(unit.replace('.service', '')))
      : state.syslogLines;
    return {
      status: 'info',
      output:
        filtered.length > 0
          ? filtered.slice(-15).join('\n')
          : `-- No entries found for unit '${unit}' --`,
    };
  }

  // ==================== UFW FIREWALL ====================
  if (cmd === 'ufw') {
    const sub = (args[0] || '').toLowerCase();
    const srvRules = state.firewallRules.filter((r) => r.hostId === 'srv-main');
    if (sub === 'status') {
      const lines = [
        'Status: active',
        '',
        '     To                         Action      From',
        '     --                         ------      ----',
        ...srvRules.map(
          (r, i) =>
            `[${String(i + 1).padStart(2)}] ${(r.port + '/' + r.protocol.toLowerCase()).padEnd(26)} ${(r.action + ' IN').padEnd(11)} Anywhere   # ${r.comment}`
        ),
      ];
      return { status: 'info', output: lines.join('\n') };
    }
    if (sub === 'allow' || sub === 'deny') {
      const spec = args[1] || '';
      const [portStr, protoRaw] = spec.split('/');
      const port = Number(portStr);
      if (!port || Number.isNaN(port)) {
        return { status: 'error', output: `Uso: ufw ${sub} <puerto>[/tcp|/udp] (ej. ufw allow 443/tcp)` };
      }
      const protocol: 'TCP' | 'UDP' = (protoRaw || 'tcp').toUpperCase() === 'UDP' ? 'UDP' : 'TCP';
      const action: 'ALLOW' | 'DENY' = sub === 'allow' ? 'ALLOW' : 'DENY';
      const next = cloneState(state);
      const existing = next.firewallRules.find(
        (r) => r.hostId === 'srv-main' && r.port === port && r.protocol === protocol
      );
      if (existing) {
        existing.action = action;
      } else {
        next.firewallRules.push({
          id: `fw-${Date.now()}`,
          hostId: 'srv-main',
          port,
          protocol,
          action,
          comment: `Regla UFW ${action} ${port}/${protocol}`,
        });
      }
      return {
        status: 'ok',
        nextState: next,
        output: `Rule updated: ${port}/${protocol.toLowerCase()} -> ${action} IN (SRV-CORE).`,
      };
    }
    if (sub === 'delete') {
      const num = Number(args[1]);
      if (!num || num < 1 || num > srvRules.length) {
        return { status: 'error', output: `Uso: ufw delete <numero_regla> (1 a ${srvRules.length}). Ejecuta 'ufw status' para ver los índices.` };
      }
      const toRemove = srvRules[num - 1];
      const next = cloneState(state);
      next.firewallRules = next.firewallRules.filter((r) => r.id !== toRemove.id);
      return {
        status: 'warn',
        nextState: next,
        output: `Rule deleted: [${num}] ${toRemove.port}/${toRemove.protocol.toLowerCase()} ${toRemove.action}`,
      };
    }
    return { status: 'error', output: 'Uso: ufw status | ufw allow <puerto>/tcp | ufw deny <puerto>/tcp | ufw delete <num>' };
  }

  // ==================== DIG (DNS AVANZADO) ====================
  if (cmd === 'dig') {
    const domain = args[0];
    const typeArg = (args[1] || 'A').toUpperCase() as DnsRecordType;
    const validTypes: DnsRecordType[] = ['A', 'CNAME', 'MX', 'TXT'];
    const recType: DnsRecordType = validTypes.includes(typeArg) ? typeArg : 'A';
    if (!domain) {
      return { status: 'error', output: 'Uso: dig <dominio> [A|MX|CNAME|TXT] (ej. dig sysforge.local MX)' };
    }
    const res = queryDnsZone(state, hostId, domain, recType);
    if (!res.resolved || !res.records?.length) {
      return {
        status: 'error',
        output: [
          `; <<>> DiG 9.18 <<>> ${domain} ${recType}`,
          `;; SERVER: ${res.serverUsed}#53(${res.serverUsed})`,
          `;; status: NXDOMAIN / NOANSWER`,
          `;; ${res.error || 'No se encontraron registros.'}`,
        ].join('\n'),
      };
    }
    return {
      status: 'ok',
      output: [
        `; <<>> DiG 9.18 <<>> ${domain} ${recType}`,
        `;; status: NOERROR, ANSWER: ${res.records.length}`,
        '',
        ';; ANSWER SECTION:',
        ...res.records.map(
          (r) =>
            `${(r.name + '.').padEnd(28)} ${String(r.ttl).padEnd(6)} IN  ${r.type.padEnd(6)} ${
              r.priority !== undefined ? `${r.priority} ` : ''
            }${r.value}`
        ),
        '',
        `;; SERVER: ${res.serverUsed}#53(${res.serverUsed})`,
      ].join('\n'),
    };
  }

  // ==================== MDADM (RAID-1) ====================
  if (cmd === 'mdadm') {
    const raid = state.raid;
    const activeCount = raid.disks.filter((d) => d.status === 'active').length;
    const failedCount = raid.disks.filter((d) => d.status === 'faulty').length;
    return {
      status: raid.state === 'clean' ? 'ok' : 'warn',
      output: [
        `${raid.device}:`,
        `           Raid Level : raid1`,
        `         Raid Devices : 2`,
        `       Active Devices : ${activeCount}`,
        `       Failed Devices : ${failedCount}`,
        `                State : ${raid.state === 'clean' ? 'clean' : raid.state === 'degraded' ? 'clean, degraded' : `clean, degraded, recovering (${raid.resyncPercent}%)`}`,
        '',
        '    Number   Major   Minor   RaidDevice State',
        ...raid.disks.map(
          (d, idx) =>
            `       ${idx}       8       ${idx === 0 ? '0' : '16'}        ${idx}      ${
              d.status === 'active'
                ? 'active sync'
                : d.status === 'rebuilding'
                ? 'spare rebuilding'
                : 'faulty removed'
            }   ${d.device}`
        ),
      ].join('\n'),
    };
  }

  // ==================== CAT (/etc/app/config.json) ====================
  if (cmd === 'cat') {
    const path = args[0] || '';
    if (path === '/etc/app/config.json') {
      let validJson = true;
      try {
        JSON.parse(state.appConfigJson);
      } catch {
        validJson = false;
      }
      return {
        status: validJson ? 'info' : 'error',
        output: state.appConfigJson,
      };
    }
    if (path === '/var/log/syslog') {
      return { status: 'info', output: state.syslogLines.slice(-20).join('\n') };
    }
    return { status: 'error', output: `cat: ${path || '(vacío)'}: No such file or directory` };
  }

  // ==================== TAR (RESTAURACIÓN DE BACKUPS) ====================
  if (cmd === 'tar') {
    const archiveArg = args.find((a) => a.includes('.tar.gz')) || '';
    const filename = archiveArg.split('/').pop() || '';
    const backup = state.backups.find((b) => b.filename === filename);
    if (!backup) {
      return {
        status: 'error',
        output: `tar: ${archiveArg || '(sin archivo)'}: Cannot open: No such file or directory\nUsa 'ls /backups' para ver los respaldos disponibles.`,
      };
    }
    const next = cloneState(state);
    next.appConfigJson = backup.configPayload;
    next.syslogLines.push(
      `Dec 14 14:20:00 srv-core root: Restored /etc/app/config.json from /backups/${backup.filename}.`
    );
    return {
      status: 'ok',
      nextState: next,
      output: [
        `Extrayendo /backups/${backup.filename} en / ...`,
        `etc/app/config.json`,
        `[OK] Respaldo restaurado correctamente (${backup.date}). Ahora puedes iniciar o reiniciar 'app-backend'.`,
      ].join('\n'),
    };
  }

  // ==================== TELNET / TNC / TEST-NETCONNECTION ====================
  if (cmd === 'telnet' || cmd === 'tnc' || cmd === 'test-netconnection') {
    const target = args[0];
    let portStr = args[1];
    const portFlagIdx = args.findIndex((a) => a.toLowerCase() === '-port' || a.toLowerCase() === '-p');
    if (portFlagIdx >= 0 && args[portFlagIdx + 1]) {
      portStr = args[portFlagIdx + 1];
    }
    const port = Number(portStr);
    if (!target || !port || Number.isNaN(port)) {
      return {
        status: 'error',
        output: `Uso: ${cmd === 'telnet' ? 'telnet <ip> <puerto>' : 'tnc <ip> -port <puerto>'} (ej. telnet 192.168.10.10 443)`,
      };
    }
    const res = testTcpConnection(state, hostId, target, port);
    return {
      status: res.open ? 'ok' : 'error',
      output: [
        `ComputerName     : ${target}`,
        `RemoteAddress    : ${res.targetIp}`,
        `RemotePort       : ${res.port}`,
        `TcpTestSucceeded : ${res.open ? 'True' : 'False'}`,
        `Estado           : ${res.status} — ${res.message}`,
      ].join('\n'),
    };
  }

  // ==================== SSH ====================
  if (cmd === 'ssh') {
    const targetArg = args[0] || '';
    if (!targetArg.includes('@')) {
      return { status: 'error', output: 'Uso: ssh <usuario>@<ip> (ej. ssh admin@192.168.10.10)' };
    }
    const [user, host] = targetArg.split('@');
    const tcp = testTcpConnection(state, hostId, host, 22);
    if (!tcp.open) {
      return {
        status: 'error',
        output: `ssh: connect to host ${host} port 22: ${tcp.message}`,
      };
    }
    if (state.sshKeyPermissions !== '-rw-------') {
      return {
        status: 'error',
        output: [
          '@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@',
          '@         WARNING: UNPROTECTED PRIVATE KEY FILE!          @',
          '@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@',
          `Permissions (${state.sshKeyPermissions}) for '/root/.ssh/id_rsa' are too open.`,
          'It is required that your private key files are NOT accessible by others.',
          `Solución: ejecuta 'chmod 600 /root/.ssh/id_rsa' en SRV-CORE.`,
        ].join('\n'),
      };
    }
    return {
      status: 'ok',
      output: [
        `Conectado a ${user}@${tcp.targetIp} (OpenSSH_9.2p1 Debian-2)`,
        `Autenticación por llave pública exitosa (/root/.ssh/id_rsa ${state.sshKeyPermissions}).`,
        `Welcome to SRV-CORE GNU/Linux 12 (bookworm).`,
      ].join('\n'),
    };
  }

  return {
    status: 'error',
    output: `'${trimmed}' no se reconoce como un comando interno o externo. Escribe 'help' para ver los comandos disponibles.`,
  };
}
