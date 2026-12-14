import React from 'react';
import {
  CheckCircle2,
  Globe,
  Monitor,
  Network,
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
  getNodeVlan,
  isApipa,
  isValidIpv4,
  isValidSubnetMask,
  maskToCidr,
  resolveDns,
} from '../engine/networkEngine';
import type { ModuleId, NodeId, VlanId } from '../types/lab';

interface TopologyModuleProps {
  onNavigate?: (mod: ModuleId) => void;
}

export const TopologyModule: React.FC<TopologyModuleProps> = ({ onNavigate }) => {
  const {
    state,
    setSelectedNodeId,
    setTerminalHostId,
    updateNic,
    toggleNodeRdp,
    setSwitchPortVlan,
    toggleInterVlanRouting,
    toggleStaticRoute,
    updateNatRuleIp,
    toggleVpnTunnel,
  } = useLab();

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
          {(() => {
            const vlan = getNodeVlan(state, id);
            if (!vlan || node.role === 'router' || node.role === 'switch') return null;
            return (
              <span
                className={`text-[9px] font-mono px-1.5 py-0.5 rounded border ${
                  vlan === 30
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                    : vlan === 20
                    ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                }`}
              >
                VLAN {vlan}
              </span>
            );
          })()}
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

        {/* Switch Gestionable con VLANs (IEEE 802.1Q) */}
        <div className="mt-2 bg-[#09090b] border border-[#272238] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#221d33]">
            <div>
              <h3 className="text-xs font-bold text-zinc-100 uppercase tracking-wider">
                Switch Gestionable SW-CORE-24P — Tabla de Puertos y VLANs (802.1Q)
              </h3>
              <p className="text-[11px] text-zinc-400">
                VLAN 30 (Invitados) está aislada de los servidores corporativos y del DHCP.
              </p>
            </div>
            <button
              onClick={toggleInterVlanRouting}
              className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold border cursor-pointer transition ${
                state.interVlanRouting
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
              }`}
            >
              Inter-VLAN (10↔20): {state.interVlanRouting ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="text-zinc-500 border-b border-[#221d33]">
                <tr>
                  <th className="py-1.5 pr-3">Puerto</th>
                  <th className="py-1.5 px-2">Equipo</th>
                  <th className="py-1.5 px-2">Modo</th>
                  <th className="py-1.5 pl-2 text-right">VLAN Asignada</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1a1626]">
                {state.switchPorts.map((sp) => (
                  <tr key={sp.port}>
                    <td className="py-2 pr-3 text-purple-300 font-bold">Gi0/{sp.port}</td>
                    <td className="py-2 px-2 text-zinc-200">{sp.label}</td>
                    <td className="py-2 px-2 text-zinc-400 uppercase text-[10px]">{sp.mode}</td>
                    <td className="py-2 pl-2 text-right">
                      {sp.mode === 'trunk' ? (
                        <span className="text-[11px] text-cyan-300">Trunk (10, 20, 30)</span>
                      ) : (
                        <select
                          value={sp.vlan}
                          onChange={(e) => setSwitchPortVlan(sp.port, Number(e.target.value) as VlanId)}
                          className={`bg-[#12101c] border rounded px-2 py-1 text-[11px] font-mono outline-none cursor-pointer ${
                            sp.vlan === 30
                              ? 'border-rose-500/60 text-rose-300'
                              : sp.vlan === 20
                              ? 'border-cyan-500/50 text-cyan-300'
                              : 'border-emerald-500/50 text-emerald-300'
                          }`}
                        >
                          <option value={10}>VLAN 10 - Corporativa</option>
                          <option value={20}>VLAN 20 - Servidores</option>
                          <option value={30}>VLAN 30 - Invitados</option>
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Tabla de Enrutamiento (Router), NAT & VPN Site-to-Site (v3.0) */}
        <div className="bg-[#09090b] border border-[#272238] rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#221d33]">
            <div>
              <h3 className="text-xs font-bold text-zinc-100 uppercase tracking-wider">
                Router GW-CORP-01 — Rutas Estáticas, NAT & VPN Site-to-Site (Sucursal Norte)
              </h3>
              <p className="text-[11px] text-zinc-400">
                Gestiona la ruta hacia <code className="text-cyan-300">192.168.20.0/24</code>, el túnel <code className="text-purple-300">wg0</code> y Port Forwarding NAT.
              </p>
            </div>
            <button
              onClick={toggleVpnTunnel}
              className={`px-3 py-1 rounded-md text-[11px] font-mono font-bold border cursor-pointer transition ${
                state.vpnTunnelUp
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-500/20 border-rose-500/50 text-rose-300'
              }`}
            >
              Túnel VPN wg0: {state.vpnTunnelUp ? 'UP (CONNECTED)' : 'DOWN (OFFLINE)'}
            </button>
          </div>

          {/* Rutas estáticas */}
          <div className="space-y-2">
            <div className="text-[10px] font-mono uppercase text-zinc-500">Tabla de Enrutamiento (ip route)</div>
            {state.staticRoutes.map((rt) => (
              <div
                key={rt.id}
                className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[#12101c] border border-[#221d33] text-xs font-mono"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-cyan-300 font-bold">{rt.destination}</span>
                  <span className="text-zinc-500">via {rt.gateway}</span>
                  <span className="text-purple-300">dev {rt.iface}</span>
                  <span className="text-zinc-400 text-[11px]">({rt.comment})</span>
                </div>
                {rt.destination === '192.168.20.0/24' && (
                  <button
                    onClick={() => toggleStaticRoute(rt.id)}
                    className={`px-2.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer transition ${
                      rt.enabled
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                    }`}
                  >
                    {rt.enabled ? 'ACTIVA' : 'DESHABILITADA'}
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Reglas NAT / Port Forwarding */}
          <div className="space-y-2 pt-2 border-t border-[#1e1a2d]">
            <div className="text-[10px] font-mono uppercase text-zinc-500">NAT / Port Forwarding (WAN → LAN)</div>
            {state.natRules.map((nat) => (
              <div
                key={nat.id}
                className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[#12101c] border border-[#221d33] text-xs font-mono"
              >
                <div className="text-zinc-300">
                  WAN :{nat.externalPort}/{nat.protocol} →{' '}
                  <span className="text-zinc-500">{nat.comment}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-zinc-500 text-[11px]">IP Interna:</span>
                  <input
                    type="text"
                    value={nat.internalIp}
                    onChange={(e) => updateNatRuleIp(nat.id, e.target.value)}
                    className="w-36 bg-[#09090b] border border-[#2d2642] focus:border-purple-500 rounded px-2 py-1 text-cyan-300 outline-none"
                  />
                  <span className="text-zinc-500">:{nat.internalPort}</span>
                </div>
              </div>
            ))}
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
            <div className="bg-[#09090b] border border-cyan-500/30 rounded-lg p-3 text-xs text-zinc-300 leading-relaxed">
              Modo <span className="font-mono text-cyan-300 font-semibold">DHCP</span> activo. Para renovar la concesión IPv4, abre la <strong className="text-zinc-100">Terminal</strong> y ejecuta{' '}
              <code className="font-mono text-purple-300 bg-purple-500/10 px-1.5 py-0.5 rounded">ipconfig /release</code> y{' '}
              <code className="font-mono text-purple-300 bg-purple-500/10 px-1.5 py-0.5 rounded">ipconfig /renew</code>.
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

          {/* Escritorio Remoto (RDP 3389) */}
          {selectedNode.role === 'workstation' && (
            <div className="bg-[#09090b] border border-[#272238] rounded-lg p-3.5 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-zinc-200 block">
                  Escritorio Remoto Windows (RDP — TCP/3389)
                </span>
                <span className="text-[11px] text-zinc-500">
                  Permite conexiones remotas entrantes (requiere también regla ALLOW en Firewall).
                </span>
              </div>
              <button
                onClick={() => toggleNodeRdp(selectedNode.id)}
                className={`px-3 py-1 rounded-md text-[11px] font-mono font-bold cursor-pointer transition shrink-0 ${
                  selectedNode.rdpEnabled
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                    : 'bg-rose-500/20 text-rose-300 border border-rose-500/50'
                }`}
              >
                {selectedNode.rdpEnabled ? 'HABILITADO' : 'DESHABILITADO'}
              </button>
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
