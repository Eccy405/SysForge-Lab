export interface CommandParam {
  flag: string;
  meaning: string;
}

export interface CommandEntry {
  id: string;
  name: string;
  category: '8.1' | '8.2' | '8.3';
  categoryTitle: string;
  os: 'Windows Red' | 'Windows Sistema/AD' | 'Linux Servidor';
  tags: string[];
  syntax: string;
  example: string;
  purpose: string;
  underTheHood: string;
  params: CommandParam[];
  howToRead: string;
}

export const COMMAND_CATEGORIES: {
  id: '8.1' | '8.2' | '8.3';
  title: string;
  subtitle: string;
}[] = [
  {
    id: '8.1',
    title: '8.1 Comandos de Red (Windows)',
    subtitle: 'Diagnóstico TCP/IP, DHCP, DNS, enrutamiento, tabla ARP, puertos, SMB y proxy.',
  },
  {
    id: '8.2',
    title: '8.2 Comandos de Sistema y Active Directory (Windows)',
    subtitle: 'Auditoría de cuentas AD, políticas GPO, procesos con fuga de CPU, integridad y servicios.',
  },
  {
    id: '8.3',
    title: '8.3 Comandos de Servidor Linux',
    subtitle: 'Administración de SRV-CORE: interfaces, sockets, systemd, particiones, logs y permisos.',
  },
];

export const COMMAND_DICTIONARY: CommandEntry[] = [
  // ==================== 8.1 COMANDOS DE RED (WINDOWS) ====================
  {
    id: 'cmd-ipconfig',
    name: 'ipconfig',
    category: '8.1',
    categoryTitle: '8.1 Comandos de Red (Windows)',
    os: 'Windows Red',
    tags: ['ip', 'red', 'subred', 'gateway', 'apipa', 'sin internet', 'nic'],
    syntax: 'ipconfig',
    example: 'ipconfig',
    purpose: 'Muestra de forma rápida la dirección IPv4, máscara de subred y puerta de enlace predeterminada de cada adaptador. Es siempre el primer comando ante un ticket de "no tengo red".',
    underTheHood: 'Consulta la pila TCP/IP del kernel de Windows (servicio Cliente DHCP / interfaz NDIS) sin modificar ninguna configuración.',
    params: [
      { flag: '(sin flags)', meaning: 'Muestra el resumen básico: IPv4, máscara y Default Gateway por interfaz.' },
    ],
    howToRead: 'Confirma que la IP pertenezca a la subred corporativa (192.168.10.x / 255.255.255.0) y que el Gateway sea 192.168.10.1. Si ves 169.254.x.x (APIPA) o "medios desconectados", hay falla de DHCP o cable.',
  },
  {
    id: 'cmd-ipconfig-all',
    name: 'ipconfig /all',
    category: '8.1',
    categoryTitle: '8.1 Comandos de Red (Windows)',
    os: 'Windows Red',
    tags: ['dns', 'mac', 'dhcp', 'proxy', 'ip', 'red', 'conflicto'],
    syntax: 'ipconfig /all',
    example: 'ipconfig /all',
    purpose: 'Muestra la ficha completa de red: dirección MAC, si DHCP está habilitado, servidores DNS preferidos, sufijo de dominio y alertas de proxy o conflicto.',
    underTheHood: 'Lee los parámetros extendidos del registro de red de Windows, el estado del cliente DHCP y la configuración de resolución DNS.',
    params: [
      { flag: '/all', meaning: 'Despliega todos los atributos completos de cada adaptador (MAC, DHCP, DNS, nombre de host).' },
    ],
    howToRead: 'Verifica que "Servidores DNS" apunte a 192.168.10.10 (si apunta a otra IP errónea, fallarán las páginas web). Comprueba también si DHCP está en "Sí" o "No" y si hay aviso de conflicto IP.',
  },
  {
    id: 'cmd-ipconfig-release',
    name: 'ipconfig /release',
    category: '8.1',
    categoryTitle: '8.1 Comandos de Red (Windows)',
    os: 'Windows Red',
    tags: ['dhcp', 'liberar', 'apipa', 'ip', 'renovar'],
    syntax: 'ipconfig /release',
    example: 'ipconfig /release',
    purpose: 'Libera la concesión (lease) IPv4 actual del equipo antes de solicitar una nueva dirección limpia al servidor DHCP.',
    underTheHood: 'Envía un paquete DHCPRELEASE al servidor DHCP (UDP/67) y deja la interfaz temporalmente en 0.0.0.0 sin gateway.',
    params: [
      { flag: '/release', meaning: 'Libera la dirección IPv4 actual asignada por DHCP en el adaptador activo.' },
    ],
    howToRead: 'Debes ver "Dirección IPv4 liberada (0.0.0.0)". Siempre ejecútalo seguido de "ipconfig /renew".',
  },
  {
    id: 'cmd-ipconfig-renew',
    name: 'ipconfig /renew',
    category: '8.1',
    categoryTitle: '8.1 Comandos de Red (Windows)',
    os: 'Windows Red',
    tags: ['dhcp', 'renovar', 'apipa', '169.254', 'ip', 'lease'],
    syntax: 'ipconfig /renew',
    example: 'ipconfig /renew',
    purpose: 'Solicita una nueva dirección IP, máscara, gateway y DNS al servidor DHCP. Indispensable tras levantar un servicio DHCP caído o salir de APIPA (169.254.x.x).',
    underTheHood: 'Inicia el ciclo DORA (Discover → Offer → Request → Acknowledge) en broadcast UDP 68→67 contra el servidor DHCP (192.168.10.10).',
    params: [
      { flag: '/renew', meaning: 'Renueva o solicita una nueva concesión IPv4 completa desde el servidor DHCP.' },
    ],
    howToRead: 'Si el servicio DHCP está arriba, verás una IP válida del rango 192.168.10.101–150 con Gateway 192.168.10.1 y DNS 192.168.10.10. Si vuelve a dar 169.254.x.x, el servidor DHCP sigue detenido o inalcanzable.',
  },
  {
    id: 'cmd-ping',
    name: 'ping',
    category: '8.1',
    categoryTitle: '8.1 Comandos de Red (Windows)',
    os: 'Windows Red',
    tags: ['conectividad', 'icmp', 'latencia', 'internet', 'gateway', 'dns', 'red'],
    syntax: 'ping <dirección_ip | dominio>',
    example: 'ping 8.8.8.8   |   ping 192.168.10.1   |   ping google.com',
    purpose: 'Comprueba si existe conectividad de Capa 3 (IP) entre el equipo y un destino LAN o WAN, midiendo pérdida de paquetes y latencia.',
    underTheHood: 'Envía 4 paquetes ICMP Echo Request; si el destino es un nombre (ej. google.com), primero consulta al servidor DNS configurado.',
    params: [
      { flag: '<ip | dominio>', meaning: 'Destino a probar. Probar primero con IP (8.8.8.8) y luego con dominio (google.com) permite aislar fallas de DNS.' },
    ],
    howToRead: '0% perdidos y "tiempo=2ms/22ms" indica conectividad sana. "No pudo encontrar el host" apunta a DNS; "Tiempo de espera agotado" o "inaccesible" apunta a subred, gateway o conflicto IP.',
  },
  {
    id: 'cmd-tracert',
    name: 'tracert',
    category: '8.1',
    categoryTitle: '8.1 Comandos de Red (Windows)',
    os: 'Windows Red',
    tags: ['ruta', 'saltos', 'gateway', 'router', 'enrutamiento', 'wan'],
    syntax: 'tracert <destino>',
    example: 'tracert 8.8.8.8',
    purpose: 'Muestra salto por salto qué routers atraviesa el tráfico hasta el destino. Útil para descubrir exactamente en qué punto se corta la salida a Internet.',
    underTheHood: 'Envía paquetes ICMP incrementando el campo TTL (Time To Live: 1, 2, 3...) para que cada router intermedio responda con ICMP Time Exceeded.',
    params: [
      { flag: '<destino>', meaning: 'IP o dominio final hacia el cual se traza la ruta de Capa 3.' },
    ],
    howToRead: 'El salto 1 debe ser tu Gateway (192.168.10.1). Si el salto 1 aparece como "* * *" (tiempo agotado), el problema es local (Gateway ausente/erróneo o subred incorrecta).',
  },
  {
    id: 'cmd-nslookup',
    name: 'nslookup',
    category: '8.1',
    categoryTitle: '8.1 Comandos de Red (Windows)',
    os: 'Windows Red',
    tags: ['dns', 'dominio', 'paginas web', 'resolucion', 'nombre'],
    syntax: 'nslookup <dominio>',
    example: 'nslookup google.com   |   nslookup portal.sysforge.local',
    purpose: 'Verifica directamente si el servidor DNS configurado responde y traduce nombres de dominio a direcciones IP. Clave cuando hay ping a 8.8.8.8 pero no cargan webs.',
    underTheHood: 'Envía una consulta DNS directa (UDP/53) al servidor configurado en la NIC solicitando el registro A del dominio.',
    params: [
      { flag: '<dominio>', meaning: 'Nombre FQDN externo (google.com) o interno (portal.sysforge.local) a resolver.' },
    ],
    howToRead: 'Comprueba la línea "Address" del Servidor usado (debe ser 192.168.10.10) y que devuelva una IP para el dominio. "DNS request timed out" indica DNS caído o IP de DNS incorrecta.',
  },
  {
    id: 'cmd-arp',
    name: 'arp -a',
    category: '8.1',
    categoryTitle: '8.1 Comandos de Red (Windows)',
    os: 'Windows Red',
    tags: ['arp', 'mac', 'vecinos', 'lan', 'capa 2', 'conflicto'],
    syntax: 'arp -a',
    example: 'arp -a',
    purpose: 'Lista la tabla ARP local con las direcciones IP y MAC de los vecinos alcanzables en la misma red LAN.',
    underTheHood: 'Consulta la caché ARP de Capa 2 del sistema operativo, construida mediante broadcasts ARP en el segmento local.',
    params: [
      { flag: '-a', meaning: 'Muestra todas las entradas ARP actuales almacenadas para las interfaces activas.' },
    ],
    howToRead: 'Debes ver al Gateway (192.168.10.1) y a SRV-CORE (192.168.10.10) con sus MACs. Si la tabla está vacía, el equipo está aislado de la subred o con cable desconectado.',
  },
  {
    id: 'cmd-netstat',
    name: 'netstat -ano',
    category: '8.1',
    categoryTitle: '8.1 Comandos de Red (Windows)',
    os: 'Windows Red',
    tags: ['puertos', 'tcp', 'udp', 'conexiones', 'pid', 'postgres', 'smb', 'base de datos'],
    syntax: 'netstat -ano',
    example: 'netstat -ano',
    purpose: 'Muestra todas las conexiones activas y puertos en escucha junto con el PID del proceso dueño. Ideal para saber si un servicio (SMB 445, PostgreSQL 5432) está escuchando o rechazando conexiones.',
    underTheHood: 'Lee las tablas de sockets TCP/UDP activas del kernel y las cruza con el identificador de proceso (PID).',
    params: [
      { flag: '-a', meaning: 'All: muestra todas las conexiones activas y los puertos en estado LISTENING.' },
      { flag: '-n', meaning: 'Numeric: muestra IPs y puertos numéricos sin esperar resolución DNS inversa (mucho más rápido).' },
      { flag: '-o', meaning: 'Owning PID: incluye el PID del proceso propietario de cada conexión/puerto.' },
    ],
    howToRead: 'Busca el puerto del servicio (ej. :445 SMB, :5432 PostgreSQL). Estado ESTABLISHED o LISTENING confirma operación; SYN_SENT o CLOSE_WAIT revela que el servicio remoto está caído.',
  },
  {
    id: 'cmd-net-use',
    name: 'net use',
    category: '8.1',
    categoryTitle: '8.1 Comandos de Red (Windows)',
    os: 'Windows Red',
    tags: ['smb', 'carpeta compartida', 'permisos', 'acceso denegado', 'contabilidad', 'unidad z'],
    syntax: 'net use [unidad:] [\\\\servidor\\recurso]',
    example: 'net use Z: \\\\SRV-FILE\\Contabilidad',
    purpose: 'Lista o mapea carpetas compartidas en red (SMB) a una letra de unidad. Es la prueba definitiva para validar permisos de grupos en Active Directory.',
    underTheHood: 'Negocia una sesión SMB (TCP/445) contra el servidor de archivos usando el token Kerberos/NTLM del usuario conectado.',
    params: [
      { flag: '(sin argumentos)', meaning: 'Muestra las unidades de red actualmente mapeadas en la sesión.' },
      { flag: 'Z: \\\\SRV-FILE\\Contabilidad', meaning: 'Asigna la letra Z: al recurso compartido especificado.' },
    ],
    howToRead: '"Se ha completado el comando correctamente" confirma acceso. "Error de sistema 5: Acceso denegado" indica falta de grupo en AD; "Error de sistema 53" indica SMB caído o sin red.',
  },
  {
    id: 'cmd-netsh-proxy',
    name: 'netsh winhttp show proxy',
    category: '8.1',
    categoryTitle: '8.1 Comandos de Red (Windows)',
    os: 'Windows Red',
    tags: ['proxy', 'navegador', 'http', 'chrome', 'web', 'bloqueado'],
    syntax: 'netsh winhttp show proxy',
    example: 'netsh winhttp show proxy',
    purpose: 'Consulta si el equipo tiene configurado un servidor Proxy HTTP manual que pueda estar bloqueando la navegación web aunque ping y DNS funcionen.',
    underTheHood: 'Lee la configuración de WinHTTP / Internet Options almacenada en el registro del equipo cliente.',
    params: [
      { flag: 'winhttp', meaning: 'Contexto de configuración HTTP de Windows.' },
      { flag: 'show proxy', meaning: 'Imprime el estado actual del proxy (Acceso directo vs. Servidor proxy manual).' },
    ],
    howToRead: '"Acceso directo (sin servidor proxy)" es el estado normal. Si aparece una dirección como "127.0.0.1:8888", hay un proxy residual activo que debes desactivar en el adaptador de red.',
  },

  // ==================== 8.2 SISTEMA Y ACTIVE DIRECTORY (WINDOWS) ====================
  {
    id: 'cmd-net-user',
    name: 'net user',
    category: '8.2',
    categoryTitle: '8.2 Comandos de Sistema y Active Directory (Windows)',
    os: 'Windows Sistema/AD',
    tags: ['ad', 'active directory', 'usuario', 'bloqueado', 'grupos', 'inicio de sesion', 'contraseña'],
    syntax: 'net user [nombre_usuario]',
    example: 'net user jlopez   |   net user csilva',
    purpose: 'Consulta el estado de una cuenta en Active Directory: si está activa o bloqueada, intentos fallidos, fecha de último cambio de contraseña y grupos de seguridad.',
    underTheHood: 'Consulta el directorio de cuentas del Controlador de Dominio (SRV-CORE / SYSFORGE.LOCAL).',
    params: [
      { flag: '(sin usuario)', meaning: 'Lista todas las cuentas del dominio con su estado y grupos.' },
      { flag: '<usuario>', meaning: 'Muestra la ficha detallada de un usuario específico (ej. jlopez).' },
    ],
    howToRead: 'Revisa "Cuenta activa: No (BLOQUEADA)" para tickets de lockout, y la línea "Grupos de seguridad" para validar si el usuario pertenece a "Contabilidad" u otro grupo requerido.',
  },
  {
    id: 'cmd-gpupdate',
    name: 'gpupdate /force',
    category: '8.2',
    categoryTitle: '8.2 Comandos de Sistema y Active Directory (Windows)',
    os: 'Windows Sistema/AD',
    tags: ['gpo', 'directivas', 'active directory', 'politicas', 'dominio'],
    syntax: 'gpupdate /force',
    example: 'gpupdate /force',
    purpose: 'Fuerza la descarga y aplicación inmediata de las directivas de grupo (GPO) del dominio sin esperar el ciclo automático de 90 minutos ni reiniciar.',
    underTheHood: 'Contacta a SYSVOL en el Controlador de Dominio (SRV-CORE) y reaplica todas las políticas de equipo y usuario.',
    params: [
      { flag: '/force', meaning: 'Reaplica absolutamente todas las directivas de grupo, incluso aquellas que no registran cambios recientes.' },
    ],
    howToRead: 'Debe confirmar que tanto la directiva de equipo como la de usuario se completaron correctamente. Si falla, revisa conectividad LAN/DNS hacia SRV-CORE.',
  },
  {
    id: 'cmd-tasklist',
    name: 'tasklist',
    category: '8.2',
    categoryTitle: '8.2 Comandos de Sistema y Active Directory (Windows)',
    os: 'Windows Sistema/AD',
    tags: ['procesos', 'lento', 'cpu', 'ram', 'rendimiento', 'pid', 'fuga'],
    syntax: 'tasklist',
    example: 'tasklist',
    purpose: 'Enumera todos los procesos en ejecución en el equipo con su PID, porcentaje de CPU y memoria RAM. Esencial cuando un usuario reporta lentitud extrema.',
    underTheHood: 'Consulta al administrador de procesos del kernel de Windows para listar las instancias activas en memoria.',
    params: [
      { flag: '(sin flags)', meaning: 'Muestra tabla con Nombre de imagen, PID, CPU%, Memoria y Estado.' },
    ],
    howToRead: 'Busca procesos con consumo anormal (ej. legacy_sync_agent.exe con 95% CPU o >4 GB RAM) y anota su número PID para finalizarlo con taskkill.',
  },
  {
    id: 'cmd-taskkill',
    name: 'taskkill /pid',
    category: '8.2',
    categoryTitle: '8.2 Comandos de Sistema y Active Directory (Windows)',
    os: 'Windows Sistema/AD',
    tags: ['matar proceso', 'finalizar', 'pid', 'cpu', 'lento', 'rendimiento'],
    syntax: 'taskkill /pid <numero_pid>',
    example: 'taskkill /pid 4892',
    purpose: 'Finaliza un proceso específico por su identificador numérico (PID) cuando está congelado o consumiendo CPU/RAM en exceso.',
    underTheHood: 'Envía una señal de terminación al proceso indicado en el kernel; rechaza cerrar procesos críticos protegidos como System o explorer.exe.',
    params: [
      { flag: '/pid <id>', meaning: 'Especifica el Process ID numérico del proceso a terminar (obtenido previamente con tasklist).' },
    ],
    howToRead: '"CORRECTO: se terminó el proceso..." confirma que la carga se liberó. "Acceso denegado" indica que intentaste cerrar un proceso crítico del sistema.',
  },
  {
    id: 'cmd-sfc',
    name: 'sfc /scannow',
    category: '8.2',
    categoryTitle: '8.2 Comandos de Sistema y Active Directory (Windows)',
    os: 'Windows Sistema/AD',
    tags: ['integridad', 'bsod', 'windows', 'reparar', 'archivos', 'sistema'],
    syntax: 'sfc /scannow',
    example: 'sfc /scannow',
    purpose: 'Escanea y repara archivos protegidos del sistema operativo Windows corruptos, muy útil tras pantallazos azules (BSOD) o fallas de arranque.',
    underTheHood: 'Compara los hashes criptográficos de las DLL y ejecutables de System32 contra la copia sana en WinSxS y reemplaza los dañados.',
    params: [
      { flag: '/scannow', meaning: 'Ejecuta el examen completo de integridad de inmediato y repara automáticamente si encuentra errores.' },
    ],
    howToRead: '"Protección de recursos de Windows no encontró ninguna infracción de integridad" confirma que los archivos base del sistema están sanos.',
  },
  {
    id: 'cmd-systeminfo',
    name: 'systeminfo',
    category: '8.2',
    categoryTitle: '8.2 Comandos de Sistema y Active Directory (Windows)',
    os: 'Windows Sistema/AD',
    tags: ['inventario', 'hardware', 'os', 'dominio', 'equipo', 'resumen'],
    syntax: 'systeminfo',
    example: 'systeminfo',
    purpose: 'Entrega una ficha técnica resumida del equipo: nombre de host, sistema operativo, dominio, usuario asignado, adaptador de red y número de procesos.',
    underTheHood: 'Recopila propiedades WMI/CIM locales del sistema operativo y del subsistema de red.',
    params: [
      { flag: '(sin flags)', meaning: 'Imprime el resumen completo del host actual.' },
    ],
    howToRead: 'Úsalo al iniciar un diagnóstico remoto para confirmar en qué equipo y dominio estás trabajando antes de aplicar cambios.',
  },
  {
    id: 'cmd-net-stop-start',
    name: 'net stop / net start',
    category: '8.2',
    categoryTitle: '8.2 Comandos de Sistema y Active Directory (Windows)',
    os: 'Windows Sistema/AD',
    tags: ['servicios', 'spooler', 'impresion', 'dhcp', 'dns', 'postgres', 'reiniciar'],
    syntax: 'net stop <servicio>   |   net start <servicio>',
    example: 'net stop spooler   |   net start spooler',
    purpose: 'Detiene o inicia servicios de Windows desde consola. Clave para destrabar la cola de impresión (spooler) o levantar servicios de red caídos.',
    underTheHood: 'Envía comandos de control directamente al Service Control Manager (SCM) para cambiar el estado del servicio y purgar colas atascadas.',
    params: [
      { flag: 'stop <servicio>', meaning: 'Detiene el servicio indicado (ej. spooler, dhcp, dns, smb, postgresql).' },
      { flag: 'start <servicio>', meaning: 'Inicia el servicio y lo deja en estado RUNNING.' },
    ],
    howToRead: 'Confirma el mensaje "El servicio ... se inició correctamente" (en el caso de spooler, también libera los trabajos atascados en cola).',
  },

  // ==================== 8.3 SERVIDOR LINUX ====================
  {
    id: 'cmd-ip-a',
    name: 'ip a',
    category: '8.3',
    categoryTitle: '8.3 Comandos de Servidor Linux',
    os: 'Linux Servidor',
    tags: ['linux', 'ip', 'red', 'eth0', 'interfaz', 'mac'],
    syntax: 'ip a',
    example: 'ip a',
    purpose: 'Equivalente moderno en Linux de ipconfig /all. Muestra interfaces de red (lo, eth0), estado del enlace físico (UP/DOWN), MAC e IP/CIDR.',
    underTheHood: 'Consulta mediante Netlink las interfaces de red registradas en el kernel Linux (paquete iproute2).',
    params: [
      { flag: 'a (addr)', meaning: 'Abreviatura de "address": lista las direcciones IPv4/IPv6 asignadas a cada interfaz.' },
    ],
    howToRead: 'Verifica "state UP" en eth0 y "inet 192.168.10.10/24". Si aparece "NO-CARRIER" o "state DOWN", hay desconexión física.',
  },
  {
    id: 'cmd-ss',
    name: 'ss -tulnp',
    category: '8.3',
    categoryTitle: '8.3 Comandos de Servidor Linux',
    os: 'Linux Servidor',
    tags: ['linux', 'puertos', 'tcp', 'udp', 'postgres', '5432', 'listen', 'sockets', 'base de datos'],
    syntax: 'ss -tulnp',
    example: 'ss -tulnp',
    purpose: 'Inspecciona en milisegundos qué puertos TCP y UDP están en escucha en el servidor Linux y qué proceso los abre. Crucial para diagnosticar errores ECONNREFUSED (ej. PostgreSQL 5432).',
    underTheHood: 'Lee directamente las estructuras de sockets del kernel vía Netlink (reemplazo moderno y más veloz de netstat en Linux).',
    params: [
      { flag: '-t', meaning: 'TCP: muestra sockets de protocolo TCP.' },
      { flag: '-u', meaning: 'UDP: muestra sockets de protocolo UDP.' },
      { flag: '-l', meaning: 'Listening: filtra solo puertos en escucha (servidores activos).' },
      { flag: '-n', meaning: 'Numeric: muestra números de puerto exactos (5432, 445, 53) en lugar de nombres.' },
      { flag: '-p', meaning: 'Processes: muestra el nombre del demonio/proceso dueño del socket.' },
    ],
    howToRead: 'Si falta la línea "0.0.0.0:5432" (postgresql) o "0.0.0.0:445" (smbd), el servicio está detenido y debes levantarlo con systemctl.',
  },
  {
    id: 'cmd-systemctl',
    name: 'systemctl status/start/stop/restart',
    category: '8.3',
    categoryTitle: '8.3 Comandos de Servidor Linux',
    os: 'Linux Servidor',
    tags: ['linux', 'servicios', 'systemd', 'postgresql', 'dhcp', 'dns', 'cups', 'smbd', 'reiniciar'],
    syntax: 'systemctl <status|start|stop|restart> <servicio>',
    example: 'systemctl status postgresql   |   systemctl start postgresql   |   systemctl restart cups',
    purpose: 'Controla el ciclo de vida de los demonios en Linux: consultar estado, iniciar un servicio caído o reiniciar un servicio bloqueado.',
    underTheHood: 'Se comunica con PID 1 (systemd) para gestionar unidades .service y registrar el cambio en el diario del sistema.',
    params: [
      { flag: 'status <svc>', meaning: 'Muestra si la unidad está active (running) o inactive (dead) y su puerto.' },
      { flag: 'start <svc>', meaning: 'Arranca un servicio detenido.' },
      { flag: 'stop <svc>', meaning: 'Detiene un servicio en ejecución.' },
      { flag: 'restart <svc>', meaning: 'Detiene y vuelve a iniciar el servicio (ideal para cups/spooler).' },
    ],
    howToRead: 'Busca "Active: active (running)" en verde. Si dice "inactive (dead)", el servicio está caído y bloqueará las conexiones de los clientes.',
  },
  {
    id: 'cmd-df',
    name: 'df -h',
    category: '8.3',
    categoryTitle: '8.3 Comandos de Servidor Linux',
    os: 'Linux Servidor',
    tags: ['linux', 'disco', 'espacio', 'lleno', 'var', 'enospc', 'almacenamiento', 'particion'],
    syntax: 'df -h',
    example: 'df -h',
    purpose: 'Muestra el espacio total, usado y disponible de cada partición montada. Es el primer comando cuando una app Linux falla con "No space left on device" (ENOSPC).',
    underTheHood: 'Consulta las estadísticas del superbloque de cada sistema de archivos montado (/, /var, /home, /boot).',
    params: [
      { flag: '-h', meaning: 'Human-readable: muestra tamaños en GB/MB (ej. 40G) en lugar de bloques crudos de 1 KB.' },
    ],
    howToRead: 'Revisa la columna "Use%". Si "/var" está al 100% (Avail = 0G), ningún servicio podrá escribir logs ni transacciones hasta liberar espacio.',
  },
  {
    id: 'cmd-top',
    name: 'top',
    category: '8.3',
    categoryTitle: '8.3 Comandos de Servidor Linux',
    os: 'Linux Servidor',
    tags: ['linux', 'cpu', 'ram', 'procesos', 'rendimiento', 'carga'],
    syntax: 'top',
    example: 'top',
    purpose: 'Muestra en tiempo real el promedio de carga (load average) y los procesos que más CPU y memoria consumen en el servidor Linux.',
    underTheHood: 'Lee métricas dinámicas desde el sistema de archivos virtual /proc del kernel Linux.',
    params: [
      { flag: '(sin flags)', meaning: 'Despliega resumen de carga y lista de PIDs con %CPU, MEM(MB) y COMMAND.' },
    ],
    howToRead: 'Verifica que el load average sea bajo y que ningún proceso esté saturando el 90–100% de CPU de forma sostenida.',
  },
  {
    id: 'cmd-tail',
    name: 'tail -n',
    category: '8.3',
    categoryTitle: '8.3 Comandos de Servidor Linux',
    os: 'Linux Servidor',
    tags: ['linux', 'logs', 'syslog', 'errores', 'diagnostico', 'var'],
    syntax: 'tail -n <cantidad> <archivo_log>',
    example: 'tail -n 20 /var/log/syslog',
    purpose: 'Muestra las últimas líneas de un archivo de log para ver los errores más recientes del kernel o de aplicaciones sin cargar archivos gigantes enteros.',
    underTheHood: 'Abre el archivo posicionándose cerca del final y lee hacia atrás el número exacto de líneas solicitadas.',
    params: [
      { flag: '-n 20', meaning: 'Number: indica cuántas líneas finales mostrar (en soporte se suelen usar 20, 50 o 100).' },
    ],
    howToRead: 'Busca palabras clave como ERROR, FATAL, ECONNREFUSED, killed o "No space left on device" junto con la hora del incidente.',
  },
  {
    id: 'cmd-ls',
    name: 'ls -lh',
    category: '8.3',
    categoryTitle: '8.3 Comandos de Servidor Linux',
    os: 'Linux Servidor',
    tags: ['linux', 'archivos', 'logs', 'tamaño', 'permisos', 'var', 'disco'],
    syntax: 'ls -lh <directorio>',
    example: 'ls -lh /var/log',
    purpose: 'Lista archivos con sus permisos, propietario y tamaño legible para identificar rápidamente qué log gigante está llenando la partición /var.',
    underTheHood: 'Lee las entradas de directorio y los metadatos (inodos) de cada archivo en la ruta especificada.',
    params: [
      { flag: '-l', meaning: 'Long format: muestra permisos (-rw-r-----), propietario, grupo, tamaño y fecha.' },
      { flag: '-h', meaning: 'Human-readable: muestra tamaños en MB o GB (ej. 28.0G) en lugar de bytes.' },
    ],
    howToRead: 'Detecta archivos anormalmente grandes (ej. /var/log/app-rotated.log de 28.0G) y verifica los permisos en la primera columna.',
  },
  {
    id: 'cmd-rm',
    name: 'rm',
    category: '8.3',
    categoryTitle: '8.3 Comandos de Servidor Linux',
    os: 'Linux Servidor',
    tags: ['linux', 'eliminar', 'borrar', 'disco', 'logs', 'liberar espacio', 'var'],
    syntax: 'rm <ruta_archivo>',
    example: 'rm /var/log/app-rotated.log',
    purpose: 'Elimina archivos obsoletos o logs rotados que ya no están en uso para liberar espacio en disco de inmediato.',
    underTheHood: 'Desvincula (unlink) la entrada del directorio; cuando ningún proceso mantiene abierto el archivo, el sistema libera sus bloques en disco.',
    params: [
      { flag: '<ruta_archivo>', meaning: 'Ruta exacta del archivo a eliminar (evita borrar logs activos del sistema).' },
    ],
    howToRead: 'Confirma cuántos GB se liberaron y vuelve a ejecutar "df -h" para comprobar que /var bajó de 100% a un nivel saludable (<80%).',
  },
  {
    id: 'cmd-truncate',
    name: 'truncate -s 0',
    category: '8.3',
    categoryTitle: '8.3 Comandos de Servidor Linux',
    os: 'Linux Servidor',
    tags: ['linux', 'vaciar', 'log', 'disco', 'liberar espacio', 'var'],
    syntax: 'truncate -s 0 <ruta_archivo>',
    example: 'truncate -s 0 /var/log/app-rotated.log',
    purpose: 'Reduce el tamaño de un archivo de log a 0 bytes sin borrar su inodo ni sus permisos. Es la técnica profesional cuando un servicio mantiene abierto el log.',
    underTheHood: 'Invoca la llamada al sistema ftruncate() fijando la longitud del archivo a 0 bytes y devolviendo el espacio al sistema de archivos.',
    params: [
      { flag: '-s 0', meaning: 'Size 0: establece el tamaño objetivo del archivo en exactamente 0 bytes.' },
    ],
    howToRead: 'Tras ejecutarlo, valida con "df -h" y "ls -lh /var/log" que el espacio en /var se haya recuperado.',
  },
  {
    id: 'cmd-chmod',
    name: 'chmod',
    category: '8.3',
    categoryTitle: '8.3 Comandos de Servidor Linux',
    os: 'Linux Servidor',
    tags: ['linux', 'permisos', 'octal', 'seguridad', 'archivos', 'rwx'],
    syntax: 'chmod <modo_octal> <ruta_archivo>',
    example: 'chmod 640 /var/log/syslog   |   chmod 755 /usr/local/bin/backup.sh',
    purpose: 'Modifica los permisos de lectura (r=4), escritura (w=2) y ejecución (x=1) para Propietario, Grupo y Otros.',
    underTheHood: 'Actualiza los bits de modo en el inodo del archivo dentro del sistema de archivos Linux.',
    params: [
      { flag: '640', meaning: 'Propietario rw- (6), Grupo r-- (4), Otros --- (0). Estándar seguro para logs.' },
      { flag: '755', meaning: 'Propietario rwx (7), Grupo r-x (5), Otros r-x (5). Estándar para scripts ejecutables.' },
      { flag: '600', meaning: 'Solo propietario rw- (6). Estándar para llaves privadas SSH o credenciales.' },
    ],
    howToRead: 'Verifica el cambio con "ls -lh <archivo>": la primera columna reflejará la nueva máscara (ej. -rw-r-----).',
  },
];

export function commandDictionaryToMarkdown(): string {
  const lines: string[] = [
    '# Bloque 8: Diccionario Completo de Comandos (Windows, Active Directory y Linux)',
    '',
    '> Referencia técnica de todos los comandos soportados por la Terminal Híbrida de SysForge Lab, con sintaxis, funcionamiento interno, parámetros clave y guía de lectura de salida.',
    '> **Nivel:** Nivel 1 / Nivel 2 | **Comandos documentados:** ' + COMMAND_DICTIONARY.length,
    '',
  ];

  for (const cat of COMMAND_CATEGORIES) {
    lines.push(`## ${cat.title}`, '', `_${cat.subtitle}_`, '');
    const items = COMMAND_DICTIONARY.filter((c) => c.category === cat.id);
    for (const cmd of items) {
      lines.push(
        `### \`${cmd.name}\``,
        '',
        `- **Sintaxis exacta:** \`${cmd.syntax}\``,
        `- **Ejemplo en laboratorio:** \`${cmd.example}\``,
        `- **¿Para qué sirve?:** ${cmd.purpose}`,
        `- **¿Qué hace por debajo?:** ${cmd.underTheHood}`,
        '- **Parámetros clave:**'
      );
      for (const p of cmd.params) {
        lines.push(`  - \`${p.flag}\`: ${p.meaning}`);
      }
      lines.push(`- **Cómo leer la salida:** ${cmd.howToRead}`, '');
    }
  }

  lines.push(
    '## Lista de Verificación de Uso en Tickets',
    '',
    '- [ ] Usar siempre comandos de solo lectura (`ipconfig /all`, `ping`, `nslookup`, `df -h`, `ss -tulnp`) antes de modificar el sistema.',
    '- [ ] Aislar fallas por capas: `ipconfig` → `ping Gateway` → `ping 8.8.8.8` → `nslookup` → `netsh winhttp show proxy`.',
    '- [ ] Confirmar cambios volviendo a ejecutar el comando de verificación (`df -h` tras `rm`, `ipconfig` tras `/renew`, `ss -tulnp` tras `systemctl start`).',
    ''
  );

  return lines.join('\n');
}
