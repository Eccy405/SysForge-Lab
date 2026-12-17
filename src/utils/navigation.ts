import type { ActFilter, AdminTab, ModuleId, NavState, TicketTrayState, WorkshopTab } from '../types/lab';
import { MANUAL_CHAPTERS } from '../data/manualData';
import { TICKETS } from '../data/tickets';

const NAV_STORAGE_KEY = 'sysforge_lab_nav_v1';

const VALID_ADMIN_TABS: AdminTab[] = [
  'ad',
  'services',
  'firewall',
  'dns',
  'nginx',
  'docker',
  'cron',
  'raid',
  'haproxy',
  'security',
  'postgres',
  'k8s',
  'storage',
  'events',
  'tasks',
];

const VALID_ACTS: ActFilter[] = ['all', 'act1_3', 'act4', 'act5', 'act6', 'act7', 'act8'];

export function createDefaultNavState(): NavState {
  return {
    tab: 'manual',
    adminSub: 'ad',
    workshopSub: 'rj45',
    manualSub: 'bloque-8-diccionario-comandos',
    ticketsView: {
      selectedId: TICKETS[0].id,
      actFilter: 'all',
      statusFilter: 'all',
      priorityFilter: 'ALL',
      search: '',
      page: 1,
    },
  };
}

function parseTabParam(raw: string | null): ModuleId | null {
  if (!raw) return null;
  const v = raw.toLowerCase();
  if (v === 'telemetry' || v === 'chaos') return 'chaos';
  if (v === 'tickets' || v === 'topology' || v === 'terminal' || v === 'admin' || v === 'workshops' || v === 'manual') {
    return v;
  }
  return null;
}

function tabToUrlParam(tab: ModuleId): string {
  return tab === 'chaos' ? 'telemetry' : tab;
}

function parseAdminSub(raw: string | null): AdminTab | null {
  if (!raw) return null;
  const v = raw.toLowerCase();
  if (v === 'ha') return 'haproxy';
  return (VALID_ADMIN_TABS as string[]).includes(v) ? (v as AdminTab) : null;
}

function parseWorkshopSub(raw: string | null): WorkshopTab | null {
  if (!raw) return null;
  const v = raw.toLowerCase();
  return v === 'rj45' || v === 'bios' ? v : null;
}

function parseManualSub(raw: string | null): string | null {
  if (!raw) return null;
  return MANUAL_CHAPTERS.some((c) => c.id === raw) ? raw : null;
}

export function loadNavFromSessionStorage(): NavState | null {
  try {
    const raw = sessionStorage.getItem(NAV_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<NavState>;
    const def = createDefaultNavState();
    return {
      tab: parsed.tab ? parseTabParam(parsed.tab) ?? def.tab : def.tab,
      adminSub: parsed.adminSub ? parseAdminSub(parsed.adminSub) ?? def.adminSub : def.adminSub,
      workshopSub: parsed.workshopSub ? parseWorkshopSub(parsed.workshopSub) ?? def.workshopSub : def.workshopSub,
      manualSub: parsed.manualSub ? parseManualSub(parsed.manualSub) ?? def.manualSub : def.manualSub,
      ticketsView: {
        ...def.ticketsView,
        ...(parsed.ticketsView || {}),
        page: Math.max(1, Number(parsed.ticketsView?.page || 1)),
      },
    };
  } catch {
    return null;
  }
}

export function saveNavToSessionStorage(nav: NavState): void {
  try {
    sessionStorage.setItem(NAV_STORAGE_KEY, JSON.stringify(nav));
  } catch {
    // ignore storage quota errors
  }
}

export function parseNavFromUrl(searchStr: string, fallback?: NavState): NavState {
  const base = fallback || createDefaultNavState();
  const params = new URLSearchParams(searchStr);

  const tab = parseTabParam(params.get('tab')) ?? base.tab;
  const subRaw = params.get('sub');

  let adminSub = base.adminSub;
  let workshopSub = base.workshopSub;
  let manualSub = base.manualSub;

  if (tab === 'admin') {
    adminSub = parseAdminSub(subRaw) ?? base.adminSub;
  } else if (tab === 'workshops') {
    workshopSub = parseWorkshopSub(subRaw) ?? base.workshopSub;
  } else if (tab === 'manual') {
    manualSub = parseManualSub(subRaw) ?? base.manualSub;
  }

  const actRaw = params.get('act');
  const statusRaw = params.get('status');
  const priorityRaw = params.get('priority');
  const pageRaw = params.get('page');
  const qRaw = params.get('q');
  const ticketRaw = params.get('ticket');

  const ticketsView: TicketTrayState = {
    actFilter: actRaw && (VALID_ACTS as string[]).includes(actRaw) ? (actRaw as ActFilter) : base.ticketsView.actFilter,
    statusFilter:
      statusRaw === 'all' || statusRaw === 'pending' || statusRaw === 'done'
        ? statusRaw
        : base.ticketsView.statusFilter,
    priorityFilter:
      priorityRaw && ['ALL', 'Crítica', 'Alta', 'Media'].includes(priorityRaw)
        ? priorityRaw
        : base.ticketsView.priorityFilter,
    search: qRaw !== null ? qRaw : base.ticketsView.search,
    page: pageRaw && Number(pageRaw) >= 1 ? Math.floor(Number(pageRaw)) : base.ticketsView.page,
    selectedId:
      ticketRaw && TICKETS.some((t) => t.id === ticketRaw || t.code === ticketRaw)
        ? TICKETS.find((t) => t.id === ticketRaw || t.code === ticketRaw)!.id
        : base.ticketsView.selectedId,
  };

  return {
    tab,
    adminSub,
    workshopSub,
    manualSub,
    ticketsView,
  };
}

export function getInitialNavState(): NavState {
  const stored = loadNavFromSessionStorage();
  const def = stored || createDefaultNavState();
  if (typeof window === 'undefined') return def;
  const hasUrlParams = window.location.search.length > 1;
  return hasUrlParams ? parseNavFromUrl(window.location.search, def) : def;
}

export function buildNavUrl(nav: NavState): string {
  const params = new URLSearchParams();
  params.set('tab', tabToUrlParam(nav.tab));

  if (nav.tab === 'admin') {
    params.set('sub', nav.adminSub);
  } else if (nav.tab === 'workshops') {
    params.set('sub', nav.workshopSub);
  } else if (nav.tab === 'manual') {
    params.set('sub', nav.manualSub);
  }

  // Conservar parámetros de la bandeja de tickets en URL cuando no son por defecto o estamos en Tickets
  const tv = nav.ticketsView;
  if (nav.tab === 'tickets' || tv.actFilter !== 'all' || tv.page > 1 || tv.statusFilter !== 'all' || tv.priorityFilter !== 'ALL' || tv.search) {
    if (tv.actFilter !== 'all') params.set('act', tv.actFilter);
    if (tv.page > 1) params.set('page', String(tv.page));
    if (tv.statusFilter !== 'all') params.set('status', tv.statusFilter);
    if (tv.priorityFilter !== 'ALL') params.set('priority', tv.priorityFilter);
    if (tv.search.trim()) params.set('q', tv.search);
    if (tv.selectedId && tv.selectedId !== TICKETS[0].id) params.set('ticket', tv.selectedId);
  }

  const pathname = typeof window !== 'undefined' ? window.location.pathname || '/' : '/';
  return `${pathname}?${params.toString()}`;
}
