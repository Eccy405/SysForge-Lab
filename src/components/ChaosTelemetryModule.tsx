import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Flame,
  Play,
  ShieldCheck,
  Timer,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import { useLab } from '../context/LabContext';
import type { ChaosDifficulty, ModuleId } from '../types/lab';

interface ChaosTelemetryModuleProps {
  onNavigate: (mod: ModuleId) => void;
}

export const ChaosTelemetryModule: React.FC<ChaosTelemetryModuleProps> = ({ onNavigate }) => {
  const { state, progress, startChaosMode, validateActiveChaos, abandonChaosMode } = useLab();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [validationResult, setValidationResult] = useState<{
    ok: boolean;
    results: { id: string; label: string; ok: boolean; detail: string }[];
  } | null>(null);

  useEffect(() => {
    if (!state.activeChaos) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [state.activeChaos]);

  const stats = progress.chaosStats || {
    totalSolved: 0,
    currentStreak: 0,
    bestStreak: 0,
    bestSlaSeconds: null,
  };

  // ==================== TELEMETRY WATCH: ALERTAS ACTIVAS ====================
  const alerts: { severity: 'critical' | 'warn'; title: string; detail: string; module: ModuleId }[] = [];

  for (const svc of Object.values(state.services)) {
    if (svc.status === 'stopped') {
      alerts.push({
        severity: 'critical',
        title: `Servicio caído: ${svc.name}`,
        detail: `${svc.linuxUnit} (puerto ${svc.port}) en estado STOPPED.`,
        module: 'admin',
      });
    }
  }
  for (const vh of state.nginxVhosts) {
    if (!vh.sslValid || vh.needsReload) {
      alerts.push({
        severity: 'warn',
        title: `SSL / Nginx: ${vh.serverName}`,
        detail: !vh.sslValid ? `Certificado expiró el ${vh.sslExpiresAt}.` : 'Requiere reload de Nginx.',
        module: 'admin',
      });
    }
  }
  for (const p of state.linuxPartitions) {
    const pct = Math.round((p.usedGb / p.sizeGb) * 100);
    if (pct >= 85) {
      alerts.push({
        severity: 'critical',
        title: `Partición ${p.mount} al ${pct}%`,
        detail: `${p.usedGb.toFixed(1)}G / ${p.sizeGb}G usados en SRV-CORE.`,
        module: 'terminal',
      });
    }
  }
  if (state.raid.state !== 'clean') {
    alerts.push({
      severity: 'critical',
      title: `RAID-1 ${state.raid.device} ${state.raid.state.toUpperCase()}`,
      detail: 'Redundancia comprometida. Reemplaza el disco fallido y completa Resync.',
      module: 'admin',
    });
  }
  if (!state.vpnTunnelUp) {
    alerts.push({
      severity: 'critical',
      title: 'Túnel VPN Site-to-Site (wg0) Caído',
      detail: 'Sin conectividad hacia Sucursal Norte (192.168.20.0/24).',
      module: 'topology',
    });
  }
  for (const c of state.containers) {
    if (c.status !== 'Up') {
      alerts.push({
        severity: 'critical',
        title: `Contenedor Docker: ${c.name} (${c.status})`,
        detail: `Puerto ${c.port}/tcp no disponible.`,
        module: 'admin',
      });
    }
  }
  for (const j of state.cronJobs) {
    if (j.lastExitCode !== 0) {
      alerts.push({
        severity: 'warn',
        title: `Cron Fallido: ${j.scriptPath}`,
        detail: `exit=${j.lastExitCode} (${j.permissions}).`,
        module: 'admin',
      });
    }
  }
  if (!state.haProxy.keepalivedActive || state.haProxy.vipOwner === 'none') {
    alerts.push({
      severity: 'critical',
      title: `HAProxy VIP ${state.haProxy.vip} Caída`,
      detail: 'Keepalived VRRP inactivo o sin nodo propietario.',
      module: 'admin',
    });
  }
  if (state.redis.oomError) {
    alerts.push({
      severity: 'critical',
      title: 'Redis OOM (maxmemory llena)',
      detail: `Política ${state.redis.policy} bloqueando escrituras.`,
      module: 'admin',
    });
  }
  for (const dep of state.k8s.deployments) {
    if (dep.status !== 'Running' || dep.badVersion500) {
      alerts.push({
        severity: 'critical',
        title: `K8s Deployment: ${dep.name}`,
        detail: dep.badVersion500 ? 'Errores 500 masivos (requiere rollback).' : `Estado: ${dep.status}.`,
        module: 'admin',
      });
    }
  }
  if (Math.abs(state.security.ntpOffsetSeconds) > 5) {
    alerts.push({
      severity: 'warn',
      title: `Clock Skew NTP (${state.security.ntpOffsetSeconds}s)`,
      detail: 'Desfase de reloj afectando Kerberos/TLS.',
      module: 'terminal',
    });
  }
  if (state.enterpriseNetStorage.tmpInodePercent >= 90) {
    alerts.push({
      severity: 'critical',
      title: `Inodos /tmp al ${state.enterpriseNetStorage.tmpInodePercent}%`,
      detail: 'Ejecuta df -i y limpia /tmp/session-spam.',
      module: 'terminal',
    });
  }

  const slaHealth = Math.max(0, 100 - alerts.length * 15);
  const activeChaos = state.activeChaos;
  const elapsedSec = activeChaos ? Math.max(0, Math.floor((nowMs - activeChaos.startedAt) / 1000)) : 0;
  const remainingSla =
    activeChaos?.slaSeconds !== null && activeChaos?.slaSeconds !== undefined
      ? Math.max(0, activeChaos.slaSeconds - elapsedSec)
      : null;

  const formatMmSs = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleLaunch = (diff: ChaosDifficulty) => {
    setValidationResult(null);
    startChaosMode(diff);
  };

  const handleValidateChaos = () => {
    const res = validateActiveChaos();
    setValidationResult(res);
  };

  return (
    <div className="space-y-5">
      {/* ==================== TELEMETRY WATCH ==================== */}
      <div className="bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#272238]">
          <div>
            <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
              <Activity className="w-5 h-5 text-cyan-400" />
              Telemetry Watch — Monitoreo SLA en Tiempo Real
            </h2>
            <p className="text-xs text-zinc-400">
              Observabilidad centralizada de servicios, SSL, discos, contenedores Docker, RAID y túnel VPN.
            </p>
          </div>
          <div className="flex items-center gap-3 font-mono text-xs">
            <span
              className={`px-3 py-1 rounded-full font-bold border ${
                slaHealth === 100
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : slaHealth >= 70
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                  : 'bg-rose-500/20 border-rose-500/50 text-rose-300'
              }`}
            >
              SLA Salud: {slaHealth}%
            </span>
            <span className="text-zinc-400">Alertas activas: {alerts.length}</span>
          </div>
        </div>

        {alerts.length === 0 ? (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>
              <strong>Todos los sistemas nominales (100% Uptime).</strong> Ningún servicio, disco, certificado SSL, contenedor o enlace VPN presenta alertas.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {alerts.map((a, idx) => (
              <button
                key={idx}
                onClick={() => onNavigate(a.module)}
                className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                  a.severity === 'critical'
                    ? 'bg-rose-500/10 border-rose-500/50 hover:border-rose-400'
                    : 'bg-amber-500/10 border-amber-500/40 hover:border-amber-400'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-zinc-100 mb-1">
                  <AlertTriangle
                    className={`w-4 h-4 shrink-0 ${
                      a.severity === 'critical' ? 'text-rose-400' : 'text-amber-400'
                    }`}
                  />
                  {a.title}
                </div>
                <div className="text-[11px] font-mono text-zinc-300">{a.detail}</div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ==================== MODO CAOS INFINITO ==================== */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 bg-[#12101c] border border-purple-500/40 rounded-xl p-5 space-y-5 glow-purple">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#272238]">
            <div>
              <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                <Flame className="w-5 h-5 text-purple-400" />
                Modo Caos — Generador Infinito de Incidentes
              </h2>
              <p className="text-xs text-zinc-400">
                Inyecta fallos aleatorios reales en la infraestructura y resuélvelos sin guión usando tus herramientas.
              </p>
            </div>
            {activeChaos && (
              <div className="flex items-center gap-2 font-mono text-xs">
                <Timer className="w-4 h-4 text-amber-400" />
                {remainingSla !== null ? (
                  <span className={remainingSla < 120 ? 'text-rose-400 font-bold' : 'text-amber-300 font-bold'}>
                    SLA Restante: {formatMmSs(remainingSla)}
                  </span>
                ) : (
                  <span className="text-cyan-300">Tiempo: {formatMmSs(elapsedSec)}</span>
                )}
              </div>
            )}
          </div>

          {/* Selector de dificultad */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                id: 'normal' as ChaosDifficulty,
                title: 'Normal',
                desc: '1 fallo aleatorio real',
                accent: 'border-emerald-500/40 hover:border-emerald-400 text-emerald-300',
              },
              {
                id: 'hard' as ChaosDifficulty,
                title: 'Difícil',
                desc: '2 fallos combinados',
                accent: 'border-amber-500/40 hover:border-amber-400 text-amber-300',
              },
              {
                id: 'crisis' as ChaosDifficulty,
                title: 'Crisis Total',
                desc: '3 fallos + Reloj SLA 8 min',
                accent: 'border-rose-500/50 hover:border-rose-400 text-rose-300',
              },
            ].map((d) => (
              <button
                key={d.id}
                onClick={() => handleLaunch(d.id)}
                className={`p-4 rounded-xl bg-[#09090b] border text-left transition cursor-pointer ${d.accent}`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-sm">{d.title}</span>
                  <Play className="w-4 h-4" />
                </div>
                <div className="text-xs text-zinc-400">{d.desc}</div>
              </button>
            ))}
          </div>

          {/* Incidente Caos Activo */}
          {activeChaos && (
            <div className="bg-[#09090b] border border-purple-500/40 rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold text-purple-300 uppercase">
                  {activeChaos.title}
                </span>
                <button
                  onClick={abandonChaosMode}
                  className="text-[11px] font-mono text-zinc-500 hover:text-rose-400 cursor-pointer"
                >
                  Abortar (reinicia racha)
                </button>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-mono text-zinc-400 uppercase">
                  Síntomas Reportados por Monitoreo:
                </div>
                {activeChaos.symptoms.map((sym, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-lg bg-[#12101c] border border-[#241f35] text-xs text-zinc-200 flex items-start gap-2"
                  >
                    <Zap className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>{sym}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  onClick={() => onNavigate('terminal')}
                  className="px-3.5 py-2 rounded-lg bg-[#12101c] hover:bg-cyan-600/20 border border-cyan-500/40 text-cyan-300 text-xs font-semibold cursor-pointer transition"
                >
                  Ir a Terminal
                </button>
                <button
                  onClick={() => onNavigate('admin')}
                  className="px-3.5 py-2 rounded-lg bg-[#12101c] hover:bg-purple-600/20 border border-purple-500/40 text-purple-300 text-xs font-semibold cursor-pointer transition"
                >
                  Ir a Consola Admin
                </button>
                <button
                  onClick={handleValidateChaos}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer transition ml-auto"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Validar Recuperación Caos
                </button>
              </div>
            </div>
          )}

          {/* Resultado de validación */}
          {validationResult && (
            <div
              className={`p-4 rounded-xl border text-xs space-y-2 ${
                validationResult.ok
                  ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-200'
                  : 'bg-rose-500/10 border-rose-500/50 text-rose-200'
              }`}
            >
              <div className="font-bold flex items-center gap-2">
                {validationResult.ok ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ¡Incidente de Modo Caos Resuelto! Racha incrementada.
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-rose-400" />
                    Aún quedan fallos activos en la infraestructura:
                  </>
                )}
              </div>
              <div className="space-y-1 font-mono text-[11px]">
                {validationResult.results.map((r) => (
                  <div key={r.id} className={r.ok ? 'text-emerald-300' : 'text-rose-300'}>
                    {r.ok ? '✓' : '✗'} [{r.label}] — {r.detail}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Estadísticas de Modo Caos */}
        <aside className="xl:col-span-4 bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-4">
          <div className="pb-3 border-b border-[#272238]">
            <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              Estadísticas de Modo Caos
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Guardadas automáticamente en <code className="text-cyan-300">localStorage</code> junto a tus 32 tickets.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 font-mono">
            <div className="p-3.5 rounded-xl bg-[#09090b] border border-[#272238]">
              <div className="text-[10px] text-zinc-500 uppercase">Total Resueltos</div>
              <div className="text-xl font-bold text-cyan-300 mt-1">{stats.totalSolved}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#09090b] border border-[#272238]">
              <div className="text-[10px] text-zinc-500 uppercase">Racha Actual</div>
              <div className="text-xl font-bold text-purple-400 mt-1">{stats.currentStreak}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#09090b] border border-[#272238]">
              <div className="text-[10px] text-zinc-500 uppercase">Mejor Racha</div>
              <div className="text-xl font-bold text-emerald-400 mt-1">{stats.bestStreak}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#09090b] border border-[#272238]">
              <div className="text-[10px] text-zinc-500 uppercase">Mejor Tiempo</div>
              <div className="text-xl font-bold text-amber-300 mt-1">
                {stats.bestSlaSeconds !== null ? formatMmSs(stats.bestSlaSeconds) : '—'}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
