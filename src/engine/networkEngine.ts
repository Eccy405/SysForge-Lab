import type { DnsRecordType, LabState, NetworkNode, NodeId, VlanId } from '../types/lab';

export function ipToInt(ip: string): number | null {
  const trimmed = ip.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 4) return null;
  let result = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const num = Number(part);
    if (num < 0 || num > 255) return null;
    result = ((result << 8) | num) >>> 0;
  }
  return result;
}

export function isValidIpv4(ip: string): boolean {
  return ipToInt(ip) !== null;
}

export function isValidSubnetMask(mask: string): boolean {
  const intMask = ipToInt(mask);
  if (intMask === null || intMask === 0) return false;
  const inverted = (~intMask) >>> 0;
  return (inverted & (inverted + 1)) === 0;
}

export function maskToCidr(mask: string): number {
  const intMask = ipToInt(mask);
  if (intMask === null) return 0;
  let count = 0;
  let m = intMask;
  while (m & 0x80000000) {
    count++;
    m = (m << 1) >>> 0;
  }
  return count;
}

export function isApipa(ip: string): boolean {
  return ip.trim().startsWith('169.254.');
}

export function sameSubnet(ipA: string, maskA: string, ipB: string, maskB: string): boolean {
  const a = ipToInt(ipA);
  const b = ipToInt(ipB);
  const mA = ipToInt(maskA);
  const mB = ipToInt(maskB);
  if (a === null || b === null || mA === null || mB === null) return false;
  return ((a & mA) >>> 0) === ((b & mA) >>> 0) && ((a & mB) >>> 0) === ((b & mB) >>> 0);
}

export function getNodeVlan(state: LabState, nodeId: NodeId): VlanId | null {
  const port = state.switchPorts.find((p) => p.nodeId === nodeId);
  return port ? port.vlan : null;
}

export function areVlansCompatible(state: LabState, fromId: NodeId, toId: NodeId): { ok: boolean; reason: string } {
  if (fromId === toId) return { ok: true, reason: 'Local' };
  const portA = state.switchPorts.find((p) => p.nodeId === fromId);
  const portB = state.switchPorts.find((p) => p.nodeId === toId);
  if (!portA || !portB) return { ok: true, reason: 'Direct' };
  if (portA.mode === 'trunk' || portB.mode === 'trunk') return { ok: true, reason: 'Trunk 802.1Q' };
  if (portA.vlan === portB.vlan) return { ok: true, reason: `Misma VLAN ${portA.vlan}` };

  // VLAN 30 (Invitados) siempre está aislada de las VLANs corporativas (10 y 20)
  if (portA.vlan === 30 || portB.vlan === 30) {
    return {
      ok: false,
      reason: `Aislamiento VLAN 802.1Q: puerto Gi0/${portA.port} (VLAN ${portA.vlan}) no tiene comunicación hacia Gi0/${portB.port} (VLAN ${portB.vlan}).`,
    };
  }

  // Entre VLAN 10 (Corporativa) y VLAN 20 (Servidores) requiere enrutamiento inter-VLAN y Trunk con VLAN 20
  if (!state.enterpriseNetStorage.trunkAllowVlan20 && (portA.vlan === 20 || portB.vlan === 20)) {
    return {
      ok: false,
      reason: 'Puerto Trunk 802.1Q no permite tráfico etiquetado de VLAN 20 (Servidores).',
    };
  }
  if (!state.interVlanRouting) {
    return {
      ok: false,
      reason: `Enrutamiento Inter-VLAN deshabilitado entre VLAN ${portA.vlan} y VLAN ${portB.vlan}.`,
    };
  }

  return { ok: true, reason: 'Inter-VLAN Routing OK' };
}

export function detectIpConflicts(nodes: Record<NodeId, NetworkNode>): Record<string, NodeId[]> {
  const ipMap: Record<string, NodeId[]> = {};
  for (const node of Object.values(nodes)) {
    if (node.role === 'switch') continue;
    if (!node.nic.cableConnected) continue;
    const ip = node.nic.ip.trim();
    if (!isValidIpv4(ip) || ip === '0.0.0.0' || isApipa(ip)) continue;
    if (!ipMap[ip]) ipMap[ip] = [];
    ipMap[ip].push(node.id);
  }
  const conflicts: Record<string, NodeId[]> = {};
  for (const [ip, ids] of Object.entries(ipMap)) {
    if (ids.length > 1) {
      conflicts[ip] = ids;
    }
  }
  return conflicts;
}

export function nodeHasIpConflict(state: LabState, nodeId: NodeId): boolean {
  const node = state.nodes[nodeId];
  if (!node || node.role === 'switch') return false;
  const conflicts = detectIpConflicts(state.nodes);
  return Boolean(conflicts[node.nic.ip.trim()]);
}

export function findNodeByIp(state: LabState, ip: string): NetworkNode | null {
  const target = ip.trim();
  for (const node of Object.values(state.nodes)) {
    if (node.role === 'switch') continue;
    if (node.nic.ip.trim() === target) return node;
  }
  return null;
}

export interface ReachabilityResult {
  reachable: boolean;
  reason: string;
  latencyMs?: number;
  targetIp?: string;
  hops?: string[];
}

const EXTERNAL_HOSTS: Record<string, string> = {
  '8.8.8.8': '8.8.8.8',
  '1.1.1.1': '1.1.1.1',
  'google.com': '142.250.190.78',
  'www.google.com': '142.250.190.78',
  'whatsapp.com': '157.240.22.54',
  'web.whatsapp.com': '157.240.22.54',
  'github.com': '140.82.121.4',
  'cloudflare.com': '104.16.132.229',
};

export function canReachLanNode(state: LabState, fromId: NodeId, toId: NodeId): ReachabilityResult {
  const src = state.nodes[fromId];
  const dst = state.nodes[toId];
  if (!src || !dst) return { reachable: false, reason: 'Nodo inexistente.' };

  if (!src.nic.cableConnected) {
    return { reachable: false, reason: 'Medio desconectado (cable de red desenchufado).' };
  }
  if (!isValidIpv4(src.nic.ip) || src.nic.ip === '0.0.0.0') {
    return { reachable: false, reason: 'Interfaz sin dirección IPv4 válida.' };
  }
  if (fromId === toId) {
    return { reachable: true, reason: 'Loopback local', latencyMs: 1, targetIp: src.nic.ip, hops: [src.nic.ip] };
  }
  const vlanCheck = areVlansCompatible(state, fromId, toId);
  if (!vlanCheck.ok) {
    return { reachable: false, reason: vlanCheck.reason };
  }
  if (nodeHasIpConflict(state, fromId)) {
    return { reachable: false, reason: `Conflicto de IP duplicada (${src.nic.ip}) detectado en la red LAN.` };
  }
  if (!dst.nic.cableConnected) {
    return { reachable: false, reason: 'Tiempo de espera agotado para esta solicitud (destino sin enlace).' };
  }
  if (nodeHasIpConflict(state, toId)) {
    return { reachable: false, reason: `Conflicto de IP duplicada en destino (${dst.nic.ip}).` };
  }
  if (!sameSubnet(src.nic.ip, src.nic.subnetMask, dst.nic.ip, dst.nic.subnetMask)) {
    return {
      reachable: false,
      reason: `Host de destino inaccesible: ${src.nic.ip}/${maskToCidr(src.nic.subnetMask)} no pertenece a la subred de ${dst.nic.ip}/${maskToCidr(dst.nic.subnetMask)}.`,
    };
  }
  return {
    reachable: true,
    reason: 'OK',
    latencyMs: 2,
    targetIp: dst.nic.ip,
    hops: [dst.nic.ip],
  };
}

export function canReachInternet(state: LabState, fromId: NodeId): ReachabilityResult {
  const src = state.nodes[fromId];
  const router = state.nodes['router-gw'];
  if (!src.nic.cableConnected) {
    return { reachable: false, reason: 'Medio desconectado.' };
  }
  if (nodeHasIpConflict(state, fromId)) {
    return { reachable: false, reason: `Conflicto de IP duplicada (${src.nic.ip}).` };
  }
  if (isApipa(src.nic.ip)) {
    return { reachable: false, reason: 'Dirección APIPA (169.254.x.x): sin servidor DHCP ni puerta de enlace.' };
  }
  if (!isValidIpv4(src.nic.gateway) || src.nic.gateway === '0.0.0.0') {
    return { reachable: false, reason: 'Error de transmisión: no hay puerta de enlace predeterminada (Default Gateway).' };
  }
  if (src.nic.gateway.trim() !== router.nic.ip.trim()) {
    return {
      reachable: false,
      reason: `Tiempo de espera agotado: la puerta de enlace ${src.nic.gateway} no responde o no enruta hacia WAN.`,
    };
  }
  const gwReach = canReachLanNode(state, fromId, 'router-gw');
  if (!gwReach.reachable) {
    return {
      reachable: false,
      reason: `Puerta de enlace ${src.nic.gateway} inalcanzable: ${gwReach.reason}`,
    };
  }
  return {
    reachable: true,
    reason: 'OK',
    latencyMs: 18,
    hops: [router.nic.ip, '181.49.12.1', '200.21.4.9'],
  };
}

export interface DnsResult {
  resolved: boolean;
  ip?: string;
  records?: { type: DnsRecordType; name: string; value: string; priority?: number; ttl: number }[];
  serverUsed: string;
  error?: string;
}

export function queryDnsZone(
  state: LabState,
  fromId: NodeId,
  domain: string,
  recordType: DnsRecordType = 'A'
): DnsResult {
  const src = state.nodes[fromId];
  const cleanDomain = domain.trim().toLowerCase().replace(/\.$/, '');
  const dnsIp = src.nic.dns.trim();

  // Verificar override en archivo /etc/hosts del cliente si existe
  if (recordType === 'A' && state.security.clientHostsOverride[cleanDomain]) {
    return {
      resolved: true,
      ip: state.security.clientHostsOverride[cleanDomain],
      records: [
        {
          type: 'A',
          name: cleanDomain,
          value: state.security.clientHostsOverride[cleanDomain],
          ttl: 0,
        },
      ],
      serverUsed: '/etc/hosts (local override)',
    };
  }

  if (!src.nic.cableConnected) {
    return { resolved: false, serverUsed: dnsIp || 'N/A', error: 'Sin enlace físico de red.' };
  }
  if (!isValidIpv4(dnsIp)) {
    return { resolved: false, serverUsed: dnsIp || 'Ninguno', error: 'No hay un servidor DNS válido configurado.' };
  }

  // Caso 1: DNS apunta al servidor interno 192.168.10.10
  if (dnsIp === state.nodes['srv-main'].nic.ip) {
    if (fromId !== 'srv-main') {
      const reachSrv = canReachLanNode(state, fromId, 'srv-main');
      if (!reachSrv.reachable) {
        return {
          resolved: false,
          serverUsed: dnsIp,
          error: `DNS request timed out: no se puede alcanzar ${dnsIp} (${reachSrv.reason})`,
        };
      }
    }
    if (state.services.dns.status !== 'running') {
      return {
        resolved: false,
        serverUsed: dnsIp,
        error: `DNS request timed out: el servicio DNS Server en ${dnsIp} está detenido.`,
      };
    }

    // Buscar en la zona interna sysforge.local
    const isInternalZone = cleanDomain === 'sysforge.local' || cleanDomain.endsWith('.sysforge.local') || !cleanDomain.includes('.');
    if (isInternalZone) {
      const hostKey =
        cleanDomain === 'sysforge.local'
          ? '@'
          : cleanDomain.endsWith('.sysforge.local')
          ? cleanDomain.replace(/\.sysforge\.local$/, '')
          : cleanDomain;

      const exactMatches = state.dnsZone.filter(
        (r) => r.host.toLowerCase() === hostKey && r.type === recordType
      );
      if (exactMatches.length > 0) {
        return {
          resolved: true,
          ip: recordType === 'A' ? exactMatches[0].value : undefined,
          records: exactMatches.map((r) => ({
            type: r.type,
            name: r.host === '@' ? 'sysforge.local' : `${r.host}.sysforge.local`,
            value: r.value,
            priority: r.priority,
            ttl: r.ttl,
          })),
          serverUsed: dnsIp,
        };
      }

      // Resolver CNAME si se pidió A
      if (recordType === 'A') {
        const cname = state.dnsZone.find((r) => r.host.toLowerCase() === hostKey && r.type === 'CNAME');
        if (cname) {
          const targetHost = cname.value.toLowerCase().replace(/\.sysforge\.local$/, '');
          const targetA = state.dnsZone.find((r) => r.host.toLowerCase() === targetHost && r.type === 'A');
          if (targetA) {
            return {
              resolved: true,
              ip: targetA.value,
              records: [
                { type: 'CNAME', name: `${hostKey}.sysforge.local`, value: cname.value, ttl: cname.ttl },
                { type: 'A', name: cname.value, value: targetA.value, ttl: targetA.ttl },
              ],
              serverUsed: dnsIp,
            };
          }
        }
      }

      return {
        resolved: false,
        serverUsed: dnsIp,
        error: `*** ${dnsIp} no encontró registro ${recordType} para ${cleanDomain}: NXDOMAIN / NOANSWER`,
      };
    }

    // Dominio externo reenviado
    if (recordType === 'A' && EXTERNAL_HOSTS[cleanDomain]) {
      const srvWan = canReachInternet(state, 'srv-main');
      if (!srvWan.reachable) {
        return { resolved: false, serverUsed: dnsIp, error: 'SERVFAIL: el servidor DNS interno no tiene salida a Internet.' };
      }
      return {
        resolved: true,
        ip: EXTERNAL_HOSTS[cleanDomain],
        records: [{ type: 'A', name: cleanDomain, value: EXTERNAL_HOSTS[cleanDomain], ttl: 300 }],
        serverUsed: dnsIp,
      };
    }

    return { resolved: false, serverUsed: dnsIp, error: `*** ${dnsIp} no encontró ${cleanDomain}: Non-existent domain` };
  }

  // Caso 2: DNS público (8.8.8.8 / 1.1.1.1)
  if (dnsIp === '8.8.8.8' || dnsIp === '1.1.1.1') {
    const wan = canReachInternet(state, fromId);
    if (!wan.reachable) {
      return { resolved: false, serverUsed: dnsIp, error: `DNS request timed out (${dnsIp} inalcanzable).` };
    }
    if (recordType === 'A' && EXTERNAL_HOSTS[cleanDomain]) {
      return {
        resolved: true,
        ip: EXTERNAL_HOSTS[cleanDomain],
        records: [{ type: 'A', name: cleanDomain, value: EXTERNAL_HOSTS[cleanDomain], ttl: 300 }],
        serverUsed: dnsIp,
      };
    }
    return {
      resolved: false,
      serverUsed: dnsIp,
      error: `*** ${dnsIp} no encontró ${cleanDomain}: Non-existent domain (dominios .local requieren DNS interno 192.168.10.10)`,
    };
  }

  return {
    resolved: false,
    serverUsed: dnsIp,
    error: `DNS request timed out: el servidor DNS ${dnsIp} no responde en el puerto UDP/53.`,
  };
}

export function resolveDns(state: LabState, fromId: NodeId, domain: string): DnsResult {
  return queryDnsZone(state, fromId, domain, 'A');
}

export function checkFirewallPort(
  state: LabState,
  hostId: NodeId,
  port: number,
  protocol: 'TCP' | 'UDP' = 'TCP'
): { allowed: boolean; ruleComment: string } {
  const rules = state.firewallRules.filter(
    (r) => r.hostId === hostId && r.port === port && r.protocol === protocol
  );
  if (rules.length === 0) {
    // Política por defecto segura para puertos gestionados si no hay regla ALLOW
    return { allowed: false, ruleComment: 'Default Policy (DENY)' };
  }
  const latest = rules[rules.length - 1];
  return { allowed: latest.action === 'ALLOW', ruleComment: latest.comment || latest.action };
}

export interface TcpTestResult {
  open: boolean;
  status: 'OPEN' | 'FILTERED' | 'REFUSED' | 'UNREACHABLE';
  targetIp: string;
  port: number;
  message: string;
}

export function testTcpConnection(
  state: LabState,
  fromId: NodeId,
  targetRaw: string,
  port: number
): TcpTestResult {
  let targetIp = targetRaw.trim();
  if (!isValidIpv4(targetIp)) {
    const dns = resolveDns(state, fromId, targetIp);
    if (!dns.resolved || !dns.ip) {
      return {
        open: false,
        status: 'UNREACHABLE',
        targetIp,
        port,
        message: `No se pudo resolver el host ${targetRaw}: ${dns.error}`,
      };
    }
    targetIp = dns.ip;
  }

  const targetNode = findNodeByIp(state, targetIp);
  if (!targetNode) {
    return {
      open: false,
      status: 'UNREACHABLE',
      targetIp,
      port,
      message: `No se pudo conectar a ${targetIp}:${port} (host no encontrado en la red simulada).`,
    };
  }

  if (fromId !== targetNode.id) {
    const reach = canReachLanNode(state, fromId, targetNode.id);
    if (!reach.reachable) {
      return {
        open: false,
        status: 'UNREACHABLE',
        targetIp,
        port,
        message: `Fallo de red hacia ${targetIp}:${port} — ${reach.reason}`,
      };
    }
  }

  // 1. Verificar Firewall primero (si bloquea -> timeout / FILTERED incluso si el servicio está arriba)
  if ([22, 80, 443, 3389, 5432, 8080, 445, 9000].includes(port)) {
    const fw = checkFirewallPort(state, targetNode.id, port, 'TCP');
    if (!fw.allowed) {
      return {
        open: false,
        status: 'FILTERED',
        targetIp,
        port,
        message: `Connection timed out hacia ${targetIp}:${port} — Bloqueado por Firewall (${fw.ruleComment}).`,
      };
    }
  }

  // 2. Verificar si el servicio o contenedor Docker correspondiente está corriendo
  if (targetNode.id === 'srv-main') {
    const container = state.containers.find((c) => c.port === port && c.status === 'Up');
    if (container) {
      return {
        open: true,
        status: 'OPEN',
        targetIp,
        port,
        message: `Conexión TCP exitosa a ${targetIp}:${port} (Contenedor Docker ${container.name} activo y permitido por Firewall).`,
      };
    }
    const svc = Object.values(state.services).find((s) => s.port === port);
    if (svc && svc.status === 'running') {
      return {
        open: true,
        status: 'OPEN',
        targetIp,
        port,
        message: `Conexión TCP exitosa a ${targetIp}:${port} (${svc.name} escuchando y permitido por Firewall).`,
      };
    }
    if (port === 80 && state.services.nginx.status === 'running') {
      return {
        open: true,
        status: 'OPEN',
        targetIp,
        port,
        message: `Conexión TCP exitosa a ${targetIp}:80 (Nginx HTTP).`,
      };
    }
    return {
      open: false,
      status: 'REFUSED',
      targetIp,
      port,
      message: `Connection refused en ${targetIp}:${port} — El firewall permite el tráfico, pero ningún servicio escucha en el puerto.`,
    };
  }

  // Estación de trabajo (RDP 3389)
  if (targetNode.role === 'workstation' && port === 3389) {
    if (targetNode.rdpEnabled) {
      return {
        open: true,
        status: 'OPEN',
        targetIp,
        port,
        message: `Conexión TCP exitosa a ${targetIp}:3389 (Escritorio Remoto RDP activo y permitido por Firewall).`,
      };
    }
    return {
      open: false,
      status: 'REFUSED',
      targetIp,
      port,
      message: `Connection refused en ${targetIp}:3389 — El servicio Escritorio Remoto (RDP) está deshabilitado en ${targetNode.name}.`,
    };
  }

  return {
    open: false,
    status: 'REFUSED',
    targetIp,
    port,
    message: `Connection refused en ${targetIp}:${port}.`,
  };
}

export function canReachRemoteBranch(state: LabState, fromId: NodeId): ReachabilityResult {
  const gwCheck = fromId === 'router-gw'
    ? { reachable: true, reason: 'Local Router' }
    : canReachLanNode(state, fromId, 'router-gw');
  if (!gwCheck.reachable) {
    return { reachable: false, reason: `No se alcanza el router local: ${gwCheck.reason}` };
  }

  const route = state.staticRoutes.find(
    (r) => r.enabled && r.destination.trim() === '192.168.20.0/24' && r.iface === 'wg0'
  );
  if (!route) {
    return {
      reachable: false,
      reason: 'Destination Net Unreachable en 192.168.10.1: falta ruta estática hacia 192.168.20.0/24 vía wg0.',
      hops: ['192.168.10.1'],
    };
  }

  const vpnFw = checkFirewallPort(state, 'srv-main', 51820, 'UDP');
  if (!vpnFw.allowed) {
    return {
      reachable: false,
      reason: 'Túnel VPN wg0 sin handshake: puerto 51820/udp bloqueado en Firewall UFW.',
      hops: ['192.168.10.1'],
    };
  }

  if (!state.vpnTunnelUp || state.services.vpn.status !== 'running') {
    return {
      reachable: false,
      reason: 'Tiempo de espera agotado: el túnel VPN Site-to-Site (wg0) con Sucursal Norte está caído.',
      hops: ['192.168.10.1'],
    };
  }

  return {
    reachable: true,
    reason: 'OK',
    latencyMs: 28,
    targetIp: '192.168.20.10',
    hops: ['192.168.10.1', '10.8.0.2 (wg0)', '192.168.20.10'],
  };
}

export function testHttpHead(
  state: LabState,
  fromId: NodeId,
  rawUrl: string
): { ok: boolean; statusCode: number; summary: string; headers: string[] } {
  const clean = rawUrl.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
  const hostOnly = clean.split(':')[0];
  const node = state.nodes[fromId];

  if (!node.nic.cableConnected) {
    return { ok: false, statusCode: 0, summary: 'curl: (6) Cable de red desconectado', headers: [] };
  }
  if (node.nic.proxyEnabled) {
    return {
      ok: false,
      statusCode: 0,
      summary: `curl: (7) Failed to connect to proxy ${node.nic.proxyAddress} (ERR_PROXY_CONNECTION_FAILED)`,
      headers: [],
    };
  }

  // Verificar DNS si es dominio
  let resolvedIp = hostOnly;
  if (!isValidIpv4(hostOnly)) {
    const dns = resolveDns(state, fromId, hostOnly);
    if (!dns.resolved || !dns.ip) {
      return { ok: false, statusCode: 0, summary: `curl: (6) Could not resolve host: ${hostOnly} (${dns.error})`, headers: [] };
    }
    resolvedIp = dns.ip;
  }

  const tcp = testTcpConnection(state, fromId, resolvedIp, 443);
  if (!tcp.open) {
    return { ok: false, statusCode: 0, summary: `curl: (7) ${tcp.message}`, headers: [] };
  }

  const vhost = state.nginxVhosts.find((v) => v.serverName === hostOnly) || state.nginxVhosts[0];
  if (vhost) {
    if (!vhost.sslValid || vhost.needsReload) {
      return {
        ok: false,
        statusCode: 495,
        summary: `curl: (60) SSL certificate problem: certificate has expired (${vhost.serverName}, venció ${vhost.sslExpiresAt})${
          vhost.sslValid && vhost.needsReload ? ' — Ejecuta systemctl reload nginx para aplicar el nuevo certificado.' : ''
        }`,
        headers: [],
      };
    }

    const portMatch = vhost.proxyPass.match(/:(\d+)/);
    const upstreamPort = portMatch ? Number(portMatch[1]) : 8080;
    const apiContainer = state.containers.find((c) => c.name === 'api-inventario');
    if (upstreamPort !== vhost.expectedUpstreamPort || (apiContainer && apiContainer.status !== 'Up')) {
      return {
        ok: false,
        statusCode: 502,
        summary: `HTTP/1.1 502 Bad Gateway (Nginx proxy_pass=${vhost.proxyPass} no recibe respuesta del upstream en puerto ${upstreamPort})`,
        headers: [
          'HTTP/1.1 502 Bad Gateway',
          'Server: nginx/1.24.0 (Debian)',
          `X-Upstream-Target: ${vhost.proxyPass}`,
          'Content-Type: text/html',
        ],
      };
    }
  }

  return {
    ok: true,
    statusCode: 200,
    summary: `HTTP/2 200 OK (${hostOnly} -> ${resolvedIp}:443)`,
    headers: [
      'HTTP/2 200 OK',
      'Server: nginx/1.24.0 (Debian)',
      `Strict-Transport-Security: max-age=31536000`,
      `X-SSL-Cert: Valid until ${vhost?.sslExpiresAt || '2027-06-15'}`,
    ],
  };
}

export function testPublicNat(state: LabState): { ok: boolean; reason: string } {
  const nat = state.natRules.find((n) => n.enabled && n.externalPort === 443 && n.protocol === 'TCP');
  if (!nat) {
    return { ok: false, reason: 'No existe una regla NAT activa para el puerto externo 443/TCP en el Router.' };
  }
  if (nat.internalIp !== '192.168.10.10' || nat.internalPort !== 443) {
    return {
      ok: false,
      reason: `La regla NAT 443/TCP apunta a ${nat.internalIp}:${nat.internalPort}, donde no hay servidor web (debe apuntar a 192.168.10.10:443).`,
    };
  }
  const tcp = testTcpConnection(state, 'router-gw', '192.168.10.10', 443);
  if (!tcp.open) {
    return { ok: false, reason: tcp.message };
  }
  return { ok: true, reason: 'NAT 443/TCP -> 192.168.10.10:443 operativo desde Internet.' };
}

export function pingTarget(state: LabState, fromId: NodeId, target: string): ReachabilityResult {
  const clean = target.trim().toLowerCase();
  if (!clean) return { reachable: false, reason: 'Debe especificar una IP o nombre de host.' };

  let targetIp = clean;
  if (!isValidIpv4(clean)) {
    const dnsRes = resolveDns(state, fromId, clean);
    if (!dnsRes.resolved || !dnsRes.ip) {
      return {
        reachable: false,
        reason: `La solicitud de ping no pudo encontrar el host ${clean}. (${dnsRes.error})`,
      };
    }
    targetIp = dnsRes.ip;
  }

  if (targetIp === '127.0.0.1') {
    return { reachable: true, reason: 'OK', latencyMs: 1, targetIp: '127.0.0.1', hops: ['127.0.0.1'] };
  }

  // Sucursal Norte (192.168.20.x vía VPN Site-to-Site)
  if (targetIp.startsWith('192.168.20.')) {
    return canReachRemoteBranch(state, fromId);
  }

  const lanNode = findNodeByIp(state, targetIp);
  if (lanNode) {
    return canReachLanNode(state, fromId, lanNode.id);
  }

  const wan = canReachInternet(state, fromId);
  if (!wan.reachable) {
    return wan;
  }
  return {
    reachable: true,
    reason: 'OK',
    latencyMs: 22,
    targetIp,
    hops: [...(wan.hops ?? []), targetIp],
  };
}

export function canBrowseWeb(state: LabState, fromId: NodeId, domain = 'google.com'): { ok: boolean; reason: string } {
  const node = state.nodes[fromId];
  if (!node.nic.cableConnected) {
    return { ok: false, reason: 'ERR_INTERNET_DISCONNECTED: cable de red desconectado.' };
  }
  if (node.nic.proxyEnabled) {
    return {
      ok: false,
      reason: `ERR_PROXY_CONNECTION_FAILED: el navegador intenta salir por el proxy manual ${node.nic.proxyAddress || '(sin dirección)'} que rechaza conexiones.`,
    };
  }

  // Si es URL interna (192.168.10.10 o *.sysforge.local), verificar también Firewall 443 y Nginx
  const clean = domain.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
  const [hostOnly, portStr] = clean.split(':');
  const port = portStr ? Number(portStr) : 443;

  if (hostOnly === '192.168.10.10' || hostOnly.endsWith('.sysforge.local')) {
    const tcp = testTcpConnection(state, fromId, hostOnly, port);
    if (!tcp.open) {
      return { ok: false, reason: tcp.message };
    }
    return { ok: true, reason: `HTTP/2 200 OK (${hostOnly}:${port})` };
  }

  const dns = resolveDns(state, fromId, hostOnly);
  if (!dns.resolved) {
    return { ok: false, reason: `DNS_PROBE_FINISHED_NXDOMAIN: ${dns.error}` };
  }
  const wan = canReachInternet(state, fromId);
  if (!wan.reachable) {
    return { ok: false, reason: `ERR_CONNECTION_TIMED_OUT: ${wan.reason}` };
  }
  return { ok: true, reason: `HTTP/2 200 OK (${hostOnly} -> ${dns.ip})` };
}

export function requestDhcpLease(state: LabState, nodeId: NodeId): {
  ip: string;
  subnetMask: string;
  gateway: string;
  dns: string;
  isApipa: boolean;
  message: string;
} {
  const node = state.nodes[nodeId];
  if (!node.nic.cableConnected) {
    return {
      ip: '0.0.0.0',
      subnetMask: '0.0.0.0',
      gateway: '',
      dns: '',
      isApipa: false,
      message: 'No se puede renovar la dirección: el medio está desconectado.',
    };
  }

  const vlanOk = areVlansCompatible(state, nodeId, 'srv-main');
  if (!vlanOk.ok) {
    const lastOctet = 40 + (nodeId.charCodeAt(nodeId.length - 1) % 150);
    const apipaIp = `169.254.82.${lastOctet}`;
    return {
      ip: apipaIp,
      subnetMask: '255.255.0.0',
      gateway: '',
      dns: '',
      isApipa: true,
      message: `Sin respuesta del servidor DHCP corporativo (${vlanOk.reason}). Asignada APIPA ${apipaIp}/16.`,
    };
  }

  const dhcpRunning = state.services.dhcp.status === 'running' && state.nodes['srv-main'].nic.cableConnected;
  if (!dhcpRunning || state.enterpriseNetStorage.dhcpScopeUsed >= state.enterpriseNetStorage.dhcpScopeTotal) {
    const lastOctet = 40 + (nodeId.charCodeAt(nodeId.length - 1) % 150);
    const apipaIp = `169.254.82.${lastOctet}`;
    const reason = !dhcpRunning
      ? 'No se pudo contactar al servidor DHCP.'
      : `DHCP Scope agotado (${state.enterpriseNetStorage.dhcpScopeUsed}/${state.enterpriseNetStorage.dhcpScopeTotal} leases ocupados).`;
    return {
      ip: apipaIp,
      subnetMask: '255.255.0.0',
      gateway: '',
      dns: '',
      isApipa: true,
      message: `${reason} Se asignó dirección APIPA automática ${apipaIp}/16.`,
    };
  }

  const usedIps = new Set(
    Object.values(state.nodes)
      .filter((n) => n.id !== nodeId && n.role !== 'switch')
      .map((n) => n.nic.ip.trim())
  );

  const preferredMap: Partial<Record<NodeId, string>> = {
    'pc-01': '192.168.10.101',
    'pc-02': '192.168.10.102',
    'pc-03': '192.168.10.103',
    'pc-04': '192.168.10.104',
  };
  let assigned = preferredMap[nodeId] || '192.168.10.120';
  if (usedIps.has(assigned)) {
    for (let i = 105; i <= 150; i++) {
      const candidate = `192.168.10.${i}`;
      if (!usedIps.has(candidate)) {
        assigned = candidate;
        break;
      }
    }
  }

  return {
    ip: assigned,
    subnetMask: '255.255.255.0',
    gateway: '192.168.10.1',
    dns: '192.168.10.10',
    isApipa: false,
    message: `Lease DHCP obtenido correctamente desde 192.168.10.10 -> ${assigned}/24`,
  };
}

export function getNodeHealth(state: LabState, nodeId: NodeId): 'ok' | 'warn' | 'error' {
  const node = state.nodes[nodeId];
  if (node.role === 'switch') return 'ok';
  if (!node.nic.cableConnected) return 'error';
  if (nodeHasIpConflict(state, nodeId)) return 'error';
  if (isApipa(node.nic.ip)) return 'warn';
  if (node.role === 'workstation') {
    const srvReach = canReachLanNode(state, nodeId, 'srv-main');
    if (!srvReach.reachable) return 'error';
    const web = canBrowseWeb(state, nodeId);
    if (!web.ok) return 'warn';
  }
  if (node.role === 'server') {
    const anyStopped = Object.values(state.services).some((s) => s.status === 'stopped');
    const varFull = state.linuxPartitions.some((p) => p.mount === '/var' && p.usedGb / p.sizeGb >= 0.95);
    const raidBad = state.raid.state !== 'clean';
    if (anyStopped || varFull || raidBad) return 'warn';
  }
  return 'ok';
}
