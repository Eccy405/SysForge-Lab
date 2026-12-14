export type ModuleId =
  | 'manual'
  | 'workshops'
  | 'topology'
  | 'terminal'
  | 'admin'
  | 'tickets'
  | 'chaos';

export type NodeId =
  | 'router-gw'
  | 'srv-main'
  | 'sw-core'
  | 'pc-01'
  | 'pc-02'
  | 'pc-03'
  | 'pc-04';

export type VlanId = 10 | 20 | 30;

export interface SwitchPortConfig {
  port: number;
  nodeId: NodeId;
  vlan: VlanId;
  mode: 'access' | 'trunk';
  label: string;
}

export interface FirewallRule {
  id: string;
  hostId: NodeId;
  port: number;
  protocol: 'TCP' | 'UDP';
  action: 'ALLOW' | 'DENY';
  comment: string;
}

export type DnsRecordType = 'A' | 'CNAME' | 'MX' | 'TXT';

export interface DnsRecord {
  id: string;
  host: string;
  type: DnsRecordType;
  value: string;
  priority?: number;
  ttl: number;
}

export interface RaidDisk {
  device: string;
  model: string;
  sizeGb: number;
  status: 'active' | 'faulty' | 'rebuilding';
}

export interface RaidArrayState {
  device: string;
  level: 'RAID-1';
  state: 'clean' | 'degraded' | 'resyncing';
  resyncPercent: number;
  disks: RaidDisk[];
}

export interface BackupArchive {
  filename: string;
  date: string;
  sizeKb: number;
  configPayload: string;
}

// ==================== v3.0 ENTITIES ====================
export interface NginxVhost {
  id: string;
  serverName: string;
  listenPort: number;
  proxyPass: string;
  expectedUpstreamPort: number;
  sslValid: boolean;
  sslIssuedAt: string;
  sslExpiresAt: string;
  syntaxOk: boolean;
  needsReload: boolean;
}

export interface DockerContainer {
  id: string;
  name: string;
  image: string;
  port: number;
  status: 'Up' | 'Exited' | 'Restarting';
  env: Record<string, string>;
  logs: string[];
}

export interface StaticRoute {
  id: string;
  destination: string;
  gateway: string;
  iface: string;
  metric: number;
  enabled: boolean;
  comment: string;
}

export interface NatRule {
  id: string;
  externalPort: number;
  protocol: 'TCP' | 'UDP';
  internalIp: string;
  internalPort: number;
  enabled: boolean;
  comment: string;
}

export interface CronJob {
  id: string;
  schedule: string;
  scriptPath: string;
  permissions: string;
  description: string;
  lastExitCode: number;
  lastOutput: string;
}

export type ChaosDifficulty = 'normal' | 'hard' | 'crisis';

export interface ChaosScenario {
  id: string;
  difficulty: ChaosDifficulty;
  title: string;
  faultIds: string[];
  symptoms: string[];
  startedAt: number;
  slaSeconds: number | null;
}

export interface ChaosStats {
  totalSolved: number;
  currentStreak: number;
  bestStreak: number;
  bestSlaSeconds: number | null;
}

// ==================== v4.0 ENTERPRISE & SRE ENTITIES ====================
export interface HaBackend {
  name: 'app-01' | 'app-02';
  ip: string;
  port: number;
  status: 'UP' | 'DOWN';
  weight: number;
}

export interface HaProxyState {
  vip: string;
  vrrpPrimaryPriority: number;
  vrrpBackupPriority: number;
  keepalivedActive: boolean;
  vipOwner: 'lb-01' | 'lb-02' | 'none';
  stickySessions: boolean;
  xForwardedProto: boolean;
  backends: HaBackend[];
}

export interface RedisState {
  maxmemoryMb: number;
  usedMemoryMb: number;
  policy: 'noeviction' | 'allkeys-lru';
  oomError: boolean;
}

export interface NginxAdvancedState {
  clientMaxBodySizeMb: number;
  proxyReadTimeoutSec: number;
  duplicateHttpsRedirect: boolean;
  sslCertFile: 'fullchain.pem' | 'cert.pem';
  rateLimitingEnabled: boolean;
  corsOrigin: string;
  tlsMinVersion: 'TLSv1.0' | 'TLSv1.2' | 'TLSv1.3';
  hstsEnabled: boolean;
}

export interface SecurityState {
  fail2banActive: boolean;
  bannedIps: string[];
  wafEnabled: boolean;
  wafSqlFalsePositiveBlocked: boolean;
  ntpOffsetSeconds: number;
  sudoUsers: string[];
  authorizedKeysPerm: string;
  gpoBlockScripts: boolean;
  clientHostsOverride: Record<string, string>;
}

export interface PgActivity {
  pid: number;
  user: string;
  state: 'active' | 'idle in transaction' | 'waiting';
  query: string;
  blocking?: boolean;
}

export interface PostgresAdminState {
  maxConnections: number;
  activeConnections: PgActivity[];
  pgHbaAllowedCidrs: string[];
  appUserGranted: boolean;
  replicaLagSeconds: number;
  replicaRunning: boolean;
  hasInventarioIndex: boolean;
  walArchiveError: boolean;
  walUsagePercent: number;
}

export interface K8sNode {
  name: string;
  status: 'Ready' | 'NotReady' | 'Cordoned';
  diskFull?: boolean;
}

export interface K8sDeployment {
  name: string;
  image: string;
  previousImage: string;
  memoryLimitMi: number;
  cpuRequestM: number;
  livenessDelaySec: number;
  status: 'Running' | 'CrashLoopBackOff' | 'ImagePullBackOff' | 'OOMKilled' | 'Pending';
  badVersion500?: boolean;
  logs: string[];
}

export interface K8sState {
  nodes: K8sNode[];
  deployments: K8sDeployment[];
  secrets: Record<string, string>;
  serviceSelectorOk: boolean;
  serviceTargetPort: number;
  ingressBackend: string;
  ingressTlsValid: boolean;
  networkPolicyAllowDb: boolean;
  pipeline: {
    stage: 'Build' | 'Test' | 'Deploy';
    status: 'Passed' | 'Failed';
    tokenValid: boolean;
    lastLog: string;
  };
}

export interface EnterpriseNetStorageState {
  dhcpScopeUsed: number;
  dhcpScopeTotal: number;
  wgMtu: number;
  stpEnabled: boolean;
  trunkAllowVlan20: boolean;
  lvmVgFreeGb: number;
  lvmLvSizeGb: number;
  lvmFsSizeGb: number;
  tmpInodePercent: number;
  fstabValid: boolean;
  backupMounted: boolean;
  nfsExportMode: 'rw' | 'ro';
  nfsExported: boolean;
}

export interface NicConfig {
  cableConnected: boolean;
  mode: 'dhcp' | 'static';
  ip: string;
  subnetMask: string;
  gateway: string;
  dns: string;
  proxyEnabled: boolean;
  proxyAddress: string;
  mac: string;
}

export interface NetworkNode {
  id: NodeId;
  name: string;
  role: 'router' | 'server' | 'switch' | 'workstation';
  os: string;
  assignedUser?: string;
  switchPort?: number;
  rdpEnabled?: boolean;
  nic: NicConfig;
}

export type ServiceKey =
  | 'dhcp'
  | 'dns'
  | 'smb'
  | 'spooler'
  | 'postgres'
  | 'vpn'
  | 'nginx'
  | 'sshd'
  | 'app-backend';

export interface ServiceItem {
  key: ServiceKey;
  name: string;
  linuxUnit: string;
  port: number;
  protocol: 'TCP' | 'UDP' | 'TCP/UDP';
  status: 'running' | 'stopped';
  description: string;
  stuckJobs?: number;
}

export type AdGroup = 'Contabilidad' | 'Ventas' | 'TI_Admins' | 'Impresion_Red';

export interface AdUser {
  username: string;
  fullName: string;
  department: string;
  status: 'active' | 'locked';
  failedAttempts: number;
  groups: AdGroup[];
  lastPasswordReset: string;
  mappedDrives: Record<string, string>;
}

export interface SystemProcess {
  pid: number;
  hostId: NodeId;
  name: string;
  user: string;
  cpuPercent: number;
  ramMb: number;
  status: 'Running' | 'High Load' | 'Not Responding';
  critical?: boolean;
}

export interface EventLogEntry {
  id: string;
  timestamp: string;
  host: string;
  eventId: number;
  level: 'Critical' | 'Error' | 'Warning' | 'Information';
  source: string;
  message: string;
}

export interface LinuxPartition {
  mount: string;
  filesystem: string;
  sizeGb: number;
  usedGb: number;
}

export interface LinuxLogFile {
  path: string;
  sizeGb: number;
  permissions: string;
  owner: string;
  removable: boolean;
}

export type WireColor = 'WO' | 'O' | 'WG' | 'B' | 'WB' | 'G' | 'WBr' | 'Br';
export type CableStandard = 'T568A' | 'T568B' | 'CROSSOVER';

export interface Rj45State {
  targetStandard: CableStandard;
  endA: WireColor[];
  endB: WireColor[];
  crimped: boolean;
  tested: boolean;
  passed: boolean;
  lastPassedStandard: CableStandard | null;
}

export interface BiosState {
  bootOrder: string[];
  vtEnabled: boolean;
  tpmEnabled: boolean;
  secureBootEnabled: boolean;
  cpuTempC: number;
  nvmeDetected: boolean;
  fanProfile: 'Silent' | 'Balanced' | 'Turbo';
  saved: boolean;
  lastSavedAt: string | null;
}

export interface TerminalEntry {
  id: string;
  hostId: NodeId;
  prompt: string;
  command: string;
  output: string;
  status: 'ok' | 'error' | 'warn' | 'info';
  timestamp: string;
}

export interface LabState {
  nodes: Record<NodeId, NetworkNode>;
  services: Record<ServiceKey, ServiceItem>;
  firewallRules: FirewallRule[];
  switchPorts: SwitchPortConfig[];
  interVlanRouting: boolean;
  dnsZone: DnsRecord[];
  raid: RaidArrayState;
  backups: BackupArchive[];
  appConfigJson: string;
  sshKeyPermissions: string;
  // v3.0 State
  nginxVhosts: NginxVhost[];
  containers: DockerContainer[];
  staticRoutes: StaticRoute[];
  natRules: NatRule[];
  vpnTunnelUp: boolean;
  cronJobs: CronJob[];
  activeChaos: ChaosScenario | null;
  // v4.0 Enterprise & SRE State
  haProxy: HaProxyState;
  redis: RedisState;
  nginxAdvanced: NginxAdvancedState;
  security: SecurityState;
  postgresAdmin: PostgresAdminState;
  k8s: K8sState;
  enterpriseNetStorage: EnterpriseNetStorageState;
  // Core
  adUsers: AdUser[];
  processes: SystemProcess[];
  eventLogs: EventLogEntry[];
  linuxPartitions: LinuxPartition[];
  linuxLogFiles: LinuxLogFile[];
  syslogLines: string[];
  rj45: Rj45State;
  bios: BiosState;
  activeTicketId: string | null;
  ticketStartedAt: number | null;
  selectedNodeId: NodeId;
  terminalHostId: NodeId;
}

export interface TicketValidationResult {
  ok: boolean;
  details: string;
}

export interface TicketDefinition {
  id: string;
  code: string;
  title: string;
  priority: 'Crítica' | 'Alta' | 'Media' | 'Baja';
  category: string;
  affectedUser: string;
  affectedHost: string;
  symptom: string;
  hint: string;
  recommendedModule: ModuleId;
  setup: (base: LabState) => LabState;
  validate: (state: LabState) => TicketValidationResult;
}

export interface CompletedTicketRecord {
  ticketId: string;
  completedAt: string;
  durationSeconds: number;
}

export interface ProgressData {
  version: 1;
  completed: Record<string, CompletedTicketRecord>;
  chaosStats?: ChaosStats;
}

export type AdminTab =
  | 'ad'
  | 'services'
  | 'firewall'
  | 'dns'
  | 'nginx'
  | 'docker'
  | 'cron'
  | 'raid'
  | 'haproxy'
  | 'security'
  | 'postgres'
  | 'k8s'
  | 'storage'
  | 'events'
  | 'tasks';

export type WorkshopTab = 'rj45' | 'bios';

export type ActFilter = 'all' | 'act1_3' | 'act4' | 'act5' | 'act6' | 'act7' | 'act8';

export interface TicketTrayState {
  selectedId: string;
  actFilter: ActFilter;
  statusFilter: 'all' | 'pending' | 'done';
  priorityFilter: string;
  search: string;
  page: number;
}

export interface NavState {
  tab: ModuleId;
  adminSub: AdminTab;
  workshopSub: WorkshopTab;
  manualSub: string;
  ticketsView: TicketTrayState;
}
