/**
 * Registro Centralizado de Comandos de la Terminal Híbrida (Single Source of Truth).
 *
 * REGLA PERMANENTE:
 * PROHIBIDO sobrescribir o eliminar comandos existentes en este catálogo o en el parser.
 * Toda expansión futura SOLO puede AÑADIR comandos o categorías nuevas.
 */

export interface TerminalCommandItem {
  cmd: string;
  label?: string;
  desc: string;
}

export interface TerminalCommandCategory {
  id: string;
  title: string;
  shortTitle: string;
  os: 'linux' | 'windows';
  commands: TerminalCommandItem[];
}

export const LINUX_COMMAND_CATEGORIES: TerminalCommandCategory[] = [
  {
    id: 'sistema',
    title: 'Sistema & Logs',
    shortTitle: 'Sistema',
    os: 'linux',
    commands: [
      { cmd: 'ip a', desc: 'Interfaces de red e IPv4/MAC' },
      { cmd: 'ip route', desc: 'Tabla de enrutamiento (eth0, wan0, wg0)' },
      { cmd: 'ss -tulnp', desc: 'Puertos TCP/UDP en escucha (servicios + Docker)' },
      { cmd: 'top', desc: 'Carga de CPU, RAM y procesos activos' },
      { cmd: 'df -h', desc: 'Espacio en disco por partición (/, /var, /home)' },
      { cmd: 'df -i', desc: 'Uso de inodos por partición (/tmp, /var)' },
      { cmd: 'ls -lh /var/log', desc: 'Tamaño legible de archivos en /var/log' },
      { cmd: 'tail -n 20 /var/log/syslog', desc: 'Últimas 20 líneas de /var/log/syslog' },
      { cmd: 'rm /var/log/app-rotated.log', desc: 'Elimina log rotado que llena /var' },
      { cmd: 'truncate -s 0 /var/log/app-rotated.log', desc: 'Vacía log a 0B sin borrar el inodo' },
      { cmd: 'rm -rf /tmp/session-spam', desc: 'Libera inodos saturados en /tmp' },
      { cmd: 'cat /etc/hosts', desc: 'Consulta entradas locales en /etc/hosts' },
      { cmd: 'cat /etc/fstab', desc: 'Revisa tabla de montajes /etc/fstab' },
      { cmd: 'cat /etc/app/config.json', desc: 'Inspecciona configuración JSON del backend' },
      { cmd: 'journalctl -u nginx', desc: 'Logs filtrados de unidad systemd (nginx, postgresql...)' },
    ],
  },
  {
    id: 'servicios',
    title: 'Servicios, Cron & Permisos',
    shortTitle: 'Servicios',
    os: 'linux',
    commands: [
      { cmd: 'systemctl status postgresql', desc: 'Estado de servicio systemd (dhcp, dns, smbd, cups, postgresql, vpn, nginx, sshd, app-backend)' },
      { cmd: 'systemctl start postgresql', desc: 'Inicia servicio PostgreSQL' },
      { cmd: 'systemctl start dhcp', desc: 'Inicia servidor DHCP' },
      { cmd: 'systemctl restart cups', desc: 'Reinicia cola de impresión (Print Spooler)' },
      { cmd: 'systemctl start sshd', desc: 'Inicia servidor OpenSSH' },
      { cmd: 'systemctl reload nginx', desc: 'Recarga configuración y certificados de Nginx' },
      { cmd: 'systemctl start app-backend', desc: 'Inicia servicio App Backend API' },
      { cmd: 'systemctl start vpn', desc: 'Levanta túnel VPN WireGuard (wg0)' },
      { cmd: 'crontab -l', desc: 'Lista tareas programadas Cron y último exit code' },
      { cmd: 'chmod +x /usr/local/bin/backup.sh', desc: 'Otorga permiso de ejecución al script de backup' },
      { cmd: 'chmod +x /usr/local/bin/logclean.sh', desc: 'Otorga permiso de ejecución al script de limpieza' },
      { cmd: 'chmod 600 /root/.ssh/id_rsa', desc: 'Asegura permisos 600 en llave privada SSH' },
    ],
  },
  {
    id: 'seguridad',
    title: 'Seguridad, Firewall & Red',
    shortTitle: 'Seguridad',
    os: 'linux',
    commands: [
      { cmd: 'ufw status', desc: 'Muestra reglas activas del firewall UFW' },
      { cmd: 'ufw allow 443/tcp', desc: 'Permite tráfico HTTPS en UFW' },
      { cmd: 'ufw allow 22/tcp', desc: 'Permite tráfico SSH en UFW' },
      { cmd: 'ufw allow 5432/tcp', desc: 'Permite tráfico PostgreSQL en UFW' },
      { cmd: 'ufw allow 9000/tcp', desc: 'Permite tráfico Portainer UI en UFW' },
      { cmd: 'ufw allow 51820/udp', desc: 'Permite tráfico WireGuard VPN en UFW' },
      { cmd: 'ufw deny 23/tcp', desc: 'Bloquea puerto inseguro Telnet en UFW' },
      { cmd: 'dig sysforge.local MX', desc: 'Consulta registros DNS (A, MX, CNAME, TXT)' },
      { cmd: 'dig sysforge.local TXT', desc: 'Verifica registros SPF y DMARC' },
      { cmd: 'chronyc tracking', desc: 'Comprueba clock skew / estado NTP' },
      { cmd: 'chronyc makestep', desc: 'Resincroniza el reloj inmediatamente con NTP' },
      { cmd: 'fail2ban-client status sshd', desc: 'Lista IPs baneadas en jail sshd' },
      { cmd: 'fail2ban-client set sshd unbanip 192.168.10.101', desc: 'Desbanea IP en Fail2Ban' },
      { cmd: 'curl -I https://api.sysforge.local', desc: 'Inspecciona cabeceras HTTP/HTTPS y SSL' },
    ],
  },
  {
    id: 'web',
    title: 'Web & SSL',
    shortTitle: 'Web/SSL',
    os: 'linux',
    commands: [
      { cmd: 'nginx -t', desc: 'Valida sintaxis de configuración de Nginx' },
      { cmd: 'openssl x509 -noout -dates', desc: 'Muestra fechas de validez de certificados SSL' },
      { cmd: 'certbot renew', desc: 'Renueva certificados SSL/TLS vencidos' },
    ],
  },
  {
    id: 'docker',
    title: 'Docker',
    shortTitle: 'Docker',
    os: 'linux',
    commands: [
      { cmd: 'docker ps', desc: 'Lista contenedores activos (Up)' },
      { cmd: 'docker ps -a', desc: 'Lista TODOS los contenedores (incluidos Exited/Restarting)' },
      { cmd: 'docker logs worker-facturas', desc: 'Muestra logs de un contenedor' },
      { cmd: 'docker logs api-inventario', desc: 'Muestra logs de api-inventario' },
      { cmd: 'docker start portainer-ui', desc: 'Inicia contenedor detenido' },
      { cmd: 'docker start redis-cache', desc: 'Inicia contenedor redis-cache' },
      { cmd: 'docker restart worker-facturas', desc: 'Reinicia worker-facturas tras ajustar env' },
      { cmd: 'docker restart api-inventario', desc: 'Reinicia api-inventario' },
    ],
  },
  {
    id: 'storage',
    title: 'Storage, RAID, LVM & NFS',
    shortTitle: 'Storage',
    os: 'linux',
    commands: [
      { cmd: 'mdadm --detail /dev/md0', desc: 'Estado de salud del arreglo RAID-1 /dev/md0' },
      { cmd: 'ls /backups', desc: 'Lista respaldos .tar.gz disponibles' },
      { cmd: 'tar -xzf /backups/app-config-2026-12-14.tar.gz -C /', desc: 'Restaura /etc/app/config.json desde respaldo' },
      { cmd: 'lvextend -l +100%FREE /dev/vg_data/lv_data', desc: 'Extiende volumen lógico LVM en caliente' },
      { cmd: 'resize2fs /dev/vg_data/lv_data', desc: 'Expande filesystem ext4 tras lvextend' },
      { cmd: 'mount -a', desc: 'Monta entradas de /etc/fstab' },
      { cmd: 'exportfs -ra', desc: 'Recarga tabla de shares NFS (/etc/exports)' },
    ],
  },
  {
    id: 'db',
    title: 'PostgreSQL & Redis',
    shortTitle: 'BD/Redis',
    os: 'linux',
    commands: [
      { cmd: 'psql -c "SELECT * FROM pg_stat_activity;"', desc: 'Lista sesiones activas, idle y bloqueos en PostgreSQL' },
      { cmd: 'psql -c "SELECT pg_terminate_backend(4299);"', desc: 'Termina PID bloqueante o idle en PostgreSQL' },
      { cmd: 'psql -c "CREATE INDEX idx_inventario_sku ON inventario(sku);"', desc: 'Crea índice para resolver Full Table Scan' },
      { cmd: 'psql -c "GRANT ALL ON TABLE inventario TO app_user;"', desc: 'Otorga privilegios SQL a app_user' },
      { cmd: 'redis-cli info memory', desc: 'Consulta uso de RAM y política maxmemory en Redis' },
      { cmd: 'redis-cli config set maxmemory-policy allkeys-lru', desc: 'Cambia política Redis a allkeys-lru (resuelve OOM)' },
    ],
  },
  {
    id: 'k8s',
    title: 'Kubernetes (K8s)',
    shortTitle: 'K8s',
    os: 'linux',
    commands: [
      { cmd: 'kubectl get pods', desc: 'Lista pods y sus estados (Running/OOMKilled/CrashLoop)' },
      { cmd: 'kubectl get nodes', desc: 'Lista nodos worker (Ready/NotReady/Cordoned)' },
      { cmd: 'kubectl describe pod api-inventario', desc: 'Detalle de eventos, imagen y límites de un pod' },
      { cmd: 'kubectl logs api-inventario', desc: 'Logs de aplicación de un pod K8s' },
      { cmd: 'kubectl rollout undo deployment/api-inventario', desc: 'Rollback inmediato de Deployment a versión estable' },
      { cmd: 'kubectl uncordon worker-02', desc: 'Rehabilita programación de pods en un nodo Cordoned' },
    ],
  },
];

export const WINDOWS_COMMAND_CATEGORIES: TerminalCommandCategory[] = [
  {
    id: 'red',
    title: 'Red (Windows)',
    shortTitle: 'Red',
    os: 'windows',
    commands: [
      { cmd: 'ipconfig', desc: 'Resumen IPv4, máscara y puerta de enlace' },
      { cmd: 'ipconfig /all', desc: 'Ficha completa: MAC, DHCP, DNS y Proxy' },
      { cmd: 'ipconfig /release', desc: 'Libera la concesión DHCP actual' },
      { cmd: 'ipconfig /renew', desc: 'Solicita nueva IP al servidor DHCP' },
      { cmd: 'ping 8.8.8.8', desc: 'Prueba conectividad ICMP (IP o dominio)' },
      { cmd: 'ping -f -l 1472 192.168.20.10', desc: 'Prueba MTU sin fragmentar (DF=1) hacia VPN' },
      { cmd: 'tracert 8.8.8.8', desc: 'Traza saltos de enrutamiento L3' },
      { cmd: 'nslookup google.com', desc: 'Consulta resolución de nombres DNS' },
      { cmd: 'dig sysforge.local MX', desc: 'Consulta avanzada DNS (A, MX, CNAME, TXT)' },
      { cmd: 'arp -a', desc: 'Tabla ARP de vecinos LAN' },
      { cmd: 'netstat -ano', desc: 'Conexiones activas y puertos por PID' },
      { cmd: 'telnet 192.168.10.10 443', desc: 'Prueba apertura de puerto TCP remoto' },
      { cmd: 'tnc 192.168.10.102 -port 3389', desc: 'Test-NetConnection para puertos TCP (RDP/HTTPS)' },
      { cmd: 'netsh winhttp show proxy', desc: 'Consulta configuración de Proxy HTTP manual' },
      { cmd: 'curl -I https://intranet.sysforge.local', desc: 'Prueba cabeceras HTTP/HTTPS, SSL y proxy' },
      { cmd: 'ssh admin@192.168.10.10', desc: 'Abre sesión SSH hacia SRV-CORE' },
    ],
  },
  {
    id: 'sistema',
    title: 'Sistema & Active Directory',
    shortTitle: 'Sistema/AD',
    os: 'windows',
    commands: [
      { cmd: 'net user', desc: 'Lista usuarios del dominio y su estado' },
      { cmd: 'net user jlopez', desc: 'Detalle de cuenta, bloqueo y grupos AD' },
      { cmd: 'net use', desc: 'Lista unidades de red SMB mapeadas' },
      { cmd: 'net use Z: \\\\SRV-FILE\\Contabilidad', desc: 'Mapea carpeta compartida SMB a unidad Z:' },
      { cmd: 'gpresult /r', desc: 'Muestra directivas GPO aplicadas al usuario' },
      { cmd: 'gpupdate /force', desc: 'Fuerza actualización inmediata de GPOs' },
      { cmd: 'tasklist', desc: 'Lista procesos activos con PID, CPU% y RAM' },
      { cmd: 'taskkill /pid 4892', desc: 'Finaliza un proceso fugado por PID' },
      { cmd: 'sfc /scannow', desc: 'Verifica integridad de archivos de Windows' },
      { cmd: 'systeminfo', desc: 'Resumen de host, OS, dominio y red' },
      { cmd: 'net stop spooler', desc: 'Detiene un servicio (spooler, dhcp, dns, smb, postgresql)' },
      { cmd: 'net start spooler', desc: 'Inicia un servicio y limpia colas atascadas' },
      { cmd: 'cat /etc/hosts', desc: 'Inspecciona overrides locales de resolución' },
    ],
  },
];

export function formatHelpOutput(os: 'linux' | 'windows', categoryFilter?: string): string {
  const categories = os === 'linux' ? LINUX_COMMAND_CATEGORIES : WINDOWS_COMMAND_CATEGORIES;
  const filter = (categoryFilter || '').trim().toLowerCase();

  const matched = filter
    ? categories.filter(
        (c) =>
          c.id.toLowerCase().includes(filter) ||
          c.title.toLowerCase().includes(filter) ||
          c.shortTitle.toLowerCase().includes(filter)
      )
    : categories;

  if (matched.length === 0) {
    const avail = categories.map((c) => c.id).join(', ');
    return `Categoría '${categoryFilter}' no encontrada.\nCategorías disponibles para ${os.toUpperCase()}: ${avail}\nUso: help [categoria]`;
  }

  const header =
    os === 'linux'
      ? '=== SysForge Linux Shell (SRV-CORE / Debian 12) ==='
      : '=== SysForge Windows Terminal (Windows 11 Pro) ===';

  const lines: string[] = [
    header,
    `Tip: usa "help <categoria>" para filtrar (${categories.map((c) => c.id).join(' | ')}) | "clear" limpia la consola.`,
    '',
  ];

  for (const cat of matched) {
    lines.push(`[${cat.title.toUpperCase()}] (help ${cat.id})`);
    for (const item of cat.commands) {
      lines.push(`  ${item.cmd.padEnd(46)} ${item.desc}`);
    }
    lines.push('');
  }

  return lines.join('\n').trimEnd();
}
