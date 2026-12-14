import type { LabState, NodeId } from '../types/lab';
import type { CommandExecutionResult } from './terminalEngine';

function clone(s: LabState): LabState {
  return JSON.parse(JSON.stringify(s)) as LabState;
}

export function executeV4Command(
  state: LabState,
  hostId: NodeId,
  cmd: string,
  args: string[],
  rawInput: string
): CommandExecutionResult | null {
  const joined = args.join(' ').toLowerCase();

  // ==================== PING -F -L 1472 (MTU) ====================
  if (cmd === 'ping' && (args.includes('-f') || args.includes('-l'))) {
    const target = args[args.length - 1] || '';
    if (target.startsWith('192.168.20.')) {
      if (state.enterpriseNetStorage.wgMtu > 1420) {
        return {
          status: 'error',
          output: [
            `Haciendo ping a ${target} con 1472 bytes de datos (DF=1):`,
            'Es necesario fragmentar el paquete pero se especificó DF.',
            `MTU actual del túnel wg0: ${state.enterpriseNetStorage.wgMtu} (recomendado: 1420 para WireGuard).`,
          ].join('\n'),
        };
      }
      return {
        status: 'ok',
        output: [
          `Haciendo ping a ${target} con 1472 bytes de datos:`,
          `Respuesta desde ${target}: bytes=1472 tiempo=26ms TTL=63 (MTU wg0=${state.enterpriseNetStorage.wgMtu} OK)`,
        ].join('\n'),
      };
    }
  }

  // ==================== CHRONYC (NTP) ====================
  if (cmd === 'chronyc') {
    const sub = (args[0] || '').toLowerCase();
    if (sub === 'tracking') {
      const off = state.security.ntpOffsetSeconds;
      const skewed = Math.abs(off) > 5;
      return {
        status: skewed ? 'error' : 'ok',
        output: [
          'Reference ID    : A29FC801 (pool.ntp.org)',
          `Stratum         : ${skewed ? '16 (UNSYNCHRONIZED)' : '2'}`,
          `System time     : ${off.toFixed(3)} seconds ${off >= 0 ? 'fast' : 'slow'} of NTP time`,
          `Leap status     : ${skewed ? 'Not synchronised — Kerberos/TLS afectados' : 'Normal'}`,
        ].join('\n'),
      };
    }
    if (sub === 'makestep') {
      const next = clone(state);
      next.security.ntpOffsetSeconds = 0.001;
      return {
        status: 'ok',
        nextState: next,
        output: '200 OK\nReloj del sistema resincronizado con NTP (offset: 0.001s). Kerberos y TLS operativos.',
      };
    }
    return { status: 'error', output: 'Uso: chronyc tracking | chronyc makestep' };
  }

  // ==================== FAIL2BAN-CLIENT ====================
  if (cmd === 'fail2ban-client') {
    const sub = (args[0] || '').toLowerCase();
    if (sub === 'status') {
      return {
        status: state.security.bannedIps.length > 0 ? 'warn' : 'ok',
        output: [
          `Status for the jail: ${args[1] || 'sshd'}`,
          `|- Fail2Ban active: ${state.security.fail2banActive ? 'yes' : 'no'}`,
          `|- Currently banned: ${state.security.bannedIps.length}`,
          `\`- Banned IP list:   ${state.security.bannedIps.join(', ') || '(ninguna)'}`,
        ].join('\n'),
      };
    }
    if (sub === 'set' && joined.includes('unbanip')) {
      const ip = args[args.length - 1] || '';
      const next = clone(state);
      next.security.bannedIps = next.security.bannedIps.filter((x) => x !== ip);
      return {
        status: 'ok',
        nextState: next,
        output: `1\nIP ${ip} desbaneada correctamente de Fail2Ban.`,
      };
    }
    if (sub === 'set' && joined.includes('banip')) {
      const ip = args[args.length - 1] || '';
      const next = clone(state);
      if (ip && !next.security.bannedIps.includes(ip)) next.security.bannedIps.push(ip);
      return {
        status: 'ok',
        nextState: next,
        output: `1\nIP ${ip} baneada en Fail2Ban.`,
      };
    }
    return { status: 'error', output: 'Uso: fail2ban-client status sshd | fail2ban-client set sshd unbanip <ip>' };
  }

  // ==================== GPRESULT /R ====================
  if (cmd === 'gpresult') {
    return {
      status: state.security.gpoBlockScripts ? 'warn' : 'ok',
      output: [
        `RSOP data for SYSFORGE\\${state.nodes[hostId].assignedUser || 'admin'} on ${state.nodes[hostId].name}:`,
        'Applied Group Policy Objects:',
        '    Default Domain Policy',
        state.security.gpoBlockScripts
          ? '    [!] Restrict-PowerShell-Scripts-GPO (BLOQUEANDO ejecución de scripts internos)'
          : '    Corporate-Workstation-Baseline (Ejecución de scripts permitida)',
      ].join('\n'),
    };
  }

  // ==================== DF -I (INODOS) ====================
  if (cmd === 'df' && args.includes('-i')) {
    const tmpPct = state.enterpriseNetStorage.tmpInodePercent;
    return {
      status: tmpPct >= 95 ? 'error' : 'ok',
      output: [
        'Filesystem      Inodes   IUsed   IFree IUse% Mounted on',
        `/dev/nvme0n1p2  3276800  214100 3062700   7% /`,
        `/dev/nvme0n1p3  2621440   84200 2537240   4% /var`,
        `tmpfs            500000  ${Math.round(5000 * tmpPct).toString().padStart(6)}  ${Math.round(5000 * (100 - tmpPct)).toString().padStart(6)} ${String(tmpPct + '%').padStart(4)} /tmp`,
      ].join('\n'),
    };
  }

  // ==================== RM -RF /TMP/SESSION-SPAM ====================
  if (cmd === 'rm' && joined.includes('/tmp/session-spam')) {
    const next = clone(state);
    next.enterpriseNetStorage.tmpInodePercent = 8;
    return {
      status: 'ok',
      nextState: next,
      output: 'Directorio /tmp/session-spam eliminado. Inodos en /tmp liberados (uso actual: 8%).',
    };
  }

  // ==================== LVM (LVEXTEND / RESIZE2FS) ====================
  if (cmd === 'lvextend') {
    const next = clone(state);
    const added = next.enterpriseNetStorage.lvmVgFreeGb;
    next.enterpriseNetStorage.lvmLvSizeGb += added;
    next.enterpriseNetStorage.lvmVgFreeGb = 0;
    return {
      status: 'ok',
      nextState: next,
      output: `Size of logical volume vg_data/lv_data changed to ${next.enterpriseNetStorage.lvmLvSizeGb} GiB.\nLogical volume vg_data/lv_data successfully resized. Ejecuta 'resize2fs /dev/vg_data/lv_data' para expandir el filesystem.`,
    };
  }

  if (cmd === 'resize2fs') {
    const next = clone(state);
    next.enterpriseNetStorage.lvmFsSizeGb = next.enterpriseNetStorage.lvmLvSizeGb;
    return {
      status: 'ok',
      nextState: next,
      output: `The filesystem on /dev/vg_data/lv_data is now ${next.enterpriseNetStorage.lvmFsSizeGb} GiB online.`,
    };
  }

  // ==================== MOUNT -A / EXPORTFS -RA ====================
  if (cmd === 'mount' && args.includes('-a')) {
    if (!state.enterpriseNetStorage.fstabValid) {
      return {
        status: 'error',
        output: 'mount: /mnt/backups: can\'t find UUID=BAD-UUID-0000 in /etc/fstab. Corrige /etc/fstab en Consola Admin > Storage & Red.',
      };
    }
    const next = clone(state);
    next.enterpriseNetStorage.backupMounted = true;
    return {
      status: 'ok',
      nextState: next,
      output: '[OK] Todas las entradas de /etc/fstab montadas correctamente (/mnt/backups activo).',
    };
  }

  if (cmd === 'exportfs') {
    const next = clone(state);
    next.enterpriseNetStorage.nfsExported = true;
    return {
      status: 'ok',
      nextState: next,
      output: `Tabla NFS /etc/exports recargada (/srv/nfs/adjuntos 192.168.10.0/24(${next.enterpriseNetStorage.nfsExportMode},sync,no_subtree_check)).`,
    };
  }

  // ==================== CAT /ETC/FSTAB & /ETC/HOSTS ====================
  if (cmd === 'cat' && (args[0] === '/etc/fstab' || args[0] === '/etc/hosts')) {
    if (args[0] === '/etc/fstab') {
      return {
        status: state.enterpriseNetStorage.fstabValid ? 'info' : 'error',
        output: state.enterpriseNetStorage.fstabValid
          ? 'UUID=9a8b-4412  /mnt/backups  ext4  defaults  0  2'
          : 'UUID=BAD-UUID-0000  /mnt/backups  ext4  defaults  0  2   # <-- UUID CORRUPTO',
      };
    }
    const entries = Object.entries(state.security.clientHostsOverride);
    return {
      status: entries.length > 0 ? 'warn' : 'info',
      output: [
        '127.0.0.1       localhost',
        ...entries.map(([dom, ip]) => `${ip.padEnd(15)} ${dom}   # <-- Entrada manual fija`),
      ].join('\n'),
    };
  }

  // ==================== PSQL (POSTGRESQL ADMIN) ====================
  if (cmd === 'psql') {
    const sql = rawInput.toLowerCase();
    if (sql.includes('pg_stat_activity')) {
      const rows = state.postgresAdmin.activeConnections;
      return {
        status: rows.some((r) => r.blocking || r.state === 'idle in transaction') ? 'warn' : 'info',
        output: [
          `max_connections = ${state.postgresAdmin.maxConnections} | conexiones activas = ${rows.length}`,
          '  pid  | user     | state               | query',
          '-------+----------+---------------------+----------------------------------------------',
          ...rows.map(
            (r) =>
              `  ${String(r.pid).padEnd(5)}| ${r.user.padEnd(9)}| ${r.state.padEnd(20)}| ${r.query}${r.blocking ? ' [BLOCKING]' : ''}`
          ),
        ].join('\n'),
      };
    }
    if (sql.includes('pg_terminate_backend')) {
      const match = rawInput.match(/pg_terminate_backend\((\d+)\)/i);
      const pid = match ? Number(match[1]) : 0;
      if (!pid) return { status: 'error', output: 'Uso: psql -c "SELECT pg_terminate_backend(<pid>);"' };
      const next = clone(state);
      next.postgresAdmin.activeConnections = next.postgresAdmin.activeConnections.filter((c) => c.pid !== pid);
      return {
        status: 'ok',
        nextState: next,
        output: ` pg_terminate_backend\n----------------------\n t  (PID ${pid} terminado correctamente)`,
      };
    }
    if (sql.includes('create index')) {
      const next = clone(state);
      next.postgresAdmin.hasInventarioIndex = true;
      return {
        status: 'ok',
        nextState: next,
        output: 'CREATE INDEX\nÍndice idx_inventario_sku creado. Consultas reducidas de 25s a 12ms.',
      };
    }
    if (sql.includes('grant')) {
      const next = clone(state);
      next.postgresAdmin.appUserGranted = true;
      return {
        status: 'ok',
        nextState: next,
        output: 'GRANT\nPermisos ALL sobre tabla inventario otorgados a app_user.',
      };
    }
    return {
      status: 'info',
      output: 'Uso soportado: psql -c "SELECT * FROM pg_stat_activity;" | pg_terminate_backend(<pid>) | CREATE INDEX ... | GRANT ALL ON TABLE inventario TO app_user;',
    };
  }

  // ==================== KUBECTL (MINI-KUBERNETES) ====================
  if (cmd === 'kubectl') {
    const sub = (args[0] || '').toLowerCase();
    if (sub === 'get' && (args[1] === 'pods' || args[1] === 'po')) {
      return {
        status: state.k8s.deployments.some((d) => d.status !== 'Running') ? 'warn' : 'ok',
        output: [
          'NAME                READY   STATUS             IMAGE                            MEM_LIMIT',
          ...state.k8s.deployments.map(
            (d) =>
              `${d.name.padEnd(19)} ${(d.status === 'Running' ? '1/1' : '0/1').padEnd(7)} ${d.status.padEnd(18)} ${d.image.padEnd(32)} ${d.memoryLimitMi}Mi`
          ),
        ].join('\n'),
      };
    }
    if (sub === 'get' && args[1] === 'nodes') {
      return {
        status: state.k8s.nodes.some((n) => n.status !== 'Ready') ? 'warn' : 'ok',
        output: [
          'NAME        STATUS     ROLES    DISK',
          ...state.k8s.nodes.map(
            (n) => `${n.name.padEnd(11)} ${n.status.padEnd(10)} worker   ${n.diskFull ? 'DiskPressure (100%)' : 'OK'}`
          ),
        ].join('\n'),
      };
    }
    if (sub === 'describe') {
      const target = args[2] || args[1] || '';
      const d = state.k8s.deployments.find((x) => x.name.includes(target));
      if (!d) return { status: 'error', output: `Error from server (NotFound): pods "${target}" not found` };
      return {
        status: d.status === 'Running' ? 'info' : 'warn',
        output: [
          `Name:           ${d.name}`,
          `Status:         ${d.status}`,
          `Image:          ${d.image}`,
          `Limits.Memory:  ${d.memoryLimitMi}Mi`,
          `Requests.CPU:   ${d.cpuRequestM}m`,
          `LivenessDelay:  ${d.livenessDelaySec}s`,
          `Events:         ${d.logs[d.logs.length - 1] || 'Normal Scheduled'}`,
        ].join('\n'),
      };
    }
    if (sub === 'logs') {
      const target = args[1] || '';
      const d = state.k8s.deployments.find((x) => x.name.includes(target));
      if (!d) return { status: 'error', output: `Error from server (NotFound): pods "${target}" not found` };
      return { status: d.status === 'Running' ? 'info' : 'error', output: d.logs.join('\n') };
    }
    if (sub === 'rollout' && args[1] === 'undo') {
      const depArg = (args[2] || '').replace('deployment/', '');
      const next = clone(state);
      const dep = next.k8s.deployments.find((d) => d.name === depArg) || next.k8s.deployments[0];
      dep.image = dep.previousImage;
      dep.badVersion500 = false;
      dep.status = 'Running';
      dep.logs.push(`[rollout undo] Reverted to stable image ${dep.image}`);
      return {
        status: 'ok',
        nextState: next,
        output: `deployment.apps/${dep.name} rolled back to ${dep.image} (Status: Running).`,
      };
    }
    if (sub === 'uncordon') {
      const nodeName = args[1] || '';
      const next = clone(state);
      const node = next.k8s.nodes.find((n) => n.name === nodeName);
      if (!node) return { status: 'error', output: `Error from server (NotFound): nodes "${nodeName}" not found` };
      node.status = 'Ready';
      return {
        status: 'ok',
        nextState: next,
        output: `node/${nodeName} uncordoned (Status: Ready).`,
      };
    }
    return {
      status: 'error',
      output: 'Uso: kubectl get pods|nodes | describe pod <name> | logs <pod> | rollout undo deployment/<name> | uncordon <node>',
    };
  }

  // ==================== REDIS-CLI ====================
  if (cmd === 'redis-cli') {
    if (joined.includes('info') && joined.includes('memory')) {
      const r = state.redis;
      return {
        status: r.oomError ? 'error' : 'info',
        output: [
          '# Memory',
          `used_memory_human:${r.usedMemoryMb}M`,
          `maxmemory_human:${r.maxmemoryMb}M`,
          `maxmemory_policy:${r.policy}`,
          r.oomError ? 'status: OOM command not allowed when used memory > maxmemory' : 'status: OK',
        ].join('\n'),
      };
    }
    if (joined.includes('config set') && joined.includes('maxmemory-policy')) {
      const policy = args[args.length - 1] === 'allkeys-lru' ? 'allkeys-lru' : 'noeviction';
      const next = clone(state);
      next.redis.policy = policy;
      if (policy === 'allkeys-lru') {
        next.redis.oomError = false;
        next.redis.usedMemoryMb = Math.min(next.redis.usedMemoryMb, Math.round(next.redis.maxmemoryMb * 0.78));
      }
      return {
        status: 'ok',
        nextState: next,
        output: `OK\nmaxmemory-policy actualizado a ${policy}. Caché Redis aceptando escrituras.`,
      };
    }
    return { status: 'error', output: 'Uso: redis-cli info memory | redis-cli config set maxmemory-policy allkeys-lru' };
  }

  return null;
}
