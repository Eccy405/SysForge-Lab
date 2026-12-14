import type { LabState, TicketDefinition } from '../types/lab';

const clone = (s: LabState): LabState => JSON.parse(JSON.stringify(s)) as LabState;

export const TICKETS_ACT6: TicketDefinition[] = [
  {
    id: 'tk-67',
    code: 'INC-6001',
    title: 'HAProxy backend app-02 DOWN: sobrecarga del 100% en app-01',
    priority: 'Alta',
    category: 'Acto VI / HAProxy Backends',
    affectedUser: 'Toda la empresa',
    affectedHost: 'HAProxy (app-02)',
    symptom:
      'El nodo app-02 falla el health check /health y aparece DOWN en HAProxy, enviando todo el tráfico únicamente a app-01.',
    hint: 'En Consola Admin > HA, Redis & Nginx levanta el backend app-02 a estado UP.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.haProxy.backends = s.haProxy.backends.map((b) =>
        b.name === 'app-02' ? { ...b, status: 'DOWN' } : b
      );
      return s;
    },
    validate: (state) => {
      const ok = state.haProxy.backends.every((b) => b.status === 'UP');
      return {
        ok,
        details: ok
          ? 'app-01 y app-02 ambos UP; balanceo 50/50 restaurado.'
          : 'El backend app-02 sigue en estado DOWN.',
      };
    },
  },
  {
    id: 'tk-68',
    code: 'INC-6002',
    title: 'Sesiones perdidas al balancear entre app-01 y app-02',
    priority: 'Alta',
    category: 'Acto VI / Sticky Sessions',
    affectedUser: 'Ventas',
    affectedHost: 'HAProxy',
    symptom:
      'Los usuarios son expulsados aleatoriamente al login al navegar entre pantallas porque las peticiones rebotan entre app-01 y app-02 sin afinidad.',
    hint: 'Activa Sticky Sessions en Consola Admin > HA, Redis & Nginx.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.haProxy.stickySessions = false;
      return s;
    },
    validate: (state) => ({
      ok: state.haProxy.stickySessions,
      details: state.haProxy.stickySessions
        ? 'Sticky Sessions activadas en HAProxy; sesiones estables.'
        : 'Sticky Sessions sigue desactivado en HAProxy.',
    }),
  },
  {
    id: 'tk-69',
    code: 'INC-6003',
    title: 'Nginx 413 Request Entity Too Large al subir PDFs de 8 MB',
    priority: 'Media',
    category: 'Acto VI / Nginx Upload Limit',
    affectedUser: 'Contabilidad',
    affectedHost: 'SRV-CORE (Nginx)',
    symptom:
      'Contabilidad no puede adjuntar facturas PDF de 8 MB; Nginx rechaza la petición con HTTP 413.',
    hint: 'En Consola Admin > HA, Redis & Nginx sube client_max_body_size de 1 MB a >= 20 MB.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.nginxAdvanced.clientMaxBodySizeMb = 1;
      return s;
    },
    validate: (state) => ({
      ok: state.nginxAdvanced.clientMaxBodySizeMb >= 20,
      details:
        state.nginxAdvanced.clientMaxBodySizeMb >= 20
          ? `client_max_body_size ajustado a ${state.nginxAdvanced.clientMaxBodySizeMb}M.`
          : `client_max_body_size actual es ${state.nginxAdvanced.clientMaxBodySizeMb}M (requiere >= 20M).`,
    }),
  },
  {
    id: 'tk-70',
    code: 'INC-6004',
    title: 'Nginx 504 Gateway Timeout en reportes pesados (corte exacto a los 5s)',
    priority: 'Alta',
    category: 'Acto VI / Nginx Timeout',
    affectedUser: 'Gerencia',
    affectedHost: 'SRV-CORE (Nginx)',
    symptom:
      'Los reportes financieros pesados fallan exactamente a los 5 segundos con 504 Gateway Timeout.',
    hint: 'En Consola Admin > HA, Redis & Nginx aumenta proxy_read_timeout de 5s a >= 60s.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.nginxAdvanced.proxyReadTimeoutSec = 5;
      return s;
    },
    validate: (state) => ({
      ok: state.nginxAdvanced.proxyReadTimeoutSec >= 60,
      details:
        state.nginxAdvanced.proxyReadTimeoutSec >= 60
          ? `proxy_read_timeout ajustado a ${state.nginxAdvanced.proxyReadTimeoutSec}s.`
          : `proxy_read_timeout actual es ${state.nginxAdvanced.proxyReadTimeoutSec}s (requiere >= 60s).`,
    }),
  },
  {
    id: 'tk-71',
    code: 'INC-6005',
    title: 'Bucle ERR_TOO_MANY_REDIRECTS entre HAProxy y Nginx',
    priority: 'Crítica',
    category: 'Acto VI / SSL Termination',
    affectedUser: 'Toda la empresa',
    affectedHost: 'HAProxy / Nginx',
    symptom:
      'HAProxy termina SSL y pasa HTTP a Nginx, que vuelve a redirigir a HTTPS provocando un bucle infinito.',
    hint: 'En Consola Admin > HA, Redis & Nginx activa X-Forwarded-Proto https en HAProxy y desactiva la redirección duplicada en Nginx.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.haProxy.xForwardedProto = false;
      s.nginxAdvanced.duplicateHttpsRedirect = true;
      return s;
    },
    validate: (state) => {
      const ok = state.haProxy.xForwardedProto && !state.nginxAdvanced.duplicateHttpsRedirect;
      return {
        ok,
        details: ok
          ? 'X-Forwarded-Proto habilitado y redirección duplicada eliminada.'
          : 'Activa X-Forwarded-Proto en HAProxy y desactiva la redirección HTTPS duplicada en Nginx.',
      };
    },
  },
  {
    id: 'tk-72',
    code: 'INC-6006',
    title: 'Redis OOM command not allowed (política noeviction llena)',
    priority: 'Crítica',
    category: 'Acto VI / Redis Memory',
    affectedUser: 'Operaciones',
    affectedHost: 'SRV-CORE (Redis)',
    symptom:
      'La caché Redis dejó de aceptar nuevas sesiones al llenar maxmemory con política noeviction.',
    hint: 'Ejecuta "redis-cli info memory" y luego "redis-cli config set maxmemory-policy allkeys-lru" (o cámbialo en Consola Admin > HA, Redis & Nginx).',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'srv-main';
      s.redis.usedMemoryMb = 512;
      s.redis.policy = 'noeviction';
      s.redis.oomError = true;
      return s;
    },
    validate: (state) => ({
      ok: state.redis.policy === 'allkeys-lru' && !state.redis.oomError,
      details:
        state.redis.policy === 'allkeys-lru' && !state.redis.oomError
          ? 'Política Redis cambiada a allkeys-lru; escrituras restauradas.'
          : 'Redis sigue en OOM / noeviction. Ejecuta redis-cli config set maxmemory-policy allkeys-lru.',
    }),
  },
  {
    id: 'tk-73',
    code: 'INC-6007',
    title: 'Cadena SSL incompleta: móviles y curl rechazan el certificado (cert.pem)',
    priority: 'Alta',
    category: 'Acto VI / SSL Chain',
    affectedUser: 'Usuarios Móviles / APIs',
    affectedHost: 'SRV-CORE (Nginx SSL)',
    symptom:
      'El certificado es válido pero Nginx está sirviendo cert.pem sin los certificados intermedios de la CA.',
    hint: 'En Consola Admin > HA, Redis & Nginx cambia el archivo SSL de cert.pem a fullchain.pem.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.nginxAdvanced.sslCertFile = 'cert.pem';
      return s;
    },
    validate: (state) => ({
      ok: state.nginxAdvanced.sslCertFile === 'fullchain.pem',
      details:
        state.nginxAdvanced.sslCertFile === 'fullchain.pem'
          ? 'Cadena completa fullchain.pem configurada en Nginx.'
          : 'Nginx aún sirve cert.pem sin cadena intermedia.',
    }),
  },
  {
    id: 'tk-74',
    code: 'INC-6008',
    title: 'WAF Falso Positivo 403 en búsquedas legítimas de catálogo',
    priority: 'Alta',
    category: 'Acto VI / WAF Rules',
    affectedUser: 'Ventas',
    affectedHost: 'SRV-CORE (WAF)',
    symptom:
      'El WAF bloquea con 403 Forbidden búsquedas legítimas de productos que contienen palabras como "select" o "union".',
    hint: 'En Consola Admin > Seguridad & NTP ajusta la excepción de falsos positivos del WAF manteniendo el WAF activo.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.security.wafEnabled = true;
      s.security.wafSqlFalsePositiveBlocked = true;
      return s;
    },
    validate: (state) => ({
      ok: state.security.wafEnabled && !state.security.wafSqlFalsePositiveBlocked,
      details:
        state.security.wafEnabled && !state.security.wafSqlFalsePositiveBlocked
          ? 'Excepción WAF aplicada sin desactivar la protección.'
          : 'Mantén WAF activo y elimina el bloqueo de falsos positivos.',
    }),
  },
  {
    id: 'tk-75',
    code: 'INC-6009',
    title: 'Mitigación DDoS L7 / Fuerza Bruta desde 185.220.101.45',
    priority: 'Crítica',
    category: 'Acto VI / Rate-Limiting & Fail2Ban',
    affectedUser: 'Toda la empresa',
    affectedHost: 'SRV-CORE (Nginx / Fail2Ban)',
    symptom:
      'CPU de Nginx al 100% por ráfagas masivas de peticiones desde 185.220.101.45.',
    hint: 'Activa rate-limiting en Consola Admin > HA, Redis & Nginx y banea la IP atacante con "fail2ban-client set nginx banip 185.220.101.45".',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'srv-main';
      s.nginxAdvanced.rateLimitingEnabled = false;
      s.security.bannedIps = [];
      return s;
    },
    validate: (state) => {
      const rl = state.nginxAdvanced.rateLimitingEnabled;
      const banned = state.security.bannedIps.includes('185.220.101.45');
      if (rl && banned) {
        return { ok: true, details: 'Rate-limiting activo y 185.220.101.45 baneada.' };
      }
      return {
        ok: false,
        details: `${!rl ? 'Activa rate-limiting en Nginx. ' : ''}${!banned ? 'Banea la IP 185.220.101.45 en Fail2Ban.' : ''}`,
      };
    },
  },
  {
    id: 'tk-76',
    code: 'INC-6010',
    title: 'Failover VIP Keepalived roto: VIP 192.168.10.5 sin dueño',
    priority: 'Crítica',
    category: 'Acto VI / Keepalived VRRP',
    affectedUser: 'Toda la empresa',
    affectedHost: 'HAProxy / Keepalived',
    symptom:
      'Al caer el balanceador primario, la VIP 192.168.10.5 no conmutó al secundario porque Keepalived está detenido.',
    hint: 'En Consola Admin > HA, Redis & Nginx activa Keepalived y asigna la VIP 192.168.10.5 a un nodo activo (lb-01 o lb-02).',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.haProxy.keepalivedActive = false;
      s.haProxy.vipOwner = 'none';
      return s;
    },
    validate: (state) => ({
      ok: state.haProxy.keepalivedActive && state.haProxy.vipOwner !== 'none',
      details:
        state.haProxy.keepalivedActive && state.haProxy.vipOwner !== 'none'
          ? `Keepalived activo; VIP ${state.haProxy.vip} servida por ${state.haProxy.vipOwner}.`
          : 'Activa Keepalived y realiza failover de la VIP.',
    }),
  },
  {
    id: 'tk-77',
    code: 'INC-6011',
    title: 'Error CORS: intranet.sysforge.local bloqueado al consultar api.sysforge.local',
    priority: 'Media',
    category: 'Acto VI / Nginx CORS',
    affectedUser: 'Desarrollo',
    affectedHost: 'SRV-CORE (Nginx)',
    symptom:
      'El navegador bloquea peticiones fetch desde https://intranet.sysforge.local hacia api.sysforge.local por ausencia de Access-Control-Allow-Origin.',
    hint: 'En Consola Admin > HA, Redis & Nginx configura Access-Control-Allow-Origin con "https://intranet.sysforge.local".',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.nginxAdvanced.corsOrigin = '';
      return s;
    },
    validate: (state) => ({
      ok: state.nginxAdvanced.corsOrigin.includes('intranet.sysforge.local'),
      details: state.nginxAdvanced.corsOrigin.includes('intranet.sysforge.local')
        ? 'Header Access-Control-Allow-Origin configurado correctamente.'
        : 'Configura Access-Control-Allow-Origin a https://intranet.sysforge.local.',
    }),
  },
  {
    id: 'tk-78',
    code: 'INC-6012',
    title: 'Hardening TLS 1.3: desactivar TLSv1.0/1.1 y habilitar HSTS en Nginx',
    priority: 'Alta',
    category: 'Acto VI / TLS Hardening',
    affectedUser: 'Seguridad Informática',
    affectedHost: 'SRV-CORE (Nginx)',
    symptom:
      'El escáner de cumplimiento detectó soporte heredado para TLSv1.0 y ausencia de cabecera HSTS.',
    hint: 'En Consola Admin > HA, Redis & Nginx sube la versión mínima TLS a TLSv1.2 o TLSv1.3 y activa HSTS.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.nginxAdvanced.tlsMinVersion = 'TLSv1.0';
      s.nginxAdvanced.hstsEnabled = false;
      return s;
    },
    validate: (state) => ({
      ok: state.nginxAdvanced.tlsMinVersion !== 'TLSv1.0' && state.nginxAdvanced.hstsEnabled,
      details:
        state.nginxAdvanced.tlsMinVersion !== 'TLSv1.0' && state.nginxAdvanced.hstsEnabled
          ? `Hardening TLS aplicado (${state.nginxAdvanced.tlsMinVersion} + HSTS).`
          : 'Sube TLS mínimo a TLSv1.2/TLSv1.3 y activa HSTS.',
    }),
  },
];
