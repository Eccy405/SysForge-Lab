import type { LabState, TicketDefinition } from '../types/lab';
import {
  canBrowseWeb,
  canReachInternet,
  canReachLanNode,
  detectIpConflicts,
  isApipa,
  queryDnsZone,
  resolveDns,
  testTcpConnection,
} from '../engine/networkEngine';

function cloneState(s: LabState): LabState {
  return JSON.parse(JSON.stringify(s)) as LabState;
}

export const TICKETS: TicketDefinition[] = [
  {
    id: 'tk-01',
    code: 'INC-1001',
    title: 'Cable RJ45 mal ponchado en puesto nuevo',
    priority: 'Alta',
    category: 'Capa Física (L1)',
    affectedUser: 'Carlos Silva (csilva)',
    affectedHost: 'PC-04',
    symptom:
      'Se instaló un puesto nuevo en Operaciones pero el switch no enciende LED de enlace. El patch cord armado en campo falla las pruebas. Debes ponchar un cable directo estándar T568B (ambos extremos) y validar continuidad 1 a 8 en el tester.',
    hint: 'Ve a Talleres Físicos > Simulador RJ45, selecciona norma T568B, ordena los 8 hilos en ambos extremos (WO, O, WG, B, WB, G, WBr, Br), crimpa y pasa el tester.',
    recommendedModule: 'workshops',
    setup: (base) => {
      const s = cloneState(base);
      s.rj45 = {
        targetStandard: 'T568B',
        endA: ['WG', 'O', 'WO', 'B', 'G', 'WB', 'Br', 'WBr'],
        endB: ['WO', 'O', 'B', 'WG', 'WB', 'G', 'WBr', 'Br'],
        crimped: false,
        tested: false,
        passed: false,
        lastPassedStandard: null,
      };
      s.nodes['pc-04'].nic.cableConnected = false;
      s.eventLogs.unshift({
        id: 'evt-tk01',
        timestamp: '10:21:10',
        host: 'SW-CORE-24P',
        eventId: 4202,
        level: 'Warning',
        source: 'LinkMonitor',
        message: 'Puerto Gi0/8 (PC-04): Sin portadora física. Verificar cableado UTP.',
      });
      return s;
    },
    validate: (state) => {
      if (state.rj45.passed && state.rj45.lastPassedStandard === 'T568B') {
        return { ok: true, details: 'Cable T568B ponchado y verificado con continuidad 8/8 en tester.' };
      }
      return {
        ok: false,
        details: 'Aún no has crimpado y aprobado un cable T568B en el Simulador de Ponchado RJ45.',
      };
    },
  },
  {
    id: 'tk-02',
    code: 'INC-1002',
    title: 'PC nueva no arranca SO ni permite instalar Windows 11',
    priority: 'Crítica',
    category: 'Arranque / BIOS-UEFI',
    affectedUser: 'Soporte Campo',
    affectedHost: 'PC-NEW-05',
    symptom:
      'Al encender la estación recién ensamblada aparece "PXE-E61: Media test failure" y el instalador de Windows 11 rechaza el equipo indicando que no cumple los requisitos de seguridad de plataforma.',
    hint: 'En Talleres Físicos > Simulador BIOS/UEFI, coloca la unidad NVMe primero en Boot Priority, activa TPM 2.0 y Secure Boot, y guarda cambios (Save & Exit).',
    recommendedModule: 'workshops',
    setup: (base) => {
      const s = cloneState(base);
      s.bios = {
        bootOrder: [
          'PXE-IPv4: Realtek PCIe GbE',
          'USB-HDD: Kingston DataTraveler',
          'SATA-ODD: DVD-RW',
          'NVMe0: Samsung 980 PRO (Windows Boot Manager)',
        ],
        vtEnabled: false,
        tpmEnabled: false,
        secureBootEnabled: false,
        cpuTempC: 48,
        nvmeDetected: true,
        fanProfile: 'Balanced',
        saved: false,
        lastSavedAt: null,
      };
      return s;
    },
    validate: (state) => {
      const nvmeFirst = state.bios.bootOrder[0]?.startsWith('NVMe0');
      const ok = nvmeFirst && state.bios.tpmEnabled && state.bios.secureBootEnabled && state.bios.saved;
      if (ok) {
        return { ok: true, details: 'Orden de arranque NVMe0 primero, TPM 2.0 y Secure Boot activos y guardados.' };
      }
      const missing: string[] = [];
      if (!nvmeFirst) missing.push('NVMe0 como 1ra prioridad de arranque');
      if (!state.bios.tpmEnabled) missing.push('activar TPM 2.0');
      if (!state.bios.secureBootEnabled) missing.push('activar Secure Boot');
      if (!state.bios.saved) missing.push('guardar cambios (Save & Exit)');
      return { ok: false, details: `Pendiente en BIOS/UEFI: ${missing.join(', ')}.` };
    },
  },
  {
    id: 'tk-03',
    code: 'INC-1003',
    title: 'Equipo sin red tras cambio de IP manual',
    priority: 'Alta',
    category: 'Redes / Subred IPv4',
    affectedUser: 'María García (mgarcia)',
    affectedHost: 'PC-01',
    symptom:
      'El usuario intentó configurar una IP fija para una app local y ahora perdió acceso al servidor de archivos, a la impresora y a Internet. El cable está bien conectado.',
    hint: 'Revisa la IP de PC-01 con ipconfig o en la Topología: está en la subred 192.168.50.x en lugar de 192.168.10.x/24.',
    recommendedModule: 'topology',
    setup: (base) => {
      const s = cloneState(base);
      s.selectedNodeId = 'pc-01';
      s.terminalHostId = 'pc-01';
      s.nodes['pc-01'].nic.mode = 'static';
      s.nodes['pc-01'].nic.ip = '192.168.50.101';
      s.nodes['pc-01'].nic.subnetMask = '255.255.255.0';
      s.nodes['pc-01'].nic.gateway = '192.168.10.1';
      s.nodes['pc-01'].nic.dns = '192.168.10.10';
      return s;
    },
    validate: (state) => {
      const lan = canReachLanNode(state, 'pc-01', 'srv-main');
      const wan = canReachInternet(state, 'pc-01');
      if (lan.reachable && wan.reachable) {
        return { ok: true, details: `PC-01 (${state.nodes['pc-01'].nic.ip}) nuevamente en subred 192.168.10.0/24 con acceso LAN y WAN.` };
      }
      return { ok: false, details: `PC-01 sigue sin conectividad completa: ${!lan.reachable ? lan.reason : wan.reason}` };
    },
  },
  {
    id: 'tk-04',
    code: 'INC-1004',
    title: 'Ping a 8.8.8.8 funciona, pero no carga ninguna página web',
    priority: 'Alta',
    category: 'Resolución DNS',
    affectedUser: 'Javier López (jlopez)',
    affectedHost: 'PC-02',
    symptom:
      '"Me abre WhatsApp y cuando hago ping a 8.8.8.8 responde perfecto, pero al entrar a google.com o al portal interno el navegador dice que no encuentra la dirección."',
    hint: 'Ejecuta nslookup google.com en PC-02 y revisa qué servidor DNS tiene configurado. Debe apuntar a 192.168.10.10.',
    recommendedModule: 'topology',
    setup: (base) => {
      const s = cloneState(base);
      s.selectedNodeId = 'pc-02';
      s.terminalHostId = 'pc-02';
      s.nodes['pc-02'].nic.mode = 'static';
      s.nodes['pc-02'].nic.ip = '192.168.10.102';
      s.nodes['pc-02'].nic.subnetMask = '255.255.255.0';
      s.nodes['pc-02'].nic.gateway = '192.168.10.1';
      s.nodes['pc-02'].nic.dns = '192.168.10.99';
      return s;
    },
    validate: (state) => {
      const ext = resolveDns(state, 'pc-02', 'google.com');
      const intl = resolveDns(state, 'pc-02', 'portal.sysforge.local');
      if (ext.resolved && intl.resolved) {
        return { ok: true, details: `PC-02 resuelve dominios externos e internos correctamente vía DNS ${state.nodes['pc-02'].nic.dns}.` };
      }
      return { ok: false, details: `Fallo DNS en PC-02: ${!ext.resolved ? ext.error : intl.error}` };
    },
  },
  {
    id: 'tk-05',
    code: 'INC-1005',
    title: 'Alerta de conflicto de dirección IP entre dos estaciones',
    priority: 'Alta',
    category: 'Redes / Conflicto ARP',
    affectedUser: 'Andrea Rojas / Carlos Silva',
    affectedHost: 'PC-03 & PC-04',
    symptom:
      'Windows mostró "Se detectó un conflicto de direcciones IP" y tanto PC-03 como PC-04 presentan cortes constantes en la red interna.',
    hint: 'Compara las IPs de PC-03 y PC-04 en la Topología o con ipconfig. Ambas usan 192.168.10.103; cambia PC-04 a DHCP o a una IP libre (ej. 192.168.10.104).',
    recommendedModule: 'topology',
    setup: (base) => {
      const s = cloneState(base);
      s.selectedNodeId = 'pc-04';
      s.terminalHostId = 'pc-04';
      s.nodes['pc-04'].nic.mode = 'static';
      s.nodes['pc-04'].nic.ip = '192.168.10.103';
      s.eventLogs.unshift({
        id: 'evt-tk05',
        timestamp: '10:34:15',
        host: 'PC-04',
        eventId: 4199,
        level: 'Error',
        source: 'Tcpip',
        message: 'El sistema detectó un conflicto de dirección IP 192.168.10.103 con el equipo MAC A4:5E:60:C1:10:03.',
      });
      return s;
    },
    validate: (state) => {
      const conflicts = detectIpConflicts(state.nodes);
      const pc3 = canReachLanNode(state, 'pc-03', 'srv-main');
      const pc4 = canReachLanNode(state, 'pc-04', 'srv-main');
      if (Object.keys(conflicts).length === 0 && pc3.reachable && pc4.reachable) {
        return { ok: true, details: 'Conflicto de IP eliminado; PC-03 y PC-04 tienen IPs únicas y conectividad estable.' };
      }
      return { ok: false, details: 'Todavía existe un conflicto de IP o falta conectividad hacia SRV-CORE.' };
    },
  },
  {
    id: 'tk-06',
    code: 'INC-1006',
    title: 'Equipo toma dirección APIPA 169.254.x.x al iniciar',
    priority: 'Crítica',
    category: 'Servicios / DHCP',
    affectedUser: 'Carlos Silva (csilva)',
    affectedHost: 'PC-04 / SRV-CORE',
    symptom:
      'PC-04 encendió esta mañana sin acceso a la red. Al revisar el estado aparece una IP extraña que empieza por 169.254 y sin puerta de enlace.',
    hint: 'El servicio DHCP Server en SRV-CORE está detenido. Levántalo en Consola Admin (o systemctl start isc-dhcp-server en terminal Linux) y luego ejecuta ipconfig /renew en PC-04.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = cloneState(base);
      s.services.dhcp.status = 'stopped';
      s.nodes['pc-04'].nic.mode = 'dhcp';
      s.nodes['pc-04'].nic.ip = '169.254.82.114';
      s.nodes['pc-04'].nic.subnetMask = '255.255.0.0';
      s.nodes['pc-04'].nic.gateway = '';
      s.nodes['pc-04'].nic.dns = '';
      s.terminalHostId = 'pc-04';
      s.selectedNodeId = 'pc-04';
      s.eventLogs.unshift({
        id: 'evt-tk06',
        timestamp: '10:40:02',
        host: 'PC-04',
        eventId: 1003,
        level: 'Warning',
        source: 'DHCP-Client',
        message: 'No se recibió respuesta de ningún servidor DHCP. Se configuró dirección APIPA 169.254.82.114.',
      });
      return s;
    },
    validate: (state) => {
      const dhcpUp = state.services.dhcp.status === 'running';
      const pc4Ip = state.nodes['pc-04'].nic.ip;
      const lan = canReachLanNode(state, 'pc-04', 'srv-main');
      if (dhcpUp && !isApipa(pc4Ip) && lan.reachable) {
        return { ok: true, details: `Servicio DHCP activo y PC-04 renovó IP válida (${pc4Ip}).` };
      }
      if (!dhcpUp) return { ok: false, details: 'El servicio DHCP Server en SRV-CORE sigue detenido.' };
      return { ok: false, details: `PC-04 aún tiene dirección ${pc4Ip}. Ejecuta ipconfig /release e ipconfig /renew en la Terminal de PC-04.` };
    },
  },
  {
    id: 'tk-07',
    code: 'INC-1007',
    title: 'Acceso a carpetas internas pero sin salida a Internet',
    priority: 'Media',
    category: 'Enrutamiento / Gateway',
    affectedUser: 'Andrea Rojas (arojas)',
    affectedHost: 'PC-03',
    symptom:
      'Andrea puede abrir sus archivos en \\\\SRV-FILE\\Contabilidad sin problema, pero no tiene salida a Internet ni puede enviar correos externos.',
    hint: 'Verifica el Default Gateway en PC-03 (ipconfig o Topología). Debe apuntar a la IP del router: 192.168.10.1.',
    recommendedModule: 'topology',
    setup: (base) => {
      const s = cloneState(base);
      s.selectedNodeId = 'pc-03';
      s.terminalHostId = 'pc-03';
      s.nodes['pc-03'].nic.mode = 'static';
      s.nodes['pc-03'].nic.ip = '192.168.10.103';
      s.nodes['pc-03'].nic.subnetMask = '255.255.255.0';
      s.nodes['pc-03'].nic.gateway = '';
      s.nodes['pc-03'].nic.dns = '192.168.10.10';
      return s;
    },
    validate: (state) => {
      const wan = canReachInternet(state, 'pc-03');
      const lan = canReachLanNode(state, 'pc-03', 'srv-main');
      if (wan.reachable && lan.reachable) {
        return { ok: true, details: 'Puerta de enlace 192.168.10.1 restaurada; PC-03 tiene acceso LAN y salida a Internet.' };
      }
      return { ok: false, details: `PC-03 aún no logra salir a Internet: ${wan.reason}` };
    },
  },
  {
    id: 'tk-08',
    code: 'INC-1008',
    title: 'Usuario no puede iniciar sesión tras varios intentos fallidos',
    priority: 'Alta',
    category: 'Active Directory / Seguridad',
    affectedUser: 'Javier López (jlopez)',
    affectedHost: 'PC-02 / SRV-CORE',
    symptom:
      'Javier volvió de vacaciones, tecleó mal su contraseña varias veces y ahora Windows indica "La cuenta a la que hace referencia está bloqueada y no se puede iniciar sesión".',
    hint: 'Revisa el Visor de Eventos (Event ID 4625/4740) y desbloquea la cuenta jlopez en Consola Admin > Active Directory.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = cloneState(base);
      const user = s.adUsers.find((u) => u.username === 'jlopez');
      if (user) {
        user.status = 'locked';
        user.failedAttempts = 5;
      }
      s.eventLogs.unshift(
        {
          id: 'evt-tk08-1',
          timestamp: '10:48:11',
          host: 'SRV-CORE',
          eventId: 4625,
          level: 'Warning',
          source: 'Microsoft-Windows-Security-Auditing',
          message: 'Error al iniciar sesión para la cuenta jlopez (5 intentos fallidos desde 192.168.10.102).',
        },
        {
          id: 'evt-tk08-2',
          timestamp: '10:48:12',
          host: 'SRV-CORE',
          eventId: 4740,
          level: 'Error',
          source: 'Microsoft-Windows-Security-Auditing',
          message: 'Se bloqueó la cuenta de usuario: jlopez (Caller Computer: PC-02).',
        }
      );
      return s;
    },
    validate: (state) => {
      const user = state.adUsers.find((u) => u.username === 'jlopez');
      if (user && user.status === 'active') {
        return { ok: true, details: 'Cuenta jlopez desbloqueada correctamente en Active Directory.' };
      }
      return { ok: false, details: 'La cuenta jlopez sigue bloqueada en Active Directory.' };
    },
  },
  {
    id: 'tk-09',
    code: 'INC-1009',
    title: 'Acceso denegado a \\\\SRV-FILE\\Contabilidad',
    priority: 'Media',
    category: 'Permisos / Grupos AD',
    affectedUser: 'Carlos Silva (csilva)',
    affectedHost: 'PC-04',
    symptom:
      'Carlos fue transferido al equipo de apoyo contable, pero al intentar mapear la unidad Z: hacia \\\\SRV-FILE\\Contabilidad recibe "Error de sistema 5: Acceso denegado".',
    hint: 'Agrega a csilva al grupo de seguridad "Contabilidad" en Consola Admin > Active Directory, y luego ejecuta "net use Z: \\\\SRV-FILE\\Contabilidad" en la terminal de PC-04.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'pc-04';
      const user = s.adUsers.find((u) => u.username === 'csilva');
      if (user) {
        user.groups = ['Ventas', 'Impresion_Red'];
        user.mappedDrives = {};
      }
      s.eventLogs.unshift({
        id: 'evt-tk09',
        timestamp: '10:52:40',
        host: 'SRV-CORE',
        eventId: 5145,
        level: 'Warning',
        source: 'SMB-Server',
        message: 'Acceso denegado a recurso compartido \\\\SRV-FILE\\Contabilidad para usuario csilva (falta pertenencia al grupo Contabilidad).',
      });
      return s;
    },
    validate: (state) => {
      const user = state.adUsers.find((u) => u.username === 'csilva');
      const inGroup = Boolean(user?.groups.includes('Contabilidad'));
      const mapped = Object.values(user?.mappedDrives ?? {}).some((p) =>
        p.toLowerCase().includes('contabilidad')
      );
      if (inGroup && mapped) {
        return { ok: true, details: 'Usuario csilva añadido al grupo Contabilidad y unidad de red mapeada con net use.' };
      }
      if (!inGroup) return { ok: false, details: 'Falta agregar a csilva al grupo de seguridad "Contabilidad" en Active Directory.' };
      return { ok: false, details: 'Grupo actualizado, ahora verifica y mapea la carpeta con "net use Z: \\\\SRV-FILE\\Contabilidad" desde la terminal de PC-04.' };
    },
  },
  {
    id: 'tk-10',
    code: 'INC-1010',
    title: 'Cola de impresión atascada para toda la oficina',
    priority: 'Media',
    category: 'Periféricos / Impresión',
    affectedUser: 'Toda la oficina',
    affectedHost: 'SRV-CORE',
    symptom:
      'Ningún equipo logra imprimir en HP-LaserJet-Oficina. Hay 14 documentos bloqueados en estado "Eliminando - Imprimiendo" y el servidor de impresión no responde.',
    hint: 'En Consola Admin > Gestor de Servicios (o en terminal Linux con systemctl restart cups), reinicia el servicio Print Spooler para limpiar la cola atascada.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = cloneState(base);
      s.services.spooler.status = 'stopped';
      s.services.spooler.stuckJobs = 14;
      s.eventLogs.unshift({
        id: 'evt-tk10',
        timestamp: '11:02:19',
        host: 'SRV-CORE',
        eventId: 7031,
        level: 'Error',
        source: 'PrintService',
        message: 'El servicio Print Spooler se detuvo inesperadamente con 14 trabajos corruptos en cola.',
      });
      return s;
    },
    validate: (state) => {
      if (state.services.spooler.status === 'running' && (state.services.spooler.stuckJobs ?? 0) === 0) {
        return { ok: true, details: 'Print Spooler reiniciado y cola de impresión despejada (0 trabajos atascados).' };
      }
      return { ok: false, details: 'El servicio Print Spooler sigue detenido o con trabajos atascados.' };
    },
  },
  {
    id: 'tk-11',
    code: 'INC-1011',
    title: 'Navegador bloqueado por configuración residual de proxy',
    priority: 'Media',
    category: 'Red / Proxy HTTP',
    affectedUser: 'María García (mgarcia)',
    affectedHost: 'PC-01',
    symptom:
      'Ping a google.com y nslookup funcionan sin errores, pero Chrome y Edge muestran "ERR_PROXY_CONNECTION_FAILED" tras haber usado un software de captura de tráfico.',
    hint: 'Selecciona PC-01 en el Mapa de Topología y desactiva el Proxy manual residual (127.0.0.1:8888). Puedes comprobarlo luego con "curl https://google.com" en la terminal.',
    recommendedModule: 'topology',
    setup: (base) => {
      const s = cloneState(base);
      s.selectedNodeId = 'pc-01';
      s.terminalHostId = 'pc-01';
      s.nodes['pc-01'].nic.proxyEnabled = true;
      s.nodes['pc-01'].nic.proxyAddress = '127.0.0.1:8888';
      return s;
    },
    validate: (state) => {
      const web = canBrowseWeb(state, 'pc-01', 'google.com');
      if (web.ok && !state.nodes['pc-01'].nic.proxyEnabled) {
        return { ok: true, details: 'Proxy manual desactivado en PC-01 y navegación web restaurada.' };
      }
      return { ok: false, details: `PC-01 aún no puede navegar: ${web.reason}` };
    },
  },
  {
    id: 'tk-12',
    code: 'INC-1012',
    title: 'Equipo extremadamente lento por fuga de CPU/RAM',
    priority: 'Alta',
    category: 'Rendimiento / Procesos',
    affectedUser: 'Javier López (jlopez)',
    affectedHost: 'PC-02',
    symptom:
      'El ventilador de PC-02 suena al máximo y abrir cualquier ventana tarda más de 30 segundos. Parece haber un proceso en segundo plano consumiendo casi todo el procesador.',
    hint: 'Abre Consola Admin > Administrador de Tareas (filtra PC-02) o ejecuta "tasklist" en la terminal de PC-02. Finaliza el proceso fugado (legacy_sync_agent.exe, PID 4892) con taskkill /pid 4892.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'pc-02';
      s.processes.push({
        pid: 4892,
        hostId: 'pc-02',
        name: 'legacy_sync_agent.exe',
        user: 'jlopez',
        cpuPercent: 95,
        ramMb: 6420,
        status: 'High Load',
        critical: false,
      });
      s.eventLogs.unshift({
        id: 'evt-tk12',
        timestamp: '11:15:44',
        host: 'PC-02',
        eventId: 2004,
        level: 'Warning',
        source: 'Resource-Exhaustion-Detector',
        message: 'Uso crítico de CPU (95%) y memoria (6.4 GB) por proceso legacy_sync_agent.exe (PID 4892).',
      });
      return s;
    },
    validate: (state) => {
      const exists = state.processes.some((p) => p.hostId === 'pc-02' && p.pid === 4892);
      if (!exists) {
        return { ok: true, details: 'Proceso fugado legacy_sync_agent.exe (PID 4892) finalizado; carga de CPU normalizada.' };
      }
      return { ok: false, details: 'El proceso legacy_sync_agent.exe (PID 4892) sigue consumiendo 95% de CPU en PC-02.' };
    },
  },
  {
    id: 'tk-13',
    code: 'INC-1013',
    title: 'Aplicación interna falla al guardar registros (disco lleno en Linux)',
    priority: 'Crítica',
    category: 'Linux / Almacenamiento',
    affectedUser: 'Equipo Operaciones',
    affectedHost: 'SRV-CORE (Linux)',
    symptom:
      'La aplicación corporativa en SRV-CORE arroja "ENOSPC: No space left on device" al intentar guardar nuevas transacciones.',
    hint: 'Cambia la Terminal a modo Servidor Linux (SRV-CORE), inspecciona el espacio con "df -h", revisa "/var/log" con "ls -lh /var/log" y elimina el log rotado gigante con "rm /var/log/app-rotated.log".',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'srv-main';
      s.linuxPartitions = s.linuxPartitions.map((p) =>
        p.mount === '/var' ? { ...p, usedGb: 40 } : p
      );
      s.linuxLogFiles.push({
        path: '/var/log/app-rotated.log',
        sizeGb: 28.0,
        permissions: '-rw-r--r--',
        owner: 'root:root',
        removable: true,
      });
      s.syslogLines.push(
        'Dec 14 11:22:01 srv-core app-backend[2190]: ERROR writing transaction log: No space left on device (/var)',
        'Dec 14 11:22:05 srv-core systemd[1]: Disk usage on /var reached 100% (40G/40G).'
      );
      s.eventLogs.unshift({
        id: 'evt-tk13',
        timestamp: '11:22:05',
        host: 'SRV-CORE',
        eventId: 2013,
        level: 'Critical',
        source: 'Linux-Storage',
        message: 'Partición /var al 100% de ocupación. Escritura de logs y transacciones bloqueada.',
      });
      return s;
    },
    validate: (state) => {
      const varPart = state.linuxPartitions.find((p) => p.mount === '/var');
      const pct = varPart ? (varPart.usedGb / varPart.sizeGb) * 100 : 100;
      if (pct < 80) {
        return { ok: true, details: `Partición /var liberada (${pct.toFixed(0)}% usada). La aplicación vuelve a guardar registros.` };
      }
      return { ok: false, details: `La partición /var sigue al ${pct.toFixed(0)}%. Usa la terminal de SRV-CORE (df -h, ls -lh /var/log, rm /var/log/app-rotated.log).` };
    },
  },
  {
    id: 'tk-14',
    code: 'INC-1014',
    title: 'Sistema de inventario web arroja error de conexión a BD',
    priority: 'Crítica',
    category: 'Infraestructura / Base de Datos',
    affectedUser: 'Toda la empresa',
    affectedHost: 'SRV-CORE',
    symptom:
      'Al abrir inventario.sysforge.local aparece "502 / ECONNREFUSED 192.168.10.10:5432". El servidor responde ping pero el motor de base de datos no escucha.',
    hint: 'Verifica puertos abiertos con "ss -tulnp" (en SRV-CORE) o "netstat -ano", y levanta PostgreSQL Service desde Consola Admin o con "systemctl start postgresql".',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'srv-main';
      s.services.postgres.status = 'stopped';
      s.processes = s.processes.filter((p) => !(p.hostId === 'srv-main' && p.name === 'postgres'));
      s.syslogLines.push(
        'Dec 14 11:30:11 srv-core systemd[1]: postgresql.service: Main process exited, code=killed, status=9/KILL.',
        'Dec 14 11:30:12 srv-core inventory-web[3100]: FATAL: connect ECONNREFUSED 127.0.0.1:5432.'
      );
      s.eventLogs.unshift({
        id: 'evt-tk14',
        timestamp: '11:30:12',
        host: 'SRV-CORE',
        eventId: 7034,
        level: 'Critical',
        source: 'PostgreSQL',
        message: 'El servicio PostgreSQL Service (puerto TCP 5432) se detuvo inesperadamente.',
      });
      return s;
    },
    validate: (state) => {
      if (state.services.postgres.status === 'running') {
        return { ok: true, details: 'PostgreSQL Service activo escuchando en TCP/5432. Sistema de inventario en línea.' };
      }
      return { ok: false, details: 'El puerto TCP/5432 sigue cerrado (PostgreSQL Service está detenido).' };
    },
  },
  // ==================== EXPANSIÓN v2.0: TICKETS 15 AL 22 (L2 / L3) ====================
  {
    id: 'tk-15',
    code: 'INC-2001',
    title: 'App interna en https://192.168.10.10:443 no carga aunque Nginx está arriba',
    priority: 'Crítica',
    category: 'L2 / Firewall UFW',
    affectedUser: 'Toda la empresa',
    affectedHost: 'SRV-CORE (UFW)',
    symptom:
      'La aplicación interna en https://192.168.10.10:443 da timeout para todos los usuarios. El equipo web asegura que Nginx está activo escuchando en el puerto 443.',
    hint: 'Comprueba con "telnet 192.168.10.10 443" desde PC-01 y luego revisa "ufw status" en SRV-CORE. El puerto 443/tcp tiene regla DENY; ábrelo con "ufw allow 443/tcp" o desde Consola Admin > Firewall.',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'pc-01';
      s.services.nginx.status = 'running';
      s.firewallRules = s.firewallRules.map((r) =>
        r.hostId === 'srv-main' && r.port === 443 ? { ...r, action: 'DENY' } : r
      );
      s.eventLogs.unshift({
        id: 'evt-tk15',
        timestamp: '14:05:12',
        host: 'SRV-CORE',
        eventId: 5157,
        level: 'Warning',
        source: 'UFW-Firewall',
        message: '[UFW BLOCK] IN=eth0 DST=192.168.10.10 PROTO=TCP DPT=443 (tráfico HTTPS descartado).',
      });
      return s;
    },
    validate: (state) => {
      const tcp = testTcpConnection(state, 'pc-01', '192.168.10.10', 443);
      if (tcp.open) {
        return { ok: true, details: 'Puerto 443/tcp permitido en Firewall y Nginx respondiendo a clientes.' };
      }
      return { ok: false, details: `Conexión a 192.168.10.10:443 aún falla: ${tcp.message}` };
    },
  },
  {
    id: 'tk-16',
    code: 'INC-2002',
    title: 'PC nuevo en puesto 4 tiene cable bueno, pero no ve servidor ni toma IP',
    priority: 'Alta',
    category: 'L2 / Switch VLANs 802.1Q',
    affectedUser: 'Carlos Silva (csilva)',
    affectedHost: 'PC-04 / SW-CORE-24P',
    symptom:
      'Conectamos PC-04 en el puesto 4 (puerto Gi0/8 del switch). El LED de enlace está encendido y el cable es nuevo, pero el equipo tomó IP APIPA 169.254.x.x y no ve a SRV-CORE.',
    hint: 'En Topología & Red > Switch Gestionable con VLANs, revisa el puerto Gi0/8 (PC-04): está asignado a VLAN 30 (Invitados). Cámbialo a VLAN 10 (Corporativa) y luego ejecuta "ipconfig /release" e "ipconfig /renew" en PC-04.',
    recommendedModule: 'topology',
    setup: (base) => {
      const s = cloneState(base);
      s.selectedNodeId = 'pc-04';
      s.terminalHostId = 'pc-04';
      s.switchPorts = s.switchPorts.map((p) =>
        p.nodeId === 'pc-04' ? { ...p, vlan: 30 } : p
      );
      s.nodes['pc-04'].nic.mode = 'dhcp';
      s.nodes['pc-04'].nic.ip = '169.254.82.114';
      s.nodes['pc-04'].nic.subnetMask = '255.255.0.0';
      s.nodes['pc-04'].nic.gateway = '';
      s.nodes['pc-04'].nic.dns = '';
      return s;
    },
    validate: (state) => {
      const port = state.switchPorts.find((p) => p.nodeId === 'pc-04');
      const lan = canReachLanNode(state, 'pc-04', 'srv-main');
      const ip = state.nodes['pc-04'].nic.ip;
      if (port?.vlan === 10 && !isApipa(ip) && lan.reachable) {
        return { ok: true, details: `Puerto Gi0/8 reasignado a VLAN 10 Corporativa y PC-04 obtuvo IP válida (${ip}).` };
      }
      if (port?.vlan !== 10) {
        return { ok: false, details: `El puerto Gi0/8 (PC-04) sigue en VLAN ${port?.vlan}. Cámbialo a VLAN 10 - Corporativa en el Switch.` };
      }
      return { ok: false, details: `VLAN corregida, pero PC-04 aún tiene ${ip}. Ejecuta ipconfig /release e ipconfig /renew en PC-04.` };
    },
  },
  {
    id: 'tk-17',
    code: 'INC-2003',
    title: 'Google funciona, pero intranet.sysforge.local da error de conexión',
    priority: 'Alta',
    category: 'L2 / DNS Zona Interna (Registro A)',
    affectedUser: 'María García (mgarcia)',
    affectedHost: 'SRV-CORE (DNS Zone)',
    symptom:
      'Todos los usuarios pueden navegar en Google y sitios externos, pero al entrar a intranet.sysforge.local reciben error de conexión porque apunta a una IP antigua.',
    hint: 'Verifica con "nslookup intranet.sysforge.local" o "dig intranet.sysforge.local A". Luego ve a Consola Admin > Zona DNS y corrige el registro A de "intranet" de 192.168.10.99 a 192.168.10.10.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'pc-01';
      s.dnsZone = s.dnsZone.map((r) =>
        r.host === 'intranet' && r.type === 'A' ? { ...r, value: '192.168.10.99' } : r
      );
      return s;
    },
    validate: (state) => {
      const res = resolveDns(state, 'pc-01', 'intranet.sysforge.local');
      if (res.resolved && res.ip === '192.168.10.10') {
        return { ok: true, details: 'Registro A intranet.sysforge.local corregido hacia 192.168.10.10.' };
      }
      return { ok: false, details: `intranet.sysforge.local actualmente resuelve a ${res.ip || 'nada'} (debe apuntar a 192.168.10.10).` };
    },
  },
  {
    id: 'tk-18',
    code: 'INC-2004',
    title: 'No llegan correos externos al dominio sysforge.local (Registro MX)',
    priority: 'Crítica',
    category: 'L2 / DNS Correo (Registro MX)',
    affectedUser: 'Toda la empresa',
    affectedHost: 'SRV-CORE (DNS Zone)',
    symptom:
      'Los clientes externos reciben rebotes diciendo que el dominio sysforge.local no tiene servidor de correo válido (MX) registrado.',
    hint: 'Ejecuta "dig sysforge.local MX" para confirmar el fallo. En Consola Admin > Zona DNS, crea o corrige el registro MX para "@" apuntando a "mail.sysforge.local" (prioridad 10).',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'srv-main';
      s.dnsZone = s.dnsZone.filter((r) => r.type !== 'MX');
      return s;
    },
    validate: (state) => {
      const res = queryDnsZone(state, 'srv-main', 'sysforge.local', 'MX');
      const ok = Boolean(
        res.resolved &&
          res.records?.some((r) => r.value.toLowerCase().replace(/\.$/, '') === 'mail.sysforge.local')
      );
      if (ok) {
        return { ok: true, details: 'Registro MX de sysforge.local apuntando correctamente a mail.sysforge.local.' };
      }
      return { ok: false, details: 'Falta un registro MX en la zona sysforge.local apuntando a mail.sysforge.local.' };
    },
  },
  {
    id: 'tk-19',
    code: 'INC-2005',
    title: 'No puedo entrar por SSH al servidor SRV-CORE desde mi estación',
    priority: 'Alta',
    category: 'L3 / SSH, Firewall y Permisos',
    affectedUser: 'Administrador TI',
    affectedHost: 'SRV-CORE / PC-01',
    symptom:
      'Al intentar "ssh admin@192.168.10.10" desde PC-01 la conexión falla. Puede haber problemas con el servicio OpenSSH, el puerto 22 en el firewall o los permisos inseguros de la llave privada.',
    hint: 'En SRV-CORE: 1) Permite el puerto 22/tcp (ufw allow 22/tcp), 2) Inicia el servicio sshd (systemctl start sshd), 3) Asegura permisos de llave con "chmod 600 /root/.ssh/id_rsa". Prueba luego "ssh admin@192.168.10.10" desde PC-01.',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'pc-01';
      s.services.sshd.status = 'stopped';
      s.firewallRules = s.firewallRules.map((r) =>
        r.hostId === 'srv-main' && r.port === 22 ? { ...r, action: 'DENY' } : r
      );
      s.sshKeyPermissions = '-rw-r--r--';
      return s;
    },
    validate: (state) => {
      const tcp = testTcpConnection(state, 'pc-01', '192.168.10.10', 22);
      const permsOk = state.sshKeyPermissions === '-rw-------';
      if (tcp.open && permsOk) {
        return { ok: true, details: 'OpenSSH activo, puerto 22/tcp abierto en UFW y permisos de clave en 600 (-rw-------).' };
      }
      const missing: string[] = [];
      if (!tcp.open) missing.push(tcp.message);
      if (!permsOk) missing.push(`Permisos inseguros en /root/.ssh/id_rsa (${state.sshKeyPermissions}, requiere chmod 600)`);
      return { ok: false, details: missing.join(' | ') };
    },
  },
  {
    id: 'tk-20',
    code: 'INC-2006',
    title: 'Gerente de Contabilidad no puede conectarse por RDP a PC-02',
    priority: 'Alta',
    category: 'L2 / Escritorio Remoto (RDP 3389)',
    affectedUser: 'Javier López (jlopez)',
    affectedHost: 'PC-02',
    symptom:
      'Desde PC-01 no se logra abrir sesión de Escritorio Remoto hacia PC-02 (192.168.10.102:3389). El equipo responde ping pero el puerto 3389 no acepta conexiones.',
    hint: 'Prueba "telnet 192.168.10.102 3389" desde PC-01. Habilita RDP en PC-02 (Topología > Editor NIC de PC-02) y cambia la regla 3389/tcp de PC-02 a ALLOW en Consola Admin > Firewall.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'pc-01';
      s.selectedNodeId = 'pc-02';
      s.nodes['pc-02'].rdpEnabled = false;
      s.firewallRules = s.firewallRules.map((r) =>
        r.hostId === 'pc-02' && r.port === 3389 ? { ...r, action: 'DENY' } : r
      );
      return s;
    },
    validate: (state) => {
      const tcp = testTcpConnection(state, 'pc-01', '192.168.10.102', 3389);
      if (tcp.open) {
        return { ok: true, details: 'RDP habilitado en PC-02 y puerto 3389/tcp permitido en Windows Firewall.' };
      }
      return { ok: false, details: `Conexión RDP a PC-02 (192.168.10.102:3389) aún falla: ${tcp.message}` };
    },
  },
  {
    id: 'tk-21',
    code: 'INC-2007',
    title: 'Alerta roja en SRV-CORE: arreglo de discos /dev/md0 degradado (RAID-1)',
    priority: 'Crítica',
    category: 'L3 / Almacenamiento RAID',
    affectedUser: 'Infraestructura',
    affectedHost: 'SRV-CORE (/dev/md0)',
    symptom:
      'El monitoreo reporta estado DEGRADED en el espejo RAID-1 (/dev/md0) de SRV-CORE. Si falla el disco restante habrá pérdida total de datos.',
    hint: 'Ejecuta "mdadm --detail /dev/md0" en SRV-CORE para identificar el disco fallido (/dev/sdb). Luego ve a Consola Admin > RAID & Backups, reemplaza la unidad /dev/sdb y completa la reconstrucción (Resync).',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'srv-main';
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
      s.syslogLines.push(
        'Dec 14 14:15:02 srv-core kernel: md/raid1:md0: Disk failure on sdb, disabling device.',
        'Dec 14 14:15:02 srv-core mdadm[904]: DegradedArray event detected on md device /dev/md0'
      );
      s.eventLogs.unshift({
        id: 'evt-tk21',
        timestamp: '14:15:02',
        host: 'SRV-CORE',
        eventId: 3011,
        level: 'Critical',
        source: 'Linux-RAID',
        message: 'Arreglo /dev/md0 (RAID-1) en estado DEGRADED: fallo físico en /dev/sdb.',
      });
      return s;
    },
    validate: (state) => {
      const allActive = state.raid.disks.every((d) => d.status === 'active');
      if (state.raid.state === 'clean' && allActive) {
        return { ok: true, details: 'Disco /dev/sdb reemplazado y arreglo /dev/md0 reconstruido en estado CLEAN (2/2 activos).' };
      }
      return { ok: false, details: `El arreglo /dev/md0 sigue en estado "${state.raid.state}". Reemplaza /dev/sdb y completa el Resync en Consola Admin > RAID & Backups.` };
    },
  },
  {
    id: 'tk-22',
    code: 'INC-2008',
    title: 'Configuración /etc/app/config.json corrupta — Backend no arranca',
    priority: 'Crítica',
    category: 'L3 / Recuperación de Backups',
    affectedUser: 'Operaciones / TI',
    affectedHost: 'SRV-CORE',
    symptom:
      'Alguien editó manualmente /etc/app/config.json y rompió su sintaxis. El servicio app-backend.service se detuvo y falla al intentar arrancar.',
    hint: 'En SRV-CORE: inspecciona "cat /etc/app/config.json" y "ls /backups", restaura el respaldo más reciente con "tar -xzf /backups/app-config-2026-12-14.tar.gz -C /" y luego ejecuta "systemctl start app-backend".',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'srv-main';
      s.services['app-backend'].status = 'stopped';
      s.appConfigJson = `{\n  "service": "sysforge-inventory-api",\n  "port": 8080,\n  "database": { "host": "127.0.0.1", "port": 5432,  <<< CORRUPTED_MANUAL_EDIT >>>\n`;
      s.syslogLines.push(
        'Dec 14 14:25:10 srv-core app-backend[3410]: FATAL: SyntaxError: Unexpected token < in /etc/app/config.json',
        'Dec 14 14:25:10 srv-core systemd[1]: app-backend.service: Main process exited, status=1/FAILURE'
      );
      s.eventLogs.unshift({
        id: 'evt-tk22',
        timestamp: '14:25:10',
        host: 'SRV-CORE',
        eventId: 7024,
        level: 'Critical',
        source: 'app-backend',
        message: 'app-backend.service detenido: error de sintaxis al leer /etc/app/config.json.',
      });
      return s;
    },
    validate: (state) => {
      let validJson = false;
      try {
        const parsed = JSON.parse(state.appConfigJson);
        validJson = Boolean(parsed && parsed.service === 'sysforge-inventory-api');
      } catch {
        validJson = false;
      }
      const running = state.services['app-backend'].status === 'running';
      if (validJson && running) {
        return { ok: true, details: 'Backup restaurado en /etc/app/config.json y servicio app-backend nuevamente en línea.' };
      }
      if (!validJson) {
        return { ok: false, details: '/etc/app/config.json sigue corrupto. Restaura un respaldo con "tar -xzf /backups/app-config-2026-12-14.tar.gz -C /".' };
      }
      return { ok: false, details: 'Configuración restaurada, pero app-backend.service sigue detenido. Ejecuta "systemctl start app-backend".' };
    },
  },
];
