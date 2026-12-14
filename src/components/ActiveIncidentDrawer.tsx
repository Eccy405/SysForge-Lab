import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  HelpCircle,
  ShieldCheck,
  Ticket,
  Timer,
  XCircle,
  Zap,
} from 'lucide-react';
import { useLab } from '../context/LabContext';
import { TICKETS } from '../data/tickets';
import type { ModuleId } from '../types/lab';

interface ActiveIncidentDrawerProps {
  activeModule: ModuleId;
  onNavigate: (mod: ModuleId) => void;
}

function formatMmSs(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const ActiveIncidentDrawer: React.FC<ActiveIncidentDrawerProps> = ({
  activeModule,
  onNavigate,
}) => {
  const { state, completeActiveTicket, validateActiveChaos } = useLab();
  const [isOpen, setIsOpen] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [ticketFeedback, setTicketFeedback] = useState<{ ok: boolean; details: string } | null>(null);
  const [chaosFeedback, setChaosFeedback] = useState<{
    ok: boolean;
    results: { id: string; label: string; ok: boolean; detail: string }[];
  } | null>(null);

  const activeTicket = TICKETS.find((t) => t.id === state.activeTicketId) ?? null;
  const activeChaos = state.activeChaos;
  const incidentKey = activeTicket?.id || activeChaos?.id || null;

  // Contraer automáticamente al cambiar de pestaña para no tapar la Terminal ni Admin
  useEffect(() => {
    setIsOpen(false);
  }, [activeModule]);

  // Limpiar pista y feedback si cambia el incidente activo
  useEffect(() => {
    setShowHint(false);
    setTicketFeedback(null);
    setChaosFeedback(null);
  }, [incidentKey]);

  // Cerrar rápido con tecla Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  // Reloj SLA en vivo para Modo Caos
  useEffect(() => {
    if (!activeChaos) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [activeChaos]);

  if (!activeTicket && !activeChaos) return null;

  const isChaos = Boolean(activeChaos);
  const elapsedSec = activeChaos
    ? Math.max(0, Math.floor((nowMs - activeChaos.startedAt) / 1000))
    : 0;
  const remainingSla =
    activeChaos?.slaSeconds !== null && activeChaos?.slaSeconds !== undefined
      ? Math.max(0, activeChaos.slaSeconds - elapsedSec)
      : null;

  const handleValidate = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isChaos) {
      const res = validateActiveChaos();
      setChaosFeedback(res);
      setIsOpen(true);
    } else {
      const res = completeActiveTicket();
      setTicketFeedback(res);
      setIsOpen(true);
    }
  };

  const priorityBadge = (p: string) => {
    if (p === 'Crítica') return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
    if (p === 'Alta') return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
    return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30';
  };

  return (
    <div
      className={`relative border-t ${
        isChaos
          ? 'bg-rose-950/40 border-rose-500/40'
          : 'bg-purple-950/35 border-purple-500/35'
      }`}
    >
      {/* Barra superior persistente clickeable */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => setIsOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsOpen((v) => !v);
          }
        }}
        className="max-w-[1600px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs cursor-pointer select-none hover:bg-white/[0.02] transition"
      >
        <div className="flex items-center gap-2 min-w-0">
          {isChaos ? (
            <>
              <Flame className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="font-mono font-bold text-rose-300 shrink-0">MODO CAOS</span>
              <span className="text-zinc-100 truncate font-medium">{activeChaos!.title}</span>
              <span className="hidden md:inline-flex items-center gap-1 font-mono text-[11px] px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-200 shrink-0">
                <Timer className="w-3 h-3" />
                {remainingSla !== null
                  ? `SLA ${formatMmSs(remainingSla)}`
                  : formatMmSs(elapsedSec)}
              </span>
            </>
          ) : (
            <>
              <Ticket className="w-4 h-4 text-purple-400 shrink-0" />
              <span className="font-mono font-bold text-purple-300 shrink-0">
                [{activeTicket!.code}]
              </span>
              <span className="text-zinc-100 truncate font-medium">{activeTicket!.title}</span>
              <span className="hidden md:inline font-mono text-[11px] text-cyan-400 shrink-0">
                • {activeTicket!.affectedHost}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen((v) => !v);
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer transition ${
              isChaos
                ? 'bg-[#09090b] border-rose-500/40 text-rose-200 hover:bg-rose-500/20'
                : 'bg-[#09090b] border-purple-500/40 text-purple-200 hover:bg-purple-500/20'
            }`}
          >
            {isOpen ? (
              <>
                Ocultar <ChevronUp className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                Ver detalles <ChevronDown className="w-3.5 h-3.5" />
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleValidate}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold cursor-pointer transition"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {isChaos ? 'Validar Caos' : 'Validar Ticket'}
          </button>
        </div>
      </div>

      {/* Ventana desplegable overlay fija sin alterar el scroll del contenido inferior */}
      {isOpen && (
        <div
          className={`absolute left-0 right-0 top-full z-40 shadow-2xl border-b-2 backdrop-blur-md ${
            isChaos
              ? 'bg-[#12101c]/98 border-rose-500/60'
              : 'bg-[#12101c]/98 border-purple-500/60'
          }`}
        >
          <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-4 space-y-4">
            {/* Encabezado de la ventana */}
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#272238]">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                  {isChaos ? (
                    <>
                      <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold uppercase">
                        {activeChaos!.difficulty}
                      </span>
                      <span className="text-amber-300">
                        {activeChaos!.faultIds.length} fallo(s) simultáneo(s)
                      </span>
                      <span className="text-zinc-500">•</span>
                      <span
                        className={`inline-flex items-center gap-1 font-bold ${
                          remainingSla !== null && remainingSla < 120
                            ? 'text-rose-400'
                            : 'text-cyan-300'
                        }`}
                      >
                        <Timer className="w-3.5 h-3.5" />
                        {remainingSla !== null
                          ? `SLA restante: ${formatMmSs(remainingSla)}`
                          : `Tiempo transcurrido: ${formatMmSs(elapsedSec)}`}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-purple-400 font-bold">{activeTicket!.code}</span>
                      <span className="text-zinc-600">•</span>
                      <span className="text-cyan-400">{activeTicket!.category}</span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${priorityBadge(
                          activeTicket!.priority
                        )}`}
                      >
                        Prioridad {activeTicket!.priority}
                      </span>
                    </>
                  )}
                </div>
                <h2 className="text-sm sm:text-base font-bold text-zinc-50">
                  {isChaos ? activeChaos!.title : activeTicket!.title}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onNavigate(isChaos ? 'chaos' : 'tickets');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#09090b] hover:bg-white/5 border border-[#2d2642] text-zinc-300 hover:text-white text-xs font-medium cursor-pointer transition"
                >
                  {isChaos ? 'Ir a Telemetry' : 'Ir a Tickets'}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleValidate}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer transition"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {isChaos ? 'Validar Caos' : 'Validar Ticket'}
                </button>
              </div>
            </div>

            {/* Metadatos y Síntomas */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-4 space-y-2 text-xs font-mono">
                <div className="p-3 rounded-lg bg-[#09090b] border border-[#272238]">
                  <span className="text-[10px] uppercase text-zinc-500 block">
                    {isChaos ? 'Alcance del Incidente' : 'Usuario Afectado'}
                  </span>
                  <span className="text-zinc-100 font-semibold">
                    {isChaos ? 'Infraestructura Corporativa (Producción)' : activeTicket!.affectedUser}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-[#09090b] border border-[#272238]">
                  <span className="text-[10px] uppercase text-zinc-500 block">
                    Equipos / Nodos Involucrados
                  </span>
                  <span className="text-cyan-300 font-semibold">
                    {isChaos ? 'SRV-CORE / GW-CORP-01 / Estaciones LAN' : activeTicket!.affectedHost}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-8 bg-[#09090b] border border-[#272238] rounded-xl p-3.5 space-y-2">
                <div className="text-[10px] font-mono uppercase text-zinc-400">
                  Síntomas Reportados
                </div>
                {isChaos ? (
                  <div className="space-y-1.5">
                    {activeChaos!.symptoms.map((sym, idx) => (
                      <div key={idx} className="text-xs text-zinc-200 flex items-start gap-2">
                        <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <span>{sym}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">
                    {activeTicket!.symptom}
                  </p>
                )}

                {/* Pista opcional oculta por defecto */}
                <div className="pt-2 border-t border-[#1e1a2d]">
                  <button
                    type="button"
                    onClick={() => setShowHint((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs text-amber-400 hover:text-amber-300 font-medium cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    {showHint ? 'Ocultar pista' : 'Mostrar pista'}
                  </button>
                  {showHint && (
                    <div className="mt-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
                      {isChaos
                        ? 'Revisa el panel Telemetry Watch para ver qué servicios, puertos, contenedores, rutas o scripts tienen alertas activas; apóyate en ufw status, docker ps -a, curl -I, ip route y crontab -l.'
                        : activeTicket!.hint}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Resultado de validación inline */}
            {ticketFeedback && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                  ticketFeedback.ok
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                    : 'bg-rose-500/15 border-rose-500/50 text-rose-200'
                }`}
              >
                {ticketFeedback.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-bold mr-1.5">
                    {ticketFeedback.ok ? '¡Ticket resuelto!' : 'Aún pendiente:'}
                  </span>
                  <span>{ticketFeedback.details}</span>
                </div>
              </div>
            )}

            {chaosFeedback && (
              <div
                className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                  chaosFeedback.ok
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                    : 'bg-rose-500/15 border-rose-500/50 text-rose-200'
                }`}
              >
                <div className="font-bold flex items-center gap-2">
                  {chaosFeedback.ok ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ¡Incidente de Modo Caos resuelto!
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 text-rose-400" />
                      Estado de los fallos inyectados:
                    </>
                  )}
                </div>
                <div className="font-mono text-[11px] space-y-0.5">
                  {chaosFeedback.results.map((r) => (
                    <div key={r.id} className={r.ok ? 'text-emerald-300' : 'text-rose-300'}>
                      {r.ok ? '✓' : '✗'} [{r.label}] — {r.detail}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="text-[10px] font-mono text-zinc-500 text-right">
              Pulsa <kbd className="px-1.5 py-0.5 rounded bg-[#09090b] border border-[#272238] text-zinc-300">Esc</kbd> o haz clic en el banner superior para cerrar.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
