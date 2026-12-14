import React, { useState } from 'react';
import {
  Activity,
  AlertCircle,
  Archive,
  Box,
  CheckCircle2,
  Clock,
  Database,
  Flame,
  Globe,
  HardDrive,
  KeyRound,
  Lock,
  Play,
  Plus,
  RefreshCw,
  RotateCw,
  ScrollText,
  ServerCog,
  Square,
  Trash2,
  Unlock,
  Users,
  XOctagon,
} from 'lucide-react';
import { useLab } from '../context/LabContext';
import type { AdGroup, DnsRecordType, NodeId } from '../types/lab';
import { CronConsole, DockerConsole, NginxSslConsole } from './DevOpsConsoles';
import { HaRedisNginxConsole, PostgresAdminConsole, SecurityNtpConsole } from './EnterpriseConsoles';
import { K8sCiCdConsole, StorageNetEnterpriseConsole } from './K8sStorageConsoles';

const ALL_GROUPS: AdGroup[] = ['Contabilidad', 'Ventas', 'TI_Admins', 'Impresion_Red'];

export const AdminConsoleModule: React.FC = () => {
  const {
    state,
    toggleService,
    restartService,
    toggleUserLock,
    resetUserPassword,
    toggleUserGroup,
    killProcess,
    toggleFirewallRule,
    addFirewallRule,
    deleteFirewallRule,
    upsertDnsRecord,
    deleteDnsRecord,
    markRaidDiskFailed,
    replaceRaidDisk,
    completeRaidResync,
    restoreBackupFile,
  } = useLab();

  const [tab, setTab] = useState<'ad' | 'services' | 'firewall' | 'dns' | 'raid' | 'nginx' | 'docker' | 'cron' | 'ha' | 'security' | 'postgres' | 'k8s' | 'storage' | 'events' | 'tasks'>('ad');
  const [taskHost, setTaskHost] = useState<NodeId>('pc-02');
  const [eventFilter, setEventFilter] = useState<string>('ALL');

  // Form states for Firewall & DNS
  const [fwHost, setFwHost] = useState<NodeId>('srv-main');
  const [fwPort, setFwPort] = useState('443');
  const [fwProto, setFwProto] = useState<'TCP' | 'UDP'>('TCP');
  const [fwAction, setFwAction] = useState<'ALLOW' | 'DENY'>('ALLOW');
  const [fwComment, setFwComment] = useState('');

  const [dnsHost, setDnsHost] = useState('@');
  const [dnsType, setDnsType] = useState<DnsRecordType>('MX');
  const [dnsValue, setDnsValue] = useState('mail.sysforge.local');
  const [dnsPriority, setDnsPriority] = useState('10');

  let appConfigValid = true;
  try {
    JSON.parse(state.appConfigJson);
  } catch {
    appConfigValid = false;
  }

  const filteredEvents = state.eventLogs.filter(
    (e) => eventFilter === 'ALL' || e.level === eventFilter
  );

  const hostProcesses = state.processes.filter((p) => p.hostId === taskHost);
  const totalCpu = Math.min(
    100,
    hostProcesses.reduce((sum, p) => sum + p.cpuPercent, 0)
  );
  const totalRam = hostProcesses.reduce((sum, p) => sum + p.ramMb, 0);

  return (
    <div className="space-y-5">
      {/* Navegación interna de Consola Admin */}
      <div className="flex flex-wrap items-center gap-2 bg-[#12101c] border border-[#272238] rounded-xl p-3">
        {[
          { id: 'ad', label: 'Active Directory', icon: Users },
          { id: 'services', label: 'Servicios', icon: ServerCog },
          { id: 'firewall', label: 'Firewall', icon: Flame },
          { id: 'dns', label: 'Zona DNS', icon: Globe },
          { id: 'nginx', label: 'Nginx & SSL', icon: Lock },
          { id: 'docker', label: 'Docker', icon: Box },
          { id: 'cron', label: 'Cron', icon: Clock },
          { id: 'raid', label: 'RAID/Backups', icon: Database },
          { id: 'ha', label: 'HA, Redis & Nginx+', icon: ServerCog },
          { id: 'security', label: 'Seguridad & NTP', icon: Lock },
          { id: 'postgres', label: 'PostgreSQL Admin', icon: Database },
          { id: 'k8s', label: 'Mini-K8s & CI/CD', icon: Box },
          { id: 'storage', label: 'Storage & Red Ent.', icon: HardDrive },
          { id: 'events', label: 'Eventos', icon: ScrollText },
          { id: 'tasks', label: 'Tareas', icon: Activity },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                active
                  ? 'bg-purple-600 text-white glow-purple'
                  : 'bg-[#09090b] text-zinc-400 hover:text-zinc-100 border border-[#272238]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* ==================== 1. ACTIVE DIRECTORY ==================== */}
      {tab === 'ad' && (
        <div className="bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#272238]">
            <div>
              <h2 className="text-base font-bold text-zinc-100">
                Usuarios y Equipos de Active Directory — SYSFORGE.LOCAL
              </h2>
              <p className="text-xs text-zinc-400">
                Desbloquea cuentas, restablece contraseñas y administra la pertenencia a grupos de seguridad.
              </p>
            </div>
            <span className="text-xs font-mono text-cyan-400 bg-cyan-500/10 border border-cyan-500/30 px-2.5 py-1 rounded-lg">
              DC: SRV-CORE (192.168.10.10)
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {state.adUsers.map((user) => {
              const locked = user.status === 'locked';
              return (
                <div
                  key={user.username}
                  className={`p-4 rounded-xl border transition ${
                    locked
                      ? 'bg-rose-500/5 border-rose-500/50'
                      : 'bg-[#09090b] border-[#272238]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-zinc-100">{user.fullName}</span>
                        <span className="font-mono text-xs text-purple-400">@{user.username}</span>
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        Depto: {user.department} • Último reset: {user.lastPasswordReset}
                      </div>
                    </div>

                    <span
                      className={`text-[11px] font-mono px-2.5 py-0.5 rounded-full font-semibold ${
                        locked
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                          : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      }`}
                    >
                      {locked ? `BLOQUEADA (${user.failedAttempts} fallos)` : 'ACTIVA'}
                    </span>
                  </div>

                  {/* Grupos de seguridad */}
                  <div className="mb-3">
                    <div className="text-[10px] font-mono uppercase text-zinc-500 mb-1.5">
                      Grupos de Seguridad (clic para añadir/quitar)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_GROUPS.map((grp) => {
                        const member = user.groups.includes(grp);
                        return (
                          <button
                            key={grp}
                            onClick={() => toggleUserGroup(user.username, grp)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-mono border transition cursor-pointer ${
                              member
                                ? 'bg-purple-600/25 border-purple-500 text-purple-200'
                                : 'bg-[#12101c] border-[#272238] text-zinc-500 hover:text-zinc-300'
                            }`}
                          >
                            {member ? '✓ ' : '+ '}
                            {grp}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Acciones de cuenta */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1e1a2d]">
                    <button
                      onClick={() => toggleUserLock(user.username)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                        locked
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : 'bg-[#12101c] hover:bg-rose-600/20 border border-[#272238] text-zinc-300 hover:text-rose-300'
                      }`}
                    >
                      {locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      {locked ? 'Desbloquear Cuenta' : 'Bloquear'}
                    </button>
                    <button
                      onClick={() => resetUserPassword(user.username)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#12101c] hover:bg-cyan-600/20 border border-[#272238] hover:border-cyan-500/40 text-zinc-300 hover:text-cyan-200 text-xs font-semibold cursor-pointer transition"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Restablecer Contraseña
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== 2. GESTOR DE SERVICIOS ==================== */}
      {tab === 'services' && (
        <div className="bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-4">
          <div className="pb-3 border-b border-[#272238]">
            <h2 className="text-base font-bold text-zinc-100">
              Gestor de Servicios de Infraestructura — SRV-CORE
            </h2>
            <p className="text-xs text-zinc-400">
              Controla los demonios críticos en tiempo real. Detener o iniciar un servicio impacta inmediatamente la red y la terminal.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Object.values(state.services).map((svc) => {
              const running = svc.status === 'running';
              return (
                <div
                  key={svc.key}
                  className={`p-4 rounded-xl border flex flex-col justify-between gap-4 ${
                    running
                      ? 'bg-[#09090b] border-[#272238]'
                      : 'bg-rose-500/5 border-rose-500/50'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-sm text-zinc-100">{svc.name}</span>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold ${
                          running
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        }`}
                      >
                        {running ? 'RUNNING' : 'STOPPED'}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-cyan-400 mb-2">
                      {svc.linuxUnit} • {svc.protocol}/{svc.port}
                    </div>
                    <p className="text-xs text-zinc-400 leading-relaxed">{svc.description}</p>
                    {svc.key === 'spooler' && (svc.stuckJobs ?? 0) > 0 && (
                      <div className="mt-2 text-[11px] font-mono text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded px-2 py-1">
                        ⚠ {svc.stuckJobs} trabajos atascados en cola
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-[#1e1a2d]">
                    <button
                      onClick={() => toggleService(svc.key)}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition ${
                        running
                          ? 'bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-300'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      }`}
                    >
                      {running ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {running ? 'Detener' : 'Iniciar'}
                    </button>
                    <button
                      onClick={() => restartService(svc.key)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#12101c] hover:bg-purple-600/25 border border-[#272238] hover:border-purple-500/50 text-zinc-200 text-xs font-semibold cursor-pointer transition"
                      title="Reiniciar servicio"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      Reiniciar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== 3. FIREWALL (UFW / PUERTOS) ==================== */}
      {tab === 'firewall' && (
        <div className="bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-5">
          <div className="pb-3 border-b border-[#272238] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-400" />
                Consola de Firewall (UFW en SRV-CORE & Windows Firewall en Clientes)
              </h2>
              <p className="text-xs text-zinc-400">
                El motor evalúa estas reglas antes de entregar tráfico a los puertos 22, 80, 443, 445, 3389, 5432 y 8080.
              </p>
            </div>
            <span className="text-[11px] font-mono px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300">
              Default Ingress Policy: DENY
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="text-zinc-400 border-b border-[#272238]">
                <tr>
                  <th className="py-2 pr-3">Host</th>
                  <th className="py-2 px-3">Puerto / Proto</th>
                  <th className="py-2 px-3">Acción</th>
                  <th className="py-2 px-3">Descripción</th>
                  <th className="py-2 pl-3 text-right">Controles</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e1a2d]">
                {state.firewallRules.map((rule) => (
                  <tr key={rule.id} className={rule.action === 'DENY' ? 'bg-rose-500/5' : ''}>
                    <td className="py-2.5 pr-3 text-cyan-300 font-semibold">
                      {state.nodes[rule.hostId]?.name}
                    </td>
                    <td className="py-2.5 px-3 text-zinc-100">
                      {rule.port}/{rule.protocol.toLowerCase()}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          rule.action === 'ALLOW'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                            : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                        }`}
                      >
                        {rule.action}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-zinc-400">{rule.comment}</td>
                    <td className="py-2.5 pl-3 text-right space-x-2">
                      <button
                        onClick={() => toggleFirewallRule(rule.id)}
                        className="px-2.5 py-1 rounded bg-[#09090b] hover:bg-purple-600/25 border border-[#272238] hover:border-purple-500/50 text-zinc-200 cursor-pointer transition"
                      >
                        Cambiar a {rule.action === 'ALLOW' ? 'DENY' : 'ALLOW'}
                      </button>
                      <button
                        onClick={() => deleteFirewallRule(rule.id)}
                        className="p-1.5 rounded bg-[#09090b] hover:bg-rose-600/20 border border-[#272238] text-zinc-400 hover:text-rose-300 cursor-pointer transition align-middle"
                        title="Eliminar regla"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Agregar nueva regla */}
          <div className="bg-[#09090b] border border-[#272238] rounded-xl p-4 flex flex-wrap items-end gap-3 text-xs font-mono">
            <div>
              <label className="block text-[10px] text-zinc-500 mb-1">Host</label>
              <select
                value={fwHost}
                onChange={(e) => setFwHost(e.target.value as NodeId)}
                className="bg-[#12101c] border border-[#272238] rounded px-2.5 py-1.5 text-zinc-200"
              >
                <option value="srv-main">SRV-CORE</option>
                <option value="pc-01">PC-01</option>
                <option value="pc-02">PC-02</option>
                <option value="pc-03">PC-03</option>
                <option value="pc-04">PC-04</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 mb-1">Puerto</label>
              <input
                type="number"
                value={fwPort}
                onChange={(e) => setFwPort(e.target.value)}
                className="w-24 bg-[#12101c] border border-[#272238] rounded px-2.5 py-1.5 text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 mb-1">Protocolo</label>
              <select
                value={fwProto}
                onChange={(e) => setFwProto(e.target.value as 'TCP' | 'UDP')}
                className="bg-[#12101c] border border-[#272238] rounded px-2.5 py-1.5 text-zinc-200"
              >
                <option value="TCP">TCP</option>
                <option value="UDP">UDP</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 mb-1">Acción</label>
              <select
                value={fwAction}
                onChange={(e) => setFwAction(e.target.value as 'ALLOW' | 'DENY')}
                className="bg-[#12101c] border border-[#272238] rounded px-2.5 py-1.5 text-zinc-200"
              >
                <option value="ALLOW">ALLOW</option>
                <option value="DENY">DENY</option>
              </select>
            </div>
            <div className="flex-1 min-w-[160px]">
              <label className="block text-[10px] text-zinc-500 mb-1">Comentario</label>
              <input
                type="text"
                value={fwComment}
                onChange={(e) => setFwComment(e.target.value)}
                placeholder="Ej. Permitir HTTPS"
                className="w-full bg-[#12101c] border border-[#272238] rounded px-2.5 py-1.5 text-zinc-100"
              />
            </div>
            <button
              onClick={() => {
                const portNum = Number(fwPort);
                if (!portNum) return;
                addFirewallRule({
                  hostId: fwHost,
                  port: portNum,
                  protocol: fwProto,
                  action: fwAction,
                  comment: fwComment || `Regla ${fwAction} ${portNum}/${fwProto}`,
                });
                setFwComment('');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold cursor-pointer transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Añadir Regla
            </button>
          </div>
        </div>
      )}

      {/* ==================== 4. EDITOR DE ZONA DNS ==================== */}
      {tab === 'dns' && (
        <div className="bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-5">
          <div className="pb-3 border-b border-[#272238] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                <Globe className="w-4 h-4 text-cyan-400" />
                Editor de Zona DNS Autoritativa — sysforge.local
              </h2>
              <p className="text-xs text-zinc-400">
                Los comandos <code className="text-cyan-300">nslookup</code> y <code className="text-cyan-300">dig</code> consultan esta tabla en tiempo real.
              </p>
            </div>
            <span className="text-[11px] font-mono px-2.5 py-1 rounded bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
              NS: srv-core.sysforge.local (192.168.10.10)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="text-zinc-400 border-b border-[#272238]">
                <tr>
                  <th className="py-2 pr-3">Host / Subdominio</th>
                  <th className="py-2 px-3">Tipo</th>
                  <th className="py-2 px-3">Valor / Destino (editable)</th>
                  <th className="py-2 px-3">Prioridad</th>
                  <th className="py-2 pl-3 text-right">Eliminar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e1a2d]">
                {state.dnsZone.map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-2 pr-3 text-purple-300 font-semibold">
                      {rec.host === '@' ? 'sysforge.local (@)' : `${rec.host}.sysforge.local`}
                    </td>
                    <td className="py-2 px-3">
                      <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[10px] font-bold">
                        {rec.type}
                      </span>
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={rec.value}
                        onChange={(e) => upsertDnsRecord({ ...rec, value: e.target.value })}
                        className="w-full min-w-[200px] bg-[#09090b] border border-[#272238] focus:border-purple-500 rounded px-2.5 py-1 text-zinc-100 outline-none"
                      />
                    </td>
                    <td className="py-2 px-3 text-zinc-400">
                      {rec.type === 'MX' ? rec.priority ?? 10 : '—'}
                    </td>
                    <td className="py-2 pl-3 text-right">
                      <button
                        onClick={() => deleteDnsRecord(rec.id)}
                        className="p-1.5 rounded bg-[#09090b] hover:bg-rose-600/20 border border-[#272238] text-zinc-400 hover:text-rose-300 cursor-pointer transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Agregar nuevo registro DNS */}
          <div className="bg-[#09090b] border border-[#272238] rounded-xl p-4 flex flex-wrap items-end gap-3 text-xs font-mono">
            <div>
              <label className="block text-[10px] text-zinc-500 mb-1">Host (@ para raíz)</label>
              <input
                type="text"
                value={dnsHost}
                onChange={(e) => setDnsHost(e.target.value)}
                placeholder="@ o intranet"
                className="w-36 bg-[#12101c] border border-[#272238] rounded px-2.5 py-1.5 text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 mb-1">Tipo</label>
              <select
                value={dnsType}
                onChange={(e) => setDnsType(e.target.value as DnsRecordType)}
                className="bg-[#12101c] border border-[#272238] rounded px-2.5 py-1.5 text-zinc-200"
              >
                <option value="A">A</option>
                <option value="CNAME">CNAME</option>
                <option value="MX">MX</option>
                <option value="TXT">TXT</option>
              </select>
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[10px] text-zinc-500 mb-1">Valor / IP / Host Destino</label>
              <input
                type="text"
                value={dnsValue}
                onChange={(e) => setDnsValue(e.target.value)}
                placeholder="mail.sysforge.local o 192.168.10.10"
                className="w-full bg-[#12101c] border border-[#272238] rounded px-2.5 py-1.5 text-zinc-100"
              />
            </div>
            {dnsType === 'MX' && (
              <div>
                <label className="block text-[10px] text-zinc-500 mb-1">Prioridad</label>
                <input
                  type="number"
                  value={dnsPriority}
                  onChange={(e) => setDnsPriority(e.target.value)}
                  className="w-20 bg-[#12101c] border border-[#272238] rounded px-2.5 py-1.5 text-zinc-100"
                />
              </div>
            )}
            <button
              onClick={() => {
                if (!dnsHost.trim() || !dnsValue.trim()) return;
                upsertDnsRecord({
                  id: `dns-${Date.now()}`,
                  host: dnsHost.trim(),
                  type: dnsType,
                  value: dnsValue.trim(),
                  priority: dnsType === 'MX' ? Number(dnsPriority) || 10 : undefined,
                  ttl: 3600,
                });
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold cursor-pointer transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Añadir Registro
            </button>
          </div>
        </div>
      )}

      {/* ==================== 5. GESTOR DE RAID & BACKUPS ==================== */}
      {tab === 'raid' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Arreglo RAID-1 /dev/md0 */}
          <div className="xl:col-span-7 bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#272238]">
              <div>
                <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                  <Database className="w-4 h-4 text-purple-400" />
                  Arreglo de Discos {state.raid.device} ({state.raid.level})
                </h2>
                <p className="text-xs text-zinc-400">
                  Espejo de redundancia en SRV-CORE. Diagnóstica con <code className="text-cyan-300">mdadm --detail /dev/md0</code>.
                </p>
              </div>
              <span
                className={`text-xs font-mono px-2.5 py-1 rounded-full font-bold border ${
                  state.raid.state === 'clean'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    : state.raid.state === 'resyncing'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-rose-500/20 text-rose-300 border-rose-500/50'
                }`}
              >
                STATE: {state.raid.state.toUpperCase()}
              </span>
            </div>

            <div className="space-y-3">
              {state.raid.disks.map((disk) => (
                <div
                  key={disk.device}
                  className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                    disk.status === 'faulty'
                      ? 'bg-rose-500/10 border-rose-500/50'
                      : disk.status === 'rebuilding'
                      ? 'bg-amber-500/10 border-amber-500/40'
                      : 'bg-[#09090b] border-[#272238]'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 font-mono text-xs">
                      <HardDrive
                        className={`w-4 h-4 ${
                          disk.status === 'faulty'
                            ? 'text-rose-400'
                            : disk.status === 'rebuilding'
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                        }`}
                      />
                      <span className="font-bold text-zinc-100">{disk.device}</span>
                      <span className="text-zinc-400">• {disk.sizeGb} GB</span>
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">{disk.model}</div>
                  </div>

                  <div className="flex items-center gap-2">
                    {disk.status === 'active' && (
                      <button
                        onClick={() => markRaidDiskFailed(disk.device)}
                        className="px-3 py-1.5 rounded-lg bg-[#12101c] hover:bg-rose-600/20 border border-[#272238] text-zinc-300 hover:text-rose-300 text-xs font-mono cursor-pointer transition"
                      >
                        Simular Fallo
                      </button>
                    )}
                    {disk.status === 'faulty' && (
                      <button
                        onClick={() => replaceRaidDisk(disk.device)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold cursor-pointer transition"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Reemplazar Unidad
                      </button>
                    )}
                    {disk.status === 'rebuilding' && (
                      <button
                        onClick={completeRaidResync}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer transition"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Completar Resync (100%)
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Backups (/backups) y /etc/app/config.json */}
          <div className="xl:col-span-5 bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-4">
            <div className="pb-3 border-b border-[#272238]">
              <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                <Archive className="w-4 h-4 text-cyan-400" />
                Respaldos (/backups) & Configuración
              </h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Restaura vía consola (<code className="text-cyan-300">tar -xzf /backups/... -C /</code>) o desde este panel.
              </p>
            </div>

            <div
              className={`p-3 rounded-lg border text-xs font-mono ${
                appConfigValid
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/50 text-rose-300'
              }`}
            >
              /etc/app/config.json: {appConfigValid ? 'JSON VÁLIDO (OK)' : 'ERROR DE SINTAXIS (CORRUPTO)'}
            </div>

            <div className="space-y-2.5">
              {state.backups.map((b) => (
                <div
                  key={b.filename}
                  className="p-3 rounded-lg bg-[#09090b] border border-[#272238] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="font-mono min-w-0">
                    <div className="text-cyan-300 font-semibold truncate">{b.filename}</div>
                    <div className="text-[10px] text-zinc-500">
                      {b.date} • {b.sizeKb} KB
                    </div>
                  </div>
                  <button
                    onClick={() => restoreBackupFile(b.filename)}
                    className="px-2.5 py-1.5 rounded-lg bg-purple-600/20 hover:bg-purple-600/35 border border-purple-500/40 text-purple-200 text-[11px] font-semibold shrink-0 cursor-pointer transition"
                  >
                    Restaurar
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== NGINX/SSL, DOCKER, CRON (v3.0) & ENTERPRISE SRE (v4.0) ==================== */}
      {tab === 'nginx' && <NginxSslConsole />}
      {tab === 'docker' && <DockerConsole />}
      {tab === 'cron' && <CronConsole />}
      {tab === 'ha' && <HaRedisNginxConsole />}
      {tab === 'security' && <SecurityNtpConsole />}
      {tab === 'postgres' && <PostgresAdminConsole />}
      {tab === 'k8s' && <K8sCiCdConsole />}
      {tab === 'storage' && <StorageNetEnterpriseConsole />}

      {/* ==================== 6. VISOR DE EVENTOS ==================== */}
      {tab === 'events' && (
        <div className="bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#272238]">
            <div>
              <h2 className="text-base font-bold text-zinc-100">
                Visor de Eventos Corporativo (Seguridad, Sistema y Red)
              </h2>
              <p className="text-xs text-zinc-400">
                Analiza códigos reales de incidentes (4625, 4740, 4199, 5145, 7031, 2004, 2013).
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {['ALL', 'Critical', 'Error', 'Warning', 'Information'].map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setEventFilter(lvl)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono border cursor-pointer transition ${
                    eventFilter === lvl
                      ? 'bg-purple-600/25 border-purple-500 text-purple-200'
                      : 'bg-[#09090b] border-[#272238] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
            {filteredEvents.map((ev) => {
              const badge =
                ev.level === 'Critical' || ev.level === 'Error'
                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                  : ev.level === 'Warning'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30';

              return (
                <div
                  key={ev.id}
                  className="p-3 rounded-lg bg-[#09090b] border border-[#241f35] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                      <span className={`px-2 py-0.5 rounded border font-semibold ${badge}`}>
                        {ev.level.toUpperCase()}
                      </span>
                      <span className="text-purple-400 font-bold">Event ID {ev.eventId}</span>
                      <span className="text-zinc-400">[{ev.host}]</span>
                      <span className="text-zinc-500">{ev.source}</span>
                    </div>
                    <div className="text-zinc-200">{ev.message}</div>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-500 shrink-0">
                    {ev.timestamp}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== 4. ADMINISTRADOR DE TAREAS & DISCOS ==================== */}
      {tab === 'tasks' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-8 bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#272238]">
              <div>
                <h2 className="text-base font-bold text-zinc-100">
                  Administrador de Tareas y Procesos
                </h2>
                <p className="text-xs text-zinc-400">
                  Detecta procesos con fuga de CPU/RAM y finalízalos de forma segura.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['pc-01', 'pc-02', 'pc-03', 'pc-04', 'srv-main'] as NodeId[]).map((id) => (
                  <button
                    key={id}
                    onClick={() => setTaskHost(id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono border cursor-pointer transition ${
                      taskHost === id
                        ? 'bg-purple-600/25 border-purple-500 text-purple-200'
                        : 'bg-[#09090b] border-[#272238] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {state.nodes[id].name}
                  </button>
                ))}
              </div>
            </div>

            {/* Medidores globales */}
            <div className="grid grid-cols-2 gap-4">
              <div className="p-3 rounded-lg bg-[#09090b] border border-[#272238]">
                <div className="flex justify-between text-xs font-mono mb-1.5">
                  <span className="text-zinc-400">Uso Total CPU ({state.nodes[taskHost].name})</span>
                  <span className={totalCpu >= 80 ? 'text-rose-400 font-bold' : 'text-emerald-400'}>
                    {totalCpu}%
                  </span>
                </div>
                <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all ${totalCpu >= 80 ? 'bg-rose-500' : 'bg-emerald-500'}`}
                    style={{ width: `${totalCpu}%` }}
                  />
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#09090b] border border-[#272238]">
                <div className="flex justify-between text-xs font-mono mb-1.5">
                  <span className="text-zinc-400">Memoria RAM Asignada</span>
                  <span className="text-cyan-400">{(totalRam / 1024).toFixed(2)} GB / 16 GB</span>
                </div>
                <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-cyan-500 transition-all"
                    style={{ width: `${Math.min(100, (totalRam / 16384) * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Tabla de procesos */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="text-zinc-400 border-b border-[#272238]">
                  <tr>
                    <th className="py-2 pr-3">Proceso</th>
                    <th className="py-2 px-3">PID</th>
                    <th className="py-2 px-3">Usuario</th>
                    <th className="py-2 px-3">CPU</th>
                    <th className="py-2 px-3">RAM</th>
                    <th className="py-2 pl-3 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1e1a2d]">
                  {hostProcesses.map((p) => (
                    <tr
                      key={`${p.hostId}-${p.pid}`}
                      className={p.cpuPercent >= 50 ? 'bg-rose-500/10' : ''}
                    >
                      <td className="py-2.5 pr-3 font-semibold text-zinc-100 flex items-center gap-1.5">
                        {p.cpuPercent >= 50 && <AlertCircle className="w-3.5 h-3.5 text-rose-400" />}
                        {p.name}
                      </td>
                      <td className="py-2.5 px-3 text-zinc-400">{p.pid}</td>
                      <td className="py-2.5 px-3 text-zinc-400">{p.user}</td>
                      <td
                        className={`py-2.5 px-3 font-bold ${
                          p.cpuPercent >= 50 ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {p.cpuPercent}%
                      </td>
                      <td className="py-2.5 px-3 text-cyan-300">{p.ramMb} MB</td>
                      <td className="py-2.5 pl-3 text-right">
                        <button
                          disabled={p.critical}
                          onClick={() => killProcess(p.hostId, p.pid)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600/20 hover:bg-rose-600/40 border border-rose-500/40 text-rose-300 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition"
                        >
                          <XOctagon className="w-3 h-3" />
                          Finalizar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Almacenamiento Linux SRV-CORE */}
          <div className="xl:col-span-4 bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-4">
            <div className="pb-3 border-b border-[#272238]">
              <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-purple-400" />
                Particiones Linux — SRV-CORE
              </h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Monitoreo de volumen en tiempo real (equivale a <code className="text-cyan-300">df -h</code>).
              </p>
            </div>
            <div className="space-y-3">
              {state.linuxPartitions.map((part) => {
                const pct = Math.round((part.usedGb / part.sizeGb) * 100);
                const full = pct >= 90;
                return (
                  <div
                    key={part.mount}
                    className={`p-3 rounded-lg border ${
                      full ? 'bg-rose-500/10 border-rose-500/50' : 'bg-[#09090b] border-[#272238]'
                    }`}
                  >
                    <div className="flex justify-between text-xs font-mono mb-1">
                      <span className="text-zinc-100 font-bold">{part.mount}</span>
                      <span className={full ? 'text-rose-400 font-bold' : 'text-cyan-300'}>
                        {part.usedGb.toFixed(1)}G / {part.sizeGb}G ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          full ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-400' : 'bg-purple-500'
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                    <div className="text-[10px] font-mono text-zinc-500 mt-1">{part.filesystem}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
