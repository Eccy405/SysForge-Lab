import React, { useRef, useState } from 'react';
import {
  CornerDownLeft,
  Monitor,
  Server,
  Terminal as TerminalIcon,
  Trash2,
} from 'lucide-react';
import { useLab } from '../context/LabContext';
import type { NodeId } from '../types/lab';

const HOST_OPTIONS: { id: NodeId; label: string; osTag: string }[] = [
  { id: 'pc-01', label: 'PC-01 (mgarcia)', osTag: 'WIN' },
  { id: 'pc-02', label: 'PC-02 (jlopez)', osTag: 'WIN' },
  { id: 'pc-03', label: 'PC-03 (arojas)', osTag: 'WIN' },
  { id: 'pc-04', label: 'PC-04 (csilva)', osTag: 'WIN' },
  { id: 'srv-main', label: 'SRV-CORE (Linux)', osTag: 'LNX' },
];

const WINDOWS_QUICK_CMDS = [
  'ipconfig /all',
  'ipconfig /release',
  'ipconfig /renew',
  'ping 8.8.8.8',
  'nslookup intranet.sysforge.local',
  'dig sysforge.local MX',
  'telnet 192.168.10.10 443',
  'telnet 192.168.10.102 3389',
  'ssh admin@192.168.10.10',
  'netstat -ano',
  'net use Z: \\\\SRV-FILE\\Contabilidad',
  'netsh winhttp show proxy',
  'tasklist',
];

const LINUX_QUICK_CMDS = [
  'ip route',
  'ss -tulnp',
  'ufw status',
  'docker ps -a',
  'docker logs worker-facturas',
  'nginx -t',
  'openssl x509 -noout -dates',
  'certbot renew',
  'systemctl reload nginx',
  'crontab -l',
  'chmod +x /usr/local/bin/backup.sh',
  'curl -I https://api.sysforge.local',
  'journalctl -u nginx',
  'mdadm --detail /dev/md0',
  'df -h',
];

export const TerminalModule: React.FC = () => {
  const { state, terminalHistory, setTerminalHostId, runTerminalCommand, clearTerminal } = useLab();
  const [input, setInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [histIndex, setHistIndex] = useState<number>(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  const activeHost = state.nodes[state.terminalHostId];
  const isLinux = state.terminalHostId === 'srv-main';
  const promptText = isLinux
    ? 'root@srv-core:~#'
    : `PS C:\\Users\\${activeHost.assignedUser || 'admin'}>`;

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

  const quickCommands = isLinux ? LINUX_QUICK_CMDS : WINDOWS_QUICK_CMDS;

  // Orden de abajo hacia arriba: el contenedor usa flex-col-reverse con entradas invertidas
  // para que la salida más reciente quede anclada justo encima del prompt y el historial suba.
  const reversedEntries = [...terminalHistory].reverse();

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 h-full">
      {/* Consola Principal */}
      <div className="xl:col-span-9 bg-[#09090b] border border-[#2d2642] rounded-xl flex flex-col overflow-hidden shadow-2xl min-h-[540px] max-h-[calc(100vh-155px)]">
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
                ? 'Ej: df -h, ss -tulnp, systemctl status postgresql...'
                : 'Ej: ipconfig /all, ping 8.8.8.8, nslookup google.com...'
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

      {/* Panel lateral de comandos rápidos */}
      <aside className="xl:col-span-3 bg-[#12101c] border border-[#272238] rounded-xl p-4 flex flex-col gap-3">
        <div>
          <h3 className="text-xs font-bold text-zinc-100 uppercase tracking-wider">
            Comandos Rápidos ({isLinux ? 'Linux' : 'Windows'})
          </h3>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            Haz clic para ejecutar directamente en <strong>{activeHost.name}</strong> o usa flechas ↑/↓ para historial.
          </p>
        </div>

        <div className="flex flex-col gap-1.5 overflow-y-auto">
          {quickCommands.map((cmd) => (
            <button
              key={cmd}
              onClick={() => submitCommand(cmd)}
              className="text-left px-3 py-2 rounded-lg bg-[#09090b] hover:bg-purple-600/20 border border-[#272238] hover:border-purple-500/50 font-mono text-[11px] text-cyan-300 transition cursor-pointer truncate"
              title={cmd}
            >
              $ {cmd}
            </button>
          ))}
        </div>

        <div className="mt-auto p-3 rounded-lg bg-[#09090b] border border-[#272238] text-[11px] text-zinc-400 space-y-1">
          <div className="font-semibold text-purple-300">Flujo Bottom-Up</div>
          <p>
            Las salidas más recientes aparecen inmediatamente encima del prompt para evitar perder foco en diagnósticos largos.
          </p>
        </div>
      </aside>
    </div>
  );
};
