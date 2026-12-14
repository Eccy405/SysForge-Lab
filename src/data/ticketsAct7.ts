import type { LabState, TicketDefinition } from '../types/lab';

const clone = (s: LabState): LabState => JSON.parse(JSON.stringify(s)) as LabState;

export const TICKETS_ACT7: TicketDefinition[] = [
  {
    id: 'tk-79',
    code: 'INC-7001',
    title: 'K8s ImagePullBackOff: pod api-inventario intenta descargar tag v2.4.99 inexistente',
    priority: 'Crítica',
    category: 'Acto VII / K8s ImagePull',
    affectedUser: 'Equipo DevOps',
    affectedHost: 'K8s (api-inventario)',
    symptom:
      'El Deployment api-inventario quedó en ImagePullBackOff tras un cambio de tag erróneo.',
    hint: 'Ejecuta "kubectl describe pod api-inventario" y corrige la imagen a "sysforge/api-inventario:v2.4.1" en Consola Admin > Mini-K8s & CI/CD.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'srv-main';
      s.k8s.deployments = s.k8s.deployments.map((d) =>
        d.name === 'api-inventario'
          ? { ...d, image: 'sysforge/api-inventario:v2.4.99', status: 'ImagePullBackOff', logs: ['Failed to pull image sysforge/api-inventario:v2.4.99: manifest unknown'] }
          : d
      );
      return s;
    },
    validate: (state) => {
      const dep = state.k8s.deployments.find((d) => d.name === 'api-inventario');
      const ok = Boolean(dep && dep.image === 'sysforge/api-inventario:v2.4.1' && dep.status === 'Running');
      return {
        ok,
        details: ok
          ? 'Imagen corregida a v2.4.1 y pod api-inventario Running.'
          : `api-inventario tiene imagen ${dep?.image} (estado ${dep?.status}).`,
      };
    },
  },
  {
    id: 'tk-80',
    code: 'INC-7002',
    title: 'K8s OOMKilled (Exit 137): worker-facturas sin memoria suficiente',
    priority: 'Crítica',
    category: 'Acto VII / K8s Limits',
    affectedUser: 'Facturación',
    affectedHost: 'K8s (worker-facturas)',
    symptom:
      'El pod worker-facturas muere con OOMKilled (Exit Code 137) cada vez que procesa un lote.',
    hint: 'En Consola Admin > Mini-K8s & CI/CD sube limits.memory de worker-facturas de 128Mi a >= 512Mi.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.k8s.deployments = s.k8s.deployments.map((d) =>
        d.name === 'worker-facturas'
          ? { ...d, memoryLimitMi: 128, status: 'OOMKilled', logs: ['State: Terminated Reason: OOMKilled ExitCode: 137'] }
          : d
      );
      return s;
    },
    validate: (state) => {
      const dep = state.k8s.deployments.find((d) => d.name === 'worker-facturas');
      const ok = Boolean(dep && dep.memoryLimitMi >= 512 && dep.status === 'Running');
      return {
        ok,
        details: ok
          ? `Límite de memoria aumentado a ${dep?.memoryLimitMi}Mi y worker-facturas Running.`
          : `Límite actual: ${dep?.memoryLimitMi}Mi (requiere >= 512Mi).`,
      };
    },
  },
  {
    id: 'tk-81',
    code: 'INC-7003',
    title: 'K8s CrashLoopBackOff por Secret faltante (JWT_SECRET)',
    priority: 'Crítica',
    category: 'Acto VII / K8s Secrets',
    affectedUser: 'Operaciones',
    affectedHost: 'K8s (api-inventario)',
    symptom:
      'kubectl logs api-inventario muestra "FATAL: Missing required environment secret JWT_SECRET".',
    hint: 'Agrega JWT_SECRET en Consola Admin > Mini-K8s & CI/CD y reinicia el Deployment api-inventario.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'srv-main';
      delete s.k8s.secrets.JWT_SECRET;
      s.k8s.deployments = s.k8s.deployments.map((d) =>
        d.name === 'api-inventario'
          ? { ...d, status: 'CrashLoopBackOff', logs: ['FATAL: Missing required secret JWT_SECRET'] }
          : d
      );
      return s;
    },
    validate: (state) => {
      const dep = state.k8s.deployments.find((d) => d.name === 'api-inventario');
      const ok = Boolean(state.k8s.secrets.JWT_SECRET && dep?.status === 'Running');
      return {
        ok,
        details: ok
          ? 'Secret JWT_SECRET restaurado y api-inventario Running.'
          : 'Agrega JWT_SECRET en K8s Secrets y reinicia api-inventario.',
      };
    },
  },
  {
    id: 'tk-82',
    code: 'INC-7004',
    title: 'Service K8s api-svc sin Endpoints (selector / targetPort desalineado)',
    priority: 'Alta',
    category: 'Acto VII / K8s Service',
    affectedUser: 'Desarrollo',
    affectedHost: 'K8s (api-svc)',
    symptom:
      'Los pods están Running en el puerto 8080, pero el tráfico hacia el Service api-svc da timeout por falta de endpoints.',
    hint: 'En Consola Admin > Mini-K8s & CI/CD alinea el selector del Service y corrige targetPort a 8080.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.k8s.serviceSelectorOk = false;
      s.k8s.serviceTargetPort = 8085;
      return s;
    },
    validate: (state) => ({
      ok: state.k8s.serviceSelectorOk && state.k8s.serviceTargetPort === 8080,
      details:
        state.k8s.serviceSelectorOk && state.k8s.serviceTargetPort === 8080
          ? 'Selector alineado y targetPort=8080 configurado en api-svc.'
          : 'Alinea el selector y fija targetPort=8080 en api-svc.',
    }),
  },
  {
    id: 'tk-83',
    code: 'INC-7005',
    title: 'Pod Pending + Nodo worker-02 en estado Cordoned',
    priority: 'Alta',
    category: 'Acto VII / K8s Scheduling',
    affectedUser: 'Equipo DevOps',
    affectedHost: 'K8s (worker-02)',
    symptom:
      'El nuevo pod worker-facturas queda en estado Pending porque worker-02 está Cordoned y solicita 16000m de CPU.',
    hint: 'Ejecuta "kubectl uncordon worker-02" y baja el CPU request de worker-facturas a <= 500m en Consola Admin > Mini-K8s.',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'srv-main';
      s.k8s.nodes = s.k8s.nodes.map((n) => (n.name === 'worker-02' ? { ...n, status: 'Cordoned' } : n));
      s.k8s.deployments = s.k8s.deployments.map((d) =>
        d.name === 'worker-facturas'
          ? { ...d, cpuRequestM: 16000, status: 'Pending', logs: ['0/2 nodes available: 1 node unschedulable (Cordoned), 1 Insufficient cpu'] }
          : d
      );
      return s;
    },
    validate: (state) => {
      const w2 = state.k8s.nodes.find((n) => n.name === 'worker-02');
      const dep = state.k8s.deployments.find((d) => d.name === 'worker-facturas');
      const ok = Boolean(w2?.status === 'Ready' && dep && dep.cpuRequestM <= 500 && dep.status === 'Running');
      return {
        ok,
        details: ok
          ? 'worker-02 uncordoned, CPU request normalizado y pod Running.'
          : 'Ejecuta kubectl uncordon worker-02 y baja CPU request de worker-facturas a <= 500m.',
      };
    },
  },
  {
    id: 'tk-84',
    code: 'INC-7006',
    title: 'Liveness Probe mal calibrada: mata el pod a los 2 segundos antes de arrancar',
    priority: 'Alta',
    category: 'Acto VII / K8s Probes',
    affectedUser: 'Desarrollo',
    affectedHost: 'K8s (api-inventario)',
    symptom:
      'El pod api-inventario tarda 12s en iniciar pero la Liveness Probe tiene initialDelaySeconds=2 y lo reinicia en bucle.',
    hint: 'En Consola Admin > Mini-K8s & CI/CD sube initialDelaySeconds de api-inventario a >= 20s.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.k8s.deployments = s.k8s.deployments.map((d) =>
        d.name === 'api-inventario'
          ? { ...d, livenessDelaySec: 2, status: 'CrashLoopBackOff', logs: ['Liveness probe failed: connection refused (killed at 2s)'] }
          : d
      );
      return s;
    },
    validate: (state) => {
      const dep = state.k8s.deployments.find((d) => d.name === 'api-inventario');
      const ok = Boolean(dep && dep.livenessDelaySec >= 20 && dep.status === 'Running');
      return {
        ok,
        details: ok
          ? `Liveness Probe ajustada a ${dep?.livenessDelaySec}s; api-inventario estable.`
          : `initialDelaySeconds actual: ${dep?.livenessDelaySec}s (requiere >= 20s).`,
      };
    },
  },
  {
    id: 'tk-85',
    code: 'INC-7007',
    title: 'Ingress 404 Not Found: ruta /api apunta a Service eliminado',
    priority: 'Alta',
    category: 'Acto VII / K8s Ingress',
    affectedUser: 'Operaciones',
    affectedHost: 'K8s (Ingress)',
    symptom:
      'Todas las peticiones a /api devuelven 404 Not Found porque el Ingress apunta a "api-legacy-svc".',
    hint: 'En Consola Admin > Mini-K8s & CI/CD cambia el backend del Ingress a "api-svc".',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.k8s.ingressBackend = 'api-legacy-svc';
      return s;
    },
    validate: (state) => ({
      ok: state.k8s.ingressBackend === 'api-svc',
      details:
        state.k8s.ingressBackend === 'api-svc'
          ? 'Ingress apuntando correctamente a api-svc.'
          : `Ingress apunta a "${state.k8s.ingressBackend}" (debe ser "api-svc").`,
    }),
  },
  {
    id: 'tk-86',
    code: 'INC-7008',
    title: 'Pipeline CI/CD bloqueado en stage Test por token expirado',
    priority: 'Media',
    category: 'Acto VII / CI-CD Pipeline',
    affectedUser: 'Equipo Desarrollo',
    affectedHost: 'CI/CD Runner',
    symptom:
      'Los despliegues están frenados porque el stage Test falla con "401 Unauthorized: CI_REGISTRY_TOKEN expired".',
    hint: 'En Consola Admin > Mini-K8s & CI/CD rota el token del Pipeline y relanza el build.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.k8s.pipeline = {
        stage: 'Test',
        status: 'Failed',
        tokenValid: false,
        lastLog: '[CI/CD] ERROR 401 Unauthorized: CI_REGISTRY_TOKEN expired during stage Test.',
      };
      return s;
    },
    validate: (state) => ({
      ok: state.k8s.pipeline.tokenValid && state.k8s.pipeline.status === 'Passed',
      details:
        state.k8s.pipeline.tokenValid && state.k8s.pipeline.status === 'Passed'
          ? 'Token CI/CD renovado y pipeline Passed.'
          : 'Rota el token y relanza el pipeline en Consola Admin > Mini-K8s & CI/CD.',
    }),
  },
  {
    id: 'tk-87',
    code: 'INC-7009',
    title: 'Rollback de Producción: versión v3.2 genera errores HTTP 500 masivos',
    priority: 'Crítica',
    category: 'Acto VII / K8s Rollback',
    affectedUser: 'Toda la empresa',
    affectedHost: 'K8s (api-inventario)',
    symptom:
      'Tras desplegar sysforge/api-inventario:v3.2, el 100% de las peticiones devuelven HTTP 500.',
    hint: 'Ejecuta "kubectl rollout undo deployment/api-inventario" (o pulsa Rollback en Consola Admin > Mini-K8s).',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'srv-main';
      s.k8s.deployments = s.k8s.deployments.map((d) =>
        d.name === 'api-inventario'
          ? {
              ...d,
              image: 'sysforge/api-inventario:v3.2.0',
              previousImage: 'sysforge/api-inventario:v2.4.1',
              badVersion500: true,
              logs: ['ERROR 500 Unhandled NullPointerException in v3.2.0'],
            }
          : d
      );
      return s;
    },
    validate: (state) => {
      const dep = state.k8s.deployments.find((d) => d.name === 'api-inventario');
      const ok = Boolean(dep && !dep.badVersion500 && dep.image === 'sysforge/api-inventario:v2.4.1');
      return {
        ok,
        details: ok
          ? 'Rollback completado a v2.4.1; producción estable.'
          : 'Ejecuta kubectl rollout undo deployment/api-inventario.',
      };
    },
  },
  {
    id: 'tk-88',
    code: 'INC-7010',
    title: 'NetworkPolicy bloqueando tráfico de pods hacia la base de datos',
    priority: 'Crítica',
    category: 'Acto VII / K8s NetworkPolicy',
    affectedUser: 'Operaciones',
    affectedHost: 'K8s (NetworkPolicy)',
    symptom:
      'Los pods del namespace frontend/backend no logran alcanzar la base de datos por una regla NetworkPolicy restrictiva.',
    hint: 'En Consola Admin > Mini-K8s & CI/CD habilita la regla Ingress/Egress hacia BD en la NetworkPolicy.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.k8s.networkPolicyAllowDb = false;
      return s;
    },
    validate: (state) => ({
      ok: state.k8s.networkPolicyAllowDb,
      details: state.k8s.networkPolicyAllowDb
        ? 'NetworkPolicy corregida; pods alcanzan la base de datos.'
        : 'Habilita el tráfico hacia BD en la NetworkPolicy.',
    }),
  },
  {
    id: 'tk-89',
    code: 'INC-7011',
    title: 'Ingress TLS expirado: renovar con certbot y sincronizar Secret TLS',
    priority: 'Alta',
    category: 'Acto VII / K8s Ingress TLS',
    affectedUser: 'Toda la empresa',
    affectedHost: 'K8s / Certbot',
    symptom:
      'El Ingress HTTPS alerta certificado caducado en el Secret TLS del cluster.',
    hint: 'Ejecuta "certbot renew" y sincroniza el Secret TLS del Ingress en Consola Admin > Mini-K8s & CI/CD.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.k8s.ingressTlsValid = false;
      s.nginxVhosts = s.nginxVhosts.map((v) => ({ ...v, sslValid: false, sslExpiresAt: '2026-12-01' }));
      return s;
    },
    validate: (state) => ({
      ok: state.k8s.ingressTlsValid && state.nginxVhosts.every((v) => v.sslValid),
      details:
        state.k8s.ingressTlsValid && state.nginxVhosts.every((v) => v.sslValid)
          ? 'Certificados renovados y Secret TLS del Ingress sincronizado.'
          : 'Ejecuta certbot renew y sincroniza el Secret TLS en Mini-K8s.',
    }),
  },
  {
    id: 'tk-90',
    code: 'INC-7012',
    title: 'Crisis K8s + BD: worker-01 NotReady (disco lleno) + PostgreSQL max_connections',
    priority: 'Crítica',
    category: 'Acto VII / K8s + PostgreSQL',
    affectedUser: 'Toda la empresa',
    affectedHost: 'K8s & SRV-CORE',
    symptom:
      'worker-01 entró en NotReady por DiskPressure y api-inventario está en CrashLoopBackOff porque PostgreSQL agotó max_connections.',
    hint: '1) Libera disco en worker-01 (Consola Admin > Mini-K8s), 2) Sube max_connections >= 100 en PostgreSQL, 3) Reinicia api-inventario.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.k8s.nodes = s.k8s.nodes.map((n) =>
        n.name === 'worker-01' ? { ...n, status: 'NotReady', diskFull: true } : n
      );
      s.postgresAdmin.maxConnections = 15;
      s.k8s.deployments = s.k8s.deployments.map((d) =>
        d.name === 'api-inventario'
          ? { ...d, status: 'CrashLoopBackOff', logs: ['FATAL: too many clients already (PostgreSQL)'] }
          : d
      );
      return s;
    },
    validate: (state) => {
      const w1Ok = state.k8s.nodes.find((n) => n.name === 'worker-01')?.status === 'Ready';
      const pgOk = state.postgresAdmin.maxConnections >= 100;
      const apiOk = state.k8s.deployments.find((d) => d.name === 'api-inventario')?.status === 'Running';
      if (w1Ok && pgOk && apiOk) {
        return { ok: true, details: 'worker-01 Ready, PostgreSQL max_connections >= 100 y api-inventario Running.' };
      }
      return {
        ok: false,
        details: `${!w1Ok ? 'Libera disco de worker-01. ' : ''}${!pgOk ? 'Sube max_connections >= 100. ' : ''}${!apiOk ? 'Levanta api-inventario.' : ''}`,
      };
    },
  },
];
