import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  HelpCircle,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  Ticket,
  Upload,
  XCircle,
} from 'lucide-react';
import { getTechnicalRank, useLab } from '../context/LabContext';
import { TICKETS } from '../data/tickets';
import type { ModuleId } from '../types/lab';

interface TicketCenterModuleProps {
  onNavigate: (mod: ModuleId) => void;
}

type ActFilter = 'all' | 'act1_3' | 'act4' | 'act5' | 'act6' | 'act7' | 'act8';

const ACT_TABS: { id: ActFilter; label: string; min: number; max: number }[] = [
  { id: 'all', label: 'Todos (100)', min: 1, max: 100 },
  { id: 'act1_3', label: 'Acto I–III (1–42)', min: 1, max: 42 },
  { id: 'act4', label: 'Acto IV: Red & ID (43–54)', min: 43, max: 54 },
  { id: 'act5', label: 'Acto V: Storage & PG (55–66)', min: 55, max: 66 },
  { id: 'act6', label: 'Acto VI: HA & WAF (67–78)', min: 67, max: 78 },
  { id: 'act7', label: 'Acto VII: K8s & CI/CD (79–90)', min: 79, max: 90 },
  { id: 'act8', label: 'Acto VIII: Crisis SRE (91–100)', min: 91, max: 100 },
];

const PAGE_SIZE = 10;

export const TicketCenterModule: React.FC<TicketCenterModuleProps> = ({ onNavigate }) => {
  const {
    state,
    progress,
    loadTicket,
    resetLab,
    completeActiveTicket,
    exportProgressJson,
    importProgressJson,
  } = useLab();

  const [selectedId, setSelectedId] = useState<string>(state.activeTicketId || TICKETS[0].id);
  const [actFilter, setActFilter] = useState<ActFilter>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'done'>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [showHint, setShowHint] = useState(false);
  const [validationFeedback, setValidationFeedback] = useState<{
    ok: boolean;
    details: string;
  } | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const completedCount = Object.keys(progress.completed).length;
  const rank = getTechnicalRank(completedCount);
  const selectedTicket = TICKETS.find((t) => t.id === selectedId) ?? TICKETS[0];
  const isLoaded = state.activeTicketId === selectedTicket.id;
  const completedRecord = progress.completed[selectedTicket.id];

  const filteredTickets = useMemo(() => {
    const actCfg = ACT_TABS.find((a) => a.id === actFilter) || ACT_TABS[0];
    const q = search.trim().toLowerCase();
    return TICKETS.filter((tk, idx) => {
      const num = idx + 1;
      if (num < actCfg.min || num > actCfg.max) return false;
      const done = Boolean(progress.completed[tk.id]);
      if (statusFilter === 'pending' && done) return false;
      if (statusFilter === 'done' && !done) return false;
      if (priorityFilter !== 'ALL' && tk.priority !== priorityFilter) return false;
      if (q) {
        return (
          tk.code.toLowerCase().includes(q) ||
          tk.title.toLowerCase().includes(q) ||
          tk.category.toLowerCase().includes(q) ||
          tk.symptom.toLowerCase().includes(q) ||
          String(num) === q
        );
      }
      return true;
    });
  }, [actFilter, statusFilter, priorityFilter, search, progress.completed]);

  const totalPages = Math.max(1, Math.ceil(filteredTickets.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageTickets = filteredTickets.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleLoad = (id: string) => {
    setSelectedId(id);
    setShowHint(false);
    setValidationFeedback(null);
    loadTicket(id);
  };

  const handleValidate = () => {
    const res = completeActiveTicket();
    setValidationFeedback(res);
  };

  const handleExport = () => {
    const json = exportProgressJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sysforge-lab-progreso-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importProgressJson(String(reader.result || ''));
      setImportMsg(res.message);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const priorityBadge = (p: string) => {
    if (p === 'Crítica') return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
    if (p === 'Alta') return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
    return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30';
  };

  return (
    <div className="space-y-4">
      {/* Barra superior de progreso y persistencia JSON */}
      <div className="bg-[#12101c] border border-[#272238] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-2.5 rounded-xl bg-purple-600/20 border border-purple-500/40">
            <Award className="w-6 h-6 text-purple-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className={`text-sm font-bold ${rank.color}`}>{rank.title}</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#09090b] border border-[#272238] text-zinc-300">
                {rank.level}
              </span>
            </div>
            <div className="text-xs text-zinc-400 mt-0.5 font-mono">
              Progreso: <strong className="text-zinc-100">{completedCount}/{TICKETS.length}</strong> tickets cerrados (
              {Math.round((completedCount / TICKETS.length) * 100)}%)
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#09090b] hover:bg-purple-600/20 border border-[#272238] hover:border-purple-500/40 text-xs text-zinc-200 font-medium cursor-pointer transition"
          >
            <Download className="w-3.5 h-3.5 text-purple-400" />
            Exportar JSON
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#09090b] hover:bg-cyan-600/20 border border-[#272238] hover:border-cyan-500/40 text-xs text-zinc-200 font-medium cursor-pointer transition"
          >
            <Upload className="w-3.5 h-3.5 text-cyan-400" />
            Importar JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            onClick={() => {
              resetLab();
              setValidationFeedback(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#09090b] hover:bg-amber-600/20 border border-[#272238] text-xs text-zinc-400 hover:text-amber-300 font-medium cursor-pointer transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Lab
          </button>
        </div>
      </div>

      {/* Pestañas por Acto / Especialidad + Filtros */}
      <div className="bg-[#12101c] border border-[#272238] rounded-xl p-3 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {ACT_TABS.map((act) => (
            <button
              key={act.id}
              onClick={() => {
                setActFilter(act.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                actFilter === act.id
                  ? 'bg-purple-600 text-white border-purple-500 glow-purple'
                  : 'bg-[#09090b] border-[#272238] text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {act.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar por ID, título, tecnología o síntoma..."
              className="w-full bg-[#09090b] border border-[#272238] focus:border-purple-500 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 outline-none"
            />
          </div>

          <div className="flex items-center gap-1 text-xs font-mono">
            {([
              { id: 'all', label: 'Todos' },
              { id: 'pending', label: 'Pendientes' },
              { id: 'done', label: 'Resueltos' },
            ] as const).map((st) => (
              <button
                key={st.id}
                onClick={() => {
                  setStatusFilter(st.id);
                  setPage(1);
                }}
                className={`px-2.5 py-1.5 rounded-lg border cursor-pointer ${
                  statusFilter === st.id
                    ? 'bg-cyan-600/25 border-cyan-500 text-cyan-200'
                    : 'bg-[#09090b] border-[#272238] text-zinc-400'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className="bg-[#09090b] border border-[#272238] rounded-lg px-2.5 py-1.5 text-xs font-mono text-zinc-200"
          >
            <option value="ALL">Prioridad: Todas</option>
            <option value="Crítica">Crítica</option>
            <option value="Alta">Alta</option>
            <option value="Media">Media</option>
          </select>
        </div>
      </div>

      {importMsg && (
        <div className="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-xs text-cyan-200 font-mono">
          {importMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Bandeja paginada */}
        <aside className="lg:col-span-5 bg-[#12101c] border border-[#272238] rounded-xl p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between pb-2 border-b border-[#272238]">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-200 flex items-center gap-2">
              <Ticket className="w-4 h-4 text-purple-400" />
              Resultados ({filteredTickets.length})
            </h2>
            <div className="flex items-center gap-1.5 text-xs font-mono text-zinc-400">
              <button
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1 rounded bg-[#09090b] border border-[#272238] disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span>
                {safePage}/{totalPages}
              </span>
              <button
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1 rounded bg-[#09090b] border border-[#272238] disabled:opacity-30 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {pageTickets.map((tk) => {
              const done = Boolean(progress.completed[tk.id]);
              const active = state.activeTicketId === tk.id;
              const selected = selectedTicket.id === tk.id;
              const globalNum = TICKETS.findIndex((x) => x.id === tk.id) + 1;

              return (
                <button
                  key={tk.id}
                  onClick={() => {
                    setSelectedId(tk.id);
                    setShowHint(false);
                    setValidationFeedback(null);
                  }}
                  className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                    selected
                      ? 'bg-purple-600/15 border-purple-500/70 glow-purple'
                      : done
                      ? 'bg-emerald-500/5 border-emerald-500/30 hover:border-emerald-400/50'
                      : 'bg-[#09090b] border-[#241f35] hover:border-purple-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 font-mono text-[11px]">
                      <span className="text-zinc-500">#{String(globalNum).padStart(2, '0')}</span>
                      <span className="text-purple-400 font-bold">{tk.code}</span>
                      <span className={`px-1.5 py-0.5 rounded border text-[10px] ${priorityBadge(tk.priority)}`}>
                        {tk.priority}
                      </span>
                      {active && (
                        <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[10px]">
                          EN CURSO
                        </span>
                      )}
                    </div>
                    {done && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                  </div>
                  <div className="text-xs font-semibold text-zinc-100 leading-snug">{tk.title}</div>
                  <div className="text-[11px] text-zinc-500 mt-1 flex items-center justify-between font-mono">
                    <span className="truncate">{tk.category}</span>
                    <span className="shrink-0 ml-2">{tk.affectedHost}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Detalle del Ticket Seleccionado */}
        <section className="lg:col-span-7 bg-[#12101c] border border-[#272238] rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#272238]">
              <div>
                <div className="flex items-center gap-2 font-mono text-xs mb-1">
                  <span className="text-purple-400 font-bold">{selectedTicket.code}</span>
                  <span className="text-zinc-600">•</span>
                  <span className="text-cyan-400">{selectedTicket.category}</span>
                </div>
                <h1 className="text-lg font-bold text-zinc-50">{selectedTicket.title}</h1>
              </div>
              <span
                className={`text-xs font-mono px-2.5 py-1 rounded-lg border font-semibold ${priorityBadge(
                  selectedTicket.priority
                )}`}
              >
                Prioridad {selectedTicket.priority}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              <div className="p-3 rounded-lg bg-[#09090b] border border-[#272238]">
                <span className="text-zinc-500 block text-[10px] uppercase">Usuario Afectado</span>
                <span className="text-zinc-100 font-semibold">{selectedTicket.affectedUser}</span>
              </div>
              <div className="p-3 rounded-lg bg-[#09090b] border border-[#272238]">
                <span className="text-zinc-500 block text-[10px] uppercase">Equipo / Nodo</span>
                <span className="text-cyan-300 font-semibold">{selectedTicket.affectedHost}</span>
              </div>
            </div>

            <div className="bg-[#09090b] border border-[#272238] rounded-xl p-4 space-y-2">
              <div className="text-[11px] font-mono uppercase text-zinc-400">
                Descripción del Reporte (Síntomas del Usuario)
              </div>
              <p className="text-sm text-zinc-200 leading-relaxed">{selectedTicket.symptom}</p>
            </div>

            <div>
              <button
                onClick={() => setShowHint((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs text-amber-400 hover:text-amber-300 font-medium cursor-pointer"
              >
                <HelpCircle className="w-4 h-4" />
                {showHint ? 'Ocultar pista técnica' : '¿Atascado? Ver pista técnica de diagnóstico'}
              </button>
              {showHint && (
                <div className="mt-2 p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
                  {selectedTicket.hint}
                </div>
              )}
            </div>

            {validationFeedback && (
              <div
                className={`p-4 rounded-xl border text-xs flex items-start gap-2.5 ${
                  validationFeedback.ok
                    ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-200'
                    : 'bg-rose-500/10 border-rose-500/50 text-rose-200'
                }`}
              >
                {validationFeedback.ok ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                )}
                <div>
                  <div className="font-bold mb-0.5">
                    {validationFeedback.ok
                      ? '¡Ticket Validado y Cerrado con Éxito!'
                      : 'Validación Pendiente — Causa Raíz aún activa'}
                  </div>
                  <div>{validationFeedback.details}</div>
                </div>
              </div>
            )}

            {completedRecord && (
              <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs font-mono text-emerald-300 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  Resuelto anteriormente
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {completedRecord.durationSeconds}s
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#272238]">
            <button
              onClick={() => handleLoad(selectedTicket.id)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer transition glow-purple"
            >
              <Play className="w-4 h-4" />
              {isLoaded ? 'Reiniciar Escenario' : 'Cargar Falla en Simulador'}
            </button>

            {isLoaded && (
              <>
                <button
                  onClick={() => onNavigate(selectedTicket.recommendedModule)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#09090b] hover:bg-cyan-600/20 border border-cyan-500/40 text-cyan-300 text-xs font-semibold cursor-pointer transition"
                >
                  Ir al Módulo de Trabajo
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  onClick={handleValidate}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer transition ml-auto"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Validar y Cerrar Ticket
                </button>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
