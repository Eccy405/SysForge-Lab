import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Cable,
  CheckCircle2,
  Cpu,
  HardDrive,
  RotateCcw,
  Save,
  ShieldCheck,
  Thermometer,
  Wrench,
  XCircle,
  Zap,
} from 'lucide-react';
import { useLab } from '../context/LabContext';
import { T568A_ORDER, T568B_ORDER } from '../data/initialState';
import type { CableStandard, WireColor } from '../types/lab';

const WIRE_META: Record<
  WireColor,
  { label: string; short: string; bg: string; stripe?: boolean; border: string }
> = {
  WO: { label: 'Blanco-Naranja', short: 'B-N', bg: 'bg-orange-400', stripe: true, border: 'border-orange-300' },
  O: { label: 'Naranja', short: 'NAR', bg: 'bg-orange-500', border: 'border-orange-400' },
  WG: { label: 'Blanco-Verde', short: 'B-V', bg: 'bg-emerald-400', stripe: true, border: 'border-emerald-300' },
  B: { label: 'Azul', short: 'AZU', bg: 'bg-blue-600', border: 'border-blue-400' },
  WB: { label: 'Blanco-Azul', short: 'B-A', bg: 'bg-blue-400', stripe: true, border: 'border-blue-300' },
  G: { label: 'Verde', short: 'VER', bg: 'bg-emerald-600', border: 'border-emerald-400' },
  WBr: { label: 'Blanco-Marrón', short: 'B-M', bg: 'bg-amber-600', stripe: true, border: 'border-amber-400' },
  Br: { label: 'Marrón', short: 'MAR', bg: 'bg-amber-800', border: 'border-amber-600' },
};

function getExpectedOrders(std: CableStandard): { expectedA: WireColor[]; expectedB: WireColor[] } {
  if (std === 'T568A') return { expectedA: T568A_ORDER, expectedB: T568A_ORDER };
  if (std === 'T568B') return { expectedA: T568B_ORDER, expectedB: T568B_ORDER };
  return { expectedA: T568A_ORDER, expectedB: T568B_ORDER };
}

export const WorkshopsModule: React.FC = () => {
  const { state, nav, navigateWorkshopSub, updateRj45, updateBios } = useLab();
  const subTab = nav.workshopSub;
  const setSubTab = navigateWorkshopSub;
  const [biosTab, setBiosTab] = useState<'Main' | 'Advanced' | 'Security' | 'Boot' | 'Exit'>('Boot');
  const [selectedWire, setSelectedWire] = useState<{ end: 'A' | 'B'; idx: number } | null>(null);

  const { rj45, bios } = state;
  const { expectedA, expectedB } = getExpectedOrders(rj45.targetStandard);

  const moveWire = (end: 'A' | 'B', idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx > 7) return;
    const arr = [...(end === 'A' ? rj45.endA : rj45.endB)];
    const tmp = arr[idx];
    arr[idx] = arr[targetIdx];
    arr[targetIdx] = tmp;
    updateRj45({
      [end === 'A' ? 'endA' : 'endB']: arr,
      crimped: false,
      tested: false,
      passed: false,
    });
  };

  const handleWireClick = (end: 'A' | 'B', idx: number) => {
    if (!selectedWire || selectedWire.end !== end) {
      setSelectedWire({ end, idx });
      return;
    }
    if (selectedWire.idx === idx) {
      setSelectedWire(null);
      return;
    }
    const arr = [...(end === 'A' ? rj45.endA : rj45.endB)];
    const tmp = arr[selectedWire.idx];
    arr[selectedWire.idx] = arr[idx];
    arr[idx] = tmp;
    setSelectedWire(null);
    updateRj45({
      [end === 'A' ? 'endA' : 'endB']: arr,
      crimped: false,
      tested: false,
      passed: false,
    });
  };

  const shuffleWires = () => {
    const shuffle = (list: WireColor[]) => {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };
    updateRj45({
      endA: shuffle(T568B_ORDER),
      endB: shuffle(T568B_ORDER),
      crimped: false,
      tested: false,
      passed: false,
    });
  };

  const handleCrimp = () => {
    updateRj45({ crimped: true, tested: false, passed: false });
  };

  const handleTestCable = () => {
    const okA = rj45.endA.every((w, i) => w === expectedA[i]);
    const okB = rj45.endB.every((w, i) => w === expectedB[i]);
    const passed = okA && okB;
    updateRj45({
      tested: true,
      passed,
      lastPassedStandard: passed ? rj45.targetStandard : rj45.lastPassedStandard,
    });
  };

  const moveBootItem = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= bios.bootOrder.length) return;
    const copy = [...bios.bootOrder];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    updateBios({ bootOrder: copy, saved: false });
  };

  return (
    <div className="space-y-5">
      {/* Selector de taller */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#12101c] border border-[#272238] rounded-xl p-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSubTab('rj45')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              subTab === 'rj45'
                ? 'bg-purple-600 text-white glow-purple'
                : 'bg-[#09090b] text-zinc-400 hover:text-zinc-100 border border-[#272238]'
            }`}
          >
            <Cable className="w-4 h-4" />
            Simulador de Ponchado RJ45
          </button>
          <button
            onClick={() => setSubTab('bios')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              subTab === 'bios'
                ? 'bg-purple-600 text-white glow-purple'
                : 'bg-[#09090b] text-zinc-400 hover:text-zinc-100 border border-[#272238]'
            }`}
          >
            <Cpu className="w-4 h-4" />
            Simulador de BIOS / UEFI
          </button>
        </div>

        <div className="text-xs font-mono text-zinc-400">
          {subTab === 'rj45'
            ? 'Tip: Haz clic en dos hilos del mismo conector para intercambiarlos o usa las flechas.'
            : 'Tip: Configura Boot Priority, TPM 2.0 y Secure Boot, luego pulsa Save & Exit (F10).'}
        </div>
      </div>

      {/* ==================== TALLER 1: RJ45 ==================== */}
      {subTab === 'rj45' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-8 bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#272238]">
              <div>
                <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-purple-400" />
                  Mesa de Ponchado UTP Cat6 — Conector RJ45 (8P8C)
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Ordena los 8 hilos en ambos extremos según la norma solicitada, crimpa y valida con el tester.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {(['T568B', 'T568A', 'CROSSOVER'] as CableStandard[]).map((std) => (
                  <button
                    key={std}
                    onClick={() =>
                      updateRj45({ targetStandard: std, crimped: false, tested: false, passed: false })
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border transition cursor-pointer ${
                      rj45.targetStandard === std
                        ? 'bg-purple-600/25 border-purple-500 text-purple-200'
                        : 'bg-[#09090b] border-[#272238] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {std === 'CROSSOVER' ? 'Cruzado (A↔B)' : std}
                  </button>
                ))}
                <button
                  onClick={shuffleWires}
                  className="p-1.5 rounded-lg bg-[#09090b] border border-[#272238] text-zinc-400 hover:text-amber-300 transition cursor-pointer"
                  title="Desordenar hilos"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {(['A', 'B'] as const).map((end) => {
              const wires = end === 'A' ? rj45.endA : rj45.endB;
              const expectedLabel =
                rj45.targetStandard === 'CROSSOVER'
                  ? end === 'A'
                    ? 'T568A'
                    : 'T568B'
                  : rj45.targetStandard;

              return (
                <div key={end} className="bg-[#09090b] border border-[#241f35] rounded-xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-mono font-semibold text-cyan-400">
                      EXTREMO {end} — Norma objetivo: {expectedLabel}
                    </span>
                    <span className="text-[11px] text-zinc-500 font-mono">
                      Pin 1 (Izq) → Pin 8 (Der)
                    </span>
                  </div>

                  {/* Conector visual RJ45 */}
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                    {wires.map((color, idx) => {
                      const meta = WIRE_META[color];
                      const isSel = selectedWire?.end === end && selectedWire?.idx === idx;
                      const isCorrectPin =
                        rj45.tested && color === (end === 'A' ? expectedA[idx] : expectedB[idx]);
                      const isWrongPin =
                        rj45.tested && color !== (end === 'A' ? expectedA[idx] : expectedB[idx]);

                      return (
                        <div
                          key={`${end}-${idx}`}
                          className={`flex flex-col items-center rounded-lg p-2 border transition ${
                            isSel
                              ? 'border-purple-400 bg-purple-600/20 ring-1 ring-purple-400'
                              : isCorrectPin
                              ? 'border-emerald-500/60 bg-emerald-500/10'
                              : isWrongPin
                              ? 'border-rose-500/60 bg-rose-500/10'
                              : 'border-[#272238] bg-[#12101c]'
                          }`}
                        >
                          <span className="text-[10px] font-mono text-zinc-400 mb-1.5">
                            PIN {idx + 1}
                          </span>
                          {/* Hilo visual */}
                          <button
                            onClick={() => handleWireClick(end, idx)}
                            title={`${meta.label} (clic para intercambiar)`}
                            className={`w-7 h-16 rounded-md border ${meta.border} relative overflow-hidden cursor-pointer transition hover:scale-105 ${meta.bg}`}
                            style={
                              meta.stripe
                                ? {
                                    backgroundImage:
                                      'repeating-linear-gradient(45deg, rgba(255,255,255,0.85) 0px, rgba(255,255,255,0.85) 4px, transparent 4px, transparent 8px)',
                                  }
                                : undefined
                            }
                          />
                          <span className="text-[10px] font-mono text-zinc-200 mt-1.5 font-semibold">
                            {meta.short}
                          </span>
                          <div className="flex items-center gap-1 mt-1.5">
                            <button
                              onClick={() => moveWire(end, idx, -1)}
                              disabled={idx === 0}
                              className="p-0.5 rounded bg-[#09090b] text-zinc-400 hover:text-white disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => moveWire(end, idx, 1)}
                              disabled={idx === 7}
                              className="p-0.5 rounded bg-[#09090b] text-zinc-400 hover:text-white disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Acciones de crimpado y prueba */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={handleCrimp}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold transition cursor-pointer glow-purple"
              >
                <Wrench className="w-4 h-4" />
                1. Crimpar Conectores RJ45
              </button>
              <button
                onClick={handleTestCable}
                disabled={!rj45.crimped}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold transition cursor-pointer"
              >
                <Zap className="w-4 h-4" />
                2. Probar en Tester de Continuidad (1–8)
              </button>
              {rj45.crimped && !rj45.tested && (
                <span className="text-xs font-mono text-amber-400">
                  Conectores crimpados. Listo para pasar por el tester.
                </span>
              )}
            </div>
          </div>

          {/* Panel del Tester Virtual */}
          <div className="xl:col-span-4 bg-[#12101c] border border-[#272238] rounded-xl p-5 flex flex-col justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-zinc-100 uppercase tracking-wider mb-1">
                Tester Virtual LAN (Pines 1–8)
              </h3>
              <p className="text-xs text-zinc-400 mb-4">
                Verifica continuidad eléctrica y orden de pines para norma{' '}
                <span className="text-purple-400 font-mono">{rj45.targetStandard}</span>.
              </p>

              <div className="bg-[#09090b] border border-[#272238] rounded-xl p-4 space-y-2.5">
                {Array.from({ length: 8 }).map((_, i) => {
                  const okA = rj45.endA[i] === expectedA[i];
                  const okB = rj45.endB[i] === expectedB[i];
                  const pinPass = rj45.tested && okA && okB;
                  const pinFail = rj45.tested && (!okA || !okB);
                  return (
                    <div
                      key={i}
                      className="flex items-center justify-between text-xs font-mono py-1 border-b border-[#1c1829] last:border-none"
                    >
                      <span className="text-zinc-400">PIN 0{i + 1}</span>
                      <span className="text-[11px] text-zinc-500">
                        {WIRE_META[rj45.endA[i]].short} ↔ {WIRE_META[rj45.endB[i]].short}
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${
                            pinPass
                              ? 'bg-emerald-400 glow-emerald'
                              : pinFail
                              ? 'bg-rose-500'
                              : 'bg-zinc-700'
                          }`}
                        />
                        <span
                          className={`text-[11px] w-12 text-right ${
                            pinPass
                              ? 'text-emerald-400'
                              : pinFail
                              ? 'text-rose-400'
                              : 'text-zinc-600'
                          }`}
                        >
                          {pinPass ? 'PASS' : pinFail ? 'FAIL' : 'IDLE'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {rj45.tested && (
              <div
                className={`p-4 rounded-xl border text-xs ${
                  rj45.passed
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                    : 'bg-rose-500/10 border-rose-500/40 text-rose-200'
                }`}
              >
                <div className="flex items-center gap-2 font-bold mb-1">
                  {rj45.passed ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      CERTIFICACIÓN APROBADA ({rj45.targetStandard})
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 text-rose-400" />
                      FALLO DE CONTINUIDAD / ORDEN DE PARES
                    </>
                  )}
                </div>
                <p className="opacity-90 leading-relaxed">
                  {rj45.passed
                    ? 'Los 8 hilos cumplen la norma TIA/EIA-568. Enlace físico 1 Gbps listo.'
                    : 'Uno o más pines no coinciden con la secuencia requerida. Revisa los hilos marcados en rojo y vuelve a crimpar.'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TALLER 2: BIOS / UEFI ==================== */}
      {subTab === 'bios' && (
        <div className="bg-[#0b1021] border-2 border-cyan-500/40 rounded-xl overflow-hidden font-mono shadow-2xl">
          {/* Header clásico UEFI */}
          <div className="bg-cyan-950/80 border-b border-cyan-500/40 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold text-cyan-200 tracking-wide">
                SysForge UEFI BIOS Utility — v2.40.12 (American Megatrends Style)
              </div>
              <div className="text-[11px] text-cyan-400/80">
                Workstation Board: SF-Z790-PRO | CPU: Core i7-14700 | RAM: 32768 MB DDR5
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border ${
                  bios.cpuTempC >= 85
                    ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                    : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                }`}
              >
                <Thermometer className="w-3.5 h-3.5" />
                CPU: {bios.cpuTempC}°C
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border ${
                  bios.nvmeDetected
                    ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                    : 'bg-rose-500/20 border-rose-500 text-rose-300'
                }`}
              >
                <HardDrive className="w-3.5 h-3.5" />
                NVMe0: {bios.nvmeDetected ? 'DETECTED' : 'NOT PRESENT'}
              </span>
            </div>
          </div>

          {/* Barra de pestañas UEFI */}
          <div className="flex flex-wrap bg-[#070b17] border-b border-cyan-500/30 px-4">
            {(['Main', 'Advanced', 'Security', 'Boot', 'Exit'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setBiosTab(tab)}
                className={`px-4 py-2.5 text-xs font-bold transition cursor-pointer ${
                  biosTab === tab
                    ? 'bg-cyan-500 text-[#070b17]'
                    : 'text-cyan-300/80 hover:text-white hover:bg-cyan-950/60'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Cuerpo UEFI */}
          <div className="grid grid-cols-1 lg:grid-cols-12 p-5 gap-5 min-h-[340px]">
            <div className="lg:col-span-8 space-y-4">
              {biosTab === 'Main' && (
                <div className="space-y-3 text-xs">
                  <div className="text-cyan-300 font-bold border-b border-cyan-500/20 pb-1">
                    System Overview & Hardware Telemetry
                  </div>
                  <div className="grid grid-cols-2 gap-3 bg-[#070b17] p-4 rounded-lg border border-cyan-500/20">
                    <div className="text-zinc-400">UEFI Version:</div>
                    <div className="text-zinc-100">SF-2.40.12 x64</div>
                    <div className="text-zinc-400">M.2_1 NVMe Slot:</div>
                    <div className={bios.nvmeDetected ? 'text-emerald-400' : 'text-rose-400'}>
                      {bios.nvmeDetected ? 'Samsung 980 PRO 1TB (Healthy)' : 'ERROR: No NVMe device detected'}
                    </div>
                    <div className="text-zinc-400">CPU Package Temp:</div>
                    <div className={bios.cpuTempC >= 85 ? 'text-rose-400 font-bold' : 'text-emerald-400'}>
                      {bios.cpuTempC}°C {bios.cpuTempC >= 85 ? '[CRITICAL OVERHEAT]' : '[NORMAL]'}
                    </div>
                    <div className="text-zinc-400">Fan Control Profile:</div>
                    <div className="text-cyan-300">{bios.fanProfile}</div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      onClick={() => updateBios({ cpuTempC: bios.cpuTempC >= 85 ? 44 : 92, saved: false })}
                      className="px-3 py-1.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs cursor-pointer"
                    >
                      {bios.cpuTempC >= 85 ? 'Reparar Disipador (44°C)' : 'Simular Sobrecalentamiento (92°C)'}
                    </button>
                    <button
                      onClick={() => updateBios({ nvmeDetected: !bios.nvmeDetected, saved: false })}
                      className="px-3 py-1.5 rounded bg-purple-500/15 border border-purple-500/40 text-purple-300 text-xs cursor-pointer"
                    >
                      {bios.nvmeDetected ? 'Simular Falla NVMe' : 'Reasentar Unidad NVMe'}
                    </button>
                  </div>
                </div>
              )}

              {biosTab === 'Advanced' && (
                <div className="space-y-3 text-xs">
                  <div className="text-cyan-300 font-bold border-b border-cyan-500/20 pb-1">
                    CPU & Platform Virtualization
                  </div>
                  <div className="flex items-center justify-between p-3 bg-[#070b17] rounded-lg border border-cyan-500/20">
                    <div>
                      <div className="text-zinc-100 font-semibold">Intel Virtualization Technology (VT-x / AMD-V)</div>
                      <div className="text-zinc-400 text-[11px]">Requerido para Hyper-V, WSL2, Docker y máquinas virtuales.</div>
                    </div>
                    <button
                      onClick={() => updateBios({ vtEnabled: !bios.vtEnabled, saved: false })}
                      className={`px-3 py-1 rounded font-bold cursor-pointer ${
                        bios.vtEnabled ? 'bg-emerald-600 text-white' : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      [{bios.vtEnabled ? 'Enabled' : 'Disabled'}]
                    </button>
                  </div>

                  <div className="flex items-center justify-between p-3 bg-[#070b17] rounded-lg border border-cyan-500/20">
                    <div>
                      <div className="text-zinc-100 font-semibold">CPU Fan Profile</div>
                      <div className="text-zinc-400 text-[11px]">Curva de ventilación del disipador.</div>
                    </div>
                    <select
                      value={bios.fanProfile}
                      onChange={(e) =>
                        updateBios({
                          fanProfile: e.target.value as 'Silent' | 'Balanced' | 'Turbo',
                          cpuTempC: e.target.value === 'Turbo' ? Math.min(bios.cpuTempC, 42) : bios.cpuTempC,
                          saved: false,
                        })
                      }
                      className="bg-[#0b1021] border border-cyan-500/40 text-cyan-200 px-2.5 py-1 rounded text-xs"
                    >
                      <option value="Silent">Silent</option>
                      <option value="Balanced">Balanced</option>
                      <option value="Turbo">Turbo</option>
                    </select>
                  </div>
                </div>
              )}

              {biosTab === 'Security' && (
                <div className="space-y-3 text-xs">
                  <div className="text-cyan-300 font-bold border-b border-cyan-500/20 pb-1">
                    Platform Security (Windows 11 Compliance)
                  </div>
                  <div className="flex items-center justify-between p-3 bg-[#070b17] rounded-lg border border-cyan-500/20">
                    <div>
                      <div className="text-zinc-100 font-semibold flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-cyan-400" />
                        PTT / fTPM 2.0 Security Device
                      </div>
                      <div className="text-zinc-400 text-[11px]">Obligatorio para Windows 11 y cifrado BitLocker.</div>
                    </div>
                    <button
                      onClick={() => updateBios({ tpmEnabled: !bios.tpmEnabled, saved: false })}
                      className={`px-3 py-1 rounded font-bold cursor-pointer ${
                        bios.tpmEnabled ? 'bg-emerald-600 text-white' : 'bg-rose-600/80 text-white'
                      }`}
                    >
                      [{bios.tpmEnabled ? 'Enabled' : 'Disabled'}]
                    </button>
                  </div>

                  <div className="flex items-center justify-between p-3 bg-[#070b17] rounded-lg border border-cyan-500/20">
                    <div>
                      <div className="text-zinc-100 font-semibold flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-purple-400" />
                        UEFI Secure Boot
                      </div>
                      <div className="text-zinc-400 text-[11px]">Verifica firmas digitales del gestor de arranque.</div>
                    </div>
                    <button
                      onClick={() => updateBios({ secureBootEnabled: !bios.secureBootEnabled, saved: false })}
                      className={`px-3 py-1 rounded font-bold cursor-pointer ${
                        bios.secureBootEnabled ? 'bg-emerald-600 text-white' : 'bg-rose-600/80 text-white'
                      }`}
                    >
                      [{bios.secureBootEnabled ? 'Enabled' : 'Disabled'}]
                    </button>
                  </div>
                </div>
              )}

              {biosTab === 'Boot' && (
                <div className="space-y-3 text-xs">
                  <div className="text-cyan-300 font-bold border-b border-cyan-500/20 pb-1">
                    Boot Option Priorities (Orden de Arranque)
                  </div>
                  <div className="space-y-2">
                    {bios.bootOrder.map((dev, idx) => (
                      <div
                        key={dev}
                        className={`flex items-center justify-between p-3 rounded-lg border ${
                          idx === 0
                            ? 'bg-cyan-500/15 border-cyan-400 text-cyan-100'
                            : 'bg-[#070b17] border-cyan-500/20 text-zinc-300'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-cyan-400 font-bold">Boot Option #{idx + 1}</span>
                          <span>{dev}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => moveBootItem(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 rounded bg-[#0b1021] border border-cyan-500/30 hover:bg-cyan-600 hover:text-white disabled:opacity-25 cursor-pointer"
                            title="Subir prioridad"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => moveBootItem(idx, 1)}
                            disabled={idx === bios.bootOrder.length - 1}
                            className="p-1 rounded bg-[#0b1021] border border-cyan-500/30 hover:bg-cyan-600 hover:text-white disabled:opacity-25 cursor-pointer"
                            title="Bajar prioridad"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {biosTab === 'Exit' && (
                <div className="space-y-4 text-xs">
                  <div className="text-cyan-300 font-bold border-b border-cyan-500/20 pb-1">
                    Save & Exit Options
                  </div>
                  <button
                    onClick={() =>
                      updateBios({ saved: true, lastSavedAt: new Date().toLocaleTimeString('es-ES') })
                    }
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer transition"
                  >
                    <Save className="w-4 h-4" />
                    F10 — Save Changes and Reset (Guardar Configuración UEFI)
                  </button>
                  {bios.saved && bios.lastSavedAt && (
                    <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">
                      [OK] Cambios guardados en NVRAM a las {bios.lastSavedAt}.
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Panel lateral de diagnóstico UEFI */}
            <div className="lg:col-span-4 bg-[#070b17] border border-cyan-500/25 rounded-lg p-4 text-xs flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="text-cyan-400 font-bold uppercase">Resumen de Estado UEFI</div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">1er Arranque:</span>
                  <span className={bios.bootOrder[0]?.startsWith('NVMe0') ? 'text-emerald-400' : 'text-amber-400'}>
                    {bios.bootOrder[0]?.split(':')[0]}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">VT-x / AMD-V:</span>
                  <span className={bios.vtEnabled ? 'text-emerald-400' : 'text-zinc-500'}>
                    {bios.vtEnabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">TPM 2.0:</span>
                  <span className={bios.tpmEnabled ? 'text-emerald-400' : 'text-rose-400'}>
                    {bios.tpmEnabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Secure Boot:</span>
                  <span className={bios.secureBootEnabled ? 'text-emerald-400' : 'text-rose-400'}>
                    {bios.secureBootEnabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">NVRAM Guardada:</span>
                  <span className={bios.saved ? 'text-emerald-400' : 'text-amber-400'}>
                    {bios.saved ? 'Sí' : 'Cambios sin guardar'}
                  </span>
                </div>
              </div>

              <button
                onClick={() =>
                  updateBios({ saved: true, lastSavedAt: new Date().toLocaleTimeString('es-ES') })
                }
                className="w-full py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <Save className="w-4 h-4" />
                Save & Exit (F10)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
