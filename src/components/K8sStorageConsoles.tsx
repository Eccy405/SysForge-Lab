import React, { useState } from 'react';
import { Box, Cpu, HardDrive, Network, Play, RotateCcw } from 'lucide-react';
import { useLab } from '../context/LabContext';

export const K8sCiCdConsole: React.FC = () => {
  const { state, updateK8s } = useLab();
  const { k8s } = state;
  const [secretKey, setSecretKey] = useState('JWT_SECRET');
  const [secretVal, setSecretVal] = useState('sf_prod_jwt_9f8a21c');

  return (
    <div className="space-y-5">
      {/* Nodes & Deployments */}
      <div className="bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#272238]">
          <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
            <Box className="w-4 h-4 text-cyan-400" />
            Mini-Kubernetes Cluster & CI/CD Pipeline
          </h2>
          <div className="flex flex-wrap gap-2 text-xs font-mono">
            {k8s.nodes.map((n) => (
              <button
                key={n.name}
                onClick={() =>
                  updateK8s((prev) => ({
                    ...prev,
                    nodes: prev.nodes.map((x) =>
                      x.name === n.name ? { ...x, status: 'Ready', diskFull: false } : x
                    ),
                  }))
                }
                className={`px-2.5 py-1 rounded border cursor-pointer ${
                  n.status === 'Ready'
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-rose-500/20 border-rose-500/50 text-rose-200'
                }`}
              >
                {n.name}: {n.status} {n.diskFull ? '(DiskFull → Limpiar)' : n.status === 'Cordoned' ? '→ Uncordon' : ''}
              </button>
            ))}
          </div>
        </div>

        {/* Deployments */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs font-mono">
          {k8s.deployments.map((dep) => (
            <div
              key={dep.name}
              className={`p-4 rounded-xl border space-y-3 ${
                dep.status === 'Running' && !dep.badVersion500
                  ? 'bg-[#09090b] border-[#272238]'
                  : 'bg-rose-500/5 border-rose-500/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-zinc-100">{dep.name}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    dep.status === 'Running' && !dep.badVersion500
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                  }`}
                >
                  {dep.badVersion500 ? '500 ERRORS (v3.2)' : dep.status}
                </span>
              </div>

              <div className="space-y-2">
                <div>
                  <label className="text-[10px] text-zinc-500 block">Image Tag</label>
                  <input
                    type="text"
                    value={dep.image}
                    onChange={(e) =>
                      updateK8s((prev) => ({
                        ...prev,
                        deployments: prev.deployments.map((x) =>
                          x.name === dep.name ? { ...x, image: e.target.value } : x
                        ),
                      }))
                    }
                    className="w-full bg-[#12101c] border border-[#272238] rounded px-2.5 py-1 text-cyan-300"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] text-zinc-500 block">Mem (Mi)</label>
                    <input
                      type="number"
                      value={dep.memoryLimitMi}
                      onChange={(e) =>
                        updateK8s((prev) => ({
                          ...prev,
                          deployments: prev.deployments.map((x) =>
                            x.name === dep.name ? { ...x, memoryLimitMi: Number(e.target.value) || 128 } : x
                          ),
                        }))
                      }
                      className="w-full bg-[#12101c] border border-[#272238] rounded px-2 py-1 text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-zinc-500 block">CPU Req (m)</label>
                    <input
                      type="number"
                      value={dep.cpuRequestM}
                      onChange={(e) =>
                        updateK8s((prev) => ({
                          ...prev,
                          deployments: prev.deployments.map((x) =>
                            x.name === dep.name ? { ...x, cpuRequestM: Number(e.target.value) || 250 } : x
                          ),
                        }))
                      }
                      className="w-full bg-[#12101c] border border-[#272238] rounded px-2 py-1 text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-zinc-500 block">Liveness (s)</label>
                    <input
                      type="number"
                      value={dep.livenessDelaySec}
                      onChange={(e) =>
                        updateK8s((prev) => ({
                          ...prev,
                          deployments: prev.deployments.map((x) =>
                            x.name === dep.name ? { ...x, livenessDelaySec: Number(e.target.value) || 2 } : x
                          ),
                        }))
                      }
                      className="w-full bg-[#12101c] border border-[#272238] rounded px-2 py-1 text-zinc-100"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  onClick={() =>
                    updateK8s((prev) => ({
                      ...prev,
                      deployments: prev.deployments.map((x) =>
                        x.name === dep.name ? { ...x, status: 'Running' } : x
                      ),
                    }))
                  }
                  className="inline-flex items-center gap-1 px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                >
                  <Play className="w-3 h-3" /> Aplicar / Reiniciar Pod
                </button>
                <button
                  onClick={() =>
                    updateK8s((prev) => ({
                      ...prev,
                      deployments: prev.deployments.map((x) =>
                        x.name === dep.name
                          ? { ...x, image: x.previousImage, badVersion500: false, status: 'Running' }
                          : x
                      ),
                    }))
                  }
                  className="inline-flex items-center gap-1 px-3 py-1 rounded bg-amber-600/25 border border-amber-500/40 text-amber-200 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Rollback ({dep.previousImage.split(':')[1]})
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Secrets, Service, Ingress, NetworkPolicy & Pipeline */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs font-mono pt-2">
          <div className="p-3.5 rounded-xl bg-[#09090b] border border-[#272238] space-y-2">
            <div className="font-bold text-zinc-100">Secrets ({Object.keys(k8s.secrets).join(', ') || 'vacío'})</div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={secretKey}
                onChange={(e) => setSecretKey(e.target.value)}
                className="w-28 bg-[#12101c] border border-[#272238] rounded px-2 py-1 text-purple-300"
              />
              <input
                type="text"
                value={secretVal}
                onChange={(e) => setSecretVal(e.target.value)}
                className="flex-1 bg-[#12101c] border border-[#272238] rounded px-2 py-1 text-zinc-100"
              />
            </div>
            <button
              onClick={() =>
                updateK8s((prev) => ({
                  ...prev,
                  secrets: { ...prev.secrets, [secretKey.trim()]: secretVal.trim() },
                }))
              }
              className="w-full py-1 rounded bg-purple-600 text-white cursor-pointer"
            >
              Guardar Secret
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-[#09090b] border border-[#272238] space-y-2">
            <div className="font-bold text-zinc-100">Service, Ingress & NetworkPolicy</div>
            <div className="flex items-center gap-2">
              <span className="text-zinc-400">targetPort:</span>
              <input
                type="number"
                value={k8s.serviceTargetPort}
                onChange={(e) =>
                  updateK8s((prev) => ({ ...prev, serviceTargetPort: Number(e.target.value) || 8080 }))
                }
                className="w-20 bg-[#12101c] border border-[#272238] rounded px-2 py-0.5 text-cyan-300"
              />
              <button
                onClick={() => updateK8s((prev) => ({ ...prev, serviceSelectorOk: true }))}
                className="px-2 py-0.5 rounded bg-cyan-600/25 border border-cyan-500/40 text-cyan-200 cursor-pointer"
              >
                Selector: {k8s.serviceSelectorOk ? 'OK' : 'Corregir'}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-zinc-400">Ingress:</span>
              <input
                type="text"
                value={k8s.ingressBackend}
                onChange={(e) => updateK8s((prev) => ({ ...prev, ingressBackend: e.target.value }))}
                className="flex-1 bg-[#12101c] border border-[#272238] rounded px-2 py-0.5 text-zinc-100"
              />
            </div>
            <div className="flex gap-1.5">
              <button
                onClick={() => updateK8s((prev) => ({ ...prev, ingressTlsValid: true }))}
                className={`flex-1 py-1 rounded border cursor-pointer ${
                  k8s.ingressTlsValid ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300' : 'bg-rose-500/20 border-rose-500/50 text-rose-200'
                }`}
              >
                TLS Secret: {k8s.ingressTlsValid ? 'OK' : 'Sincronizar'}
              </button>
              <button
                onClick={() => updateK8s((prev) => ({ ...prev, networkPolicyAllowDb: true }))}
                className={`flex-1 py-1 rounded border cursor-pointer ${
                  k8s.networkPolicyAllowDb ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300' : 'bg-rose-500/20 border-rose-500/50 text-rose-200'
                }`}
              >
                NetPol BD: {k8s.networkPolicyAllowDb ? 'ALLOW' : 'DENY → Fix'}
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#09090b] border border-[#272238] space-y-2">
            <div className="flex justify-between font-bold">
              <span className="text-zinc-100">Pipeline CI/CD</span>
              <span className={k8s.pipeline.status === 'Passed' ? 'text-emerald-400' : 'text-rose-400'}>
                {k8s.pipeline.stage}: {k8s.pipeline.status}
              </span>
            </div>
            <div className="text-[11px] text-zinc-400">{k8s.pipeline.lastLog}</div>
            <button
              onClick={() =>
                updateK8s((prev) => ({
                  ...prev,
                  pipeline: {
                    stage: 'Deploy',
                    status: 'Passed',
                    tokenValid: true,
                    lastLog: '[CI/CD] Token rotated -> Build -> Test -> Deploy Passed (exit 0).',
                  },
                }))
              }
              className="w-full py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
            >
              Rotar Token & Relanzar Pipeline
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const StorageNetEnterpriseConsole: React.FC = () => {
  const { state, updateEnterpriseNetStorage } = useLab();
  const ens = state.enterpriseNetStorage;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 text-xs font-mono">
      {/* Storage LVM / Inodos / fstab / NFS */}
      <div className="bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-4">
        <h2 className="text-base font-sans font-bold text-zinc-100 flex items-center gap-2 pb-2 border-b border-[#272238]">
          <HardDrive className="w-4 h-4 text-purple-400" />
          Storage Avanzado (LVM, Inodos, fstab & NFS)
        </h2>

        <div className="p-3 rounded-lg bg-[#09090b] border border-[#272238] space-y-2">
          <div className="flex justify-between">
            <span className="text-zinc-300">LVM /dev/vg_data/lv_data:</span>
            <span className="text-cyan-300">LV={ens.lvmLvSizeGb}G • FS={ens.lvmFsSizeGb}G • Free VG={ens.lvmVgFreeGb}G</span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() =>
                updateEnterpriseNetStorage((p) => ({
                  ...p,
                  lvmLvSizeGb: p.lvmLvSizeGb + p.lvmVgFreeGb,
                  lvmVgFreeGb: 0,
                }))
              }
              className="flex-1 py-1.5 rounded bg-purple-600/25 border border-purple-500/40 text-purple-200 cursor-pointer"
            >
              1. lvextend +100%FREE
            </button>
            <button
              onClick={() => updateEnterpriseNetStorage((p) => ({ ...p, lvmFsSizeGb: p.lvmLvSizeGb }))}
              className="flex-1 py-1.5 rounded bg-cyan-600/25 border border-cyan-500/40 text-cyan-200 cursor-pointer"
            >
              2. resize2fs
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-lg bg-[#09090b] border border-[#272238] space-y-2">
            <div className="text-zinc-400">Inodos /tmp: <strong className={ens.tmpInodePercent >= 90 ? 'text-rose-400' : 'text-emerald-400'}>{ens.tmpInodePercent}%</strong></div>
            <button
              onClick={() => updateEnterpriseNetStorage((p) => ({ ...p, tmpInodePercent: 8 }))}
              className="w-full py-1 rounded bg-emerald-600/25 border border-emerald-500/40 text-emerald-200 cursor-pointer"
            >
              Limpiar /tmp/session-spam
            </button>
          </div>
          <div className="p-3 rounded-lg bg-[#09090b] border border-[#272238] space-y-2">
            <div className="text-zinc-400">/etc/fstab: <strong className={ens.fstabValid && ens.backupMounted ? 'text-emerald-400' : 'text-rose-400'}>{ens.backupMounted ? 'Mounted' : 'Error'}</strong></div>
            <button
              onClick={() => updateEnterpriseNetStorage((p) => ({ ...p, fstabValid: true, backupMounted: true }))}
              className="w-full py-1 rounded bg-cyan-600/25 border border-cyan-500/40 text-cyan-200 cursor-pointer"
            >
              Reparar UUID & mount -a
            </button>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-[#09090b] border border-[#272238] flex items-center justify-between gap-2">
          <div>
            <div className="text-zinc-200">NFS /srv/nfs/adjuntos ({ens.nfsExportMode})</div>
            <div className="text-[11px] text-zinc-500">Exportado: {ens.nfsExported ? 'Sí' : 'Pendiente exportfs -ra'}</div>
          </div>
          <button
            onClick={() => updateEnterpriseNetStorage((p) => ({ ...p, nfsExportMode: 'rw', nfsExported: true }))}
            className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
          >
            Cambiar a rw & exportfs -ra
          </button>
        </div>
      </div>

      {/* Red Enterprise: STP, Trunk VLAN 20, MTU, DHCP Scope */}
      <div className="bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-4">
        <h2 className="text-base font-sans font-bold text-zinc-100 flex items-center gap-2 pb-2 border-b border-[#272238]">
          <Network className="w-4 h-4 text-cyan-400" />
          Red Enterprise (STP, Trunk 802.1Q, MTU & DHCP Scope)
        </h2>

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => updateEnterpriseNetStorage((p) => ({ ...p, stpEnabled: !p.stpEnabled }))}
            className={`p-3 rounded-lg border text-left cursor-pointer ${
              ens.stpEnabled ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300' : 'bg-rose-500/15 border-rose-500/50 text-rose-200'
            }`}
          >
            <Cpu className="w-4 h-4 mb-1" />
            Spanning Tree (STP): {ens.stpEnabled ? 'ENABLED' : 'DISABLED (Bucle L2)'}
          </button>

          <button
            onClick={() => updateEnterpriseNetStorage((p) => ({ ...p, trunkAllowVlan20: !p.trunkAllowVlan20 }))}
            className={`p-3 rounded-lg border text-left cursor-pointer ${
              ens.trunkAllowVlan20 ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300' : 'bg-rose-500/15 border-rose-500/50 text-rose-200'
            }`}
          >
            <Network className="w-4 h-4 mb-1" />
            Trunk 802.1Q VLAN 20: {ens.trunkAllowVlan20 ? 'ALLOWED' : 'BLOCKED'}
          </button>
        </div>

        <div className="p-3 rounded-lg bg-[#09090b] border border-[#272238] flex items-center justify-between gap-2">
          <div>
            <div className="text-zinc-200">MTU Túnel WireGuard (wg0)</div>
            <div className="text-[11px] text-zinc-500">Recomendado: 1420 bytes para evitar fragmentación</div>
          </div>
          <input
            type="number"
            value={ens.wgMtu}
            onChange={(e) => updateEnterpriseNetStorage((p) => ({ ...p, wgMtu: Number(e.target.value) || 1420 }))}
            className="w-24 bg-[#12101c] border border-[#272238] rounded px-2.5 py-1 text-cyan-300"
          />
        </div>

        <div className="p-3 rounded-lg bg-[#09090b] border border-[#272238] flex items-center justify-between gap-2">
          <div>
            <div className="text-zinc-200">DHCP Scope Pool: {ens.dhcpScopeUsed}/{ens.dhcpScopeTotal} leases</div>
            <div className="text-[11px] text-zinc-500">
              {ens.dhcpScopeUsed >= ens.dhcpScopeTotal ? 'AGOTADO — Nuevos equipos reciben APIPA' : 'Capacidad saludable'}
            </div>
          </div>
          <button
            onClick={() => updateEnterpriseNetStorage((p) => ({ ...p, dhcpScopeUsed: 12, dhcpScopeTotal: 100 }))}
            className="px-3 py-1.5 rounded bg-purple-600 hover:bg-purple-500 text-white cursor-pointer"
          >
            Purgar Leases & Ampliar
          </button>
        </div>
      </div>
    </div>
  );
};
