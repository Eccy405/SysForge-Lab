import React, { useState } from 'react';
import {
  Box,
  CheckCircle2,
  Clock,
  Lock,
  Play,
  RefreshCw,
  RotateCw,
  ShieldCheck,
  Square,
  Terminal as TerminalIcon,
  XCircle,
} from 'lucide-react';
import { useLab } from '../context/LabContext';

export const NginxSslConsole: React.FC = () => {
  const { state, updateNginxProxyPass, renewSslCerts, reloadNginx } = useLab();

  return (
    <div className="bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#272238]">
        <div>
          <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
            <Lock className="w-4 h-4 text-purple-400" />
            Consola Nginx Reverse Proxy & Certificados SSL/TLS
          </h2>
          <p className="text-xs text-zinc-400">
            Edita el <code className="text-cyan-300">proxy_pass</code>, renueva certificados con Certbot y recarga Nginx.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={renewSslCerts}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold cursor-pointer transition"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            certbot renew
          </button>
          <button
            onClick={reloadNginx}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reload Nginx
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {state.nginxVhosts.map((vh) => (
          <div
            key={vh.id}
            className={`p-4 rounded-xl border space-y-3 ${
              !vh.sslValid || vh.needsReload
                ? 'bg-rose-500/5 border-rose-500/50'
                : 'bg-[#09090b] border-[#272238]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-sm font-bold text-cyan-300">
                https://{vh.serverName}
              </span>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold border ${
                  vh.sslValid && !vh.needsReload
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                }`}
              >
                {!vh.sslValid
                  ? 'SSL EXPIRADO'
                  : vh.needsReload
                  ? 'REQUIERE RELOAD'
                  : 'SSL VÁLIDO'}
              </span>
            </div>

            <div className="text-xs font-mono space-y-1 text-zinc-400">
              <div>Emisión: {vh.sslIssuedAt} • Vencimiento: <span className={vh.sslValid ? 'text-emerald-400' : 'text-rose-400 font-bold'}>{vh.sslExpiresAt}</span></div>
              <div>Sintaxis (<code className="text-purple-300">nginx -t</code>): <span className="text-emerald-400">OK</span></div>
            </div>

            <div>
              <label className="block text-[11px] font-mono text-zinc-400 mb-1">
                proxy_pass (Upstream)
              </label>
              <input
                type="text"
                value={vh.proxyPass}
                onChange={(e) => updateNginxProxyPass(vh.id, e.target.value)}
                className="w-full bg-[#12101c] border border-[#272238] focus:border-purple-500 rounded-lg px-3 py-1.5 text-xs font-mono text-zinc-100 outline-none"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const DockerConsole: React.FC = () => {
  const { state, updateContainerEnv, controlContainer } = useLab();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [expandedLogs, setExpandedLogs] = useState<string | null>(null);

  return (
    <div className="bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#272238]">
        <div>
          <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
            <Box className="w-4 h-4 text-cyan-400" />
            Mini-Docker Engine — Contenedores en SRV-CORE
          </h2>
          <p className="text-xs text-zinc-400">
            Inspecciona logs, corrige variables de entorno y gestiona contenedores (o usa <code className="text-cyan-300">docker ps -a</code> en Terminal).
          </p>
        </div>
        {feedback && (
          <span className="text-xs font-mono px-3 py-1 rounded-lg bg-purple-600/20 border border-purple-500/40 text-purple-200">
            {feedback}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {state.containers.map((c) => {
          const isUp = c.status === 'Up';
          return (
            <div
              key={c.id}
              className={`p-4 rounded-xl border space-y-3 ${
                isUp
                  ? 'bg-[#09090b] border-[#272238]'
                  : c.status === 'Restarting'
                  ? 'bg-amber-500/5 border-amber-500/50'
                  : 'bg-rose-500/5 border-rose-500/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-sm font-bold text-zinc-100">{c.name}</div>
                  <div className="text-[11px] font-mono text-zinc-500">
                    {c.image} • Port {c.port}/tcp
                  </div>
                </div>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold border ${
                    isUp
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                      : c.status === 'Restarting'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                  }`}
                >
                  {c.status.toUpperCase()}
                </span>
              </div>

              {/* Variables de entorno editables */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase text-zinc-500">
                  Variables de Entorno (.env)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Object.entries(c.env).map(([k, v]) => (
                    <div key={k} className="flex items-center gap-1.5 text-xs font-mono">
                      <span className="text-purple-300 shrink-0">{k}=</span>
                      <input
                        type="text"
                        value={v}
                        onChange={(e) => updateContainerEnv(c.id, k, e.target.value)}
                        className="w-full bg-[#12101c] border border-[#272238] focus:border-cyan-500 rounded px-2 py-1 text-zinc-100 outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Botones de control */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1e1a2d]">
                <button
                  onClick={() => setFeedback(controlContainer(c.id, isUp ? 'stop' : 'start'))}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                    isUp
                      ? 'bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-300'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  }`}
                >
                  {isUp ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  {isUp ? 'Stop' : 'Start'}
                </button>
                <button
                  onClick={() => setFeedback(controlContainer(c.id, 'restart'))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#12101c] hover:bg-purple-600/25 border border-[#272238] text-zinc-200 text-xs font-semibold cursor-pointer transition"
                >
                  <RotateCw className="w-3 h-3" />
                  Restart
                </button>
                <button
                  onClick={() => setExpandedLogs(expandedLogs === c.id ? null : c.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#12101c] hover:bg-cyan-600/20 border border-[#272238] text-cyan-300 text-xs font-mono cursor-pointer transition ml-auto"
                >
                  <TerminalIcon className="w-3 h-3" />
                  {expandedLogs === c.id ? 'Ocultar Logs' : 'Ver Logs'}
                </button>
              </div>

              {expandedLogs === c.id && (
                <pre className="p-3 rounded-lg bg-[#050408] border border-[#241f35] text-[11px] font-mono text-amber-200/90 whitespace-pre-wrap max-h-36 overflow-y-auto">
                  {c.logs.join('\n')}
                </pre>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const CronConsole: React.FC = () => {
  const { state, fixCronScriptPermissions, deleteCronJob, updateCronScriptPath } = useLab();

  return (
    <div className="bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-4">
      <div className="pb-3 border-b border-[#272238]">
        <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
          <Clock className="w-4 h-4 text-amber-400" />
          Tareas Programadas (Cron) & Scripts de Automatización
        </h2>
        <p className="text-xs text-zinc-400">
          Revisa la expresión cron, edita rutas rotas, corrige permisos (<code className="text-cyan-300">chmod +x</code>) o elimina tareas maliciosas.
        </p>
      </div>

      <div className="space-y-3">
        {state.cronJobs.map((job) => {
          const ok = job.lastExitCode === 0 && job.permissions.includes('x');
          return (
            <div
              key={job.id}
              className={`p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                ok ? 'bg-[#09090b] border-[#272238]' : 'bg-rose-500/5 border-rose-500/50'
              }`}
            >
              <div className="space-y-1.5 font-mono text-xs flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-purple-600/20 border border-purple-500/40 text-purple-300 font-bold">
                    {job.schedule}
                  </span>
                  <input
                    type="text"
                    value={job.scriptPath}
                    onChange={(e) => updateCronScriptPath(job.id, e.target.value)}
                    className="bg-[#12101c] border border-[#272238] focus:border-cyan-500 rounded px-2 py-0.5 text-cyan-300 font-semibold outline-none min-w-[220px]"
                  />
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] border ${
                      job.permissions.includes('x')
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                    }`}
                  >
                    {job.permissions}
                  </span>
                </div>
                <div className="font-sans text-zinc-300">{job.description}</div>
                <div className={`text-[11px] flex items-center gap-1.5 ${ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                  exit={job.lastExitCode} — {job.lastOutput}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!ok && (
                  <button
                    onClick={() => fixCronScriptPermissions(job.id)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-mono font-semibold cursor-pointer transition"
                  >
                    chmod +x & Ejecutar
                  </button>
                )}
                <button
                  onClick={() => deleteCronJob(job.id)}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/40 border border-rose-500/40 text-rose-300 text-xs font-mono cursor-pointer transition"
                >
                  Eliminar
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
