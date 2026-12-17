import React from 'react';
import {
  BookOpen,
  Cpu,
  Flame,
  Network,
  Pin,
  ServerCog,
  Terminal as TerminalIcon,
  Ticket,
  Wrench,
} from 'lucide-react';
import { LabProvider, getTechnicalRank, useLab } from './context/LabContext';
import { ManualModule } from './components/ManualModule';
import { WorkshopsModule } from './components/WorkshopsModule';
import { TopologyModule } from './components/TopologyModule';
import { TerminalModule } from './components/TerminalModule';
import { AdminConsoleModule } from './components/AdminConsoleModule';
import { TicketCenterModule } from './components/TicketCenterModule';
import { ChaosTelemetryModule } from './components/ChaosTelemetryModule';
import { ActiveIncidentDrawer } from './components/ActiveIncidentDrawer';
import { TICKETS } from './data/tickets';
import type { ModuleId } from './types/lab';

const NAV_ITEMS: { id: ModuleId; label: string; short: string; icon: React.ComponentType<{ className?: string }>; pinned?: boolean }[] = [
  { id: 'manual', label: 'Manual TI (18 Bloques)', short: 'Manual', icon: BookOpen, pinned: true },
  { id: 'tickets', label: `Tickets (${TICKETS.length})`, short: 'Tickets', icon: Ticket },
  { id: 'chaos', label: 'Telemetry & Modo Caos', short: 'Caos', icon: Flame },
  { id: 'topology', label: 'Topología, VLAN & VPN', short: 'Red', icon: Network },
  { id: 'terminal', label: 'Terminal Híbrida', short: 'Terminal', icon: TerminalIcon },
  { id: 'admin', label: 'Consola Admin & DevOps', short: 'Admin', icon: ServerCog },
  { id: 'workshops', label: 'Talleres RJ45 & BIOS', short: 'Talleres', icon: Wrench },
];

const LabShell: React.FC = () => {
  const { progress, nav, navigateTab } = useLab();
  const activeModule = nav.tab;
  const setActiveModule = navigateTab;

  const completedCount = Object.keys(progress.completed).length;
  const rank = getTechnicalRank(completedCount);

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
                  v4.0 Enterprise SRE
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
                      : item.pinned
                      ? 'bg-purple-600/10 border border-purple-500/35 text-purple-200 hover:bg-purple-600/20'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-[#171424]'
                  }`}
                >
                  {item.pinned && <Pin className="w-3 h-3 text-purple-300 shrink-0" />}
                  <Icon className="w-4 h-4" />
                  <span className="hidden sm:inline">{item.label}</span>
                  <span className="sm:hidden">{item.short}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Banner persistente + Ventana desplegable global del Incidente Activo (Tickets y Modo Caos) */}
        <ActiveIncidentDrawer activeModule={activeModule} onNavigate={setActiveModule} />
      </header>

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
