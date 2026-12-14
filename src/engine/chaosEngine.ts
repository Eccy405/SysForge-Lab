import type { ChaosDifficulty, ChaosScenario, LabState } from '../types/lab';
import { canReachRemoteBranch, testHttpHead, testPublicNat, testTcpConnection } from './networkEngine';

export interface ChaosFault {
  id: string;
  label: string;
  symptom: string;
  inject: (s: LabState) => void;
  validate: (s: LabState) => { ok: boolean; detail: string };
}

export const CHAOS_FAULTS: ChaosFault[] = [
  {
    id: 'chaos-fw-443',
    label: 'Firewall 443/tcp DENY',
    symptom: 'El portal HTTPS (192.168.10.10:443) da timeout para toda la red aunque Nginx está corriendo.',
    inject: (s) => {
      s.firewallRules = s.firewallRules.map((r) =>
        r.hostId === 'srv-main' && r.port === 443 ? { ...r, action: 'DENY' } : r
      );
    },
    validate: (s) => {
      const ok = testTcpConnection(s, 'pc-01', '192.168.10.10', 443).open;
      return { ok, detail: ok ? 'Firewall 443/tcp OK' : 'Puerto 443/tcp sigue bloqueado en UFW' };
    },
  },
  {
    id: 'chaos-nginx-502',
    label: 'Nginx 502 proxy_pass',
    symptom: 'https://api.sysforge.local devuelve 502 Bad Gateway al consultar con curl -I.',
    inject: (s) => {
      s.nginxVhosts = s.nginxVhosts.map((v) =>
        v.serverName === 'api.sysforge.local' ? { ...v, proxyPass: 'http://127.0.0.1:8081' } : v
      );
    },
    validate: (s) => {
      const res = testHttpHead(s, 'pc-01', 'https://api.sysforge.local');
      return { ok: res.ok, detail: res.ok ? 'api.sysforge.local 200 OK' : res.summary };
    },
  },
  {
    id: 'chaos-ssl-expired',
    label: 'Certificado SSL Expirado',
    symptom: 'Los navegadores bloquean intranet.sysforge.local por certificado SSL/TLS caducado.',
    inject: (s) => {
      s.nginxVhosts = s.nginxVhosts.map((v) =>
        v.serverName === 'intranet.sysforge.local'
          ? { ...v, sslValid: false, sslExpiresAt: '2026-12-01', needsReload: true }
          : v
      );
    },
    validate: (s) => {
      const vh = s.nginxVhosts.find((v) => v.serverName === 'intranet.sysforge.local');
      const ok = Boolean(vh?.sslValid && !vh.needsReload);
      return { ok, detail: ok ? 'SSL renovado y Nginx recargado' : 'Certificado SSL aún expirado o falta reload de Nginx' };
    },
  },
  {
    id: 'chaos-docker-worker',
    label: 'Docker worker-facturas CrashLoop',
    symptom: 'El contenedor worker-facturas entra en bucle de reinicio por fallo de conexión a BD.',
    inject: (s) => {
      s.containers = s.containers.map((c) =>
        c.name === 'worker-facturas'
          ? {
              ...c,
              status: 'Restarting',
              env: { ...c.env, DB_PORT: '5433' },
              logs: [
                ...c.logs,
                '[2026-12-14 14:50:01] ERROR ECONNREFUSED 127.0.0.1:5433 (revisar variable DB_PORT)',
              ],
            }
          : c
      );
    },
    validate: (s) => {
      const c = s.containers.find((x) => x.name === 'worker-facturas');
      const ok = Boolean(c && c.status === 'Up' && c.env.DB_PORT === '5432');
      return { ok, detail: ok ? 'worker-facturas Up (DB_PORT=5432)' : 'worker-facturas sigue fallando o DB_PORT != 5432' };
    },
  },
  {
    id: 'chaos-portainer',
    label: 'Portainer Detenido + FW 9000',
    symptom: 'El panel portainer-ui (192.168.10.10:9000) no responde.',
    inject: (s) => {
      s.containers = s.containers.map((c) =>
        c.name === 'portainer-ui' ? { ...c, status: 'Exited' } : c
      );
      s.firewallRules = s.firewallRules.map((r) =>
        r.hostId === 'srv-main' && r.port === 9000 ? { ...r, action: 'DENY' } : r
      );
    },
    validate: (s) => {
      const tcp = testTcpConnection(s, 'pc-01', '192.168.10.10', 9000);
      return { ok: tcp.open, detail: tcp.open ? 'Portainer :9000 accesible' : tcp.message };
    },
  },
  {
    id: 'chaos-vpn-route',
    label: 'Ruta Estática Sucursal Norte',
    symptom: 'No hay conectividad hacia Sucursal Norte (192.168.20.10) en el salto del router.',
    inject: (s) => {
      s.staticRoutes = s.staticRoutes.map((r) =>
        r.destination === '192.168.20.0/24' ? { ...r, enabled: false } : r
      );
    },
    validate: (s) => {
      const res = canReachRemoteBranch(s, 'pc-01');
      return { ok: res.reachable, detail: res.reachable ? 'Ruta 192.168.20.0/24 operativa' : res.reason };
    },
  },
  {
    id: 'chaos-vpn-down',
    label: 'Túnel VPN wg0 Caído',
    symptom: 'El túnel WireGuard Site-to-Site (wg0) con Sucursal Norte está desconectado.',
    inject: (s) => {
      s.vpnTunnelUp = false;
      s.services.vpn.status = 'stopped';
    },
    validate: (s) => {
      const res = canReachRemoteBranch(s, 'pc-01');
      return { ok: res.reachable, detail: res.reachable ? 'Túnel VPN wg0 arriba' : res.reason };
    },
  },
  {
    id: 'chaos-cron-perm',
    label: 'Cron backup.sh sin permisos',
    symptom: 'El script /usr/local/bin/backup.sh falla con exit 126 (Permission denied).',
    inject: (s) => {
      s.cronJobs = s.cronJobs.map((j) =>
        j.scriptPath === '/usr/local/bin/backup.sh'
          ? { ...j, permissions: '-rw-r--r--', lastExitCode: 126, lastOutput: 'Permission denied (/usr/local/bin/backup.sh)' }
          : j
      );
    },
    validate: (s) => {
      const j = s.cronJobs.find((x) => x.scriptPath === '/usr/local/bin/backup.sh');
      const ok = Boolean(j && j.permissions.includes('x') && j.lastExitCode === 0);
      return { ok, detail: ok ? 'backup.sh ejecutable (chmod +x)' : 'backup.sh aún sin permiso de ejecución (+x)' };
    },
  },
  {
    id: 'chaos-nat-443',
    label: 'NAT 443 IP Errónea',
    symptom: 'Clientes externos no alcanzan el portal público HTTPS vía NAT del Router.',
    inject: (s) => {
      s.natRules = s.natRules.map((n) =>
        n.externalPort === 443 ? { ...n, internalIp: '192.168.10.50' } : n
      );
    },
    validate: (s) => {
      const res = testPublicNat(s);
      return { ok: res.ok, detail: res.reason };
    },
  },
  {
    id: 'chaos-postgres-down',
    label: 'PostgreSQL Detenido',
    symptom: 'El motor de base de datos PostgreSQL (TCP/5432) no responde conexiones.',
    inject: (s) => {
      s.services.postgres.status = 'stopped';
    },
    validate: (s) => {
      const ok = s.services.postgres.status === 'running';
      return { ok, detail: ok ? 'PostgreSQL activo' : 'PostgreSQL sigue detenido' };
    },
  },
];

export function buildChaosScenario(base: LabState, difficulty: ChaosDifficulty): { state: LabState; scenario: ChaosScenario } {
  const count = difficulty === 'normal' ? 1 : difficulty === 'hard' ? 2 : 3;
  const copy = JSON.parse(JSON.stringify(base)) as LabState;

  // Barajar sin conflictos entre vpn-route y vpn-down si queremos variedad, o dejarlos combinables (ambos se validan limpio)
  const pool = [...CHAOS_FAULTS];
  const picked: ChaosFault[] = [];
  while (picked.length < count && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  }

  for (const fault of picked) {
    fault.inject(copy);
  }

  const labelMap: Record<ChaosDifficulty, string> = {
    normal: 'Incidente Aleatorio (Normal — 1 Fallo)',
    hard: 'Incidente Combinado (Difícil — 2 Fallos)',
    crisis: 'CRISIS TOTAL (3 Fallos • SLA 8 min)',
  };

  const scenario: ChaosScenario = {
    id: `chaos-${Date.now()}`,
    difficulty,
    title: labelMap[difficulty],
    faultIds: picked.map((f) => f.id),
    symptoms: picked.map((f) => f.symptom),
    startedAt: Date.now(),
    slaSeconds: difficulty === 'crisis' ? 480 : null,
  };

  copy.activeChaos = scenario;
  copy.activeTicketId = null;
  copy.terminalHostId = 'srv-main';

  return { state: copy, scenario };
}

export function validateChaosScenario(state: LabState): {
  ok: boolean;
  results: { id: string; label: string; ok: boolean; detail: string }[];
} {
  if (!state.activeChaos) return { ok: false, results: [] };
  const results = state.activeChaos.faultIds.map((fid) => {
    const fault = CHAOS_FAULTS.find((f) => f.id === fid)!;
    const res = fault.validate(state);
    return { id: fid, label: fault.label, ok: res.ok, detail: res.detail };
  });
  return {
    ok: results.every((r) => r.ok),
    results,
  };
}
