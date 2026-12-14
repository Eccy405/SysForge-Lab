import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Cpu,
  Flame,
  Network,
  ServerCog,
  ShieldCheck,
  Terminal as TerminalIcon,
  Ticket,
  Wrench,
  XCircle,
} from 'lucide-react';
import { LabProvider, getTechnicalRank, useLab } from './context/LabContext';
import { ManualModule } from './components/ManualModule';
import { WorkshopsModule } from './components/WorkshopsModule';
import { TopologyModule } from './components/TopologyModule';
import { TerminalModule } from './components/TerminalModule';
import { AdminConsoleModule } from './components/AdminConsoleModule';
import { TicketCenterModule } from './components/TicketCenterModule';
import { ChaosTelemetryModule } from './components/ChaosTelemetryModule';
import { TICKETS } from './data/tickets';
import type { ModuleId } from './types/lab';

const NAV_ITEMS: { id: ModuleId; label: string; short: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'tickets', label: `Tickets (${TICKETS.length})`, short: 'Tickets', icon: Ticket },
  { id: 'chaos', label: 'Telemetry & Modo Caos', short: 'Caos', icon: Flame },
  { id: 'topology', label: 'Topología, VLAN & VPN', short: 'Red', icon: Network },
  { id: 'terminal', label: 'Terminal Híbrida', short: 'Terminal', icon: TerminalIcon },
  { id: 'admin', label: 'Consola Admin & DevOps', short: 'Admin', icon: ServerCog },
  { id: 'workshops', label: 'Talleres RJ45 & BIOS', short: 'Talleres', icon: Wrench },
  { id: 'manual', label: 'Manual TI (13 Bloques)', short: 'Manual', icon: BookOpen },
];

const LabShell: React.FC = () => {
  const [activeModule, setActiveModule] = useState<ModuleId>('tickets');
  const [quickToast, setQuickToast] = useState<{ ok: boolean; text: string } | null>(null);
  const { state, progress, completeActiveTicket } = useLab();

  const completedCount = Object.keys(progress.completed).length;
  const rank = getTechnicalRank(completedCount);
  const activeTicket = TICKETS.find((t) => t.id === state.activeTicketId);

  const handleQuickValidate = () => {
    const res = completeActiveTicket();
    setQuickToast({ ok: res.ok, text: res.details });
    setTimeout(() => setQuickToast(null), 6000);
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col">
      {/* Header Principal */}
      <header className="sticky top-0 z-30 bg-[#09090b]/95 backdrop-blur border-b border-[#241f35]">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-600 to-fuchsia-600 flex items-center justify-center shadow-lg shadow-purple-600/30">
              <Cpu className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm sm:text-base tracking-tight text-white">
                  SysForge <span className="text-purple-400">Lab</span>
                </span>
                <span className="hidden sm:inline-block text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-600/20 border border-purple-500/40 text-purple-300">
                  v3.0 L3+ DevOps
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 hidden md:block">
                Academia y Laboratorio Integral de Soporte TI, Redes e Infraestructura
              </p>
            </div>
          </div>

          {/* Telemetría rápida del usuario */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex flex-col items-end font-mono">
              <span className={`text-xs font-bold ${rank.color}`}>{rank.title}</span>
              <span className="text-[10px] text-zinc-400">
                Tickets resueltos: {completedCount}/{TICKETS.length}
              </span>
            </div>
            <div className="w-24 h-2 rounded-full bg-[#1a1628] overflow-hidden hidden md:block border border-[#2d2642]">
              <div
                className="h-full bg-gradient-to-r from-purple-600 to-cyan-400 transition-all duration-300"
                style={{ width: `${(completedCount / TICKETS.length) * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* Barra de navegación de módulos */}
        <div className="border-t border-[#1d182b] bg-[#0e0c16]">
          <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-2 flex items-center gap-1.5 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveModule(item.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                    isActive
                      ? 'bg-purple-600 text-white glow-purple'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-[#171424]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="hidden sm:inline">{item.label}</span>
                  <span className="sm:hidden">{item.short}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Banner de Ticket Activo (visible en todos los módulos) */}
        {activeTicket && (
          <div className="bg-purple-950/35 border-t border-purple-500/30">
            <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono font-bold text-purple-300 shrink-0">
                  [{activeTicket.code}]
                </span>
                <span className="text-zinc-200 truncate font-medium">{activeTicket.title}</span>
                <span className="hidden md:inline font-mono text-[11px] text-cyan-400 shrink-0">
                  • {activeTicket.affectedHost}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {activeModule !== 'tickets' && (
                  <button
                    onClick={() => setActiveModule('tickets')}
                    className="px-2.5 py-1 rounded bg-[#09090b] border border-[#2d2642] text-zinc-300 hover:text-white text-[11px] font-medium cursor-pointer"
                  >
                    Ver Detalle
                  </button>
                )}
                <button
                  onClick={handleQuickValidate}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold cursor-pointer transition"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Validar Ticket
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Banner de Modo Caos Activo */}
        {state.activeChaos && (
          <div className="bg-rose-950/40 border-t border-rose-500/40">
            <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Flame className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="font-mono font-bold text-rose-300 shrink-0">
                  {state.activeChaos.title}
                </span>
                <span className="hidden md:inline text-zinc-300 truncate">
                  — {state.activeChaos.symptoms.length} fallo(s) inyectado(s)
                </span>
              </div>
              <button
                onClick={() => setActiveModule('chaos')}
                className="px-3 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold cursor-pointer transition"
              >
                Ir a Telemetry & Validar Caos
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Toast de validación rápida */}
      {quickToast && (
        <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 pt-4">
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2.5 ${
              quickToast.ok
                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                : 'bg-rose-500/15 border-rose-500/50 text-rose-200'
            }`}
          >
            {quickToast.ok ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{quickToast.text}</span>
          </div>
        </div>
      )}

      {/* Contenido Principal */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-5">
        {activeModule === 'manual' && <ManualModule />}
        {activeModule === 'workshops' && <WorkshopsModule />}
        {activeModule === 'topology' && <TopologyModule onNavigate={setActiveModule} />}
        {activeModule === 'terminal' && <TerminalModule />}
        {activeModule === 'admin' && <AdminConsoleModule />}
        {activeModule === 'tickets' && <TicketCenterModule onNavigate={setActiveModule} />}
        {activeModule === 'chaos' && <ChaosTelemetryModule onNavigate={setActiveModule} />}
      </main>
    </div>
  );
};

export default function App() {
  return (
    <LabProvider>
      <LabShell />
    </LabProvider>
  );
}
