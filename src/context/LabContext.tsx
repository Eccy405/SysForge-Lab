import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AdGroup,
  BiosState,
  LabState,
  NicConfig,
  NodeId,
  ProgressData,
  Rj45State,
  ServiceKey,
  TerminalEntry,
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
  if (completedCount >= 14) return { title: 'Arquitecto SysForge', level: 'N3 Master', color: 'text-purple-400' };
  if (completedCount >= 10) return { title: 'Ingeniero Soporte Nivel 2', level: 'L2 Senior', color: 'text-cyan-400' };
  if (completedCount >= 6) return { title: 'Especialista Redes & AD', level: 'L2 Junior', color: 'text-emerald-400' };
  if (completedCount >= 3) return { title: 'Técnico Mesa de Ayuda', level: 'L1', color: 'text-amber-400' };
  return { title: 'Aprendiz de Infraestructura', level: 'Trainee', color: 'text-zinc-400' };
}

interface LabContextValue {
  state: LabState;
  progress: ProgressData;
  terminalHistory: TerminalEntry[];
  setSelectedNodeId: (id: NodeId) => void;
  setTerminalHostId: (id: NodeId) => void;
  updateNic: (nodeId: NodeId, patch: Partial<NicConfig>) => void;
  renewNodeDhcp: (nodeId: NodeId) => string;
  toggleService: (key: ServiceKey) => void;
  restartService: (key: ServiceKey) => void;
  toggleUserLock: (username: string) => void;
  resetUserPassword: (username: string) => void;
  toggleUserGroup: (username: string, group: AdGroup) => void;
  killProcess: (hostId: NodeId, pid: number) => void;
  updateRj45: (patch: Partial<Rj45State>) => void;
  updateBios: (patch: Partial<BiosState>) => void;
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
        'SysForge Lab Terminal v1.0 conectada al motor de simulación en vivo.\nEscribe "help" para consultar los comandos Windows y Linux disponibles.',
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
      renewNodeDhcp,
      toggleService,
      restartService,
      toggleUserLock,
      resetUserPassword,
      toggleUserGroup,
      killProcess,
      updateRj45,
      updateBios,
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
