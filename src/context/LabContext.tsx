import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AdGroup,
  BiosState,
  DnsRecord,
  FirewallRule,
  LabState,
  NicConfig,
  NodeId,
  ProgressData,
  Rj45State,
  ServiceKey,
  TerminalEntry,
  VlanId,
} from '../types/lab';
import { createBaselineState } from '../data/initialState';
import { TICKETS } from '../data/tickets';
import { requestDhcpLease } from '../engine/networkEngine';
import { executeCommand } from '../engine/terminalEngine';

const STORAGE_KEY = 'sysforge_lab_progress_v1';

function loadProgress(): ProgressData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { version: 1, completed: {} };
    const parsed = JSON.parse(raw) as ProgressData;
    if (parsed && parsed.completed && typeof parsed.completed === 'object') {
      return { version: 1, completed: parsed.completed };
    }
  } catch {
    // ignore corrupted storage
  }
  return { version: 1, completed: {} };
}

export function getTechnicalRank(completedCount: number): {
  title: string;
  level: string;
  color: string;
} {
  if (completedCount >= 22) return { title: 'Arquitecto SysAdmin', level: 'L3 Master', color: 'text-purple-400' };
  if (completedCount >= 18) return { title: 'Ingeniero Infraestructura L3', level: 'L3 Senior', color: 'text-fuchsia-400' };
  if (completedCount >= 14) return { title: 'Especialista Nivel 2', level: 'L2 Senior', color: 'text-cyan-400' };
  if (completedCount >= 9) return { title: 'Especialista Redes & AD', level: 'L2 Junior', color: 'text-emerald-400' };
  if (completedCount >= 4) return { title: 'Técnico Mesa de Ayuda', level: 'L1', color: 'text-amber-400' };
  return { title: 'Aprendiz de Infraestructura', level: 'Trainee', color: 'text-zinc-400' };
}

interface LabContextValue {
  state: LabState;
  progress: ProgressData;
  terminalHistory: TerminalEntry[];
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

  // ==================== TICKETS & TERMINAL ====================
  const loadTicket = (ticketId: string) => {
    const ticket = TICKETS.find((t) => t.id === ticketId);
    if (!ticket) return;
    const base = createBaselineState();
    const configured = ticket.setup(base);
    configured.activeTicketId = ticket.id;
    configured.ticketStartedAt = Date.now();
    setState(configured);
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
      setProgress({ version: 1, completed: parsed.completed });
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
      loadTicket,
      resetLab,
      completeActiveTicket,
      runTerminalCommand,
      clearTerminal,
      exportProgressJson,
      importProgressJson,
    }),
    [state, progress, terminalHistory]
  );

  return <LabContext.Provider value={value}>{children}</LabContext.Provider>;
};

export function useLab(): LabContextValue {
  const ctx = useContext(LabContext);
  if (!ctx) throw new Error('useLab debe usarse dentro de LabProvider');
  return ctx;
}
