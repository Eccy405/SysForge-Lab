import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AdGroup,
  AdminTab,
  BiosState,
  ChaosDifficulty,
  ChaosStats,
  DnsRecord,
  EnterpriseNetStorageState,
  FirewallRule,
  HaProxyState,
  K8sState,
  LabState,
  ModuleId,
  NavState,
  NginxAdvancedState,
  NicConfig,
  NodeId,
  PostgresAdminState,
  ProgressData,
  RedisState,
  Rj45State,
  SecurityState,
  ServiceKey,
  TerminalEntry,
  TicketTrayState,
  VlanId,
  WorkshopTab,
} from '../types/lab';
import { createBaselineState } from '../data/initialState';
import { TICKETS } from '../data/tickets';
import { requestDhcpLease } from '../engine/networkEngine';
import { executeCommand } from '../engine/terminalEngine';
import { buildChaosScenario, validateChaosScenario } from '../engine/chaosEngine';
import {
  buildNavUrl,
  getInitialNavState,
  parseNavFromUrl,
  saveNavToSessionStorage,
} from '../utils/navigation';

const STORAGE_KEY = 'sysforge_lab_progress_v1';

const DEFAULT_CHAOS_STATS: ChaosStats = {
  totalSolved: 0,
  currentStreak: 0,
  bestStreak: 0,
  bestSlaSeconds: null,
};

function loadProgress(): ProgressData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { version: 1, completed: {}, chaosStats: DEFAULT_CHAOS_STATS };
    const parsed = JSON.parse(raw) as ProgressData;
    if (parsed && parsed.completed && typeof parsed.completed === 'object') {
      return {
        version: 1,
        completed: parsed.completed,
        chaosStats: parsed.chaosStats || DEFAULT_CHAOS_STATS,
      };
    }
  } catch {
    // ignore corrupted storage
  }
  return { version: 1, completed: {}, chaosStats: DEFAULT_CHAOS_STATS };
}

export function getTechnicalRank(completedCount: number): {
  title: string;
  level: string;
  color: string;
} {
  if (completedCount >= 100) return { title: 'Staff SRE & Principal Architect', level: '100/100 Legend', color: 'text-purple-400' };
  if (completedCount >= 80) return { title: 'Site Reliability Engineer (SRE)', level: 'L4 SRE', color: 'text-fuchsia-400' };
  if (completedCount >= 60) return { title: 'Master Systems Architect', level: 'L3+ Master', color: 'text-cyan-400' };
  if (completedCount >= 42) return { title: 'Principal Infrastructure Architect', level: 'L3+ Principal', color: 'text-sky-400' };
  if (completedCount >= 28) return { title: 'Ingeniero DevOps', level: 'L3 DevOps', color: 'text-emerald-400' };
  if (completedCount >= 15) return { title: 'Especialista Nivel 2', level: 'L2 Senior', color: 'text-teal-400' };
  if (completedCount >= 5) return { title: 'Técnico Mesa de Ayuda', level: 'L1', color: 'text-amber-400' };
  return { title: 'Aprendiz de Infraestructura', level: 'Trainee', color: 'text-zinc-400' };
}

interface LabContextValue {
  state: LabState;
  progress: ProgressData;
  terminalHistory: TerminalEntry[];
  nav: NavState;
  navigateTab: (tab: ModuleId) => void;
  navigateAdminSub: (sub: AdminTab) => void;
  navigateWorkshopSub: (sub: WorkshopTab) => void;
  navigateManualSub: (chapterId: string) => void;
  updateTicketsView: (patch: Partial<TicketTrayState>) => void;
  setSelectedNodeId: (id: NodeId) => void;
  setTerminalHostId: (id: NodeId) => void;
  updateNic: (nodeId: NodeId, patch: Partial<NicConfig>) => void;
  toggleNodeRdp: (nodeId: NodeId) => void;
  renewNodeDhcp: (nodeId: NodeId) => string;
  toggleService: (key: ServiceKey) => void;
  restartService: (key: ServiceKey) => void;
  toggleUserLock: (username: string) => void;
  resetUserPassword: (username: string) => void;
  toggleUserGroup: (username: string, group: AdGroup) => void;
  killProcess: (hostId: NodeId, pid: number) => void;
  updateRj45: (patch: Partial<Rj45State>) => void;
  updateBios: (patch: Partial<BiosState>) => void;
  // v2.0 Actions
  toggleFirewallRule: (ruleId: string) => void;
  addFirewallRule: (rule: Omit<FirewallRule, 'id'>) => void;
  deleteFirewallRule: (ruleId: string) => void;
  setSwitchPortVlan: (port: number, vlan: VlanId) => void;
  toggleInterVlanRouting: () => void;
  upsertDnsRecord: (record: DnsRecord) => void;
  deleteDnsRecord: (id: string) => void;
  markRaidDiskFailed: (device: string) => void;
  replaceRaidDisk: (device: string) => void;
  completeRaidResync: () => void;
  restoreBackupFile: (filename: string) => void;
  // v3.0 Actions
  updateNginxProxyPass: (vhostId: string, proxyPass: string) => void;
  renewSslCerts: () => void;
  reloadNginx: () => void;
  updateContainerEnv: (containerId: string, key: string, value: string) => void;
  controlContainer: (containerId: string, action: 'start' | 'restart' | 'stop') => string;
  toggleStaticRoute: (routeId: string) => void;
  updateNatRuleIp: (natId: string, internalIp: string) => void;
  toggleVpnTunnel: () => void;
  fixCronScriptPermissions: (jobId: string) => void;
  startChaosMode: (difficulty: ChaosDifficulty) => void;
  validateActiveChaos: () => { ok: boolean; results: { id: string; label: string; ok: boolean; detail: string }[] };
  abandonChaosMode: () => void;
  // v4.0 Enterprise & SRE Actions
  updateHaProxy: (fn: (prev: HaProxyState) => HaProxyState) => void;
  updateRedis: (fn: (prev: RedisState) => RedisState) => void;
  updateNginxAdvanced: (fn: (prev: NginxAdvancedState) => NginxAdvancedState) => void;
  updateSecurity: (fn: (prev: SecurityState) => SecurityState) => void;
  updatePostgresAdmin: (fn: (prev: PostgresAdminState) => PostgresAdminState) => void;
  updateK8s: (fn: (prev: K8sState) => K8sState) => void;
  updateEnterpriseNetStorage: (fn: (prev: EnterpriseNetStorageState) => EnterpriseNetStorageState) => void;
  deleteCronJob: (jobId: string) => void;
  updateCronScriptPath: (jobId: string, scriptPath: string) => void;
  // Tickets & Terminal
  loadTicket: (ticketId: string) => void;
  resetLab: () => void;
  completeActiveTicket: () => { ok: boolean; details: string };
  runTerminalCommand: (command: string) => void;
  clearTerminal: () => void;
  exportProgressJson: () => string;
  importProgressJson: (raw: string) => { ok: boolean; message: string };
}

const LabContext = createContext<LabContextValue | null>(null);

function nowTime(): string {
  return new Date().toLocaleTimeString('es-ES', { hour12: false });
}

export const LabProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<LabState>(() => createBaselineState());
  const [progress, setProgress] = useState<ProgressData>(() => loadProgress());
  const [nav, setNav] = useState<NavState>(() => getInitialNavState());
  const navRef = useRef<NavState>(nav);
  const [terminalHistory, setTerminalHistory] = useState<TerminalEntry[]>([
    {
      id: 'init-1',
      hostId: 'pc-01',
      prompt: 'PS C:\\Users\\mgarcia>',
      command: 'systeminfo',
      output:
        'SysForge Lab Terminal v2.0 conectada al motor de simulación en vivo (Red, VLANs, UFW, DNS, RAID & Backups).\nEscribe "help" para consultar los comandos Windows y Linux disponibles.',
      status: 'info',
      timestamp: nowTime(),
    },
  ]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore quota errors
    }
  }, [progress]);

  // Sincronización bidireccional con History API (pushState / replaceState / popstate) + sessionStorage
  useEffect(() => {
    const initial = navRef.current;
    saveNavToSessionStorage(initial);
    try {
      window.history.replaceState(initial, '', buildNavUrl(initial));
    } catch {
      // ignore history errors in restricted environments
    }

    const handlePopState = (event: PopStateEvent) => {
      const incoming =
        event.state && typeof event.state === 'object' && 'tab' in event.state
          ? (event.state as NavState)
          : parseNavFromUrl(window.location.search, navRef.current);
      navRef.current = incoming;
      setNav(incoming);
      saveNavToSessionStorage(incoming);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const commitNav = (next: NavState, mode: 'push' | 'replace') => {
    navRef.current = next;
    setNav(next);
    saveNavToSessionStorage(next);
    try {
      const url = buildNavUrl(next);
      if (mode === 'push') {
        window.history.pushState(next, '', url);
      } else {
        window.history.replaceState(next, '', url);
      }
    } catch {
      // ignore history errors
    }
  };

  const navigateTab = (tab: ModuleId) => {
    if (navRef.current.tab === tab) return;
    commitNav({ ...navRef.current, tab }, 'push');
  };

  const navigateAdminSub = (adminSub: AdminTab) => {
    if (navRef.current.tab === 'admin' && navRef.current.adminSub === adminSub) return;
    commitNav({ ...navRef.current, tab: 'admin', adminSub }, 'push');
  };

  const navigateWorkshopSub = (workshopSub: WorkshopTab) => {
    if (navRef.current.tab === 'workshops' && navRef.current.workshopSub === workshopSub) return;
    commitNav({ ...navRef.current, tab: 'workshops', workshopSub }, 'push');
  };

  const navigateManualSub = (manualSub: string) => {
    if (navRef.current.tab === 'manual' && navRef.current.manualSub === manualSub) return;
    commitNav({ ...navRef.current, tab: 'manual', manualSub }, 'push');
  };

  const updateTicketsView = (patch: Partial<TicketTrayState>) => {
    commitNav(
      {
        ...navRef.current,
        ticketsView: {
          ...navRef.current.ticketsView,
          ...patch,
        },
      },
      'replace'
    );
  };

  const setSelectedNodeId = (id: NodeId) => {
    setState((prev) => ({ ...prev, selectedNodeId: id }));
  };

  const setTerminalHostId = (id: NodeId) => {
    setState((prev) => ({ ...prev, terminalHostId: id }));
  };

  const updateNic = (nodeId: NodeId, patch: Partial<NicConfig>) => {
    setState((prev) => ({
      ...prev,
      nodes: {
        ...prev.nodes,
        [nodeId]: {
          ...prev.nodes[nodeId],
          nic: {
            ...prev.nodes[nodeId].nic,
            ...patch,
          },
        },
      },
    }));
  };

  const toggleNodeRdp = (nodeId: NodeId) => {
    setState((prev) => ({
      ...prev,
      nodes: {
        ...prev.nodes,
        [nodeId]: {
          ...prev.nodes[nodeId],
          rdpEnabled: !prev.nodes[nodeId].rdpEnabled,
        },
      },
    }));
  };

  const renewNodeDhcp = (nodeId: NodeId): string => {
    let message = '';
    setState((prev) => {
      const lease = requestDhcpLease(prev, nodeId);
      message = lease.message;
      return {
        ...prev,
        nodes: {
          ...prev.nodes,
          [nodeId]: {
            ...prev.nodes[nodeId],
            nic: {
              ...prev.nodes[nodeId].nic,
              mode: 'dhcp',
              ip: lease.ip,
              subnetMask: lease.subnetMask,
              gateway: lease.gateway,
              dns: lease.dns,
            },
          },
        },
      };
    });
    return message;
  };

  const toggleService = (key: ServiceKey) => {
    setState((prev) => {
      const current = prev.services[key];
      const nextStatus = current.status === 'running' ? 'stopped' : 'running';
      if (key === 'app-backend' && nextStatus === 'running') {
        try {
          JSON.parse(prev.appConfigJson);
        } catch {
          return {
            ...prev,
            eventLogs: [
              {
                id: `evt-${Date.now()}`,
                timestamp: nowTime(),
                host: 'SRV-CORE',
                eventId: 7024,
                level: 'Error',
                source: 'app-backend',
                message: 'No se pudo iniciar App Backend API: /etc/app/config.json contiene JSON corrupto.',
              },
              ...prev.eventLogs,
            ],
          };
        }
      }
      return {
        ...prev,
        services: {
          ...prev.services,
          [key]: {
            ...current,
            status: nextStatus,
            stuckJobs: key === 'spooler' && nextStatus === 'running' ? 0 : current.stuckJobs,
          },
        },
        eventLogs: [
          {
            id: `evt-${Date.now()}`,
            timestamp: nowTime(),
            host: 'SRV-CORE',
            eventId: nextStatus === 'running' ? 7036 : 7034,
            level: nextStatus === 'running' ? 'Information' : 'Warning',
            source: 'Service Control Manager',
            message: `Servicio ${current.name} cambió a estado ${nextStatus.toUpperCase()}.`,
          },
          ...prev.eventLogs,
        ],
      };
    });
  };

  const restartService = (key: ServiceKey) => {
    setState((prev) => {
      const current = prev.services[key];
      if (key === 'app-backend') {
        try {
          JSON.parse(prev.appConfigJson);
        } catch {
          return {
            ...prev,
            eventLogs: [
              {
                id: `evt-${Date.now()}`,
                timestamp: nowTime(),
                host: 'SRV-CORE',
                eventId: 7024,
                level: 'Error',
                source: 'app-backend',
                message: 'Error al reiniciar App Backend API: /etc/app/config.json está corrupto.',
              },
              ...prev.eventLogs,
            ],
          };
        }
      }
      return {
        ...prev,
        services: {
          ...prev.services,
          [key]: {
            ...current,
            status: 'running',
            stuckJobs: key === 'spooler' ? 0 : current.stuckJobs,
          },
        },
        eventLogs: [
          {
            id: `evt-${Date.now()}`,
            timestamp: nowTime(),
            host: 'SRV-CORE',
            eventId: 7036,
            level: 'Information',
            source: 'Service Control Manager',
            message: `Servicio ${current.name} reiniciado correctamente.${key === 'spooler' ? ' Cola de impresión purgada.' : ''}`,
          },
          ...prev.eventLogs,
        ],
      };
    });
  };

  const toggleUserLock = (username: string) => {
    setState((prev) => ({
      ...prev,
      adUsers: prev.adUsers.map((u) =>
        u.username === username
          ? {
              ...u,
              status: u.status === 'locked' ? 'active' : 'locked',
              failedAttempts: u.status === 'locked' ? 0 : 5,
            }
          : u
      ),
      eventLogs: [
        {
          id: `evt-${Date.now()}`,
          timestamp: nowTime(),
          host: 'SRV-CORE',
          eventId: 4767,
          level: 'Information',
          source: 'Active Directory',
          message: `Estado de cuenta actualizado para usuario ${username}.`,
        },
        ...prev.eventLogs,
      ],
    }));
  };

  const resetUserPassword = (username: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => ({
      ...prev,
      adUsers: prev.adUsers.map((u) =>
        u.username === username
          ? { ...u, status: 'active', failedAttempts: 0, lastPasswordReset: today }
          : u
      ),
      eventLogs: [
        {
          id: `evt-${Date.now()}`,
          timestamp: nowTime(),
          host: 'SRV-CORE',
          eventId: 4724,
          level: 'Information',
          source: 'Active Directory',
          message: `Contraseña restablecida y cuenta desbloqueada para ${username}.`,
        },
        ...prev.eventLogs,
      ],
    }));
  };

  const toggleUserGroup = (username: string, group: AdGroup) => {
    setState((prev) => ({
      ...prev,
      adUsers: prev.adUsers.map((u) => {
        if (u.username !== username) return u;
        const exists = u.groups.includes(group);
        return {
          ...u,
          groups: exists ? u.groups.filter((g) => g !== group) : [...u.groups, group],
        };
      }),
    }));
  };

  const killProcess = (hostId: NodeId, pid: number) => {
    setState((prev) => {
      const target = prev.processes.find((p) => p.hostId === hostId && p.pid === pid);
      if (!target || target.critical) return prev;
      return {
        ...prev,
        processes: prev.processes.filter((p) => !(p.hostId === hostId && p.pid === pid)),
        eventLogs: [
          {
            id: `evt-${Date.now()}`,
            timestamp: nowTime(),
            host: prev.nodes[hostId].name,
            eventId: 4689,
            level: 'Information',
            source: 'TaskManager',
            message: `Proceso ${target.name} (PID ${pid}) finalizado por administrador.`,
          },
          ...prev.eventLogs,
        ],
      };
    });
  };

  const updateRj45 = (patch: Partial<Rj45State>) => {
    setState((prev) => {
      const nextRj45 = { ...prev.rj45, ...patch };
      const nextNodes = { ...prev.nodes };
      if (nextRj45.passed && nextRj45.lastPassedStandard === 'T568B') {
        nextNodes['pc-04'] = {
          ...nextNodes['pc-04'],
          nic: { ...nextNodes['pc-04'].nic, cableConnected: true },
        };
      }
      return { ...prev, rj45: nextRj45, nodes: nextNodes };
    });
  };

  const updateBios = (patch: Partial<BiosState>) => {
    setState((prev) => ({
      ...prev,
      bios: { ...prev.bios, ...patch },
    }));
  };

  // ==================== v2.0 ACTIONS ====================
  const toggleFirewallRule = (ruleId: string) => {
    setState((prev) => ({
      ...prev,
      firewallRules: prev.firewallRules.map((r) =>
        r.id === ruleId ? { ...r, action: r.action === 'ALLOW' ? 'DENY' : 'ALLOW' } : r
      ),
    }));
  };

  const addFirewallRule = (rule: Omit<FirewallRule, 'id'>) => {
    setState((prev) => ({
      ...prev,
      firewallRules: [...prev.firewallRules, { ...rule, id: `fw-${Date.now()}` }],
    }));
  };

  const deleteFirewallRule = (ruleId: string) => {
    setState((prev) => ({
      ...prev,
      firewallRules: prev.firewallRules.filter((r) => r.id !== ruleId),
    }));
  };

  const setSwitchPortVlan = (port: number, vlan: VlanId) => {
    setState((prev) => ({
      ...prev,
      switchPorts: prev.switchPorts.map((p) => (p.port === port ? { ...p, vlan } : p)),
    }));
  };

  const toggleInterVlanRouting = () => {
    setState((prev) => ({ ...prev, interVlanRouting: !prev.interVlanRouting }));
  };

  const upsertDnsRecord = (record: DnsRecord) => {
    setState((prev) => {
      const exists = prev.dnsZone.some((r) => r.id === record.id);
      return {
        ...prev,
        dnsZone: exists
          ? prev.dnsZone.map((r) => (r.id === record.id ? record : r))
          : [...prev.dnsZone, record],
      };
    });
  };

  const deleteDnsRecord = (id: string) => {
    setState((prev) => ({
      ...prev,
      dnsZone: prev.dnsZone.filter((r) => r.id !== id),
    }));
  };

  const markRaidDiskFailed = (device: string) => {
    setState((prev) => ({
      ...prev,
      raid: {
        ...prev.raid,
        state: 'degraded',
        resyncPercent: 0,
        disks: prev.raid.disks.map((d) => (d.device === device ? { ...d, status: 'faulty' } : d)),
      },
    }));
  };

  const replaceRaidDisk = (device: string) => {
    setState((prev) => ({
      ...prev,
      raid: {
        ...prev.raid,
        state: 'resyncing',
        resyncPercent: 45,
        disks: prev.raid.disks.map((d) =>
          d.device === device
            ? { ...d, status: 'rebuilding', model: 'Enterprise NVMe 1TB (Nueva Unidad)' }
            : d
        ),
      },
    }));
  };

  const completeRaidResync = () => {
    setState((prev) => ({
      ...prev,
      raid: {
        ...prev.raid,
        state: 'clean',
        resyncPercent: 100,
        disks: prev.raid.disks.map((d) => ({ ...d, status: 'active' })),
      },
      syslogLines: [
        ...prev.syslogLines,
        'Dec 14 14:35:00 srv-core kernel: md: md0: recovery done. Array state: clean (2/2 active).',
      ],
    }));
  };

  const restoreBackupFile = (filename: string) => {
    setState((prev) => {
      const b = prev.backups.find((item) => item.filename === filename);
      if (!b) return prev;
      return {
        ...prev,
        appConfigJson: b.configPayload,
        syslogLines: [
          ...prev.syslogLines,
          `Dec 14 14:38:00 srv-core root: Restored /etc/app/config.json from /backups/${b.filename}.`,
        ],
      };
    });
  };

  // ==================== v3.0 ACTIONS ====================
  const updateNginxProxyPass = (vhostId: string, proxyPass: string) => {
    setState((prev) => ({
      ...prev,
      nginxVhosts: prev.nginxVhosts.map((v) =>
        v.id === vhostId ? { ...v, proxyPass } : v
      ),
    }));
  };

  const renewSslCerts = () => {
    setState((prev) => ({
      ...prev,
      nginxVhosts: prev.nginxVhosts.map((v) => ({
        ...v,
        sslValid: true,
        sslIssuedAt: '2026-12-14',
        sslExpiresAt: '2027-06-15',
        needsReload: true,
      })),
    }));
  };

  const reloadNginx = () => {
    setState((prev) => ({
      ...prev,
      services: {
        ...prev.services,
        nginx: { ...prev.services.nginx, status: 'running' },
      },
      nginxVhosts: prev.nginxVhosts.map((v) => ({ ...v, needsReload: false })),
    }));
  };

  const updateContainerEnv = (containerId: string, key: string, value: string) => {
    setState((prev) => ({
      ...prev,
      containers: prev.containers.map((c) =>
        c.id === containerId ? { ...c, env: { ...c.env, [key]: value } } : c
      ),
    }));
  };

  const controlContainer = (containerId: string, action: 'start' | 'restart' | 'stop'): string => {
    let feedback = '';
    setState((prev) => {
      const c = prev.containers.find((x) => x.id === containerId);
      if (!c) return prev;
      if (action === 'stop') {
        feedback = `${c.name} detenido.`;
        return {
          ...prev,
          containers: prev.containers.map((x) => (x.id === containerId ? { ...x, status: 'Exited' } : x)),
        };
      }
      if (c.name === 'worker-facturas' && c.env.DB_PORT !== '5432') {
        feedback = `CrashLoop: DB_PORT=${c.env.DB_PORT} (debe ser 5432).`;
        return {
          ...prev,
          containers: prev.containers.map((x) =>
            x.id === containerId
              ? {
                  ...x,
                  status: 'Restarting',
                  logs: [...x.logs, `[${nowTime()}] ERROR ECONNREFUSED 127.0.0.1:${c.env.DB_PORT}`],
                }
              : x
          ),
        };
      }
      if (c.name === 'api-inventario' && prev.services.postgres.status !== 'running') {
        feedback = 'Error: PostgreSQL Service está detenido.';
        return {
          ...prev,
          containers: prev.containers.map((x) =>
            x.id === containerId
              ? { ...x, status: 'Restarting', logs: [...x.logs, `[${nowTime()}] FATAL PostgreSQL unreachable`] }
              : x
          ),
        };
      }
      if (c.name === 'api-inventario') {
        const redis = prev.containers.find((x) => x.name === 'redis-cache');
        if (redis && redis.status !== 'Up') {
          feedback = 'Error: redis-cache está detenido. Inícialo primero.';
          return {
            ...prev,
            containers: prev.containers.map((x) =>
              x.id === containerId
                ? { ...x, status: 'Restarting', logs: [...x.logs, `[${nowTime()}] ERROR ECONNREFUSED 127.0.0.1:6379 (redis-cache)`] }
                : x
            ),
          };
        }
      }
      feedback = `${c.name} iniciado correctamente (Up).`;
      return {
        ...prev,
        containers: prev.containers.map((x) =>
          x.id === containerId
            ? { ...x, status: 'Up', logs: [...x.logs, `[${nowTime()}] INFO Container Up on :${x.port}`] }
            : x
        ),
      };
    });
    return feedback;
  };

  const toggleStaticRoute = (routeId: string) => {
    setState((prev) => ({
      ...prev,
      staticRoutes: prev.staticRoutes.map((r) =>
        r.id === routeId ? { ...r, enabled: !r.enabled } : r
      ),
    }));
  };

  const updateNatRuleIp = (natId: string, internalIp: string) => {
    setState((prev) => ({
      ...prev,
      natRules: prev.natRules.map((n) => (n.id === natId ? { ...n, internalIp } : n)),
    }));
  };

  const toggleVpnTunnel = () => {
    setState((prev) => {
      const nextUp = !prev.vpnTunnelUp;
      return {
        ...prev,
        vpnTunnelUp: nextUp,
        services: {
          ...prev.services,
          vpn: { ...prev.services.vpn, status: nextUp ? 'running' : 'stopped' },
        },
      };
    });
  };

  const fixCronScriptPermissions = (jobId: string) => {
    setState((prev) => ({
      ...prev,
      cronJobs: prev.cronJobs.map((j) =>
        j.id === jobId
          ? { ...j, permissions: '-rwxr-xr-x', lastExitCode: 0, lastOutput: `OK: ${j.scriptPath} ejecutado (exit 0).` }
          : j
      ),
    }));
  };

  const startChaosMode = (difficulty: ChaosDifficulty) => {
    const base = createBaselineState();
    const { state: nextState, scenario } = buildChaosScenario(base, difficulty);
    setState(nextState);
    setTerminalHistory((prev) => [
      ...prev,
      {
        id: `chaos-load-${Date.now()}`,
        hostId: 'srv-main',
        prompt: 'SYSFORGE-CHAOS>',
        command: `chaos-start --level=${difficulty}`,
        output: `${scenario.title}\nSíntomas reportados:\n${scenario.symptoms.map((s, i) => `  ${i + 1}. ${s}`).join('\n')}`,
        status: 'warn',
        timestamp: nowTime(),
      },
    ]);
  };

  const validateActiveChaos = () => {
    const res = validateChaosScenario(state);
    if (res.ok && state.activeChaos) {
      const elapsed = Math.max(1, Math.round((Date.now() - state.activeChaos.startedAt) / 1000));
      const withinSla = !state.activeChaos.slaSeconds || elapsed <= state.activeChaos.slaSeconds;
      setProgress((prev) => {
        const cur = prev.chaosStats || DEFAULT_CHAOS_STATS;
        const nextStreak = withinSla ? cur.currentStreak + 1 : 1;
        return {
          ...prev,
          chaosStats: {
            totalSolved: cur.totalSolved + 1,
            currentStreak: nextStreak,
            bestStreak: Math.max(cur.bestStreak, nextStreak),
            bestSlaSeconds:
              cur.bestSlaSeconds === null ? elapsed : Math.min(cur.bestSlaSeconds, elapsed),
          },
        };
      });
      setState((prev) => ({ ...prev, activeChaos: null }));
    }
    return res;
  };

  const abandonChaosMode = () => {
    setProgress((prev) => ({
      ...prev,
      chaosStats: {
        ...(prev.chaosStats || DEFAULT_CHAOS_STATS),
        currentStreak: 0,
      },
    }));
    setState(createBaselineState());
  };

  // ==================== v4.0 ENTERPRISE & SRE ACTIONS ====================
  const updateHaProxy = (fn: (prev: HaProxyState) => HaProxyState) =>
    setState((prev) => ({ ...prev, haProxy: fn(prev.haProxy) }));

  const updateRedis = (fn: (prev: RedisState) => RedisState) =>
    setState((prev) => ({ ...prev, redis: fn(prev.redis) }));

  const updateNginxAdvanced = (fn: (prev: NginxAdvancedState) => NginxAdvancedState) =>
    setState((prev) => ({ ...prev, nginxAdvanced: fn(prev.nginxAdvanced) }));

  const updateSecurity = (fn: (prev: SecurityState) => SecurityState) =>
    setState((prev) => ({ ...prev, security: fn(prev.security) }));

  const updatePostgresAdmin = (fn: (prev: PostgresAdminState) => PostgresAdminState) =>
    setState((prev) => ({ ...prev, postgresAdmin: fn(prev.postgresAdmin) }));

  const updateK8s = (fn: (prev: K8sState) => K8sState) =>
    setState((prev) => ({ ...prev, k8s: fn(prev.k8s) }));

  const updateEnterpriseNetStorage = (fn: (prev: EnterpriseNetStorageState) => EnterpriseNetStorageState) =>
    setState((prev) => ({ ...prev, enterpriseNetStorage: fn(prev.enterpriseNetStorage) }));

  const deleteCronJob = (jobId: string) =>
    setState((prev) => ({ ...prev, cronJobs: prev.cronJobs.filter((j) => j.id !== jobId) }));

  const updateCronScriptPath = (jobId: string, scriptPath: string) =>
    setState((prev) => ({
      ...prev,
      cronJobs: prev.cronJobs.map((j) =>
        j.id === jobId ? { ...j, scriptPath, lastExitCode: 0, lastOutput: `OK: ${scriptPath} ejecutado.` } : j
      ),
    }));

  // ==================== TICKETS & TERMINAL ====================
  const loadTicket = (ticketId: string) => {
    const ticket = TICKETS.find((t) => t.id === ticketId);
    if (!ticket) return;
    const base = createBaselineState();
    const configured = ticket.setup(base);
    configured.activeTicketId = ticket.id;
    configured.ticketStartedAt = Date.now();
    setState(configured);
    updateTicketsView({ selectedId: ticket.id });
    setTerminalHistory((prev) => [
      ...prev,
      {
        id: `tk-load-${Date.now()}`,
        hostId: configured.terminalHostId,
        prompt: 'SYSFORGE>',
        command: `load-ticket ${ticket.code}`,
        output: `Escenario cargado: [${ticket.code}] ${ticket.title}\nSíntoma: ${ticket.symptom}`,
        status: 'warn',
        timestamp: nowTime(),
      },
    ]);
  };

  const resetLab = () => {
    setState(createBaselineState());
  };

  const completeActiveTicket = (): { ok: boolean; details: string } => {
    const ticket = TICKETS.find((t) => t.id === state.activeTicketId);
    if (!ticket) return { ok: false, details: 'No hay ningún ticket activo.' };
    const result = ticket.validate(state);
    if (result.ok) {
      const durationSeconds = state.ticketStartedAt
        ? Math.max(1, Math.round((Date.now() - state.ticketStartedAt) / 1000))
        : 60;
      setProgress((prev) => ({
        ...prev,
        version: 1,
        completed: {
          ...prev.completed,
          [ticket.id]: {
            ticketId: ticket.id,
            completedAt: new Date().toISOString(),
            durationSeconds,
          },
        },
      }));
    }
    return result;
  };

  const runTerminalCommand = (command: string) => {
    const hostId = state.terminalHostId;
    const node = state.nodes[hostId];
    const prompt =
      hostId === 'srv-main'
        ? `root@srv-core:~#`
        : `PS C:\\Users\\${node.assignedUser || 'admin'}>`;

    const res = executeCommand(state, hostId, command);
    if (res.clear) {
      setTerminalHistory([]);
      return;
    }
    if (res.nextState) {
      setState(res.nextState);
    }
    setTerminalHistory((prev) => [
      ...prev,
      {
        id: `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        hostId,
        prompt,
        command,
        output: res.output,
        status: res.status,
        timestamp: nowTime(),
      },
    ]);
  };

  const clearTerminal = () => setTerminalHistory([]);

  const exportProgressJson = () => JSON.stringify(progress, null, 2);

  const importProgressJson = (raw: string): { ok: boolean; message: string } => {
    try {
      const parsed = JSON.parse(raw) as ProgressData;
      if (!parsed || typeof parsed !== 'object' || !parsed.completed) {
        return { ok: false, message: 'Formato JSON inválido: falta la propiedad "completed".' };
      }
      setProgress((prev) => ({
        ...prev,
        version: 1,
        completed: parsed.completed,
        chaosStats: parsed.chaosStats || prev.chaosStats || DEFAULT_CHAOS_STATS,
      }));
      return {
        ok: true,
        message: `Progreso importado (${Object.keys(parsed.completed).length} tickets completados).`,
      };
    } catch {
      return { ok: false, message: 'No se pudo parsear el archivo JSON.' };
    }
  };

  const value = useMemo<LabContextValue>(
    () => ({
      state,
      progress,
      terminalHistory,
      nav,
      navigateTab,
      navigateAdminSub,
      navigateWorkshopSub,
      navigateManualSub,
      updateTicketsView,
      setSelectedNodeId,
      setTerminalHostId,
      updateNic,
      toggleNodeRdp,
      renewNodeDhcp,
      toggleService,
      restartService,
      toggleUserLock,
      resetUserPassword,
      toggleUserGroup,
      killProcess,
      updateRj45,
      updateBios,
      toggleFirewallRule,
      addFirewallRule,
      deleteFirewallRule,
      setSwitchPortVlan,
      toggleInterVlanRouting,
      upsertDnsRecord,
      deleteDnsRecord,
      markRaidDiskFailed,
      replaceRaidDisk,
      completeRaidResync,
      restoreBackupFile,
      updateNginxProxyPass,
      renewSslCerts,
      reloadNginx,
      updateContainerEnv,
      controlContainer,
      toggleStaticRoute,
      updateNatRuleIp,
      toggleVpnTunnel,
      fixCronScriptPermissions,
      startChaosMode,
      validateActiveChaos,
      abandonChaosMode,
      updateHaProxy,
      updateRedis,
      updateNginxAdvanced,
      updateSecurity,
      updatePostgresAdmin,
      updateK8s,
      updateEnterpriseNetStorage,
      deleteCronJob,
      updateCronScriptPath,
      loadTicket,
      resetLab,
      completeActiveTicket,
      runTerminalCommand,
      clearTerminal,
      exportProgressJson,
      importProgressJson,
    }),
    [state, progress, terminalHistory, nav]
  );

  return <LabContext.Provider value={value}>{children}</LabContext.Provider>;
};

export function useLab(): LabContextValue {
  const ctx = useContext(LabContext);
  if (!ctx) throw new Error('useLab debe usarse dentro de LabProvider');
  return ctx;
}
