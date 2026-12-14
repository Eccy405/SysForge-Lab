import type { LabState, TicketDefinition } from '../types/lab';
import { testTcpConnection } from '../engine/networkEngine';

const clone = (s: LabState): LabState => JSON.parse(JSON.stringify(s)) as LabState;

export const TICKETS_ACT5: TicketDefinition[] = [
  {
    id: 'tk-55',
    code: 'INC-5001',
    title: 'Expansión LVM en caliente: /data al 100% con 50 GB libres en vg_data',
    priority: 'Crítica',
    category: 'Acto V / LVM Storage',
    affectedUser: 'Infraestructura',
    affectedHost: 'SRV-CORE (/dev/vg_data/lv_data)',
    symptom:
      'El volumen lógico /data está al 100% (40G), pero el Volume Group vg_data aún dispone de 50 GB sin asignar.',
    hint: 'En SRV-CORE ejecuta "lvextend -l +100%FREE /dev/vg_data/lv_data" y luego "resize2fs /dev/vg_data/lv_data" (o usa Consola Admin > Storage & Red).',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'srv-main';
      s.enterpriseNetStorage.lvmVgFreeGb = 50;
      s.enterpriseNetStorage.lvmLvSizeGb = 40;
      s.enterpriseNetStorage.lvmFsSizeGb = 40;
      return s;
    },
    validate: (state) => {
      const ok = state.enterpriseNetStorage.lvmLvSizeGb >= 90 && state.enterpriseNetStorage.lvmFsSizeGb >= 90;
      return {
        ok,
        details: ok
          ? `Volumen LVM y filesystem expandidos online a ${state.enterpriseNetStorage.lvmFsSizeGb} GB.`
          : `Tamaño actual: LV=${state.enterpriseNetStorage.lvmLvSizeGb}G, FS=${state.enterpriseNetStorage.lvmFsSizeGb}G. Ejecuta lvextend y resize2fs.`,
      };
    },
  },
  {
    id: 'tk-56',
    code: 'INC-5002',
    title: '/etc/fstab corrupto: /mnt/backups no montó tras reiniciar SRV-CORE',
    priority: 'Alta',
    category: 'Acto V / Linux fstab',
    affectedUser: 'Operaciones TI',
    affectedHost: 'SRV-CORE (/etc/fstab)',
    symptom:
      'Tras el reinicio programado del servidor, la partición /mnt/backups quedó desmontada por un UUID inválido en /etc/fstab.',
    hint: 'Inspecciona "cat /etc/fstab", corrige el UUID en Consola Admin > Storage & Red y ejecuta "mount -a".',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'srv-main';
      s.enterpriseNetStorage.fstabValid = false;
      s.enterpriseNetStorage.backupMounted = false;
      return s;
    },
    validate: (state) => ({
      ok: state.enterpriseNetStorage.fstabValid && state.enterpriseNetStorage.backupMounted,
      details:
        state.enterpriseNetStorage.fstabValid && state.enterpriseNetStorage.backupMounted
          ? '/etc/fstab reparado y /mnt/backups montado correctamente.'
          : 'Corrige /etc/fstab y ejecuta mount -a.',
    }),
  },
  {
    id: 'tk-57',
    code: 'INC-5003',
    title: 'Share NFS en modo Solo Lectura (ro): nodos de app no guardan adjuntos',
    priority: 'Alta',
    category: 'Acto V / NFS Exports',
    affectedUser: 'Equipo Operaciones',
    affectedHost: 'SRV-CORE (/etc/exports)',
    symptom:
      'Los servidores de aplicación pueden leer archivos en /srv/nfs/adjuntos pero reciben "Read-only file system" al guardar.',
    hint: 'En Consola Admin > Storage & Red cambia /etc/exports de "ro" a "rw" y ejecuta "exportfs -ra".',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'srv-main';
      s.enterpriseNetStorage.nfsExportMode = 'ro';
      s.enterpriseNetStorage.nfsExported = false;
      return s;
    },
    validate: (state) => ({
      ok: state.enterpriseNetStorage.nfsExportMode === 'rw' && state.enterpriseNetStorage.nfsExported,
      details:
        state.enterpriseNetStorage.nfsExportMode === 'rw' && state.enterpriseNetStorage.nfsExported
          ? 'Export NFS actualizado a rw y recargado con exportfs -ra.'
          : 'Cambia NFS a modo rw y ejecuta exportfs -ra.',
    }),
  },
  {
    id: 'tk-58',
    code: 'INC-5004',
    title: 'PostgreSQL max_connections agotado: FATAL too many clients already',
    priority: 'Crítica',
    category: 'Acto V / PostgreSQL Conexiones',
    affectedUser: 'Toda la empresa',
    affectedHost: 'SRV-CORE (PostgreSQL)',
    symptom:
      'Las aplicaciones rechazan nuevos inicios de sesión con "FATAL: sorry, too many clients already".',
    hint: 'Ejecuta psql -c "SELECT * FROM pg_stat_activity;", termina el PID idle in transaction (PID 4102) con pg_terminate_backend(4102) y sube max_connections >= 100 en Consola Admin > PostgreSQL.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'srv-main';
      s.postgresAdmin.maxConnections = 20;
      s.postgresAdmin.activeConnections.push({
        pid: 4102,
        user: 'report_bot',
        state: 'idle in transaction',
        query: 'BEGIN; SELECT * FROM facturas_historicas;',
      });
      return s;
    },
    validate: (state) => {
      const idleGone = !state.postgresAdmin.activeConnections.some((c) => c.pid === 4102);
      const maxOk = state.postgresAdmin.maxConnections >= 100;
      if (idleGone && maxOk) {
        return { ok: true, details: 'Sesión idle terminada y max_connections elevado a >= 100.' };
      }
      return {
        ok: false,
        details: `${!idleGone ? 'Termina PID 4102 (idle in transaction). ' : ''}${!maxOk ? 'Aumenta max_connections a >= 100.' : ''}`,
      };
    },
  },
  {
    id: 'tk-59',
    code: 'INC-5005',
    title: 'Deadlock / Bloqueo de tabla: escrituras en inventario congeladas',
    priority: 'Crítica',
    category: 'Acto V / PostgreSQL Locks',
    affectedUser: 'Ventas & Bodega',
    affectedHost: 'SRV-CORE (PostgreSQL)',
    symptom:
      'Todas las actualizaciones sobre la tabla inventario se quedan esperando indefinidamente.',
    hint: 'Usa psql -c "SELECT * FROM pg_stat_activity;" para identificar el PID bloqueante (4299) y finalízalo con psql -c "SELECT pg_terminate_backend(4299);".',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'srv-main';
      s.postgresAdmin.activeConnections.push({
        pid: 4299,
        user: 'migration_tmp',
        state: 'active',
        query: 'LOCK TABLE inventario IN ACCESS EXCLUSIVE MODE;',
        blocking: true,
      });
      return s;
    },
    validate: (state) => {
      const ok = !state.postgresAdmin.activeConnections.some((c) => c.pid === 4299);
      return {
        ok,
        details: ok
          ? 'PID bloqueante 4299 terminado; escrituras en tabla inventario desbloqueadas.'
          : 'El PID bloqueante 4299 sigue activo en pg_stat_activity.',
      };
    },
  },
  {
    id: 'tk-60',
    code: 'INC-5006',
    title: 'pg_hba.conf rechaza contenedor Docker (no pg_hba.conf entry for 172.18.0.5)',
    priority: 'Crítica',
    category: 'Acto V / PostgreSQL pg_hba',
    affectedUser: 'Equipo DevOps',
    affectedHost: 'SRV-CORE (PostgreSQL)',
    symptom:
      'PostgreSQL y Firewall permiten el puerto 5432, pero api-inventario recibe "no pg_hba.conf entry for host 172.18.0.5".',
    hint: 'En Consola Admin > PostgreSQL Admin autoriza la subred Docker 172.18.0.0/16 en pg_hba.conf.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.postgresAdmin.pgHbaAllowedCidrs = ['127.0.0.1/32', '192.168.10.0/24'];
      return s;
    },
    validate: (state) => {
      const ok = state.postgresAdmin.pgHbaAllowedCidrs.includes('172.18.0.0/16');
      return {
        ok,
        details: ok
          ? 'Subred Docker 172.18.0.0/16 autorizada en pg_hba.conf.'
          : 'Falta autorizar 172.18.0.0/16 en pg_hba.conf.',
      };
    },
  },
  {
    id: 'tk-61',
    code: 'INC-5007',
    title: 'Permisos SQL faltantes: app_user recibe permission denied for table inventario',
    priority: 'Alta',
    category: 'Acto V / PostgreSQL GRANT',
    affectedUser: 'Operaciones',
    affectedHost: 'SRV-CORE (PostgreSQL)',
    symptom:
      'Tras una migración nocturna, la aplicación falla al leer/escribir la tabla inventario por falta de privilegios SQL.',
    hint: 'Ejecuta psql -c "GRANT ALL ON TABLE inventario TO app_user;" (o usa el botón GRANT en Consola Admin > PostgreSQL).',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'srv-main';
      s.postgresAdmin.appUserGranted = false;
      return s;
    },
    validate: (state) => ({
      ok: state.postgresAdmin.appUserGranted,
      details: state.postgresAdmin.appUserGranted
        ? 'Permisos GRANT otorgados a app_user sobre tabla inventario.'
        : 'app_user aún no tiene permisos sobre tabla inventario.',
    }),
  },
  {
    id: 'tk-62',
    code: 'INC-5008',
    title: 'Réplica PostgreSQL detenida: reportes con 6 horas de retraso (lag crítico)',
    priority: 'Alta',
    category: 'Acto V / Replicación PostgreSQL',
    affectedUser: 'BI & Gerencia',
    affectedHost: 'SRV-CORE (Replica)',
    symptom:
      'El dashboard de reportes muestra datos de hace 6 horas porque el WAL receiver de la réplica está detenido.',
    hint: 'En Consola Admin > PostgreSQL Admin reactiva el WAL Receiver / réplica para reducir el lag a 0s.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.postgresAdmin.replicaRunning = false;
      s.postgresAdmin.replicaLagSeconds = 21600;
      return s;
    },
    validate: (state) => ({
      ok: state.postgresAdmin.replicaRunning && state.postgresAdmin.replicaLagSeconds === 0,
      details:
        state.postgresAdmin.replicaRunning && state.postgresAdmin.replicaLagSeconds === 0
          ? 'Réplica PostgreSQL sincronizada (lag: 0s).'
          : `Réplica detenida o con lag de ${state.postgresAdmin.replicaLagSeconds}s.`,
    }),
  },
  {
    id: 'tk-63',
    code: 'INC-5009',
    title: 'Slow Query / CPU BD al 98%: búsquedas en inventario tardan 25 segundos',
    priority: 'Alta',
    category: 'Acto V / Índices PostgreSQL',
    affectedUser: 'Ventas',
    affectedHost: 'SRV-CORE (PostgreSQL)',
    symptom:
      'Cada búsqueda por SKU hace Full Table Scan en millones de filas disparando la CPU de PostgreSQL.',
    hint: 'Ejecuta psql -c "CREATE INDEX idx_inventario_sku ON inventario(sku);" (o créalo en Consola Admin > PostgreSQL).',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'srv-main';
      s.postgresAdmin.hasInventarioIndex = false;
      return s;
    },
    validate: (state) => ({
      ok: state.postgresAdmin.hasInventarioIndex,
      details: state.postgresAdmin.hasInventarioIndex
        ? 'Índice idx_inventario_sku creado; consultas optimizadas.'
        : 'Falta crear el índice sobre la tabla inventario.',
    }),
  },
  {
    id: 'tk-64',
    code: 'INC-5010',
    title: 'Carpeta pg_wal saturada al 100%: PostgreSQL detenido por archive_command',
    priority: 'Crítica',
    category: 'Acto V / PostgreSQL WAL',
    affectedUser: 'Toda la empresa',
    affectedHost: 'SRV-CORE (pg_wal)',
    symptom:
      'El disco WAL se llenó al 100% tras fallar archive_command y PostgreSQL se detuvo por seguridad.',
    hint: 'En Consola Admin > PostgreSQL corrige archive_command y purga WAL obsoleto, luego inicia PostgreSQL Service.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.services.postgres.status = 'stopped';
      s.postgresAdmin.walArchiveError = true;
      s.postgresAdmin.walUsagePercent = 100;
      return s;
    },
    validate: (state) => {
      const ok = !state.postgresAdmin.walArchiveError && state.postgresAdmin.walUsagePercent < 50 && state.services.postgres.status === 'running';
      return {
        ok,
        details: ok
          ? 'Archivado WAL reparado, espacio liberado y PostgreSQL activo.'
          : 'Repara archive_command/WAL en Consola PostgreSQL e inicia el servicio PostgreSQL.',
      };
    },
  },
  {
    id: 'tk-65',
    code: 'INC-5011',
    title: 'Doble Fallo: RAID-1 /dev/md0 degradado + Cron de backup con ruta rota',
    priority: 'Crítica',
    category: 'Acto V / RAID + Cron',
    affectedUser: 'Infraestructura',
    affectedHost: 'SRV-CORE',
    symptom:
      'El espejo RAID-1 tiene /dev/sdb fallido y la tarea Cron nocturna apunta a /usr/local/bin/backup-old.sh (inexistente).',
    hint: '1) Reemplaza /dev/sdb y completa Resync en RAID & Backups, 2) Corrige la ruta del Cron a /usr/local/bin/backup.sh en Cron & Scripts.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.raid = {
        device: '/dev/md0',
        level: 'RAID-1',
        state: 'degraded',
        resyncPercent: 0,
        disks: [
          { device: '/dev/sda', model: 'Enterprise NVMe 1TB (Slot 0)', sizeGb: 1000, status: 'active' },
          { device: '/dev/sdb', model: 'Enterprise NVMe 1TB (Slot 1)', sizeGb: 1000, status: 'faulty' },
        ],
      };
      s.cronJobs = s.cronJobs.map((j) =>
        j.id === 'cron-1'
          ? { ...j, scriptPath: '/usr/local/bin/backup-old.sh', lastExitCode: 127, lastOutput: 'File not found' }
          : j
      );
      return s;
    },
    validate: (state) => {
      const raidOk = state.raid.state === 'clean' && state.raid.disks.every((d) => d.status === 'active');
      const cron = state.cronJobs.find((j) => j.id === 'cron-1');
      const cronOk = Boolean(cron && cron.scriptPath === '/usr/local/bin/backup.sh' && cron.lastExitCode === 0);
      if (raidOk && cronOk) {
        return { ok: true, details: 'RAID-1 /dev/md0 clean y ruta de backup Cron corregida.' };
      }
      return {
        ok: false,
        details: `${!raidOk ? 'Completa reemplazo y Resync de /dev/md0. ' : ''}${!cronOk ? 'Corrige la ruta Cron a /usr/local/bin/backup.sh.' : ''}`,
      };
    },
  },
  {
    id: 'tk-66',
    code: 'INC-5012',
    title: 'Doble Fallo: Rotación de contraseña DB_PASS + Firewall 5432 bloqueado',
    priority: 'Crítica',
    category: 'Acto V / Docker Env + UFW',
    affectedUser: 'Operaciones',
    affectedHost: 'SRV-CORE',
    symptom:
      'Tras rotar credenciales de PostgreSQL a "SysForge2026!", la API no logra conectar a la base de datos.',
    hint: '1) Permite 5432/tcp en UFW ("ufw allow 5432/tcp"), 2) En Consola Admin > Docker actualiza DB_PASS="SysForge2026!" en api-inventario y reinicia el contenedor.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.firewallRules = s.firewallRules.map((r) =>
        r.hostId === 'srv-main' && r.port === 5432 ? { ...r, action: 'DENY' } : r
      );
      s.containers = s.containers.map((c) =>
        c.name === 'api-inventario'
          ? { ...c, env: { ...c.env, DB_PASS: 'OldPass2024' } }
          : c
      );
      return s;
    },
    validate: (state) => {
      const tcp = testTcpConnection(state, 'pc-01', '192.168.10.10', 5432);
      const api = state.containers.find((c) => c.name === 'api-inventario');
      const passOk = api?.env.DB_PASS === 'SysForge2026!';
      if (tcp.open && passOk && api?.status === 'Up') {
        return { ok: true, details: 'Puerto 5432/tcp abierto y DB_PASS actualizado en api-inventario.' };
      }
      return {
        ok: false,
        details: `${!tcp.open ? 'Permite 5432/tcp en UFW. ' : ''}${!passOk ? 'Actualiza DB_PASS a SysForge2026! en api-inventario.' : ''}`,
      };
    },
  },
];
