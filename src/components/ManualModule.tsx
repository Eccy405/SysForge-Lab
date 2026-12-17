import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckSquare,
  Cpu,
  Download,
  Eye,
  FileText,
  Filter,
  HelpCircle,
  Pin,
  Search,
  SlidersHorizontal,
  Square,
  Terminal as TerminalIcon,
} from 'lucide-react';
import {
  MANUAL_CHAPTERS,
  chapterToMarkdown,
  fullManualToMarkdown,
} from '../data/manualData';
import { COMMAND_CATEGORIES, COMMAND_DICTIONARY } from '../data/commandDictionary';
import { useLab } from '../context/LabContext';

function downloadMarkdown(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const SYMPTOM_CHIPS = ['DNS', 'disco', 'puerto', 'firewall', 'docker', 'ssl', '502', 'vpn', 'cron', 'raid'];

export const ManualModule: React.FC = () => {
  const { nav, navigateManualSub } = useLab();
  const activeId = nav.manualSub;
  const setActiveId = navigateManualSub;
  const [search, setSearch] = useState('');
  const [cmdSearch, setCmdSearch] = useState('');
  const [cmdCategory, setCmdCategory] = useState<'ALL' | '8.1' | '8.2' | '8.3'>('ALL');
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  const filteredChapters = useMemo(() => {
    const matched = MANUAL_CHAPTERS.filter((c) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      if (c.isCommandDictionary) {
        return (
          c.title.toLowerCase().includes(q) ||
          c.subtitle.toLowerCase().includes(q) ||
          COMMAND_DICTIONARY.some(
            (cmd) =>
              cmd.name.toLowerCase().includes(q) ||
              cmd.purpose.toLowerCase().includes(q) ||
              cmd.tags.some((t) => t.toLowerCase().includes(q))
          )
        );
      }
      return (
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.sections.some(
          (s) => s.heading.toLowerCase().includes(q) || s.body.toLowerCase().includes(q)
        )
      );
    });
    // Fijar el Bloque 8 (Diccionario de Comandos) siempre al inicio de la barra lateral
    const pinned = matched.filter((c) => c.isCommandDictionary);
    const rest = matched.filter((c) => !c.isCommandDictionary);
    return [...pinned, ...rest];
  }, [search]);

  const activeChapter =
    MANUAL_CHAPTERS.find((c) => c.id === activeId) ?? MANUAL_CHAPTERS[0];

  const filteredCommands = useMemo(() => {
    const q = cmdSearch.trim().toLowerCase();
    return COMMAND_DICTIONARY.filter((cmd) => {
      if (cmdCategory !== 'ALL' && cmd.category !== cmdCategory) return false;
      if (!q) return true;
      return (
        cmd.name.toLowerCase().includes(q) ||
        cmd.syntax.toLowerCase().includes(q) ||
        cmd.example.toLowerCase().includes(q) ||
        cmd.purpose.toLowerCase().includes(q) ||
        cmd.underTheHood.toLowerCase().includes(q) ||
        cmd.howToRead.toLowerCase().includes(q) ||
        cmd.tags.some((t) => t.toLowerCase().includes(q)) ||
        cmd.params.some(
          (p) => p.flag.toLowerCase().includes(q) || p.meaning.toLowerCase().includes(q)
        )
      );
    });
  }, [cmdSearch, cmdCategory]);

  const toggleCheck = (key: string) => {
    setCheckedItems((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-full">
      {/* Sidebar de capítulos */}
      <aside className="lg:col-span-4 bg-[#12101c] border border-[#272238] rounded-xl p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-purple-400" />
            <h2 className="font-semibold text-zinc-100 text-sm tracking-wide uppercase">
              Manual Técnico TI
            </h2>
          </div>
          <button
            onClick={() =>
              downloadMarkdown('SysForge-Lab-Manual-Completo.md', fullManualToMarkdown())
            }
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-purple-600/20 hover:bg-purple-600/35 border border-purple-500/40 text-purple-200 text-xs font-medium transition cursor-pointer"
            title="Descargar los 13 bloques completos (incluyendo Diccionario de 47 comandos, Nginx/SSL, Docker/Cron y Routing/VPN) en Markdown"
          >
            <Download className="w-3.5 h-3.5" />
            Todo (.md)
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar tema, comando o protocolo..."
            className="w-full bg-[#09090b] border border-[#272238] focus:border-purple-500 rounded-lg pl-9 pr-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-500 outline-none transition"
          />
        </div>

        <div className="flex flex-col gap-2 overflow-y-auto max-h-[calc(100vh-280px)] pr-1">
          {filteredChapters.map((ch) => {
            const isActive = ch.id === activeChapter.id;
            return (
              <button
                key={ch.id}
                onClick={() => setActiveId(ch.id)}
                className={`text-left p-3 rounded-lg border transition cursor-pointer ${
                  isActive
                    ? 'bg-purple-600/15 border-purple-500/60 glow-purple'
                    : ch.isCommandDictionary
                    ? 'bg-[#161126] border-purple-500/35 hover:border-purple-400/60'
                    : 'bg-[#0d0b14] border-[#221d33] hover:border-purple-500/30'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-[11px] text-purple-400 font-semibold inline-flex items-center gap-1.5">
                    {ch.isCommandDictionary && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-purple-600/30 border border-purple-400/40 text-purple-200 text-[9px] uppercase">
                        <Pin className="w-2.5 h-2.5" /> Fijado
                      </span>
                    )}
                    BLOQUE {String(ch.number).padStart(2, '0')}
                  </span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                      ch.isCommandDictionary
                        ? 'bg-purple-500/20 text-purple-200 border border-purple-500/40'
                        : ch.level === 'Fundamentos'
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : ch.level === 'Nivel 1'
                        ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {ch.isCommandDictionary ? `${COMMAND_DICTIONARY.length} Comandos` : ch.level}
                  </span>
                </div>
                <div className="text-xs font-semibold text-zinc-100 leading-snug">
                  {ch.title}
                </div>
                <div className="text-[11px] text-zinc-400 mt-1 line-clamp-2">
                  {ch.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Visor de contenido del capítulo */}
      <section className="lg:col-span-8 bg-[#12101c] border border-[#272238] rounded-xl p-6 overflow-y-auto max-h-[calc(100vh-160px)]">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#272238]">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-purple-400 mb-1">
              <span>
                BLOQUE {String(activeChapter.number).padStart(2, '0')} / {String(MANUAL_CHAPTERS.length).padStart(2, '0')}
              </span>
              <span>•</span>
              <span className="text-cyan-400">{activeChapter.level}</span>
              <span>•</span>
              <span className="text-zinc-400">~{activeChapter.estimatedMin} min</span>
            </div>
            <h1 className="text-xl font-bold text-zinc-50">{activeChapter.title}</h1>
            <p className="text-sm text-zinc-400 mt-1">{activeChapter.subtitle}</p>
          </div>

          <button
            onClick={() =>
              downloadMarkdown(
                `SysForge-Bloque-${String(activeChapter.number).padStart(2, '0')}.md`,
                chapterToMarkdown(activeChapter)
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#09090b] hover:bg-purple-600/20 border border-[#32294a] hover:border-purple-500/50 text-zinc-200 text-xs font-medium transition cursor-pointer"
          >
            <FileText className="w-4 h-4 text-purple-400" />
            Exportar Bloque (.md)
          </button>
        </div>

        {/* ==================== BLOQUE 8: DICCIONARIO DE COMANDOS ==================== */}
        {activeChapter.isCommandDictionary ? (
          <div className="mt-6 space-y-6">
            {/* Buscador rápido y filtros */}
            <div className="bg-[#09090b] border border-[#272238] rounded-xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-purple-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={cmdSearch}
                    onChange={(e) => setCmdSearch(e.target.value)}
                    placeholder='Filtrar por comando o síntoma (ej: "DNS", "disco", "puerto", "bloqueado", "netstat")...'
                    className="w-full bg-[#12101c] border border-[#2e2645] focus:border-purple-500 rounded-lg pl-9 pr-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 outline-none transition"
                  />
                </div>
                <div className="flex items-center gap-1.5 text-xs font-mono text-zinc-400 shrink-0">
                  <Filter className="w-3.5 h-3.5 text-cyan-400" />
                  <span>
                    {filteredCommands.length}/{COMMAND_DICTIONARY.length} comandos
                  </span>
                </div>
              </div>

              {/* Pestañas de categoría */}
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'ALL', label: 'Todas las categorías' },
                  { id: '8.1', label: '8.1 Red (Windows)' },
                  { id: '8.2', label: '8.2 Sistema & AD (Windows)' },
                  { id: '8.3', label: '8.3 Servidor Linux' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setCmdCategory(tab.id as typeof cmdCategory)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                      cmdCategory === tab.id
                        ? 'bg-purple-600/25 border-purple-500 text-purple-200'
                        : 'bg-[#12101c] border-[#272238] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Chips de búsqueda rápida por síntoma */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] font-mono text-zinc-500 mr-1">Síntomas:</span>
                {SYMPTOM_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    onClick={() => setCmdSearch(cmdSearch.toLowerCase() === chip.toLowerCase() ? '' : chip)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-mono border transition cursor-pointer ${
                      cmdSearch.toLowerCase() === chip.toLowerCase()
                        ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                        : 'bg-[#12101c] border-[#272238] text-zinc-400 hover:border-cyan-500/40 hover:text-cyan-300'
                    }`}
                  >
                    #{chip}
                  </button>
                ))}
                {cmdSearch && (
                  <button
                    onClick={() => setCmdSearch('')}
                    className="text-[11px] font-mono text-rose-400 hover:text-rose-300 ml-1 cursor-pointer"
                  >
                    Limpiar
                  </button>
                )}
              </div>
            </div>

            {/* Listado agrupado por categoría */}
            {filteredCommands.length === 0 ? (
              <div className="p-8 text-center bg-[#09090b] border border-[#272238] rounded-xl text-xs text-zinc-400">
                No se encontraron comandos que coincidan con "<span className="text-purple-300 font-mono">{cmdSearch}</span>".
              </div>
            ) : (
              COMMAND_CATEGORIES.filter((cat) =>
                filteredCommands.some((c) => c.category === cat.id)
              ).map((cat) => {
                const items = filteredCommands.filter((c) => c.category === cat.id);
                return (
                  <div key={cat.id} className="space-y-4">
                    <div className="border-b border-[#272238] pb-2">
                      <h2 className="text-base font-bold text-purple-300">{cat.title}</h2>
                      <p className="text-xs text-zinc-400">{cat.subtitle}</p>
                    </div>

                    <div className="space-y-4">
                      {items.map((cmd) => (
                        <article
                          key={cmd.id}
                          className="bg-[#09090b] border border-[#272238] hover:border-purple-500/40 rounded-xl overflow-hidden transition"
                        >
                          {/* Cabecera de ficha */}
                          <div className="bg-[#151224] border-b border-[#272238] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <TerminalIcon className="w-4 h-4 text-purple-400 shrink-0" />
                              <code className="text-sm font-bold text-cyan-300">{cmd.name}</code>
                            </div>
                            <span
                              className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                                cmd.category === '8.3'
                                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                                  : cmd.category === '8.2'
                                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                                  : 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                              }`}
                            >
                              {cmd.os}
                            </span>
                          </div>

                          <div className="p-4 space-y-3.5 text-xs">
                            {/* 1. Sintaxis exacta y ejemplo */}
                            <div className="bg-[#12101c] border border-[#241f35] rounded-lg p-3 font-mono space-y-1">
                              <div className="text-[10px] uppercase text-zinc-500">
                                1. Sintaxis exacta & Ejemplo en laboratorio
                              </div>
                              <div className="text-purple-300 font-semibold">{cmd.syntax}</div>
                              <div className="text-emerald-300 text-[11px]">$ {cmd.example}</div>
                            </div>

                            {/* 2. Para qué sirve & 3. Qué hace por debajo */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              <div className="p-3 rounded-lg bg-[#110f1a] border border-[#221d33] space-y-1">
                                <div className="font-semibold text-zinc-200 flex items-center gap-1.5">
                                  <HelpCircle className="w-3.5 h-3.5 text-cyan-400" />
                                  2. ¿Para qué sirve?
                                </div>
                                <p className="text-zinc-300 leading-relaxed">{cmd.purpose}</p>
                              </div>

                              <div className="p-3 rounded-lg bg-[#110f1a] border border-[#221d33] space-y-1">
                                <div className="font-semibold text-zinc-200 flex items-center gap-1.5">
                                  <Cpu className="w-3.5 h-3.5 text-purple-400" />
                                  3. ¿Qué hace por debajo?
                                </div>
                                <p className="text-zinc-300 leading-relaxed">{cmd.underTheHood}</p>
                              </div>
                            </div>

                            {/* 4. Parámetros clave */}
                            <div className="p-3 rounded-lg bg-[#110f1a] border border-[#221d33] space-y-1.5">
                              <div className="font-semibold text-zinc-200 flex items-center gap-1.5">
                                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                                4. Parámetros clave
                              </div>
                              <ul className="space-y-1">
                                {cmd.params.map((p, idx) => (
                                  <li key={idx} className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-2">
                                    <code className="text-amber-300 font-semibold shrink-0 bg-amber-500/10 border border-amber-500/25 px-1.5 py-0.5 rounded">
                                      {p.flag}
                                    </code>
                                    <span className="text-zinc-300">{p.meaning}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>

                            {/* 5. Cómo leer la salida */}
                            <div className="p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/25 space-y-1">
                              <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
                                <Eye className="w-3.5 h-3.5 text-emerald-400" />
                                5. Cómo leer la salida
                              </div>
                              <p className="text-emerald-100/90 leading-relaxed">{cmd.howToRead}</p>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          /* ==================== BLOQUES 1 AL 7 ==================== */
          <div className="mt-6 space-y-6">
            {activeChapter.sections.map((sec, idx) => (
              <article key={idx} className="space-y-3">
                <h3 className="text-base font-semibold text-purple-300">{sec.heading}</h3>
                <p className="text-sm text-zinc-300 leading-relaxed">{sec.body}</p>
                {sec.example && (
                  <div className="bg-[#09090b] border border-[#2a2340] rounded-lg overflow-hidden">
                    <div className="flex items-center gap-2 px-3.5 py-2 bg-[#161224] border-b border-[#2a2340] text-xs font-mono text-cyan-300">
                      <TerminalIcon className="w-3.5 h-3.5" />
                      <span>{sec.example.title}</span>
                    </div>
                    <pre className="p-4 text-xs font-mono text-emerald-300/95 overflow-x-auto leading-relaxed whitespace-pre-wrap">
                      {sec.example.code}
                    </pre>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}

        {/* Lista de verificación interactiva */}
        <div className="mt-8 bg-[#0d0b14] border border-purple-500/30 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-zinc-100 uppercase tracking-wider flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-emerald-400" />
              Lista de Verificación de Diagnóstico
            </h3>
            <span className="text-xs font-mono text-zinc-400">
              {
                activeChapter.checklist.filter(
                  (_, i) => checkedItems[`${activeChapter.id}-${i}`]
                ).length
              }
              /{activeChapter.checklist.length} completados
            </span>
          </div>
          <div className="space-y-2">
            {activeChapter.checklist.map((item, i) => {
              const key = `${activeChapter.id}-${i}`;
              const checked = Boolean(checkedItems[key]);
              return (
                <button
                  key={key}
                  onClick={() => toggleCheck(key)}
                  className={`w-full flex items-start gap-3 p-2.5 rounded-lg text-left text-xs transition cursor-pointer ${
                    checked
                      ? 'bg-emerald-500/10 text-emerald-200 border border-emerald-500/30'
                      : 'bg-[#12101c] text-zinc-300 border border-[#221d33] hover:border-purple-500/40'
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
                  )}
                  <span className={checked ? 'line-through opacity-80' : ''}>{item}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
