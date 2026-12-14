import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  CornerDownLeft,
  Monitor,
  Search,
  Server,
  Terminal as TerminalIcon,
  Trash2,
} from 'lucide-react';
import { useLab } from '../context/LabContext';
import {
  LINUX_COMMAND_CATEGORIES,
  WINDOWS_COMMAND_CATEGORIES,
} from '../data/terminalCommands';
import type { NodeId } from '../types/lab';

const HOST_OPTIONS: { id: NodeId; label: string; osTag: string }[] = [
  { id: 'pc-01', label: 'PC-01 (mgarcia)', osTag: 'WIN' },
  { id: 'pc-02', label: 'PC-02 (jlopez)', osTag: 'WIN' },
  { id: 'pc-03', label: 'PC-03 (arojas)', osTag: 'WIN' },
  { id: 'pc-04', label: 'PC-04 (csilva)', osTag: 'WIN' },
  { id: 'srv-main', label: 'SRV-CORE (Linux)', osTag: 'LNX' },
];

export const TerminalModule: React.FC = () => {
  const { state, terminalHistory, setTerminalHostId, runTerminalCommand, clearTerminal } = useLab();
  const [input, setInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [histIndex, setHistIndex] = useState<number>(-1);
  const [quickSearch, setQuickSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>({});
  const inputRef = useRef<HTMLInputElement>(null);

  const activeHost = state.nodes[state.terminalHostId];
  const isLinux = state.terminalHostId === 'srv-main';
  const promptText = isLinux
    ? 'root@srv-core:~#'
    : `PS C:\\Users\\${activeHost.assignedUser || 'admin'}>`;

  const categories = isLinux ? LINUX_COMMAND_CATEGORIES : WINDOWS_COMMAND_CATEGORIES;
  const totalCmdCount = categories.reduce((acc, c) => acc + c.commands.length, 0);

  const filteredCategories = useMemo(() => {
    const q = quickSearch.trim().toLowerCase();
    return categories
      .filter((c) => selectedCategory === 'ALL' || c.id === selectedCategory)
      .map((cat) => ({
        ...cat,
        commands: q
          ? cat.commands.filter(
              (item) =>
                item.cmd.toLowerCase().includes(q) ||
                item.desc.toLowerCase().includes(q) ||
                cat.title.toLowerCase().includes(q)
            )
          : cat.commands,
      }))
      .filter((cat) => cat.commands.length > 0);
  }, [categories, quickSearch, selectedCategory]);

  const submitCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    setCmdHistory((prev) => [trimmed, ...prev.slice(0, 49)]);
    setHistIndex(-1);
    runTerminalCommand(trimmed);
    setInput('');
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitCommand(input);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cmdHistory.length === 0) return;
      const nextIdx = Math.min(histIndex + 1, cmdHistory.length - 1);
      setHistIndex(nextIdx);
      setInput(cmdHistory[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histIndex <= 0) {
        setHistIndex(-1);
        setInput('');
      } else {
        const nextIdx = histIndex - 1;
        setHistIndex(nextIdx);
        setInput(cmdHistory[nextIdx]);
      }
    }
  };

  const toggleCategoryCollapse = (catId: string) => {
    setCollapsedCats((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  // Orden de abajo hacia arriba: la salida más reciente queda anclada justo encima del prompt
  const reversedEntries = [...terminalHistory].reverse();

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 h-full">
      {/* Consola Principal */}
      <div className="xl:col-span-8 bg-[#09090b] border border-[#2d2642] rounded-xl flex flex-col overflow-hidden shadow-2xl min-h-[560px] max-h-[calc(100vh-155px)]">
        {/* Barra superior de host */}
        <div className="bg-[#12101c] border-b border-[#272238] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TerminalIcon className="w-4 h-4 text-purple-400" />
            <span className="text-xs font-bold text-zinc-100 uppercase tracking-wider">
              Terminal Híbrida {isLinux ? 'Linux Bash' : 'Windows PowerShell / CMD'}
            </span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-purple-600/20 text-purple-300 border border-purple-500/30">
              {activeHost.name} • {activeHost.nic.ip}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {HOST_OPTIONS.map((h) => {
              const active = state.terminalHostId === h.id;
              return (
                <button
                  key={h.id}
                  onClick={() => {
                    setTerminalHostId(h.id);
                    setSelectedCategory('ALL');
                    inputRef.current?.focus();
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold border transition cursor-pointer ${
                    active
                      ? h.osTag === 'LNX'
                        ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200'
                        : 'bg-purple-600/25 border-purple-500 text-purple-200'
                      : 'bg-[#09090b] border-[#272238] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {h.osTag === 'LNX' ? (
                    <Server className="w-3 h-3" />
                  ) : (
                    <Monitor className="w-3 h-3" />
                  )}
                  {h.label}
                </button>
              );
            })}
            <button
              onClick={clearTerminal}
              className="p-1.5 rounded-md bg-[#09090b] border border-[#272238] text-zinc-400 hover:text-rose-400 transition cursor-pointer ml-1"
              title="Limpiar consola (clear)"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Área de salida de abajo hacia arriba (flex-col-reverse) */}
        <div
          onClick={() => inputRef.current?.focus()}
          className="flex-1 overflow-y-auto p-4 flex flex-col-reverse gap-3 font-mono text-xs bg-[#07060a]"
        >
          {reversedEntries.map((entry) => {
            const outColor =
              entry.status === 'ok'
                ? 'text-emerald-300'
                : entry.status === 'error'
                ? 'text-rose-400'
                : entry.status === 'warn'
                ? 'text-amber-300'
                : 'text-cyan-200/90';

            return (
              <div
                key={entry.id}
                className="border-l-2 border-[#2a2240] pl-3 py-1 hover:border-purple-500/60 transition"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-purple-400 font-bold">{entry.prompt}</span>
                    <span className="text-zinc-100 font-semibold">{entry.command}</span>
                  </div>
                  <span className="text-[10px] text-zinc-600 shrink-0">
                    [{state.nodes[entry.hostId]?.name}] {entry.timestamp}
                  </span>
                </div>
                {entry.output && (
                  <pre className={`${outColor} whitespace-pre-wrap leading-relaxed overflow-x-auto`}>
                    {entry.output}
                  </pre>
                )}
              </div>
            );
          })}
        </div>

        {/* Línea de entrada fija en la parte inferior */}
        <div className="bg-[#12101c] border-t border-[#2d2642] px-4 py-3 flex items-center gap-2 font-mono text-xs">
          <span className={`font-bold shrink-0 ${isLinux ? 'text-emerald-400' : 'text-purple-400'}`}>
            {promptText}
          </span>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isLinux
                ? 'Ej: help docker, df -i, ufw status, kubectl get pods, psql -c "..."'
                : 'Ej: help red, ipconfig /all, ping -f -l 1472 192.168.20.10, telnet...'
            }
            autoFocus
            className="flex-1 bg-transparent text-zinc-100 placeholder:text-zinc-600 outline-none"
          />
          <button
            onClick={() => submitCommand(input)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-semibold cursor-pointer transition"
          >
            <CornerDownLeft className="w-3.5 h-3.5" />
            Ejecutar
          </button>
        </div>
      </div>

      {/* Panel lateral centralizado de Comandos Rápidos (con buscador y categorías) */}
      <aside className="xl:col-span-4 bg-[#12101c] border border-[#272238] rounded-xl p-4 flex flex-col gap-3 max-h-[calc(100vh-155px)]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-zinc-100 uppercase tracking-wider">
              Catálogo Rápido ({isLinux ? 'Linux SRV-CORE' : 'Windows'})
            </h3>
            <p className="text-[11px] text-zinc-400">
              {totalCmdCount} comandos disponibles • clic para ejecutar en <strong>{activeHost.name}</strong>
            </p>
          </div>
        </div>

        {/* Buscador compacto */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={quickSearch}
            onChange={(e) => setQuickSearch(e.target.value)}
            placeholder="Buscar comando o síntoma (ej. df, ufw, k8s, psql)..."
            className="w-full bg-[#09090b] border border-[#272238] focus:border-purple-500 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 outline-none"
          />
        </div>

        {/* Chips de categoría */}
        <div className="flex flex-wrap gap-1">
          <button
            onClick={() => setSelectedCategory('ALL')}
            className={`px-2 py-1 rounded-md text-[10px] font-mono border cursor-pointer transition ${
              selectedCategory === 'ALL'
                ? 'bg-purple-600/30 border-purple-500 text-purple-200 font-bold'
                : 'bg-[#09090b] border-[#272238] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Todas ({categories.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-2 py-1 rounded-md text-[10px] font-mono border cursor-pointer transition ${
                selectedCategory === cat.id
                  ? 'bg-cyan-600/25 border-cyan-500 text-cyan-200 font-bold'
                  : 'bg-[#09090b] border-[#272238] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {cat.shortTitle}
            </button>
          ))}
        </div>

        {/* Lista acordeón con scroll interno */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {filteredCategories.length === 0 ? (
            <div className="text-xs text-zinc-500 text-center py-6 font-mono">
              Sin coincidencias para "{quickSearch}".
            </div>
          ) : (
            filteredCategories.map((cat) => {
              const isCollapsed = Boolean(collapsedCats[cat.id]) && !quickSearch.trim();
              return (
                <div
                  key={cat.id}
                  className="bg-[#09090b] border border-[#241f35] rounded-lg overflow-hidden"
                >
                  <button
                    onClick={() => toggleCategoryCollapse(cat.id)}
                    className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-mono font-bold text-purple-300 bg-[#151224] hover:bg-[#1b1730] cursor-pointer transition"
                  >
                    <span>
                      {cat.title} ({cat.commands.length})
                    </span>
                    {isCollapsed ? (
                      <ChevronRight className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {!isCollapsed && (
                    <div className="p-2 space-y-1">
                      {cat.commands.map((item) => (
                        <button
                          key={item.cmd}
                          onClick={() => submitCommand(item.cmd)}
                          className="w-full text-left px-2.5 py-1.5 rounded-md bg-[#12101c] hover:bg-purple-600/20 border border-[#221d33] hover:border-purple-500/50 transition cursor-pointer group"
                          title={item.desc}
                        >
                          <div className="font-mono text-[11px] text-cyan-300 group-hover:text-cyan-200 truncate">
                            $ {item.cmd}
                          </div>
                          <div className="text-[10px] text-zinc-500 truncate">{item.desc}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
};
