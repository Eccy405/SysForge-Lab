import type { LabState, TicketDefinition } from '../types/lab';
import {
  canBrowseWeb,
  canReachInternet,
  canReachLanNode,
  canReachRemoteBranch,
  checkFirewallPort,
  detectIpConflicts,
  isApipa,
  queryDnsZone,
  resolveDns,
  testHttpHead,
  testPublicNat,
  testTcpConnection,
} from '../engine/networkEngine';
import { TICKETS_ACT4 } from './ticketsAct4';
import { TICKETS_ACT5 } from './ticketsAct5';
import { TICKETS_ACT6 } from './ticketsAct6';
import { TICKETS_ACT7 } from './ticketsAct7';
import { TICKETS_ACT8 } from './ticketsAct8';

function cloneState(s: LabState): LabState {
  return JSON.parse(JSON.stringify(s)) as LabState;
}

const TICKETS_ACT1_TO_3: TicketDefinition[] = [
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
  // ==================== EXPANSIÓN v3.0: TICKETS 23 AL 32 (L3+ / DEVOPS) ====================
  {
    id: 'tk-23',
    code: 'INC-3001',
    title: 'La web https://api.sysforge.local devuelve 502 Bad Gateway',
    priority: 'Crítica',
    category: 'L3 / Nginx Reverse Proxy',
    affectedUser: 'Equipo Desarrollo / Operaciones',
    affectedHost: 'SRV-CORE (Nginx)',
    symptom:
      'Al consultar https://api.sysforge.local con el navegador o "curl -I https://api.sysforge.local", Nginx responde 502 Bad Gateway aunque el contenedor api-inventario está activo.',
    hint: 'Verifica el puerto real del contenedor con "ss -tulnp" o "docker ps" (escucha en 8080). En Consola Admin > Nginx & SSL cambia el proxy_pass de api.sysforge.local de http://127.0.0.1:8081 a http://127.0.0.1:8080 y valida con curl -I.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'pc-01';
      s.nginxVhosts = s.nginxVhosts.map((v) =>
        v.serverName === 'api.sysforge.local' ? { ...v, proxyPass: 'http://127.0.0.1:8081' } : v
      );
      s.syslogLines.push('Dec 14 15:01:02 srv-core nginx[1620]: *42 connect() failed (111: Connection refused) while connecting to upstream http://127.0.0.1:8081');
      return s;
    },
    validate: (state) => {
      const res = testHttpHead(state, 'pc-01', 'https://api.sysforge.local');
      if (res.ok) {
        return { ok: true, details: 'proxy_pass de api.sysforge.local apuntando a :8080 y respondiendo HTTP/2 200 OK.' };
      }
      return { ok: false, details: `api.sysforge.local sigue fallando: ${res.summary}` };
    },
  },
  {
    id: 'tk-24',
    code: 'INC-3002',
    title: 'Navegadores bloquean intranet.sysforge.local por certificado SSL caducado',
    priority: 'Alta',
    category: 'L3 / SSL-TLS & Certbot',
    affectedUser: 'Toda la empresa',
    affectedHost: 'SRV-CORE (Nginx/SSL)',
    symptom:
      'Al entrar a https://intranet.sysforge.local aparece "NET::ERR_CERT_DATE_INVALID / SSL certificate has expired".',
    hint: 'En SRV-CORE ejecuta "openssl x509 -noout -dates" para ver el vencimiento, renueva con "certbot renew" (o en Consola Admin > Nginx & SSL) y recarga Nginx con "systemctl reload nginx".',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'srv-main';
      s.nginxVhosts = s.nginxVhosts.map((v) =>
        v.serverName === 'intranet.sysforge.local'
          ? { ...v, sslValid: false, sslExpiresAt: '2026-12-01', needsReload: true }
          : v
      );
      return s;
    },
    validate: (state) => {
      const res = testHttpHead(state, 'pc-01', 'https://intranet.sysforge.local');
      if (res.ok) {
        return { ok: true, details: 'Certificado SSL renovado con Certbot y Nginx recargado (HTTPS 200 OK).' };
      }
      return { ok: false, details: res.summary };
    },
  },
  {
    id: 'tk-25',
    code: 'INC-3003',
    title: 'Módulo de facturación en CrashLoop (Docker worker-facturas)',
    priority: 'Crítica',
    category: 'L3 / Docker & Variables de Entorno',
    affectedUser: 'Facturación',
    affectedHost: 'SRV-CORE (Docker)',
    symptom:
      'Las facturas se quedan en cola y nunca se procesan. El contenedor worker-facturas aparece reiniciándose constantemente.',
    hint: 'Ejecuta "docker ps -a" y "docker logs worker-facturas" en SRV-CORE: intenta conectarse al puerto DB_PORT=5433. Cámbialo a 5432 en Consola Admin > Docker y ejecuta "docker restart worker-facturas".',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'srv-main';
      s.containers = s.containers.map((c) =>
        c.name === 'worker-facturas'
          ? {
              ...c,
              status: 'Restarting',
              env: { ...c.env, DB_PORT: '5433' },
              logs: [
                '[2026-12-14 15:04:11] ERROR Connection to PostgreSQL failed: ECONNREFUSED 127.0.0.1:5433',
                '[2026-12-14 15:04:15] FATAL Process exited with code 1 (restarting in 5s...)',
              ],
            }
          : c
      );
      return s;
    },
    validate: (state) => {
      const c = state.containers.find((x) => x.name === 'worker-facturas');
      if (c && c.status === 'Up' && c.env.DB_PORT === '5432') {
        return { ok: true, details: 'Variable DB_PORT=5432 corregida y contenedor worker-facturas en estado Up.' };
      }
      return { ok: false, details: `worker-facturas sigue en estado ${c?.status} (DB_PORT=${c?.env.DB_PORT}).` };
    },
  },
  {
    id: 'tk-26',
    code: 'INC-3004',
    title: 'Panel portainer-ui (:9000) no abre desde ninguna PC (Doble Causa)',
    priority: 'Alta',
    category: 'L3 / Docker + Firewall UFW',
    affectedUser: 'Equipo DevOps / TI',
    affectedHost: 'SRV-CORE (Docker + UFW)',
    symptom:
      'El panel de administración Docker en 192.168.10.10:9000 no responde desde ninguna estación de trabajo.',
    hint: 'Doble causa raíz: 1) Levanta el contenedor con "docker start portainer-ui" y 2) Abre el puerto 9000/tcp en el firewall con "ufw allow 9000/tcp".',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'srv-main';
      s.containers = s.containers.map((c) =>
        c.name === 'portainer-ui' ? { ...c, status: 'Exited' } : c
      );
      s.firewallRules = s.firewallRules.map((r) =>
        r.hostId === 'srv-main' && r.port === 9000 ? { ...r, action: 'DENY' } : r
      );
      return s;
    },
    validate: (state) => {
      const tcp = testTcpConnection(state, 'pc-01', '192.168.10.10', 9000);
      if (tcp.open) {
        return { ok: true, details: 'Contenedor portainer-ui iniciado y puerto 9000/tcp permitido en UFW.' };
      }
      return { ok: false, details: tcp.message };
    },
  },
  {
    id: 'tk-27',
    code: 'INC-3005',
    title: 'Nadie puede hacer ping al servidor de Sucursal Norte (192.168.20.10)',
    priority: 'Alta',
    category: 'L3 / Enrutamiento Estático',
    affectedUser: 'Toda la oficina',
    affectedHost: 'GW-CORP-01 (Router)',
    symptom:
      'El túnel VPN figura activo, pero al hacer ping o tracert a 192.168.20.10 (Sucursal Norte) el tráfico muere en el router local 192.168.10.1.',
    hint: 'Ejecuta "ip route" en SRV-CORE o revisa Topología & VLANs > Tabla de Enrutamiento: falta habilitar la ruta estática hacia 192.168.20.0/24 vía wg0.',
    recommendedModule: 'topology',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'pc-01';
      s.staticRoutes = s.staticRoutes.map((r) =>
        r.destination === '192.168.20.0/24' ? { ...r, enabled: false } : r
      );
      return s;
    },
    validate: (state) => {
      const res = canReachRemoteBranch(state, 'pc-01');
      if (res.reachable) {
        return { ok: true, details: 'Ruta estática 192.168.20.0/24 vía wg0 activa y Sucursal Norte respondiendo.' };
      }
      return { ok: false, details: res.reason };
    },
  },
  {
    id: 'tk-28',
    code: 'INC-3006',
    title: 'Túnel VPN Site-to-Site con Sucursal Norte caído tras mantenimiento',
    priority: 'Crítica',
    category: 'L3 / VPN WireGuard + Firewall',
    affectedUser: 'Sede Central & Sucursal Norte',
    affectedHost: 'SRV-CORE (wg0 / UFW)',
    symptom:
      'Tras una ventana de mantenimiento nocturno se perdió el enlace con 192.168.20.10. La ruta estática existe, pero el túnel wg0 no logra completar el handshake.',
    hint: 'Revisa el puerto 51820/udp en "ufw status" (ábrelo con "ufw allow 51820/udp") y levanta el servicio VPN con "systemctl start vpn" o en Topología > VPN Site-to-Site.',
    recommendedModule: 'topology',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'srv-main';
      s.vpnTunnelUp = false;
      s.services.vpn.status = 'stopped';
      s.firewallRules = s.firewallRules.map((r) =>
        r.hostId === 'srv-main' && r.port === 51820 ? { ...r, action: 'DENY' } : r
      );
      return s;
    },
    validate: (state) => {
      const res = canReachRemoteBranch(state, 'pc-01');
      if (res.reachable) {
        return { ok: true, details: 'Puerto 51820/udp abierto, túnel WireGuard wg0 activo y ping a 192.168.20.10 exitoso.' };
      }
      return { ok: false, details: res.reason };
    },
  },
  {
    id: 'tk-29',
    code: 'INC-3007',
    title: 'Respaldo automático nocturno lleva 3 días fallando (Cron sin permisos)',
    priority: 'Alta',
    category: 'L3 / Cron & Permisos Linux',
    affectedUser: 'Operaciones TI',
    affectedHost: 'SRV-CORE (Cron)',
    symptom:
      'No se han generado respaldos nuevos desde hace 3 noches. El cron corre a medianoche pero falla silenciosamente.',
    hint: 'Ejecuta "crontab -l" en SRV-CORE (o revisa Consola Admin > Cron & Scripts): /usr/local/bin/backup.sh tiene permisos 644 (exit 126 Permission denied). Aplica "chmod +x /usr/local/bin/backup.sh".',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'srv-main';
      s.cronJobs = s.cronJobs.map((j) =>
        j.scriptPath === '/usr/local/bin/backup.sh'
          ? {
              ...j,
              permissions: '-rw-r--r--',
              lastExitCode: 126,
              lastOutput: '/bin/sh: 1: /usr/local/bin/backup.sh: Permission denied',
            }
          : j
      );
      return s;
    },
    validate: (state) => {
      const job = state.cronJobs.find((j) => j.scriptPath === '/usr/local/bin/backup.sh');
      if (job && job.permissions.includes('x') && job.lastExitCode === 0) {
        return { ok: true, details: 'Permisos de ejecución (+x) restaurados en /usr/local/bin/backup.sh (exit 0).' };
      }
      return { ok: false, details: 'El script /usr/local/bin/backup.sh sigue sin permisos de ejecución (+x).' };
    },
  },
  {
    id: 'tk-30',
    code: 'INC-3008',
    title: 'Clientes externos no alcanzan el portal web público (NAT / Port Forwarding)',
    priority: 'Crítica',
    category: 'L3 / Router NAT',
    affectedUser: 'Clientes Externos',
    affectedHost: 'GW-CORP-01 (NAT)',
    symptom:
      'Desde la LAN el portal HTTPS en 192.168.10.10:443 abre perfectamente, pero desde Internet los clientes reciben timeout al conectar al puerto 443 público.',
    hint: 'Ve a Topología & VLANs > Reglas NAT (Port Forwarding): la regla del puerto externo 443 apunta a la IP antigua 192.168.10.50. Cámbiala a 192.168.10.10.',
    recommendedModule: 'topology',
    setup: (base) => {
      const s = cloneState(base);
      s.natRules = s.natRules.map((n) =>
        n.externalPort === 443 ? { ...n, internalIp: '192.168.10.50' } : n
      );
      return s;
    },
    validate: (state) => {
      const res = testPublicNat(state);
      if (res.ok) {
        return { ok: true, details: res.reason };
      }
      return { ok: false, details: res.reason };
    },
  },
  {
    id: 'tk-31',
    code: 'INC-3009',
    title: 'Incidente Multi-Capa: intranet.sysforge.local no abre en PC-04',
    priority: 'Crítica',
    category: 'L3+ / Multi-Capa (DNS + Proxy + Nginx)',
    affectedUser: 'Carlos Silva (csilva)',
    affectedHost: 'PC-04 & SRV-CORE',
    symptom:
      'Carlos no logra abrir https://intranet.sysforge.local desde PC-04. Reporta múltiples errores tras cambios recientes en su equipo y en el servidor web.',
    hint: 'Tres causas simultáneas: 1) Desactiva el Proxy Manual en PC-04, 2) Corrige el DNS de PC-04 a 192.168.10.10, 3) Inicia el servicio Nginx en SRV-CORE (systemctl start nginx).',
    recommendedModule: 'topology',
    setup: (base) => {
      const s = cloneState(base);
      s.selectedNodeId = 'pc-04';
      s.terminalHostId = 'pc-04';
      s.nodes['pc-04'].nic.mode = 'static';
      s.nodes['pc-04'].nic.dns = '192.168.10.88';
      s.nodes['pc-04'].nic.proxyEnabled = true;
      s.nodes['pc-04'].nic.proxyAddress = '127.0.0.1:8888';
      s.services.nginx.status = 'stopped';
      return s;
    },
    validate: (state) => {
      const res = testHttpHead(state, 'pc-04', 'https://intranet.sysforge.local');
      if (res.ok) {
        return { ok: true, details: 'Las 3 capas corregidas (Proxy, DNS y Nginx); PC-04 accede a intranet.sysforge.local (200 OK).' };
      }
      return { ok: false, details: `PC-04 aún falla al abrir intranet.sysforge.local: ${res.summary}` };
    },
  },
  {
    id: 'tk-32',
    code: 'INC-3010',
    title: 'SIMULACRO FINAL — Crisis de Producción tras apagón eléctrico',
    priority: 'Crítica',
    category: 'L3+ / Crisis Total Multi-Sistema',
    affectedUser: 'Toda la compañía',
    affectedHost: 'SRV-CORE (Disco + BD + Docker + RAID)',
    symptom:
      'Tras un corte eléctrico inesperado, el sistema de inventario está completamente caído: /var está al 100%, PostgreSQL y api-inventario están caídos y el espejo RAID-1 /dev/md0 reporta degradación.',
    hint: 'Orden lógico de recuperación en SRV-CORE: 1) Libera /var con "rm /var/log/app-rotated.log", 2) Inicia PostgreSQL ("systemctl start postgresql"), 3) Inicia el contenedor ("docker start api-inventario"), 4) Reemplaza /dev/sdb y completa Resync en Consola Admin > RAID & Backups.',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'srv-main';
      // 1. /var 100%
      s.linuxPartitions = s.linuxPartitions.map((p) => (p.mount === '/var' ? { ...p, usedGb: 40 } : p));
      s.linuxLogFiles.push({
        path: '/var/log/app-rotated.log',
        sizeGb: 28.0,
        permissions: '-rw-r--r--',
        owner: 'root:root',
        removable: true,
      });
      // 2. PostgreSQL down
      s.services.postgres.status = 'stopped';
      // 3. Docker api-inventario down
      s.containers = s.containers.map((c) =>
        c.name === 'api-inventario' ? { ...c, status: 'Exited' } : c
      );
      // 4. RAID degraded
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
        'Dec 14 15:30:00 srv-core kernel: CRITICAL POWER LOSS RECOVERY — /var 100%, md0 degraded, postgres & api-inventario down.'
      );
      return s;
    },
    validate: (state) => {
      const varPart = state.linuxPartitions.find((p) => p.mount === '/var');
      const varOk = varPart ? varPart.usedGb / varPart.sizeGb < 0.8 : false;
      const pgOk = state.services.postgres.status === 'running';
      const apiC = state.containers.find((c) => c.name === 'api-inventario');
      const dockerOk = apiC?.status === 'Up';
      const raidOk = state.raid.state === 'clean' && state.raid.disks.every((d) => d.status === 'active');

      if (varOk && pgOk && dockerOk && raidOk) {
        return {
          ok: true,
          details: '¡Crisis de producción recuperada! /var liberado, PostgreSQL activo, api-inventario Up y RAID-1 /dev/md0 clean.',
        };
      }
      const pending: string[] = [];
      if (!varOk) pending.push('Liberar /var (<80%)');
      if (!pgOk) pending.push('Iniciar PostgreSQL');
      if (!dockerOk) pending.push('Iniciar contenedor api-inventario');
      if (!raidOk) pending.push('Reemplazar /dev/sdb y completar Resync en /dev/md0');
      return { ok: false, details: `Pendiente en Crisis de Producción: ${pending.join(' • ')}.` };
    },
  },
  // ==================== PACK v3.1: TICKETS 33 AL 42 (AVANZADOS / JEFE FINAL) ====================
  {
    id: 'tk-33',
    code: 'INC-3101',
    title: 'intranet.sysforge.local funciona, pero portal.sysforge.local no resuelve ni carga',
    priority: 'Alta',
    category: 'L3 / DNS CNAME + Nginx',
    affectedUser: 'Equipo Comercial',
    affectedHost: 'SRV-CORE (DNS Zone)',
    symptom:
      'La dirección intranet.sysforge.local funciona perfecto, pero el nuevo enlace portal.sysforge.local no resuelve ni carga en ningún equipo.',
    hint: 'Ejecuta "dig portal.sysforge.local CNAME" o "nslookup portal.sysforge.local". En Consola Admin > Zona DNS, corrige el registro CNAME de "portal" para que apunte a "intranet.sysforge.local" y valida con "curl -I https://portal.sysforge.local".',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'pc-01';
      s.dnsZone = s.dnsZone.filter((r) => r.host !== 'portal');
      s.dnsZone.push({
        id: 'dns-portal-broken',
        host: 'portal',
        type: 'CNAME',
        value: 'old-web-retired.sysforge.local',
        ttl: 3600,
      });
      return s;
    },
    validate: (state) => {
      const hasCname = state.dnsZone.some(
        (r) =>
          r.host.toLowerCase() === 'portal' &&
          r.type === 'CNAME' &&
          r.value.toLowerCase().replace(/\.$/, '') === 'intranet.sysforge.local'
      );
      const http = testHttpHead(state, 'pc-01', 'https://portal.sysforge.local');
      if (hasCname && http.ok) {
        return { ok: true, details: 'Registro CNAME portal.sysforge.local → intranet.sysforge.local corregido y respondiendo 200 OK.' };
      }
      if (!hasCname) {
        return { ok: false, details: 'El registro CNAME de "portal" aún no apunta a "intranet.sysforge.local" en la Zona DNS.' };
      }
      return { ok: false, details: http.summary };
    },
  },
  {
    id: 'tk-34',
    code: 'INC-3102',
    title: 'Movimos PC-01 a un puesto nuevo y ahora no tiene red ni acceso al servidor',
    priority: 'Alta',
    category: 'L2 / VLAN + DHCP (Doble Causa)',
    affectedUser: 'María García (mgarcia)',
    affectedHost: 'PC-01 / SW-CORE-24P',
    symptom:
      'Movimos PC-01 a un puesto nuevo y ahora no tiene red ni acceso al servidor, aunque el cable está bien conectado.',
    hint: 'Doble causa: 1) En Topología > Switch Gestionable cambia el puerto Gi0/5 (PC-01) de VLAN 30 a VLAN 10 - Corporativa, 2) Cambia la NIC de PC-01 a modo DHCP y ejecuta "ipconfig /release" e "ipconfig /renew" en la Terminal de PC-01.',
    recommendedModule: 'topology',
    setup: (base) => {
      const s = cloneState(base);
      s.selectedNodeId = 'pc-01';
      s.terminalHostId = 'pc-01';
      s.switchPorts = s.switchPorts.map((p) => (p.nodeId === 'pc-01' ? { ...p, vlan: 30 } : p));
      s.nodes['pc-01'].nic.mode = 'static';
      s.nodes['pc-01'].nic.ip = '192.168.88.55';
      s.nodes['pc-01'].nic.subnetMask = '255.255.255.0';
      s.nodes['pc-01'].nic.gateway = '192.168.88.1';
      return s;
    },
    validate: (state) => {
      const port = state.switchPorts.find((p) => p.nodeId === 'pc-01');
      const pc1 = state.nodes['pc-01'];
      const lan = canReachLanNode(state, 'pc-01', 'srv-main');
      if (port?.vlan === 10 && pc1.nic.mode === 'dhcp' && !isApipa(pc1.nic.ip) && lan.reachable) {
        return { ok: true, details: `PC-01 en VLAN 10 Corporativa con IP DHCP válida (${pc1.nic.ip}) y conectividad completa.` };
      }
      const missing: string[] = [];
      if (port?.vlan !== 10) missing.push(`Puerto Gi0/5 en VLAN ${port?.vlan} (cambiar a VLAN 10)`);
      if (pc1.nic.mode !== 'dhcp') missing.push('Cambiar NIC de PC-01 a modo DHCP');
      if (!lan.reachable || isApipa(pc1.nic.ip)) missing.push('Ejecutar ipconfig /release e ipconfig /renew en PC-01');
      return { ok: false, details: missing.join(' • ') };
    },
  },
  {
    id: 'tk-35',
    code: 'INC-3103',
    title: 'Errores de sesión en inventario y contenedor api-inventario en bucle de reinicio',
    priority: 'Crítica',
    category: 'L3 / Dependencia de Contenedores Docker',
    affectedUser: 'Operaciones',
    affectedHost: 'SRV-CORE (Docker)',
    symptom:
      'El sistema de inventario arroja errores de sesión y el contenedor api-inventario se reinicia en bucle constantemente.',
    hint: 'Ejecuta "docker ps -a" y "docker logs api-inventario" en SRV-CORE: falla porque redis-cache está Exited. Ejecuta "docker start redis-cache" y luego "docker restart api-inventario".',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'srv-main';
      s.containers = s.containers.map((c) => {
        if (c.name === 'redis-cache') return { ...c, status: 'Exited' };
        if (c.name === 'api-inventario') {
          return {
            ...c,
            status: 'Restarting',
            logs: [
              ...c.logs,
              '[2026-12-14 15:40:01] ERROR SessionStore: connect ECONNREFUSED 127.0.0.1:6379 (redis-cache)',
              '[2026-12-14 15:40:03] FATAL Exiting with code 1 (CrashLoopBackOff)',
            ],
          };
        }
        return c;
      });
      return s;
    },
    validate: (state) => {
      const redis = state.containers.find((c) => c.name === 'redis-cache');
      const api = state.containers.find((c) => c.name === 'api-inventario');
      if (redis?.status === 'Up' && api?.status === 'Up') {
        return { ok: true, details: 'redis-cache y api-inventario nuevamente en estado Up.' };
      }
      return {
        ok: false,
        details: `Estado actual: redis-cache=${redis?.status}, api-inventario=${api?.status}. Ambos deben estar Up.`,
      };
    },
  },
  {
    id: 'tk-36',
    code: 'INC-3104',
    title: 'La web de inventario abre, pero al consultar o guardar falla la conexión a BD',
    priority: 'Crítica',
    category: 'L3 / Docker + Firewall PostgreSQL',
    affectedUser: 'Toda la oficina',
    affectedHost: 'SRV-CORE (UFW / 5432)',
    symptom:
      'La interfaz web de inventario carga, PostgreSQL está Running y api-inventario está Up, pero cualquier consulta o guardado da timeout contra la base de datos.',
    hint: 'Revisa "docker logs api-inventario", "ss -tulnp" y "ufw status" en SRV-CORE: el puerto 5432/tcp está en DENY. Ábrelo con "ufw allow 5432/tcp" o desde Consola Admin > Firewall.',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'srv-main';
      s.firewallRules = s.firewallRules.map((r) =>
        r.hostId === 'srv-main' && r.port === 5432 ? { ...r, action: 'DENY' } : r
      );
      s.containers = s.containers.map((c) =>
        c.name === 'api-inventario'
          ? {
              ...c,
              logs: [
                ...c.logs,
                '[2026-12-14 15:42:10] ERROR DB Pool timeout connecting to 192.168.10.10:5432 (packet filtered)',
              ],
            }
          : c
      );
      return s;
    },
    validate: (state) => {
      const tcp = testTcpConnection(state, 'pc-01', '192.168.10.10', 5432);
      const api = state.containers.find((c) => c.name === 'api-inventario');
      if (tcp.open && api?.status === 'Up') {
        return { ok: true, details: 'Puerto 5432/tcp permitido en UFW, PostgreSQL escuchando y api-inventario conectada.' };
      }
      return { ok: false, details: !tcp.open ? tcp.message : 'El contenedor api-inventario debe estar Up.' };
    },
  },
  {
    id: 'tk-37',
    code: 'INC-3105',
    title: 'Andrea Rojas (arojas) no puede iniciar sesión ni abrir \\\\SRV-FILE\\Contabilidad',
    priority: 'Crítica',
    category: 'L2 / Triple Fallo (AD + Grupo + SMB)',
    affectedUser: 'Andrea Rojas (arojas)',
    affectedHost: 'PC-03 / SRV-CORE',
    symptom:
      'Andrea Rojas no puede entrar a su equipo PC-03 ni acceder a los archivos compartidos de Contabilidad.',
    hint: 'Tres causas simultáneas: 1) Desbloquea a arojas en Active Directory, 2) Agrégala nuevamente al grupo "Contabilidad", 3) Inicia el servicio "SMB File Share" y 4) Verifica mapeando con "net use Z: \\\\SRV-FILE\\Contabilidad" desde PC-03.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'pc-03';
      s.services.smb.status = 'stopped';
      s.adUsers = s.adUsers.map((u) =>
        u.username === 'arojas'
          ? { ...u, status: 'locked', failedAttempts: 5, groups: ['Impresion_Red'], mappedDrives: {} }
          : u
      );
      s.eventLogs.unshift({
        id: 'evt-tk37',
        timestamp: '15:44:00',
        host: 'SRV-CORE',
        eventId: 4740,
        level: 'Error',
        source: 'Microsoft-Windows-Security-Auditing',
        message: 'Cuenta arojas bloqueada y servicio SMB File Share detenido.',
      });
      return s;
    },
    validate: (state) => {
      const user = state.adUsers.find((u) => u.username === 'arojas');
      const unlocked = user?.status === 'active';
      const inGroup = Boolean(user?.groups.includes('Contabilidad'));
      const smbUp = state.services.smb.status === 'running';
      const mapped = Object.values(user?.mappedDrives ?? {}).some((p) =>
        p.toLowerCase().includes('contabilidad')
      );
      if (unlocked && inGroup && smbUp && mapped) {
        return { ok: true, details: 'Cuenta arojas desbloqueada, añadida a Contabilidad, SMB activo y unidad mapeada con net use.' };
      }
      const pending: string[] = [];
      if (!unlocked) pending.push('Desbloquear arojas en AD');
      if (!inGroup) pending.push('Agregar arojas al grupo Contabilidad');
      if (!smbUp) pending.push('Iniciar servicio SMB File Share');
      if (!mapped) pending.push('Ejecutar "net use Z: \\\\SRV-FILE\\Contabilidad" en PC-03');
      return { ok: false, details: pending.join(' • ') };
    },
  },
  {
    id: 'tk-38',
    code: 'INC-3106',
    title: 'Servidor sin espacio en /var porque la limpieza automática en Cron no corre',
    priority: 'Crítica',
    category: 'L3 / Disco Lleno + Cron',
    affectedUser: 'Operaciones TI',
    affectedHost: 'SRV-CORE (Linux)',
    symptom:
      'El servidor volvió a quedar al 100% en /var porque el script semanal de limpieza de logs programado en Cron lleva semanas fallando.',
    hint: 'En SRV-CORE: 1) Libera /var con "rm /var/log/app-rotated.log" o "truncate -s 0 /var/log/app-rotated.log", 2) Revisa "crontab -l" y corrige los permisos con "chmod +x /usr/local/bin/logclean.sh".',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'srv-main';
      s.linuxPartitions = s.linuxPartitions.map((p) => (p.mount === '/var' ? { ...p, usedGb: 40 } : p));
      s.linuxLogFiles.push({
        path: '/var/log/app-rotated.log',
        sizeGb: 28.0,
        permissions: '-rw-r--r--',
        owner: 'root:root',
        removable: true,
      });
      s.cronJobs = s.cronJobs.map((j) =>
        j.scriptPath === '/usr/local/bin/logclean.sh'
          ? {
              ...j,
              permissions: '-rw-r--r--',
              lastExitCode: 126,
              lastOutput: '/bin/sh: 1: /usr/local/bin/logclean.sh: Permission denied',
            }
          : j
      );
      return s;
    },
    validate: (state) => {
      const varPart = state.linuxPartitions.find((p) => p.mount === '/var');
      const varOk = varPart ? varPart.usedGb / varPart.sizeGb < 0.8 : false;
      const cron = state.cronJobs.find((j) => j.scriptPath === '/usr/local/bin/logclean.sh');
      const cronOk = Boolean(cron && cron.permissions.includes('x') && cron.lastExitCode === 0);
      if (varOk && cronOk) {
        return { ok: true, details: 'Partición /var liberada y permisos de /usr/local/bin/logclean.sh corregidos (exit 0).' };
      }
      const pending: string[] = [];
      if (!varOk) pending.push('Liberar espacio en /var (rm o truncate -s 0 /var/log/app-rotated.log)');
      if (!cronOk) pending.push('Aplicar chmod +x /usr/local/bin/logclean.sh');
      return { ok: false, details: pending.join(' • ') };
    },
  },
  {
    id: 'tk-39',
    code: 'INC-3107',
    title: 'Caída total de Sucursal Norte (192.168.20.10) tras reinicio del router',
    priority: 'Crítica',
    category: 'L3 / VPN + Firewall + Ruta Estática',
    affectedUser: 'Sede Central & Sucursal Norte',
    affectedHost: 'GW-CORP-01 / SRV-CORE',
    symptom:
      'Ningún equipo de la oficina logra llegar al servidor de Sucursal Norte (192.168.20.10) tras el reinicio del router principal.',
    hint: 'Tres puntos a reparar: 1) Activa la ruta estática 192.168.20.0/24 en Topología > Router, 2) Abre el puerto 51820/udp en UFW ("ufw allow 51820/udp"), 3) Levanta el túnel VPN wg0 ("systemctl start vpn" o en Topología) y confirma con "ping 192.168.20.10".',
    recommendedModule: 'topology',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'pc-01';
      s.vpnTunnelUp = false;
      s.services.vpn.status = 'stopped';
      s.firewallRules = s.firewallRules.map((r) =>
        r.hostId === 'srv-main' && r.port === 51820 ? { ...r, action: 'DENY' } : r
      );
      s.staticRoutes = s.staticRoutes.map((r) =>
        r.destination === '192.168.20.0/24' ? { ...r, enabled: false } : r
      );
      return s;
    },
    validate: (state) => {
      const res = canReachRemoteBranch(state, 'pc-01');
      if (res.reachable) {
        return { ok: true, details: 'Ruta 192.168.20.0/24 activa, puerto 51820/udp abierto, túnel wg0 arriba y Sucursal Norte respondiendo.' };
      }
      return { ok: false, details: res.reason };
    },
  },
  {
    id: 'tk-40',
    code: 'INC-3108',
    title: 'Portal público caído desde Internet y alerta de certificado SSL vencido',
    priority: 'Crítica',
    category: 'L3 / NAT + Certificado SSL',
    affectedUser: 'Clientes Externos',
    affectedHost: 'GW-CORP-01 / SRV-CORE',
    symptom:
      'Los clientes externos reportan que el portal público no responde y, al reintentar por la red interna, el navegador alerta certificado SSL caducado.',
    hint: '1) En Topología > NAT corrige el puerto 443 hacia 192.168.10.10, 2) En SRV-CORE ejecuta "certbot renew" y "systemctl reload nginx" (o desde Consola Admin > Nginx & SSL).',
    recommendedModule: 'topology',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'srv-main';
      s.natRules = s.natRules.map((n) =>
        n.externalPort === 443 ? { ...n, internalIp: '192.168.10.77' } : n
      );
      s.nginxVhosts = s.nginxVhosts.map((v) => ({
        ...v,
        sslValid: false,
        sslExpiresAt: '2026-12-01',
        needsReload: true,
      }));
      return s;
    },
    validate: (state) => {
      const nat = testPublicNat(state);
      const http = testHttpHead(state, 'pc-01', 'https://intranet.sysforge.local');
      if (nat.ok && http.ok) {
        return { ok: true, details: 'NAT 443 apuntando a 192.168.10.10, SSL renovado con Certbot y Nginx recargado.' };
      }
      const pending: string[] = [];
      if (!nat.ok) pending.push(nat.reason);
      if (!http.ok) pending.push(http.summary);
      return { ok: false, details: pending.join(' • ') };
    },
  },
  {
    id: 'tk-41',
    code: 'INC-3109',
    title: 'PC-03 no arranca VirtualBox (VT-x desactivado) y está casi congelado',
    priority: 'Alta',
    category: 'L2 / BIOS Virtualización + Fuga CPU',
    affectedUser: 'Andrea Rojas (arojas)',
    affectedHost: 'PC-03',
    symptom:
      'En PC-03 VirtualBox arroja error de virtualización de hardware no disponible y además el equipo está extremadamente lento por consumo desbordado de CPU.',
    hint: '1) En Talleres RJ45 & BIOS > BIOS/UEFI > Advanced activa Intel VT-x / AMD-V y pulsa Save & Exit (F10), 2) En la Terminal de PC-03 ejecuta "tasklist" y finaliza el proceso fugado (PID 6104) con "taskkill /pid 6104".',
    recommendedModule: 'workshops',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'pc-03';
      s.bios.vtEnabled = false;
      s.bios.saved = false;
      s.processes.push({
        pid: 6104,
        hostId: 'pc-03',
        name: 'telemetry_indexer.exe',
        user: 'arojas',
        cpuPercent: 94,
        ramMb: 5890,
        status: 'High Load',
        critical: false,
      });
      return s;
    },
    validate: (state) => {
      const vtOk = state.bios.vtEnabled && state.bios.saved;
      const procGone = !state.processes.some((p) => p.hostId === 'pc-03' && p.pid === 6104);
      if (vtOk && procGone) {
        return { ok: true, details: 'VT-x/AMD-V activado y guardado en BIOS, y proceso fugado (PID 6104) finalizado en PC-03.' };
      }
      const pending: string[] = [];
      if (!vtOk) pending.push('Activar VT-x/AMD-V y guardar cambios (F10) en BIOS/UEFI');
      if (!procGone) pending.push('Finalizar telemetry_indexer.exe (PID 6104) en PC-03');
      return { ok: false, details: pending.join(' • ') };
    },
  },
  {
    id: 'tk-42',
    code: 'INC-3110',
    title: 'JEFE FINAL — Simulacro de Auditoría de Seguridad y Hardening Completo',
    priority: 'Crítica',
    category: 'L3+ / Auditoría, Hardening & Recovery',
    affectedUser: 'Seguridad Informática & Dirección TI',
    affectedHost: 'SRV-CORE & PC-02',
    symptom:
      'Auditoría crítica detectó 4 hallazgos: puerto inseguro Telnet (23/tcp) expuesto en SRV-CORE, un proxy sospechoso activo en PC-02, /etc/app/config.json corrupto y servicios críticos detenidos.',
    hint: '1) Bloquea 23/tcp en SRV-CORE ("ufw deny 23/tcp" o elimínalo en Firewall), 2) Desactiva el Proxy Manual en PC-02, 3) Restaura /etc/app/config.json con "tar -xzf /backups/app-config-2026-12-14.tar.gz -C /", 4) Asegura que nginx, postgresql, app-backend y el contenedor api-inventario queden activos.',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = cloneState(base);
      s.terminalHostId = 'srv-main';
      s.firewallRules.push({
        id: 'fw-telnet-insecure',
        hostId: 'srv-main',
        port: 23,
        protocol: 'TCP',
        action: 'ALLOW',
        comment: 'Telnet Inseguro (Hallazgo Auditoría)',
      });
      s.nodes['pc-02'].nic.proxyEnabled = true;
      s.nodes['pc-02'].nic.proxyAddress = '10.66.66.6:8080';
      s.appConfigJson = '{ "service": "sysforge-inventory-api", <<< CORRUPTED_BY_INCIDENT >>>';
      s.services['app-backend'].status = 'stopped';
      s.services.nginx.status = 'stopped';
      s.services.postgres.status = 'stopped';
      s.containers = s.containers.map((c) =>
        c.name === 'api-inventario' ? { ...c, status: 'Exited' } : c
      );
      return s;
    },
    validate: (state) => {
      const telnetBlocked = !checkFirewallPort(state, 'srv-main', 23, 'TCP').allowed;
      const pc2ProxyOff = !state.nodes['pc-02'].nic.proxyEnabled;
      let configOk = false;
      try {
        const parsed = JSON.parse(state.appConfigJson);
        configOk = Boolean(parsed && parsed.service === 'sysforge-inventory-api');
      } catch {
        configOk = false;
      }
      const nginxOk = state.services.nginx.status === 'running';
      const pgOk = state.services.postgres.status === 'running';
      const apiOk = state.containers.find((c) => c.name === 'api-inventario')?.status === 'Up';

      if (telnetBlocked && pc2ProxyOff && configOk && nginxOk && pgOk && apiOk) {
        return {
          ok: true,
          details: '¡Auditoría aprobada al 100%! Telnet 23/tcp bloqueado, Proxy de PC-02 limpio, config.json restaurado y Nginx + PostgreSQL + api-inventario operativos.',
        };
      }
      const pending: string[] = [];
      if (!telnetBlocked) pending.push('Bloquear puerto inseguro 23/tcp en UFW');
      if (!pc2ProxyOff) pending.push('Desactivar Proxy Manual en PC-02');
      if (!configOk) pending.push('Restaurar /etc/app/config.json desde /backups');
      if (!nginxOk) pending.push('Iniciar nginx');
      if (!pgOk) pending.push('Iniciar postgresql');
      if (!apiOk) pending.push('Iniciar contenedor api-inventario');
      return { ok: false, details: `Hallazgos pendientes: ${pending.join(' • ')}.` };
    },
  },
];

export const TICKETS: TicketDefinition[] = [
  ...TICKETS_ACT1_TO_3,
  ...TICKETS_ACT4,
  ...TICKETS_ACT5,
  ...TICKETS_ACT6,
  ...TICKETS_ACT7,
  ...TICKETS_ACT8,
];
