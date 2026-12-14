import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Globe,
  Monitor,
  Network,
  RefreshCw,
  Router,
  Server,
  ShieldAlert,
  Terminal as TerminalIcon,
  Unplug,
  Wifi,
  XCircle,
} from 'lucide-react';
import { useLab } from '../context/LabContext';
import {
  canBrowseWeb,
  canReachInternet,
  canReachLanNode,
  detectIpConflicts,
  getNodeHealth,
  isApipa,
  isValidIpv4,
  isValidSubnetMask,
  maskToCidr,
  resolveDns,
} from '../engine/networkEngine';
import type { ModuleId, NodeId } from '../types/lab';

interface TopologyModuleProps {
  onNavigate?: (mod: ModuleId) => void;
}

export const TopologyModule: React.FC<TopologyModuleProps> = ({ onNavigate }) => {
  const { state, setSelectedNodeId, setTerminalHostId, updateNic, renewNodeDhcp } = useLab();
  const [dhcpMsg, setDhcpMsg] = useState<string | null>(null);

  const conflicts = detectIpConflicts(state.nodes);
  const conflictIps = Object.keys(conflicts);
  const selectedNode = state.nodes[state.selectedNodeId];
  const nic = selectedNode.nic;

  const lanCheck =
    selectedNode.role === 'workstation'
      ? canReachLanNode(state, selectedNode.id, 'srv-main')
      : { reachable: selectedNode.nic.cableConnected, reason: 'Infraestructura Core' };
  const wanCheck =
    selectedNode.role !== 'switch'
      ? canReachInternet(state, selectedNode.id)
      : { reachable: true, reason: 'Switch L2' };
  const dnsCheck =
    selectedNode.role === 'workstation'
      ? resolveDns(state, selectedNode.id, 'google.com')
      : { resolved: state.services.dns.status === 'running', serverUsed: '192.168.10.10' };
  const webCheck =
    selectedNode.role === 'workstation'
      ? canBrowseWeb(state, selectedNode.id, 'google.com')
      : { ok: true, reason: 'N/A' };

  const renderNodeCard = (id: NodeId) => {
    const node = state.nodes[id];
    const health = getNodeHealth(state, id);
    const isSelected = state.selectedNodeId === id;
    const hasConflict = Boolean(conflicts[node.nic.ip.trim()]);

    const Icon =
      node.role === 'router'
        ? Router
        : node.role === 'server'
        ? Server
        : node.role === 'switch'
        ? Network
        : Monitor;

    const statusDot =
      health === 'ok'
        ? 'bg-emerald-400 glow-emerald'
        : health === 'warn'
        ? 'bg-amber-400 glow-amber'
        : 'bg-rose-500';

    return (
      <button
        key={id}
        onClick={() => {
          setSelectedNodeId(id);
          setDhcpMsg(null);
        }}
        className={`relative text-left p-3.5 rounded-xl border transition cursor-pointer w-full ${
          isSelected
            ? 'bg-purple-600/15 border-purple-400 glow-purple'
            : 'bg-[#09090b] border-[#272238] hover:border-purple-500/40'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <div
              className={`p-1.5 rounded-lg ${
                node.role === 'router'
                  ? 'bg-cyan-500/15 text-cyan-400'
                  : node.role === 'server'
                  ? 'bg-purple-500/20 text-purple-300'
                  : node.role === 'switch'
                  ? 'bg-indigo-500/20 text-indigo-300'
                  : 'bg-zinc-800 text-zinc-200'
              }`}
            >
              <Icon className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-zinc-100">{node.name}</div>
              <div className="text-[10px] text-zinc-500 font-mono">
                {node.assignedUser ? `User: ${node.assignedUser}` : node.os}
              </div>
            </div>
          </div>
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${statusDot}`} />
        </div>

        <div className="font-mono text-[11px] space-y-0.5">
          <div className="text-cyan-300">
            {node.nic.cableConnected ? (
              <>
                {node.nic.ip || '0.0.0.0'}
                {isValidSubnetMask(node.nic.subnetMask)
                  ? `/${maskToCidr(node.nic.subnetMask)}`
                  : ''}
              </>
            ) : (
              <span className="text-rose-400 flex items-center gap-1">
                <Unplug className="w-3 h-3" /> SIN ENLACE
              </span>
            )}
          </div>
          <div className="flex items-center justify-between text-[10px] text-zinc-500">
            <span>{node.nic.mode.toUpperCase()}</span>
            {node.switchPort && <span>Gi0/{node.switchPort}</span>}
          </div>
        </div>

        {/* Etiquetas de alerta */}
        <div className="flex flex-wrap gap-1 mt-2">
          {hasConflict && (
            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40">
              IP DUPLICADA
            </span>
          )}
          {isApipa(node.nic.ip) && (
            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
              APIPA
            </span>
          )}
          {node.nic.proxyEnabled && (
            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40">
              PROXY
            </span>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Mapa Visual de Topología */}
      <div className="xl:col-span-7 bg-[#12101c] border border-[#272238] rounded-xl p-5 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#272238]">
          <div>
            <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
              <Network className="w-4 h-4 text-purple-400" />
              Topología Corporativa LAN — Red 192.168.10.0/24
            </h2>
            <p className="text-xs text-zinc-400">
              Haz clic en cualquier nodo para editar su NIC y observar el enrutamiento en tiempo real.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-mono">
            <span className="flex items-center gap-1.5 text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400" /> OK
            </span>
            <span className="flex items-center gap-1.5 text-amber-400">
              <span className="w-2 h-2 rounded-full bg-amber-400" /> Alerta
            </span>
            <span className="flex items-center gap-1.5 text-rose-400">
              <span className="w-2 h-2 rounded-full bg-rose-500" /> Falla
            </span>
          </div>
        </div>

        {conflictIps.length > 0 && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
            <span>
              <strong>Conflicto ARP detectado:</strong> Dirección IP duplicada{' '}
              <code className="font-mono text-rose-300">{conflictIps.join(', ')}</code> entre{' '}
              {conflictIps
                .map((ip) => conflicts[ip].map((id) => state.nodes[id].name).join(' y '))
                .join('; ')}
              .
            </span>
          </div>
        )}

        {/* Capa Core: WAN + Router + Servidor */}
        <div className="space-y-4">
          <div className="flex items-center justify-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-[11px] font-mono text-cyan-300">
              <Globe className="w-3.5 h-3.5" />
              WAN / Internet (8.8.8.8 • google.com • whatsapp.com)
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {renderNodeCard('router-gw')}
            {renderNodeCard('srv-main')}
          </div>

          {/* Switch Backbone */}
          <div className="relative py-2">
            <div className="h-px bg-gradient-to-r from-transparent via-purple-500/60 to-transparent mb-3" />
            <div className="max-w-md mx-auto">{renderNodeCard('sw-core')}</div>
            <div className="h-px bg-gradient-to-r from-transparent via-purple-500/60 to-transparent mt-3" />
          </div>

          {/* Estaciones de Trabajo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(['pc-01', 'pc-02', 'pc-03', 'pc-04'] as NodeId[]).map(renderNodeCard)}
          </div>
        </div>
      </div>

      {/* Editor de Tarjeta de Red (NIC) */}
      <div className="xl:col-span-5 bg-[#12101c] border border-[#272238] rounded-xl p-5 flex flex-col justify-between gap-5">
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#272238]">
            <div>
              <span className="text-[11px] font-mono text-purple-400 uppercase">
                Editor de Adaptador NIC
              </span>
              <h3 className="text-base font-bold text-zinc-100">
                {selectedNode.name}{' '}
                <span className="text-xs font-mono font-normal text-zinc-400">
                  ({selectedNode.nic.mac})
                </span>
              </h3>
            </div>
            {selectedNode.role !== 'switch' && selectedNode.role !== 'router' && (
              <button
                onClick={() => {
                  setTerminalHostId(selectedNode.id);
                  onNavigate?.('terminal');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600/20 hover:bg-purple-600/35 border border-purple-500/40 text-purple-200 text-xs font-medium cursor-pointer transition"
              >
                <TerminalIcon className="w-3.5 h-3.5" />
                Abrir Terminal
              </button>
            )}
          </div>

          {/* Cable + Modo */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() =>
                updateNic(selectedNode.id, { cableConnected: !nic.cableConnected })
              }
              className={`p-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition ${
                nic.cableConnected
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-500/50 text-rose-300'
              }`}
            >
              {nic.cableConnected ? <Wifi className="w-4 h-4" /> : <Unplug className="w-4 h-4" />}
              {nic.cableConnected ? 'Cable Conectado' : 'Cable Desconectado'}
            </button>

            <div className="grid grid-cols-2 bg-[#09090b] border border-[#272238] rounded-lg p-1">
              {(['dhcp', 'static'] as const).map((m) => (
                <button
                  key={m}
                  disabled={selectedNode.role === 'router' || selectedNode.role === 'switch'}
                  onClick={() => updateNic(selectedNode.id, { mode: m })}
                  className={`rounded-md text-xs font-mono font-semibold py-1.5 transition cursor-pointer disabled:opacity-40 ${
                    nic.mode === m
                      ? 'bg-purple-600 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {m.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {nic.mode === 'dhcp' && selectedNode.role === 'workstation' && (
            <div className="flex items-center justify-between gap-2 bg-[#09090b] border border-cyan-500/30 rounded-lg p-3">
              <div className="text-xs text-zinc-300">
                Modo DHCP activo. Solicita una nueva concesión al servidor.
              </div>
              <button
                onClick={() => setDhcpMsg(renewNodeDhcp(selectedNode.id))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shrink-0 cursor-pointer transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Renovar DHCP
              </button>
            </div>
          )}

          {dhcpMsg && (
            <div className="text-xs font-mono p-2.5 rounded-lg bg-[#09090b] border border-purple-500/40 text-cyan-300">
              {dhcpMsg}
            </div>
          )}

          {/* Campos IPv4 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-zinc-400 mb-1 font-mono text-[11px]">
                Dirección IPv4
              </label>
              <input
                type="text"
                value={nic.ip}
                disabled={nic.mode === 'dhcp' || selectedNode.role === 'switch'}
                onChange={(e) => updateNic(selectedNode.id, { ip: e.target.value })}
                className={`w-full bg-[#09090b] border rounded-lg px-3 py-2 font-mono text-zinc-100 outline-none disabled:opacity-60 ${
                  nic.ip && !isValidIpv4(nic.ip)
                    ? 'border-rose-500'
                    : 'border-[#272238] focus:border-purple-500'
                }`}
              />
            </div>

            <div>
              <label className="block text-zinc-400 mb-1 font-mono text-[11px]">
                Máscara de Subred
              </label>
              <input
                type="text"
                value={nic.subnetMask}
                disabled={nic.mode === 'dhcp' || selectedNode.role === 'switch'}
                onChange={(e) => updateNic(selectedNode.id, { subnetMask: e.target.value })}
                className={`w-full bg-[#09090b] border rounded-lg px-3 py-2 font-mono text-zinc-100 outline-none disabled:opacity-60 ${
                  nic.subnetMask && !isValidSubnetMask(nic.subnetMask)
                    ? 'border-rose-500'
                    : 'border-[#272238] focus:border-purple-500'
                }`}
              />
            </div>

            <div>
              <label className="block text-zinc-400 mb-1 font-mono text-[11px]">
                Puerta de Enlace (Gateway)
              </label>
              <input
                type="text"
                value={nic.gateway}
                disabled={nic.mode === 'dhcp' || selectedNode.role === 'switch'}
                onChange={(e) => updateNic(selectedNode.id, { gateway: e.target.value })}
                placeholder="192.168.10.1"
                className="w-full bg-[#09090b] border border-[#272238] focus:border-purple-500 rounded-lg px-3 py-2 font-mono text-zinc-100 outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-zinc-400 mb-1 font-mono text-[11px]">
                Servidor DNS Preferido
              </label>
              <input
                type="text"
                value={nic.dns}
                disabled={nic.mode === 'dhcp' || selectedNode.role === 'switch'}
                onChange={(e) => updateNic(selectedNode.id, { dns: e.target.value })}
                placeholder="192.168.10.10"
                className="w-full bg-[#09090b] border border-[#272238] focus:border-purple-500 rounded-lg px-3 py-2 font-mono text-zinc-100 outline-none disabled:opacity-60"
              />
            </div>
          </div>

          {/* Proxy HTTP */}
          {selectedNode.role === 'workstation' && (
            <div className="bg-[#09090b] border border-[#272238] rounded-lg p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-200">
                  Configuración de Proxy Manual (Navegador)
                </span>
                <button
                  onClick={() =>
                    updateNic(selectedNode.id, { proxyEnabled: !nic.proxyEnabled })
                  }
                  className={`px-3 py-1 rounded-md text-[11px] font-mono font-bold cursor-pointer transition ${
                    nic.proxyEnabled
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                      : 'bg-zinc-800 text-zinc-400 border border-zinc-700'
                  }`}
                >
                  {nic.proxyEnabled ? 'ACTIVADO' : 'DESACTIVADO'}
                </button>
              </div>
              {nic.proxyEnabled && (
                <input
                  type="text"
                  value={nic.proxyAddress}
                  onChange={(e) =>
                    updateNic(selectedNode.id, { proxyAddress: e.target.value })
                  }
                  placeholder="127.0.0.1:8888"
                  className="w-full bg-[#12101c] border border-amber-500/40 rounded-lg px-3 py-1.5 text-xs font-mono text-amber-200 outline-none"
                />
              )}
            </div>
          )}
        </div>

        {/* Telemetría Determinista en Vivo */}
        {selectedNode.role === 'workstation' && (
          <div className="bg-[#09090b] border border-[#272238] rounded-xl p-4 space-y-2">
            <div className="text-[11px] font-mono uppercase text-zinc-400 mb-2">
              Diagnóstico Determinista en Vivo ({selectedNode.name})
            </div>
            {[
              { label: 'Enlace LAN → SRV-CORE', ok: lanCheck.reachable, msg: lanCheck.reason },
              { label: 'Salida WAN → 8.8.8.8', ok: wanCheck.reachable, msg: wanCheck.reason },
              { label: 'Resolución DNS → google.com', ok: dnsCheck.resolved, msg: dnsCheck.resolved ? dnsCheck.ip : dnsCheck.error },
              { label: 'Navegación Web / Proxy', ok: webCheck.ok, msg: webCheck.reason },
            ].map((row) => (
              <div key={row.label} className="flex items-start justify-between gap-2 text-xs">
                <span className="text-zinc-300 flex items-center gap-1.5 shrink-0">
                  {row.ok ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-rose-400" />
                  )}
                  {row.label}
                </span>
                <span
                  className={`font-mono text-[11px] text-right truncate max-w-[210px] ${
                    row.ok ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                  title={row.msg}
                >
                  {row.msg}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
