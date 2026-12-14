import type { LabState, NetworkNode, NodeId } from '../types/lab';

/**
 * Convierte una dirección IPv4 válida a entero sin signo de 32 bits.
 * Devuelve null si el formato no es válido.
 */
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

/**
 * Devuelve un mapa de IP -> NodeId[] para todas las IPs duplicadas activas.
 */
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

const INTERNAL_DOMAINS: Record<string, string> = {
  'srv-core': '192.168.10.10',
  'srv-core.sysforge.local': '192.168.10.10',
  'srv-file': '192.168.10.10',
  'srv-file.sysforge.local': '192.168.10.10',
  'inventario.sysforge.local': '192.168.10.10',
  'portal.sysforge.local': '192.168.10.10',
  'router.sysforge.local': '192.168.10.1',
  'pc-01.sysforge.local': '192.168.10.101',
  'pc-02.sysforge.local': '192.168.10.102',
  'pc-03.sysforge.local': '192.168.10.103',
  'pc-04.sysforge.local': '192.168.10.104',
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
  serverUsed: string;
  error?: string;
}

export function resolveDns(state: LabState, fromId: NodeId, domain: string): DnsResult {
  const src = state.nodes[fromId];
  const cleanDomain = domain.trim().toLowerCase();
  const dnsIp = src.nic.dns.trim();

  if (!src.nic.cableConnected) {
    return { resolved: false, serverUsed: dnsIp || 'N/A', error: 'Sin enlace físico de red.' };
  }
  if (!isValidIpv4(dnsIp)) {
    return { resolved: false, serverUsed: dnsIp || 'Ninguno', error: 'No hay un servidor DNS válido configurado.' };
  }

  // Caso 1: DNS apunta al servidor interno 192.168.10.10
  if (dnsIp === state.nodes['srv-main'].nic.ip) {
    const reachSrv = canReachLanNode(state, fromId, 'srv-main');
    if (!reachSrv.reachable) {
      return {
        resolved: false,
        serverUsed: dnsIp,
        error: `DNS request timed out: no se puede alcanzar ${dnsIp} (${reachSrv.reason})`,
      };
    }
    if (state.services.dns.status !== 'running') {
      return {
        resolved: false,
        serverUsed: dnsIp,
        error: `DNS request timed out: el servicio DNS Server en ${dnsIp} está detenido.`,
      };
    }
    if (INTERNAL_DOMAINS[cleanDomain]) {
      return { resolved: true, ip: INTERNAL_DOMAINS[cleanDomain], serverUsed: dnsIp };
    }
    if (EXTERNAL_HOSTS[cleanDomain]) {
      // El DNS interno reenvía a WAN si el servidor llega al router
      const srvWan = canReachInternet(state, 'srv-main');
      if (!srvWan.reachable) {
        return { resolved: false, serverUsed: dnsIp, error: 'SERVFAIL: el servidor DNS interno no tiene salida a Internet.' };
      }
      return { resolved: true, ip: EXTERNAL_HOSTS[cleanDomain], serverUsed: dnsIp };
    }
    return { resolved: false, serverUsed: dnsIp, error: `*** ${dnsIp} no encontró ${cleanDomain}: Non-existent domain` };
  }

  // Caso 2: DNS público (8.8.8.8 / 1.1.1.1)
  if (dnsIp === '8.8.8.8' || dnsIp === '1.1.1.1') {
    const wan = canReachInternet(state, fromId);
    if (!wan.reachable) {
      return { resolved: false, serverUsed: dnsIp, error: `DNS request timed out (${dnsIp} inalcanzable).` };
    }
    if (EXTERNAL_HOSTS[cleanDomain]) {
      return { resolved: true, ip: EXTERNAL_HOSTS[cleanDomain], serverUsed: dnsIp };
    }
    return {
      resolved: false,
      serverUsed: dnsIp,
      error: `*** ${dnsIp} no encontró ${cleanDomain}: Non-existent domain (dominios .local requieren DNS interno 192.168.10.10)`,
    };
  }

  // Caso 3: DNS apunta a una IP inexistente o errónea
  return {
    resolved: false,
    serverUsed: dnsIp,
    error: `DNS request timed out: el servidor DNS ${dnsIp} no responde en el puerto UDP/53.`,
  };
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

  const lanNode = findNodeByIp(state, targetIp);
  if (lanNode) {
    return canReachLanNode(state, fromId, lanNode.id);
  }

  // Destino externo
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

/**
 * Verifica si un equipo puede navegar por HTTP/HTTPS (valida Red + DNS + Proxy).
 */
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
  const dns = resolveDns(state, fromId, domain);
  if (!dns.resolved) {
    return { ok: false, reason: `DNS_PROBE_FINISHED_NXDOMAIN: ${dns.error}` };
  }
  const wan = canReachInternet(state, fromId);
  if (!wan.reachable) {
    return { ok: false, reason: `ERR_CONNECTION_TIMED_OUT: ${wan.reason}` };
  }
  return { ok: true, reason: `HTTP/2 200 OK (${domain} -> ${dns.ip})` };
}

/**
 * Solicita un lease DHCP para una estación de trabajo.
 */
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

  const dhcpRunning = state.services.dhcp.status === 'running' && state.nodes['srv-main'].nic.cableConnected;
  if (!dhcpRunning) {
    const lastOctet = 40 + (nodeId.charCodeAt(nodeId.length - 1) % 150);
    const apipaIp = `169.254.82.${lastOctet}`;
    return {
      ip: apipaIp,
      subnetMask: '255.255.0.0',
      gateway: '',
      dns: '',
      isApipa: true,
      message: `No se pudo contactar al servidor DHCP. Se asignó dirección APIPA automática ${apipaIp}/16.`,
    };
  }

  // Buscar IP libre en el rango 192.168.10.101 - 150
  const usedIps = new Set(
    Object.values(state.nodes)
      .filter((n) => n.id !== nodeId && n.role !== 'switch')
      .map((n) => n.nic.ip.trim())
  );

  // Preferir la IP estándar del nodo si está libre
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
    if (anyStopped || varFull) return 'warn';
  }
  return 'ok';
}
