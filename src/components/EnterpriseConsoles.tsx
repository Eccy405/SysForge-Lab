import React, { useState } from 'react';
import {
  Clock,
  Database,
  Layers,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  XOctagon,
} from 'lucide-react';
import { useLab } from '../context/LabContext';

export const HaRedisNginxConsole: React.FC = () => {
  const { state, updateHaProxy, updateRedis, updateNginxAdvanced } = useLab();
  const { haProxy, redis, nginxAdvanced } = state;

  return (
    <div className="space-y-5">
      {/* HAProxy & Keepalived VIP */}
      <div className="bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#272238]">
          <div>
            <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-purple-400" />
              HAProxy & Keepalived VRRP — VIP {haProxy.vip}
            </h2>
            <p className="text-xs text-zinc-400">
              Controla failover VIP, backends app-01/app-02, sticky sessions y cabeceras SSL termination.
            </p>
          </div>
          <button
            onClick={() =>
              updateHaProxy((p) => ({
                ...p,
                keepalivedActive: true,
                vipOwner: p.vipOwner === 'none' ? 'lb-02' : p.vipOwner,
              }))
            }
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border cursor-pointer transition ${
              haProxy.keepalivedActive && haProxy.vipOwner !== 'none'
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-rose-600 hover:bg-rose-500 border-rose-400 text-white'
            }`}
          >
            Keepalived: {haProxy.keepalivedActive ? `UP (${haProxy.vipOwner})` : 'CAÍDO — Activar Failover VIP'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {haProxy.backends.map((b) => (
            <div
              key={b.name}
              className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-mono ${
                b.status === 'UP' ? 'bg-[#09090b] border-[#272238]' : 'bg-rose-500/10 border-rose-500/50'
              }`}
            >
              <div>
                <div className="text-zinc-100 font-bold">{b.name} ({b.ip}:{b.port})</div>
                <div className="text-[11px] text-zinc-400">Weight: {b.weight}% • Health: /health</div>
              </div>
              <button
                onClick={() =>
                  updateHaProxy((p) => ({
                    ...p,
                    backends: p.backends.map((x) =>
                      x.name === b.name ? { ...x, status: x.status === 'UP' ? 'DOWN' : 'UP' } : x
                    ),
                  }))
                }
                className={`px-3 py-1 rounded font-bold cursor-pointer ${
                  b.status === 'UP' ? 'bg-emerald-600/25 text-emerald-300' : 'bg-rose-600 text-white'
                }`}
              >
                {b.status === 'UP' ? 'UP' : 'DOWN → Levantar'}
              </button>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-mono">
          <button
            onClick={() => updateHaProxy((p) => ({ ...p, stickySessions: !p.stickySessions }))}
            className={`px-3 py-1.5 rounded-lg border cursor-pointer ${
              haProxy.stickySessions
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
            }`}
          >
            Sticky Sessions: {haProxy.stickySessions ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={() => updateHaProxy((p) => ({ ...p, xForwardedProto: !p.xForwardedProto }))}
            className={`px-3 py-1.5 rounded-lg border cursor-pointer ${
              haProxy.xForwardedProto
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
            }`}
          >
            X-Forwarded-Proto https: {haProxy.xForwardedProto ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Redis & Nginx Avanzado */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-zinc-100">Caché Redis (Memoria & Eviction)</h3>
          <div className="p-3 rounded-lg bg-[#09090b] border border-[#272238] font-mono text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-zinc-400">Uso RAM:</span>
              <span className={redis.oomError ? 'text-rose-400 font-bold' : 'text-cyan-300'}>
                {redis.usedMemoryMb}MB / {redis.maxmemoryMb}MB
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Política:</span>
              <span className={redis.policy === 'allkeys-lru' ? 'text-emerald-400' : 'text-amber-300'}>
                {redis.policy}
              </span>
            </div>
            {redis.oomError && (
              <div className="text-rose-400 text-[11px]">OOM command not allowed when used memory &gt; maxmemory</div>
            )}
          </div>
          <button
            onClick={() =>
              updateRedis((r) => ({
                ...r,
                policy: 'allkeys-lru',
                oomError: false,
                usedMemoryMb: Math.min(r.usedMemoryMb, 390),
              }))
            }
            className="w-full py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-mono font-semibold cursor-pointer"
          >
            Aplicar maxmemory-policy allkeys-lru
          </button>
        </div>

        <div className="xl:col-span-7 bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-zinc-100">Nginx Avanzado (Límites, Timeouts, CORS & TLS)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">client_max_body_size (MB)</label>
              <input
                type="number"
                value={nginxAdvanced.clientMaxBodySizeMb}
                onChange={(e) =>
                  updateNginxAdvanced((n) => ({ ...n, clientMaxBodySizeMb: Number(e.target.value) || 1 }))
                }
                className="w-full bg-[#09090b] border border-[#272238] rounded px-2.5 py-1.5 text-zinc-100"
              />
            </div>
            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">proxy_read_timeout (seg)</label>
              <input
                type="number"
                value={nginxAdvanced.proxyReadTimeoutSec}
                onChange={(e) =>
                  updateNginxAdvanced((n) => ({ ...n, proxyReadTimeoutSec: Number(e.target.value) || 5 }))
                }
                className="w-full bg-[#09090b] border border-[#272238] rounded px-2.5 py-1.5 text-zinc-100"
              />
            </div>
            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">Access-Control-Allow-Origin (CORS)</label>
              <input
                type="text"
                value={nginxAdvanced.corsOrigin}
                onChange={(e) => updateNginxAdvanced((n) => ({ ...n, corsOrigin: e.target.value }))}
                placeholder="https://intranet.sysforge.local"
                className="w-full bg-[#09090b] border border-[#272238] rounded px-2.5 py-1.5 text-zinc-100"
              />
            </div>
            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">TLS Mínimo / Certificado SSL</label>
              <div className="flex gap-2">
                <select
                  value={nginxAdvanced.tlsMinVersion}
                  onChange={(e) =>
                    updateNginxAdvanced((n) => ({
                      ...n,
                      tlsMinVersion: e.target.value as 'TLSv1.0' | 'TLSv1.2' | 'TLSv1.3',
                    }))
                  }
                  className="bg-[#09090b] border border-[#272238] rounded px-2 py-1.5 text-zinc-100"
                >
                  <option value="TLSv1.0">TLSv1.0</option>
                  <option value="TLSv1.2">TLSv1.2</option>
                  <option value="TLSv1.3">TLSv1.3</option>
                </select>
                <select
                  value={nginxAdvanced.sslCertFile}
                  onChange={(e) =>
                    updateNginxAdvanced((n) => ({
                      ...n,
                      sslCertFile: e.target.value as 'fullchain.pem' | 'cert.pem',
                    }))
                  }
                  className="flex-1 bg-[#09090b] border border-[#272238] rounded px-2 py-1.5 text-zinc-100"
                >
                  <option value="fullchain.pem">fullchain.pem</option>
                  <option value="cert.pem">cert.pem</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-xs font-mono pt-1">
            <button
              onClick={() => updateNginxAdvanced((n) => ({ ...n, duplicateHttpsRedirect: !n.duplicateHttpsRedirect }))}
              className={`px-2.5 py-1 rounded border cursor-pointer ${
                !nginxAdvanced.duplicateHttpsRedirect
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-500/20 border-rose-500/50 text-rose-300'
              }`}
            >
              Redirección HTTPS Duplicada: {nginxAdvanced.duplicateHttpsRedirect ? 'SÍ (Bucle)' : 'NO'}
            </button>
            <button
              onClick={() => updateNginxAdvanced((n) => ({ ...n, rateLimitingEnabled: !n.rateLimitingEnabled }))}
              className={`px-2.5 py-1 rounded border cursor-pointer ${
                nginxAdvanced.rateLimitingEnabled
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
              }`}
            >
              Rate-Limiting: {nginxAdvanced.rateLimitingEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => updateNginxAdvanced((n) => ({ ...n, hstsEnabled: !n.hstsEnabled }))}
              className={`px-2.5 py-1 rounded border cursor-pointer ${
                nginxAdvanced.hstsEnabled
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
              }`}
            >
              HSTS: {nginxAdvanced.hstsEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SecurityNtpConsole: React.FC = () => {
  const { state, updateSecurity } = useLab();
  const { security } = state;
  const [banIpInput, setBanIpInput] = useState('');
  const [sudoInput, setSudoInput] = useState('csilva');

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Fail2Ban + WAF */}
      <div className="xl:col-span-7 bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#272238]">
          <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            Fail2Ban, WAF & Políticas de Seguridad
          </h2>
          <button
            onClick={() => updateSecurity((s) => ({ ...s, fail2banActive: !s.fail2banActive }))}
            className={`px-3 py-1 rounded text-xs font-mono font-bold border cursor-pointer ${
              security.fail2banActive
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-rose-500/20 border-rose-500/50 text-rose-300'
            }`}
          >
            Fail2Ban: {security.fail2banActive ? 'ACTIVE' : 'STOPPED'}
          </button>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-mono text-zinc-400">IPs Baneadas en Jails (sshd / nginx):</div>
          <div className="flex flex-wrap gap-2">
            {security.bannedIps.length === 0 ? (
              <span className="text-xs font-mono text-zinc-500">(Ninguna IP baneada)</span>
            ) : (
              security.bannedIps.map((ip) => (
                <span
                  key={ip}
                  className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-mono"
                >
                  {ip}
                  <button
                    onClick={() =>
                      updateSecurity((s) => ({ ...s, bannedIps: s.bannedIps.filter((x) => x !== ip) }))
                    }
                    className="text-emerald-300 hover:underline cursor-pointer"
                  >
                    Unban
                  </button>
                </span>
              ))
            )}
          </div>
          <div className="flex gap-2 pt-1">
            <input
              type="text"
              value={banIpInput}
              onChange={(e) => setBanIpInput(e.target.value)}
              placeholder="Ej. 185.220.101.45"
              className="flex-1 bg-[#09090b] border border-[#272238] rounded px-3 py-1.5 text-xs font-mono text-zinc-100"
            />
            <button
              onClick={() => {
                const ip = banIpInput.trim();
                if (!ip) return;
                updateSecurity((s) => ({
                  ...s,
                  bannedIps: s.bannedIps.includes(ip) ? s.bannedIps : [...s.bannedIps, ip],
                }));
                setBanIpInput('');
              }}
              className="px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
            >
              Ban IP
            </button>
          </div>
        </div>

        {/* WAF & GPO */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#221d33] text-xs font-mono">
          <div className="p-3 rounded-lg bg-[#09090b] border border-[#272238] space-y-2">
            <div className="text-zinc-200 font-semibold">WAF (Web Application Firewall)</div>
            <div className="text-[11px] text-zinc-400">
              Falsos positivos 403 ("select"/"union"): {security.wafSqlFalsePositiveBlocked ? 'BLOQUEANDO' : 'Excepción OK'}
            </div>
            <button
              onClick={() =>
                updateSecurity((s) => ({ ...s, wafEnabled: true, wafSqlFalsePositiveBlocked: false }))
              }
              className="px-3 py-1 rounded bg-purple-600/25 border border-purple-500/40 text-purple-200 cursor-pointer"
            >
              Ajustar Excepción WAF
            </button>
          </div>
          <div className="p-3 rounded-lg bg-[#09090b] border border-[#272238] space-y-2">
            <div className="text-zinc-200 font-semibold">Directiva GPO Scripts (AD)</div>
            <div className="text-[11px] text-zinc-400">
              Estado: {security.gpoBlockScripts ? 'Restrict-Scripts (BLOQUEADO)' : 'Permitido'}
            </div>
            <button
              onClick={() => updateSecurity((s) => ({ ...s, gpoBlockScripts: !s.gpoBlockScripts }))}
              className="px-3 py-1 rounded bg-cyan-600/25 border border-cyan-500/40 text-cyan-200 cursor-pointer"
            >
              {security.gpoBlockScripts ? 'Permitir Scripts Internos' : 'Bloquear Scripts'}
            </button>
          </div>
        </div>
      </div>

      {/* NTP + Sudoers + /etc/hosts */}
      <div className="xl:col-span-5 bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-4 text-xs font-mono">
        <div className="p-3.5 rounded-lg bg-[#09090b] border border-[#272238] space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-zinc-100 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-cyan-400" /> NTP / Chrony Clock Skew
            </span>
            <span className={Math.abs(security.ntpOffsetSeconds) > 5 ? 'text-rose-400 font-bold' : 'text-emerald-400'}>
              {security.ntpOffsetSeconds.toFixed(3)}s
            </span>
          </div>
          <button
            onClick={() => updateSecurity((s) => ({ ...s, ntpOffsetSeconds: 0.001 }))}
            className="w-full py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-semibold cursor-pointer"
          >
            chronyc makestep (Resincronizar NTP)
          </button>
        </div>

        <div className="p-3.5 rounded-lg bg-[#09090b] border border-[#272238] space-y-2">
          <div className="font-bold text-zinc-100">SSH authorized_keys & Sudoers</div>
          <div className="flex items-center justify-between">
            <span className="text-zinc-400">authorized_keys: {security.authorizedKeysPerm}</span>
            <button
              onClick={() => updateSecurity((s) => ({ ...s, authorizedKeysPerm: '-rw-------' }))}
              className="px-2.5 py-1 rounded bg-emerald-600/25 border border-emerald-500/40 text-emerald-300 cursor-pointer"
            >
              chmod 600
            </button>
          </div>
          <div className="text-zinc-400">Grupo sudo: {security.sudoUsers.join(', ')}</div>
          <div className="flex gap-2">
            <input
              type="text"
              value={sudoInput}
              onChange={(e) => setSudoInput(e.target.value)}
              className="flex-1 bg-[#12101c] border border-[#272238] rounded px-2 py-1 text-zinc-100"
            />
            <button
              onClick={() => {
                const u = sudoInput.trim();
                if (!u) return;
                updateSecurity((s) => ({
                  ...s,
                  sudoUsers: s.sudoUsers.includes(u) ? s.sudoUsers : [...s.sudoUsers, u],
                }));
              }}
              className="px-2.5 py-1 rounded bg-purple-600 text-white cursor-pointer"
            >
              + sudo
            </button>
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-[#09090b] border border-[#272238] space-y-2">
          <div className="font-bold text-zinc-100">Archivo /etc/hosts (Overrides Locales)</div>
          {Object.keys(security.clientHostsOverride).length === 0 ? (
            <div className="text-emerald-400">Sin entradas fijas sospechosas.</div>
          ) : (
            <div className="space-y-1.5">
              {Object.entries(security.clientHostsOverride).map(([dom, ip]) => (
                <div key={dom} className="flex items-center justify-between text-amber-300">
                  <span>{ip} → {dom}</span>
                  <button
                    onClick={() => updateSecurity((s) => ({ ...s, clientHostsOverride: {} }))}
                    className="text-rose-400 hover:underline cursor-pointer"
                  >
                    Limpiar
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const PostgresAdminConsole: React.FC = () => {
  const { state, updatePostgresAdmin } = useLab();
  const pg = state.postgresAdmin;
  const [cidrInput, setCidrInput] = useState('172.18.0.0/16');

  return (
    <div className="bg-[#12101c] border border-[#272238] rounded-xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#272238]">
        <div>
          <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
            <Database className="w-4 h-4 text-cyan-400" />
            Consola PostgreSQL Admin (pg_stat_activity, pg_hba, Índices, Réplica & WAL)
          </h2>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="text-zinc-400">max_connections:</span>
          <input
            type="number"
            value={pg.maxConnections}
            onChange={(e) => updatePostgresAdmin((p) => ({ ...p, maxConnections: Number(e.target.value) || 20 }))}
            className="w-20 bg-[#09090b] border border-[#272238] rounded px-2 py-1 text-cyan-300"
          />
        </div>
      </div>

      {/* pg_stat_activity */}
      <div className="space-y-2">
        <div className="text-xs font-mono text-zinc-400">Sesiones activas (pg_stat_activity):</div>
        <div className="space-y-1.5">
          {pg.activeConnections.map((c) => (
            <div
              key={c.pid}
              className={`p-2.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs font-mono ${
                c.blocking || c.state === 'idle in transaction'
                  ? 'bg-rose-500/10 border-rose-500/50'
                  : 'bg-[#09090b] border-[#272238]'
              }`}
            >
              <div>
                <span className="text-purple-300 font-bold">PID {c.pid}</span> • {c.user} •{' '}
                <span className="text-amber-300">{c.state}</span> — <span className="text-zinc-300">{c.query}</span>
              </div>
              <button
                onClick={() =>
                  updatePostgresAdmin((p) => ({
                    ...p,
                    activeConnections: p.activeConnections.filter((x) => x.pid !== c.pid),
                  }))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600/25 border border-rose-500/40 text-rose-300 cursor-pointer"
              >
                <XOctagon className="w-3 h-3" /> Terminate PID
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* pg_hba.conf + Acciones rápidas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs font-mono">
        <div className="p-4 rounded-xl bg-[#09090b] border border-[#272238] space-y-2.5">
          <div className="font-bold text-zinc-100">pg_hba.conf — Subredes Autorizadas</div>
          <div className="flex flex-wrap gap-1.5">
            {pg.pgHbaAllowedCidrs.map((cidr) => (
              <span
                key={cidr}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/35 text-cyan-300"
              >
                {cidr}
                <button
                  onClick={() =>
                    updatePostgresAdmin((p) => ({
                      ...p,
                      pgHbaAllowedCidrs: p.pgHbaAllowedCidrs.filter((x) => x !== cidr),
                    }))
                  }
                  className="text-zinc-400 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={cidrInput}
              onChange={(e) => setCidrInput(e.target.value)}
              placeholder="172.18.0.0/16 o 10.244.0.0/16"
              className="flex-1 bg-[#12101c] border border-[#272238] rounded px-2.5 py-1 text-zinc-100"
            />
            <button
              onClick={() => {
                const v = cidrInput.trim();
                if (!v) return;
                updatePostgresAdmin((p) => ({
                  ...p,
                  pgHbaAllowedCidrs: p.pgHbaAllowedCidrs.includes(v) ? p.pgHbaAllowedCidrs : [...p.pgHbaAllowedCidrs, v],
                }));
              }}
              className="inline-flex items-center gap-1 px-3 py-1 rounded bg-purple-600 text-white cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Añadir
            </button>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#09090b] border border-[#272238] space-y-2.5">
          <div className="font-bold text-zinc-100">Privilegios, Índices, Réplica & WAL</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => updatePostgresAdmin((p) => ({ ...p, appUserGranted: true }))}
              className={`p-2 rounded border text-left cursor-pointer ${
                pg.appUserGranted ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300' : 'bg-rose-500/20 border-rose-500/50 text-rose-200'
              }`}
            >
              GRANT app_user: {pg.appUserGranted ? 'OK' : 'FALTA → Aplicar'}
            </button>
            <button
              onClick={() => updatePostgresAdmin((p) => ({ ...p, hasInventarioIndex: true }))}
              className={`p-2 rounded border text-left cursor-pointer ${
                pg.hasInventarioIndex ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300' : 'bg-amber-500/20 border-amber-500/50 text-amber-200'
              }`}
            >
              Índice SKU: {pg.hasInventarioIndex ? 'OK' : 'FULL SCAN → Crear'}
            </button>
            <button
              onClick={() => updatePostgresAdmin((p) => ({ ...p, replicaRunning: true, replicaLagSeconds: 0 }))}
              className={`p-2 rounded border text-left cursor-pointer ${
                pg.replicaRunning && pg.replicaLagSeconds === 0
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-500/20 border-rose-500/50 text-rose-200'
              }`}
            >
              Réplica Lag: {pg.replicaLagSeconds}s {pg.replicaRunning ? '' : '→ Reactivar'}
            </button>
            <button
              onClick={() => updatePostgresAdmin((p) => ({ ...p, walArchiveError: false, walUsagePercent: 18 }))}
              className={`p-2 rounded border text-left cursor-pointer ${
                !pg.walArchiveError && pg.walUsagePercent < 80
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-500/20 border-rose-500/50 text-rose-200'
              }`}
            >
              <RefreshCw className="w-3 h-3 inline mr-1" />
              pg_wal: {pg.walUsagePercent}% {pg.walArchiveError ? '→ Purgar' : ''}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
