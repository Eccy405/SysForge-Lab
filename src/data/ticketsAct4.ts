import type { LabState, TicketDefinition } from '../types/lab';
import {
  canReachLanNode,
  canReachRemoteBranch,
  isApipa,
  queryDnsZone,
  resolveDns,
} from '../engine/networkEngine';

const clone = (s: LabState): LabState => JSON.parse(JSON.stringify(s)) as LabState;

export const TICKETS_ACT4: TicketDefinition[] = [
  {
    id: 'tk-43',
    code: 'INC-4001',
    title: 'DHCP Scope agotado: equipos nuevos reciben APIPA 169.254.x.x',
    priority: 'Crítica',
    category: 'Acto IV / DHCP Scope',
    affectedUser: 'Carlos Silva (csilva)',
    affectedHost: 'PC-04 / SRV-CORE',
    symptom:
      'El servicio DHCP está Running, pero PC-04 recibe APIPA 169.254.x.x al intentar renovar su IP.',
    hint: 'En Consola Admin > Storage & Red Enterprise, limpia los leases fantasma o amplía el DHCP Scope (actualmente 50/50) y ejecuta "ipconfig /release" e "ipconfig /renew" en PC-04.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'pc-04';
      s.enterpriseNetStorage.dhcpScopeUsed = 50;
      s.enterpriseNetStorage.dhcpScopeTotal = 50;
      s.nodes['pc-04'].nic.mode = 'dhcp';
      s.nodes['pc-04'].nic.ip = '169.254.82.114';
      s.nodes['pc-04'].nic.subnetMask = '255.255.0.0';
      s.nodes['pc-04'].nic.gateway = '';
      return s;
    },
    validate: (state) => {
      const scopeOk = state.enterpriseNetStorage.dhcpScopeUsed < state.enterpriseNetStorage.dhcpScopeTotal;
      const ip = state.nodes['pc-04'].nic.ip;
      const lan = canReachLanNode(state, 'pc-04', 'srv-main');
      if (scopeOk && !isApipa(ip) && lan.reachable) {
        return { ok: true, details: `DHCP Scope liberado y PC-04 renovó IP válida (${ip}).` };
      }
      return { ok: false, details: !scopeOk ? 'El DHCP Scope sigue agotado al 100%.' : `PC-04 aún tiene ${ip}. Ejecuta ipconfig /renew.` };
    },
  },
  {
    id: 'tk-44',
    code: 'INC-4002',
    title: 'Clock Skew (+12 min): fallan autenticaciones Kerberos y certificados TLS',
    priority: 'Crítica',
    category: 'Acto IV / NTP & Kerberos',
    affectedUser: 'Toda la empresa',
    affectedHost: 'SRV-CORE (Chrony)',
    symptom:
      'Los usuarios no logran iniciar sesión en el dominio (Kerberos KRB_AP_ERR_SKEW) y fallan validaciones TLS.',
    hint: 'En SRV-CORE ejecuta "chronyc tracking" para ver el desfase de +720s y resincroniza con "chronyc makestep" (o desde Consola Admin > Seguridad & NTP).',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'srv-main';
      s.security.ntpOffsetSeconds = 720;
      return s;
    },
    validate: (state) => {
      const ok = Math.abs(state.security.ntpOffsetSeconds) < 5;
      return {
        ok,
        details: ok
          ? `Reloj sincronizado con NTP (offset ${state.security.ntpOffsetSeconds}s). Kerberos y TLS estables.`
          : `Desfase NTP actual: ${state.security.ntpOffsetSeconds}s (máximo tolerado por Kerberos: 300s). Ejecuta chronyc makestep.`,
      };
    },
  },
  {
    id: 'tk-45',
    code: 'INC-4003',
    title: 'MTU Mismatch: ping a Sucursal Norte funciona pero HTTPS se cuelga',
    priority: 'Alta',
    category: 'Acto IV / MTU & Fragmentación',
    affectedUser: 'Operaciones',
    affectedHost: 'SRV-CORE (wg0)',
    symptom:
      'Ping normal a 192.168.20.10 responde, pero las transferencias HTTPS y descargas se quedan colgadas por paquetes fragmentados.',
    hint: 'Prueba "ping -f -l 1472 192.168.20.10" y ajusta el MTU del túnel wg0 a 1420 en Consola Admin > Storage & Red Enterprise.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'pc-01';
      s.enterpriseNetStorage.wgMtu = 1500;
      return s;
    },
    validate: (state) => {
      const ok = state.enterpriseNetStorage.wgMtu <= 1420;
      return {
        ok,
        details: ok
          ? `MTU de wg0 ajustado a ${state.enterpriseNetStorage.wgMtu} bytes. Tráfico HTTPS sin fragmentación.`
          : `MTU actual de wg0 es ${state.enterpriseNetStorage.wgMtu} (debe ser <= 1420).`,
      };
    },
  },
  {
    id: 'tk-46',
    code: 'INC-4004',
    title: 'Tormenta de Broadcast (Bucle L2) tras conectar segundo cable entre switches',
    priority: 'Crítica',
    category: 'Acto IV / Spanning Tree (STP)',
    affectedUser: 'Toda la oficina',
    affectedHost: 'SW-CORE-24P',
    symptom:
      'Latencia extrema y pérdida de paquetes en toda la LAN inmediatamente después de conectar un cable redundante entre switches.',
    hint: 'Activa Spanning Tree Protocol (STP) en Consola Admin > Storage & Red Enterprise para bloquear el puerto en bucle.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.enterpriseNetStorage.stpEnabled = false;
      return s;
    },
    validate: (state) => ({
      ok: state.enterpriseNetStorage.stpEnabled,
      details: state.enterpriseNetStorage.stpEnabled
        ? 'Spanning Tree (STP) habilitado; bucle L2 bloqueado y latencia normalizada.'
        : 'STP sigue deshabilitado en SW-CORE-24P.',
    }),
  },
  {
    id: 'tk-47',
    code: 'INC-4005',
    title: 'Tráfico hacia servidores en VLAN 20 se corta en el enlace troncal (Trunk)',
    priority: 'Crítica',
    category: 'Acto IV / Trunk 802.1Q',
    affectedUser: 'Toda la oficina',
    affectedHost: 'SW-CORE-24P',
    symptom:
      'Ninguna estación de VLAN 10 alcanza a SRV-CORE (VLAN 20) aunque el enrutamiento Inter-VLAN está encendido.',
    hint: 'Habilita VLAN 20 permitida en el puerto Trunk 802.1Q en Consola Admin > Storage & Red Enterprise.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.enterpriseNetStorage.trunkAllowVlan20 = false;
      return s;
    },
    validate: (state) => {
      const lan = canReachLanNode(state, 'pc-01', 'srv-main');
      return {
        ok: state.enterpriseNetStorage.trunkAllowVlan20 && lan.reachable,
        details: lan.reachable
          ? 'VLAN 20 habilitada en puerto Trunk 802.1Q; conectividad restaurada.'
          : lan.reason,
      };
    },
  },
  {
    id: 'tk-48',
    code: 'INC-4006',
    title: 'Correos corporativos caen en SPAM: registros SPF y DMARC inválidos',
    priority: 'Alta',
    category: 'Acto IV / DNS SPF & DMARC',
    affectedUser: 'Ventas & Gerencia',
    affectedHost: 'SRV-CORE (DNS Zone)',
    symptom:
      'Clientes externos rechazan los correos salientes de sysforge.local por fallas de autenticación SPF y falta de política DMARC.',
    hint: 'Verifica con "dig sysforge.local TXT". En Consola Admin > Zona DNS corrige el registro TXT "@" con "v=spf1 ip4:192.168.10.10 -all" y agrega TXT "_dmarc" con "v=DMARC1; p=quarantine;".',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'srv-main';
      s.dnsZone = s.dnsZone.map((r) =>
        r.type === 'TXT' && r.host === '@' ? { ...r, value: 'v=spf1 ip4:10.0.0.99 -all' } : r
      );
      return s;
    },
    validate: (state) => {
      const spf = queryDnsZone(state, 'srv-main', 'sysforge.local', 'TXT');
      const spfOk = Boolean(spf.records?.some((r) => r.value.includes('v=spf1') && r.value.includes('192.168.10.10')));
      const dmarcOk = state.dnsZone.some(
        (r) => r.type === 'TXT' && r.host.toLowerCase().includes('_dmarc') && r.value.toLowerCase().includes('v=dmarc1')
      );
      if (spfOk && dmarcOk) {
        return { ok: true, details: 'Registros SPF y DMARC válidos en la zona sysforge.local.' };
      }
      return {
        ok: false,
        details: `${!spfOk ? 'Corrige TXT "@" con v=spf1 ip4:192.168.10.10 -all. ' : ''}${!dmarcOk ? 'Agrega registro TXT "_dmarc" con v=DMARC1; p=quarantine;' : ''}`,
      };
    },
  },
  {
    id: 'tk-49',
    code: 'INC-4007',
    title: 'Solo en PC-02, intranet.sysforge.local apunta a una IP vieja (/etc/hosts)',
    priority: 'Media',
    category: 'Acto IV / Archivo hosts local',
    affectedUser: 'Javier López (jlopez)',
    affectedHost: 'PC-02',
    symptom:
      'El servidor DNS está perfecto para toda la oficina, pero PC-02 sigue intentando conectar a 192.168.10.77 al abrir intranet.sysforge.local.',
    hint: 'Ejecuta "cat /etc/hosts" en PC-02 y elimina la entrada fija en Consola Admin > Seguridad & NTP.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'pc-02';
      s.security.clientHostsOverride = { 'intranet.sysforge.local': '192.168.10.77' };
      return s;
    },
    validate: (state) => {
      const res = resolveDns(state, 'pc-02', 'intranet.sysforge.local');
      const ok = res.resolved && res.ip === '192.168.10.10';
      return {
        ok,
        details: ok
          ? 'Override local eliminado; intranet.sysforge.local resuelve a 192.168.10.10 vía DNS.'
          : `intranet.sysforge.local aún resuelve a ${res.ip} (${res.serverUsed}).`,
      };
    },
  },
  {
    id: 'tk-50',
    code: 'INC-4008',
    title: 'Fail2Ban falso positivo: administrador bloqueado por SSH desde PC-01',
    priority: 'Alta',
    category: 'Acto IV / Fail2Ban',
    affectedUser: 'Administrador TI',
    affectedHost: 'SRV-CORE (Fail2Ban)',
    symptom:
      'Tras varios intentos de automatización fallidos, PC-01 (192.168.10.101) fue baneada por el jail sshd de Fail2Ban.',
    hint: 'Ejecuta "fail2ban-client status sshd" y desbanea con "fail2ban-client set sshd unbanip 192.168.10.101" (o en Consola Admin > Seguridad & NTP).',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'srv-main';
      s.security.bannedIps = ['192.168.10.101'];
      return s;
    },
    validate: (state) => {
      const ok = !state.security.bannedIps.includes('192.168.10.101');
      return {
        ok,
        details: ok
          ? 'IP 192.168.10.101 desbaneada de Fail2Ban; acceso SSH restaurado.'
          : 'La IP 192.168.10.101 sigue baneada en Fail2Ban.',
      };
    },
  },
  {
    id: 'tk-51',
    code: 'INC-4009',
    title: 'GPO restrictiva impide ejecutar scripts internos en Operaciones',
    priority: 'Media',
    category: 'Acto IV / GPO Active Directory',
    affectedUser: 'Carlos Silva (csilva)',
    affectedHost: 'PC-04 / AD',
    symptom:
      'Los usuarios de Operaciones reciben "Ejecución de scripts deshabilitada por directiva de grupo" al correr sus utilidades internas.',
    hint: 'Verifica con "gpresult /r" en PC-04, desactiva la GPO restrictiva en Consola Admin > Seguridad & NTP y aplica "gpupdate /force".',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'pc-04';
      s.security.gpoBlockScripts = true;
      return s;
    },
    validate: (state) => ({
      ok: !state.security.gpoBlockScripts,
      details: !state.security.gpoBlockScripts
        ? 'Directiva GPO ajustada; scripts internos habilitados.'
        : 'La GPO Restrict-PowerShell-Scripts-GPO sigue bloqueando scripts.',
    }),
  },
  {
    id: 'tk-52',
    code: 'INC-4010',
    title: 'Ruta asimétrica hacia Sucursal Norte (192.168.20.0/24 sale por WAN)',
    priority: 'Alta',
    category: 'Acto IV / Routing Asimétrico',
    affectedUser: 'Toda la oficina',
    affectedHost: 'GW-CORP-01',
    symptom:
      'Los paquetes hacia 192.168.20.10 salen hacia el Gateway WAN porque la ruta estática hacia wg0 quedó deshabilitada.',
    hint: 'Revisa "ip route" y habilita la ruta 192.168.20.0/24 vía wg0 en Topología > Router GW-CORP-01.',
    recommendedModule: 'topology',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'pc-01';
      s.staticRoutes = s.staticRoutes.map((r) =>
        r.destination === '192.168.20.0/24' ? { ...r, enabled: false } : r
      );
      return s;
    },
    validate: (state) => {
      const res = canReachRemoteBranch(state, 'pc-01');
      return { ok: res.reachable, details: res.reachable ? 'Ruta estática vía wg0 restaurada.' : res.reason };
    },
  },
  {
    id: 'tk-53',
    code: 'INC-4011',
    title: 'Inodos al 100%: df -h muestra 60% libre pero falla con No space left',
    priority: 'Crítica',
    category: 'Acto IV / Linux Inodos',
    affectedUser: 'Operaciones TI',
    affectedHost: 'SRV-CORE (/tmp)',
    symptom:
      'Aunque df -h muestra suficiente espacio en GB, las aplicaciones fallan al crear archivos de sesión con ENOSPC.',
    hint: 'Ejecuta "df -i" en SRV-CORE para confirmar /tmp al 100% de inodos y limpia con "rm -rf /tmp/session-spam".',
    recommendedModule: 'terminal',
    setup: (base) => {
      const s = clone(base);
      s.terminalHostId = 'srv-main';
      s.enterpriseNetStorage.tmpInodePercent = 100;
      return s;
    },
    validate: (state) => {
      const ok = state.enterpriseNetStorage.tmpInodePercent < 50;
      return {
        ok,
        details: ok
          ? `Inodos liberados en /tmp (${state.enterpriseNetStorage.tmpInodePercent}%).`
          : `/tmp sigue al ${state.enterpriseNetStorage.tmpInodePercent}% de inodos. Ejecuta "rm -rf /tmp/session-spam".`,
      };
    },
  },
  {
    id: 'tk-54',
    code: 'INC-4012',
    title: 'Técnico junior no puede entrar con llave SSH ni usar sudo en SRV-CORE',
    priority: 'Alta',
    category: 'Acto IV / SSH & Sudoers',
    affectedUser: 'Soporte Junior (csilva)',
    affectedHost: 'SRV-CORE',
    symptom:
      'El técnico csilva recibe rechazo en authorized_keys (permisos demasiado abiertos) y "csilva is not in the sudoers file".',
    hint: 'En Consola Admin > Seguridad & NTP corrige authorized_keys a 600 (-rw-------) y añade "csilva" al grupo sudo.',
    recommendedModule: 'admin',
    setup: (base) => {
      const s = clone(base);
      s.security.authorizedKeysPerm = '-rw-r--r--';
      s.security.sudoUsers = ['admin', 'root'];
      return s;
    },
    validate: (state) => {
      const permOk = state.security.authorizedKeysPerm === '-rw-------';
      const sudoOk = state.security.sudoUsers.includes('csilva');
      if (permOk && sudoOk) {
        return { ok: true, details: 'Permisos de authorized_keys en 600 y csilva añadido a sudoers.' };
      }
      return {
        ok: false,
        details: `${!permOk ? 'Falta corregir authorized_keys a 600. ' : ''}${!sudoOk ? 'Falta añadir csilva a sudoers.' : ''}`,
      };
    },
  },
];
