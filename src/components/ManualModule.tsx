import React, { useState } from 'react';
import {
  BookOpen,
  CheckSquare,
  Download,
  FileText,
  Search,
  Square,
  Terminal as TerminalIcon,
} from 'lucide-react';
import {
  MANUAL_CHAPTERS,
  chapterToMarkdown,
  fullManualToMarkdown,
} from '../data/manualData';

function downloadMarkdown(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const ManualModule: React.FC = () => {
  const [activeId, setActiveId] = useState<string>(MANUAL_CHAPTERS[0].id);
  const [search, setSearch] = useState('');
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  const filteredChapters = MANUAL_CHAPTERS.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.title.toLowerCase().includes(q) ||
      c.subtitle.toLowerCase().includes(q) ||
      c.sections.some(
        (s) => s.heading.toLowerCase().includes(q) || s.body.toLowerCase().includes(q)
      )
    );
  });

  const activeChapter =
    MANUAL_CHAPTERS.find((c) => c.id === activeId) ?? MANUAL_CHAPTERS[0];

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
            title="Descargar los 7 bloques en un único archivo Markdown"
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
                    : 'bg-[#0d0b14] border-[#221d33] hover:border-purple-500/30'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-[11px] text-purple-400 font-semibold">
                    BLOQUE 0{ch.number}
                  </span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                      ch.level === 'Fundamentos'
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : ch.level === 'Nivel 1'
                        ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {ch.level}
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
              <span>BLOQUE 0{activeChapter.number} / 07</span>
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
                `SysForge-Bloque-0${activeChapter.number}.md`,
                chapterToMarkdown(activeChapter)
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#09090b] hover:bg-purple-600/20 border border-[#32294a] hover:border-purple-500/50 text-zinc-200 text-xs font-medium transition cursor-pointer"
          >
            <FileText className="w-4 h-4 text-purple-400" />
            Exportar Bloque (.md)
          </button>
        </div>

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
        </div>
      </section>
    </div>
  );
};
