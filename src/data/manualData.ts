import { commandDictionaryToMarkdown } from './commandDictionary';

export interface ManualSection {
  heading: string;
  body: string;
  example?: {
    title: string;
    code: string;
  };
}

export interface ManualChapter {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  level: 'Fundamentos' | 'Nivel 1' | 'Nivel 2';
  estimatedMin: number;
  sections: ManualSection[];
  checklist: string[];
  isCommandDictionary?: boolean;
}

export const MANUAL_CHAPTERS: ManualChapter[] = [
  {
    id: 'bloque-1-hardware-bios',
    number: 1,
    title: 'Hardware, POST, Códigos de Pitidos, BIOS/UEFI y Arranque',
    subtitle: 'Diagnóstico desde el encendido eléctrico hasta el cargador de sistema operativo (MBR/GPT, Secure Boot, BSOD).',
    level: 'Fundamentos',
    estimatedMin: 18,
    sections: [
      {
        heading: '1.1 Secuencia de Encendido y POST (Power-On Self-Test)',
        body: 'Al presionar el botón de encendido, la fuente (PSU) envía la señal Power Good a la placa base. El firmware (BIOS/UEFI) inicializa el controlador de memoria, CPU, RAM y GPU. Si falla algún componente crítico antes de inicializar video, la placa emite códigos de pitidos (Beep Codes) o enciende LEDs de diagnóstico (CPU, DRAM, VGA, BOOT).',
        example: {
          title: 'Códigos de pitidos clásicos (AMI / Award) y LEDs EZ-Debug',
          code: `1 pitido corto   -> POST correcto, sistema listo para arrancar.
3 pitidos largos -> Fallo de detección o contacto en módulos RAM (limpiar pines / probar 1 stick).
1 largo + 2 cortos -> Error de tarjeta gráfica (GPU mal asentada o cable PCIe desconectado).
Pitido continuo  -> Fallo de alimentación PSU o sobrecalentamiento crítico de CPU.`,
        },
      },
      {
        heading: '1.2 BIOS Legacy vs. UEFI, MBR vs. GPT y Requisitos Windows 11',
        body: 'MBR (Master Boot Record) admite hasta 4 particiones primarias y discos de máximo 2 TB; se usa con BIOS Legacy. GPT (GUID Partition Table) requiere UEFI, soporta más de 2 TB, partición EFI (ESP) y habilita Secure Boot (firma criptográfica del gestor de arranque) junto con TPM 2.0 (chip criptográfico obligatorio para Windows 11 y BitLocker).',
        example: {
          title: 'Errores comunes de arranque y causa raíz',
          code: `PXE-E61: Media test failure   -> La BIOS intenta arrancar por red antes que el SSD/NVMe, o el disco no se detecta.
INACCESSIBLE_BOOT_DEVICE      -> Modo SATA cambiado (AHCI vs RAID/VMD) o controlador de disco corrupto.
CRITICAL_PROCESS_DIED (BSOD)  -> Archivos críticos de Windows dañados -> reparar con: sfc /scannow y DISM.`,
        },
      },
    ],
    checklist: [
      'Verificar alimentación AC, regleta, cable de poder y LED de standby en la placa base.',
      'Confirmar que los módulos RAM estén firmemente asentados (probar de a uno si no hay video).',
      'Entrar a UEFI (F2 / Supr) y validar temperatura de CPU (< 65 °C en reposo) y detección de NVMe.',
      'Comprobar Boot Priority: Windows Boot Manager (NVMe0) debe estar primero.',
      'Validar TPM 2.0, Secure Boot y Virtualización (VT-x / AMD-V) activados según requerimiento.',
    ],
  },
  {
    id: 'bloque-2-cableado-capa-fisica',
    number: 2,
    title: 'Cableado Estructurado y Capa Física (UTP, T568A/B, PoE y Switches)',
    subtitle: 'Normas TIA/EIA-568, categorías de cableado, detección de fallos L1 y operación básica de switches.',
    level: 'Fundamentos',
    estimatedMin: 15,
    sections: [
      {
        heading: '2.1 Categorías UTP y Límites Físicos',
        body: 'El cableado horizontal UTP (Par Trenzado Sin Blindaje) tiene una longitud máxima de canal de 100 metros (90 m cableado sólido + 10 m en patch cords). Cat5e soporta 1 Gbps hasta 100 m (100 MHz); Cat6 soporta 1 Gbps a 100 m y 10 Gbps hasta 55 m (250 MHz); Cat6A soporta 10 Gbps completos a 100 m (500 MHz).',
      },
      {
        heading: '2.2 Normas de Ponchado RJ45: T568A, T568B y Cable Cruzado',
        body: 'Para redes corporativas modernas se estandariza T568B en ambos extremos (cable directo / straight-through). Un cable cruzado (T568A en un extremo y T568B en el otro) intercambia los pares TX (1-2) y RX (3-6), históricamente usado para conectar equipos iguales sin Auto-MDIX.',
        example: {
          title: 'Orden exacto de pines (vista con pestaña hacia abajo, pin 1 a la izquierda)',
          code: `T568B (Estándar corporativo):
  1: Blanco-Naranja  2: Naranja  3: Blanco-Verde  4: Azul
  5: Blanco-Azul     6: Verde    7: Blanco-Marrón 8: Marrón

T568A:
  1: Blanco-Verde    2: Verde    3: Blanco-Naranja 4: Azul
  5: Blanco-Azul     6: Naranja  7: Blanco-Marrón  8: Marrón`,
        },
      },
      {
        heading: '2.3 PoE (Power over Ethernet) y Diagnóstico de LEDs en Switch',
        body: 'PoE (IEEE 802.3af 15.4W / 802.3at PoE+ 30W) suministra energía y datos por el mismo cable UTP para teléfonos IP, Access Points y cámaras. Si un puerto del switch no enciende LED verde/ámbar, el fallo está en Capa 1: cable dañado, ponchado erróneo, puerto administrativamente apagado (shutdown) o NIC averiada.',
      },
    ],
    checklist: [
      'Inspeccionar visualmente el LED de enlace (Link/Act) en la tarjeta de red y en el puerto del switch.',
      'Probar con un patch cord certificado conocido (descarte rápido L1).',
      'Pasar el tester de continuidad RJ45 y verificar secuencia 1-2-3-4-5-6-7-8 sin pares cruzados ni abiertos.',
      'Validar que la velocidad negociada sea 1000 Mbps Full Duplex (evitar 100 Mbps por 1 hilo roto en pares 4-5 o 7-8).',
    ],
  },
  {
    id: 'bloque-3-redes-tcpip',
    number: 3,
    title: 'Redes TCP/IP en la Práctica (IPv4, CIDR, Gateway, DNS, DHCP, NAT y VLANs)',
    subtitle: 'Cómo viajan los paquetes en una LAN corporativa y cómo aislar fallas de conectividad en minutos.',
    level: 'Nivel 1',
    estimatedMin: 22,
    sections: [
      {
        heading: '3.1 IPv4, Máscaras de Subred y Puerta de Enlace (Gateway)',
        body: 'Una dirección IPv4 consta de porción de red y porción de host definidas por la máscara (ej. /24 = 255.255.255.0 permite 254 hosts útiles). Dos equipos se comunican directamente vía ARP/Switch solo si comparten la misma subred. Para salir a otra red o Internet, el equipo envía el paquete a su Default Gateway (Router).',
        example: {
          title: 'Diagnóstico diferencial clásico de red',
          code: `1) IP empieza por 169.254.x.x (APIPA) -> El equipo no recibió respuesta del servidor DHCP.
2) Ping a 192.168.10.10 funciona, pero ping a 8.8.8.8 falla -> Falta Default Gateway o router sin WAN.
3) Ping a 8.8.8.8 funciona, pero ping a google.com falla -> Problema de servidor DNS (UDP/53).
4) Ping a google.com funciona, pero navegador falla -> Proxy manual corrupto o firewall/TLS.`,
        },
      },
      {
        heading: '3.2 DHCP, DNS, NAT, Puertos Esenciales y VLANs',
        body: 'DHCP (UDP 67/68) sigue el ciclo DORA (Discover, Offer, Request, Acknowledge). DNS (UDP/TCP 53) traduce nombres a IPs. NAT traduce IPs privadas RFC 1918 (10.x, 172.16-31.x, 192.168.x) hacia la IP pública del ISP. Las VLANs (IEEE 802.1Q) segmentan dominios de broadcast en un mismo switch físico (ej. VLAN 10 Datos, VLAN 20 Voz, VLAN 30 Invitados).',
        example: {
          title: 'Puertos TCP/UDP obligatorios para Soporte TI',
          code: `22/TCP   SSH           | 53/UDP-TCP DNS        | 67-68/UDP DHCP
80/TCP   HTTP          | 443/TCP    HTTPS      | 445/TCP   SMB (Carpetas Windows)
3389/TCP RDP           | 5432/TCP   PostgreSQL | 631/TCP   IPP/CUPS Impresión`,
        },
      },
    ],
    checklist: [
      'Ejecutar ipconfig /all y validar IPv4, Máscara, Default Gateway y Servidor DNS.',
      'Confirmar que no haya dirección APIPA (169.254.x.x) ni conflictos de IP duplicada.',
      'Probar conectividad por capas: ping 127.0.0.1 -> ping Gateway -> ping 8.8.8.8 -> nslookup google.com.',
      'Si el equipo usa DHCP y falló el lease, verificar el servicio DHCP y ejecutar ipconfig /release && ipconfig /renew.',
    ],
  },
  {
    id: 'bloque-4-windows-ad',
    number: 4,
    title: 'Administración Windows y Active Directory (AD, GPO, NTFS y Visor de Eventos)',
    subtitle: 'Gestión de identidades, permisos de archivos compartidos y auditoría de incidentes en dominio.',
    level: 'Nivel 1',
    estimatedMin: 20,
    sections: [
      {
        heading: '4.1 Dominios, Usuarios, Bloqueos y Grupos de Seguridad',
        body: 'Active Directory (AD DS) centraliza la autenticación mediante Kerberos y LDAP. Nunca se asignan permisos directamente a usuarios individuales: se aplica el modelo AGDLP (Accounts -> Global Groups -> Domain Local Groups -> Permissions). Si un usuario supera el umbral de contraseñas fallidas, la cuenta entra en estado Lockout (Event ID 4740).',
      },
      {
        heading: '4.2 Permisos NTFS vs. Permisos Compartidos (SMB) y GPOs',
        body: 'Al acceder por red a \\\\SRV-FILE\\Contabilidad, Windows evalúa tanto los permisos del Recurso Compartido (Share) como los permisos del sistema de archivos (NTFS), aplicando siempre la intersección MÁS RESTRICTIVA. Las GPOs (Group Policy Objects) aplican configuraciones de seguridad y red de forma jerárquica (Local -> Sitio -> Dominio -> OU) y se refrescan con gpupdate /force.',
        example: {
          title: 'Comandos esenciales de soporte Windows / AD',
          code: `net user jlopez /domain               -> Ver estado de cuenta, bloqueo y grupos.
net use Z: \\\\SRV-FILE\\Contabilidad    -> Mapear carpeta compartida y probar permisos SMB.
gpupdate /force                       -> Forzar aplicación de políticas GPO.
eventvwr.msc                          -> Revisar Event IDs: 4625 (login fallido), 4740 (bloqueo), 7034 (servicio caído).`,
        },
      },
    ],
    checklist: [
      'Verificar en AD si la cuenta del usuario está bloqueada o con contraseña expirada.',
      'Confirmar pertenencia a los grupos de seguridad requeridos antes de reintentar mapeo SMB.',
      'Comprobar que el servicio SMB (puerto 445) esté escuchando en el servidor de archivos.',
      'Revisar Visor de Eventos (Seguridad y Sistema) filtrando por códigos 4625, 4740, 5145 y 7031/7034.',
    ],
  },
  {
    id: 'bloque-5-linux-soporte',
    number: 5,
    title: 'Fundamentos de Linux para Soporte TI (Permisos, systemd, Logs y Almacenamiento)',
    subtitle: 'Operación diaria de servidores Linux: diagnóstico de servicios, puertos, discos llenos y permisos.',
    level: 'Nivel 2',
    estimatedMin: 20,
    sections: [
      {
        heading: '5.1 Permisos chmod / chown y Servicios systemd',
        body: 'En Linux cada archivo define permisos para Propietario (u), Grupo (g) y Otros (o) usando valores octales: Lectura r=4, Escritura w=2, Ejecución x=1 (ej. chmod 755 para ejecutables, chmod 640 para logs sensibles). Los demonios se controlan con systemd (systemctl status/start/stop/restart).',
        example: {
          title: 'Triaje rápido en servidor Linux (Debian/Ubuntu/RHEL)',
          code: `ip a                                  -> Ver interfaces y direcciones IPv4/IPv6.
ss -tulnp                             -> Ver qué procesos escuchan en qué puertos TCP/UDP.
systemctl status postgresql           -> Verificar si la base de datos está active (running).
df -h                                 -> Detectar particiones al 100% (causa típica de caídas silenciosas).
tail -n 20 /var/log/syslog            -> Leer los últimos errores del kernel y servicios.`,
        },
      },
      {
        heading: '5.2 Resolución de Incidentes por Disco Lleno (/var al 100%)',
        body: 'Cuando la partición /var llega al 100%, bases de datos, logs y sesiones fallan con ENOSPC. El procedimiento seguro es identificar archivos grandes con ls -lh /var/log o du -sh /var/log/*, eliminar logs rotados obsoletos (rm /var/log/app-rotated.log) o vaciar un archivo abierto sin romper el descriptor usando truncate -s 0.',
      },
    ],
    checklist: [
      'Ejecutar df -h para descartar saturación de disco en /, /var o /tmp.',
      'Verificar puertos en escucha con ss -tulnp y compararlos contra el servicio esperado.',
      'Revisar systemctl status <unidad> y las últimas líneas de /var/log/syslog.',
      'Comprobar uso de CPU/RAM con top antes de reiniciar un demonio.',
    ],
  },
  {
    id: 'bloque-6-perifericos-impresion-proxy',
    number: 6,
    title: 'Periféricos, Impresión en Red, Proxies, VPN y Almacenamiento',
    subtitle: 'Solución de atascos en Print Spooler, conflictos de proxy HTTP, túneles VPN y cuellos de botella de disco.',
    level: 'Nivel 1',
    estimatedMin: 16,
    sections: [
      {
        heading: '6.1 Cola de Impresión (Print Spooler) y Drivers',
        body: 'Cuando un documento corrupto bloquea la impresora de red para toda la oficina, cancelar desde la interfaz suele quedarse congelado. La solución estándar es detener el servicio Print Spooler (spoolsv.exe / cups), limpiar la cola (C:\\Windows\\System32\\spool\\PRINTERS) y reiniciar el servicio.',
      },
      {
        heading: '6.2 Proxies Residuales, VPN y Latencia',
        body: 'Herramientas de auditoría, malware o scripts corporativos antiguos pueden dejar un Proxy Manual activo (ej. 127.0.0.1:8888). Esto produce un síntoma muy específico: ping y nslookup funcionan perfectamente, pero los navegadores arrojan ERR_PROXY_CONNECTION_FAILED.',
        example: {
          title: 'Verificación de Proxy y Spooler desde consola',
          code: `netsh winhttp show proxy              -> Consultar proxy del sistema Windows.
curl -v https://google.com            -> Probar salida HTTP real respetando configuración de proxy.
net stop spooler && net start spooler -> Reiniciar el servicio de cola de impresión.`,
        },
      },
    ],
    checklist: [
      'Si toda la oficina no imprime, revisar Print Spooler en el servidor de impresión antes de tocar PCs.',
      'Si ping/DNS funcionan pero el navegador falla, revisar Configuración de Proxy en el cliente.',
      'Si un equipo está extremadamente lento, revisar CPU/RAM/Disco en Administrador de Tareas o tasklist.',
      'En fallas VPN, comprobar conectividad a Internet base y estado del puerto UDP del Gateway VPN.',
    ],
  },
  {
    id: 'bloque-7-metodologia-troubleshooting',
    number: 7,
    title: 'Metodología Profesional de Troubleshooting y Documentación de Tickets',
    subtitle: 'Aislamiento sistemático de causa raíz usando el Modelo OSI de abajo hacia arriba y estándares ITSM.',
    level: 'Nivel 2',
    estimatedMin: 15,
    sections: [
      {
        heading: '7.1 Enfoque Modelo OSI de Abajo hacia Arriba (L1 -> L7)',
        body: 'Un técnico senior nunca adivina ni reinicia a ciegas. Comienza descartando Capa 1 (cable, LEDs, energía), luego Capa 2 (switch, MAC, conflictos ARP), Capa 3 (IP, máscara, gateway, ping), Capa 4 (puertos TCP/UDP en escucha), y finalmente Capa 7 (DNS, Proxy, permisos AD, aplicación).',
        example: {
          title: 'Flujo de 6 pasos de Soporte TI Profesional',
          code: `1. Identificar el problema  -> Recopilar síntomas exactos, alcance (1 usuario vs. todos) y cambios recientes.
2. Formular hipótesis       -> Ordenar causas probables de Capa 1 a Capa 7.
3. Probar la teoría         -> Usar evidencia objetiva (ipconfig, ping, nslookup, ss, logs).
4. Planificar e implementar -> Aplicar el cambio mínimo necesario sin romper otros servicios.
5. Verificar funcionalidad  -> Validar junto al usuario que el servicio funciona de extremo a extremo.
6. Documentar el ticket     -> Registrar Síntoma, Causa Raíz, Solución Aplicada y Acción Preventiva.`,
        },
      },
    ],
    checklist: [
      'Definir alcance: ¿afecta a un solo usuario/PC o a toda la subred/oficina?',
      'Recopilar evidencia antes de modificar configuraciones (capturas o salida de consola).',
      'Aplicar un cambio a la vez y verificar su efecto de inmediato.',
      'Cerrar el ticket documentando causa raíz real y validación final.',
    ],
  },
  {
    id: 'bloque-8-diccionario-comandos',
    number: 8,
    title: 'Diccionario Completo de Comandos (Windows, Active Directory y Linux)',
    subtitle: 'Referencia completa de todos los comandos de la terminal híbrida: sintaxis, funcionamiento interno, parámetros clave y cómo interpretar la salida.',
    level: 'Nivel 2',
    estimatedMin: 25,
    isCommandDictionary: true,
    sections: [],
    checklist: [
      'Usar siempre comandos de solo lectura (ipconfig /all, ping, nslookup, df -h, ss -tulnp) antes de aplicar cambios.',
      'Aislar fallas de red por capas: ipconfig -> ping Gateway -> ping 8.8.8.8 -> nslookup -> netsh winhttp show proxy.',
      'Verificar siempre el resultado tras corregir (df -h tras rm, ipconfig tras /renew, ss -tulnp tras systemctl start).',
    ],
  },
  {
    id: 'bloque-9-firewalls-vlans',
    number: 9,
    title: 'Firewalls, VLANs y Segmentación de Red (UFW, Windows Firewall y 802.1Q)',
    subtitle: 'Control de tráfico por puertos (Ingress/Egress), políticas ALLOW/DENY, puertos Access vs. Trunk y aislamiento de subredes.',
    level: 'Nivel 2',
    estimatedMin: 22,
    sections: [
      {
        heading: '9.1 Firewalls de Host: Reglas Ingress/Egress, UFW y Windows Firewall',
        body: 'Un firewall filtra paquetes según IP, protocolo (TCP/UDP) y puerto antes de entregarlos al proceso que escucha. La buena práctica corporativa aplica política por defecto DENY en entrada (Ingress) y abre explícitamente solo los puertos necesarios (22 SSH, 443 HTTPS, 3389 RDP, 5432 PostgreSQL). Un síntoma clásico de bloqueo de firewall es ver el puerto escuchando en local con "ss -tulnp", pero que los clientes externos reciban timeout o FILTERED al probar con telnet/tnc.',
        example: {
          title: 'Diagnóstico y apertura de puertos en Linux (UFW) y pruebas desde Windows',
          code: `# Desde PC cliente (Windows): probar si el puerto 443 está abierto o bloqueado
telnet 192.168.10.10 443
tnc 192.168.10.10 -port 443

# En SRV-CORE (Linux): revisar reglas activas y habilitar puerto
ufw status
ufw allow 443/tcp
ufw deny 22/tcp
ufw delete 3`,
        },
      },
      {
        heading: '9.2 VLANs IEEE 802.1Q, Puertos Access vs. Trunk y Aislamiento',
        body: 'Las VLANs (Virtual LANs) dividen un mismo switch físico en múltiples dominios de broadcast aislados en Capa 2. Un puerto Access pertenece a una sola VLAN (ej. estaciones de trabajo en VLAN 10 - Corporativa, invitados en VLAN 30 - Invitados). Un puerto Trunk (enlace Switch ↔ Router) transporta múltiples VLANs etiquetadas con cabecera 802.1Q. Si un puesto queda por error en VLAN 30, el LED físico enciende, pero los broadcasts DHCP jamás alcanzan el servidor corporativo y el equipo cae en APIPA (169.254.x.x).',
        example: {
          title: 'Mapa de segmentación típico en SysForge Lab',
          code: `VLAN 10 - Corporativa -> Estaciones de trabajo (PC-01 a PC-04), acceso a servidores vía Inter-VLAN.
VLAN 20 - Servidores  -> SRV-CORE (AD, DHCP, DNS, SMB, PostgreSQL, Nginx).
VLAN 30 - Invitados   -> Aislada estrictamente de VLAN 10 y VLAN 20 (sin acceso a red interna).`,
        },
      },
    ],
    checklist: [
      'Si un servicio está RUNNING en ss -tulnp pero nadie conecta desde fuera, revisar ufw status / Windows Firewall.',
      'Validar conectividad a nivel de puerto TCP con telnet <ip> <puerto> o tnc <ip> -port <puerto>.',
      'Si un equipo con cable nuevo tiene LED verde pero toma APIPA 169.254.x.x, comprobar la VLAN asignada al puerto del switch.',
      'Tras corregir la VLAN de un puerto Access, ejecutar ipconfig /release e ipconfig /renew en la estación.',
    ],
  },
  {
    id: 'bloque-10-dns-ssh-rdp-raid-backups',
    number: 10,
    title: 'DNS Avanzado, Acceso Remoto (SSH/RDP), RAID y Backups 3-2-1',
    subtitle: 'Registros A/CNAME/MX/TXT, diagnóstico de SSH y Escritorio Remoto, recuperación de RAID-1 degradado y restauración de respaldos.',
    level: 'Nivel 2',
    estimatedMin: 24,
    sections: [
      {
        heading: '10.1 Registros DNS Esenciales (A, CNAME, MX y TXT)',
        body: 'Una zona DNS autoritativa (sysforge.local) contiene distintos tipos de registros: "A" mapea un nombre a una IPv4 (intranet.sysforge.local → 192.168.10.10); "CNAME" crea un alias hacia otro dominio (www → portal.sysforge.local); "MX" define qué servidor recibe el correo del dominio junto con una prioridad numérica; "TXT" almacena metadatos como SPF/DKIM/DMARC para validar correos legítimos.',
        example: {
          title: 'Consultas de verificación DNS con dig y nslookup',
          code: `dig intranet.sysforge.local A     -> Verifica que el registro A apunte a 192.168.10.10.
dig sysforge.local MX             -> Confirma que exista servidor de correo (mail.sysforge.local).
dig sysforge.local TXT            -> Inspecciona registros SPF/verificación.`,
        },
      },
      {
        heading: '10.2 Acceso Remoto Seguro: SSH (TCP/22) y RDP (TCP/3389)',
        body: 'Para administrar Linux se usa OpenSSH (puerto 22/tcp). Además de requerir el demonio sshd activo y el puerto permitido en UFW, OpenSSH rechaza llaves privadas con permisos demasiado abiertos (exige chmod 600 en id_rsa). En Windows, Escritorio Remoto (RDP) utiliza TCP/3389 y requiere dos condiciones simultáneas: el servicio RDP habilitado en el sistema y la regla 3389/tcp en ALLOW en Windows Firewall.',
      },
      {
        heading: '10.3 Niveles RAID (0, 1, 5, 10), Arreglos Degradados y Estrategia 3-2-1',
        body: 'RAID-0 (Striping) suma velocidad pero sin redundancia; RAID-1 (Mirroring) duplica los datos en 2 discos tolerando 1 fallo; RAID-5 usa paridad distribuida (mín. 3 discos, tolera 1 fallo); RAID-10 combina espejo + striping (mín. 4 discos, alto rendimiento y redundancia). Recuerda: RAID NO es backup (si alguien corrompe un archivo, la corrupción se replica al espejo al instante). Por eso se aplica la regla 3-2-1: 3 copias de los datos, en 2 medios distintos, con 1 copia fuera del sitio (off-site).',
        example: {
          title: 'Diagnóstico RAID-1 y recuperación de archivo corrupto desde /backups',
          code: `mdadm --detail /dev/md0                             -> Detecta discos faulty y estado DEGRADED.
cat /etc/app/config.json                            -> Inspecciona sintaxis corrupta.
ls /backups                                         -> Lista archivos .tar.gz disponibles.
tar -xzf /backups/app-config-2026-12-14.tar.gz -C / -> Restaura configuración sana.
systemctl start app-backend                         -> Levanta nuevamente el servicio.`,
        },
      },
    ],
    checklist: [
      'Ante fallas de una web interna específica, verificar el registro A en la Zona DNS con dig o nslookup.',
      'Ante rebotes de correo entrante, validar la existencia y destino del registro MX con dig <dominio> MX.',
      'En fallas SSH, comprobar las 3 capas: servicio sshd, regla UFW 22/tcp y permisos chmod 600 en la llave privada.',
      'En RAID-1 degradado, identificar el disco fallido con mdadm --detail /dev/md0, reemplazarlo y completar el Resync.',
      'Ante corrupción de configuración, restaurar el último .tar.gz válido desde /backups y reiniciar el servicio.',
    ],
  },
  {
    id: 'bloque-11-nginx-ssl',
    number: 11,
    title: 'Reverse Proxy (Nginx), Certificados SSL/TLS y Errores HTTP',
    subtitle: 'Proxy inverso (proxy_pass), códigos 502/504/403, cadena de certificados SSL/TLS, expiración y renovación con Certbot.',
    level: 'Nivel 2',
    estimatedMin: 20,
    sections: [
      {
        heading: '11.1 Arquitectura de Proxy Inverso (Nginx) y Códigos HTTP Reales',
        body: 'Un Reverse Proxy recibe peticiones HTTPS en el puerto 443 y las reenvía internamente mediante "proxy_pass" hacia servicios o contenedores upstream (ej. http://127.0.0.1:8080). Si el puerto configurado en proxy_pass es incorrecto o el backend está caído, Nginx devuelve "502 Bad Gateway". Si el backend acepta la conexión pero tarda demasiado, devuelve "504 Gateway Timeout". Si los permisos de archivos o reglas de acceso bloquean el recurso, devuelve "403 Forbidden".',
        example: {
          title: 'Verificación de sintaxis Nginx, cabeceras HTTP y SSL',
          code: `nginx -t                                   -> Valida la sintaxis de /etc/nginx/nginx.conf antes de recargar.
curl -I https://api.sysforge.local         -> Inspecciona cabeceras HTTP (200 OK vs 502 Bad Gateway).
openssl x509 -noout -dates                 -> Consulta fechas de emisión y vencimiento del certificado SSL.
certbot renew && systemctl reload nginx    -> Renueva certificados Let's Encrypt y aplica sin cortes.`,
        },
      },
      {
        heading: '11.2 Cadena de Certificados SSL/TLS y Renovación',
        body: 'Un certificado TLS vincula un dominio (CN/SAN) a una clave pública firmada por una Autoridad Certificadora (CA). Cuando un certificado caduca (notAfter en el pasado), los navegadores y curl bloquean la conexión por seguridad. Tras ejecutar "certbot renew", siempre es obligatorio ejecutar "systemctl reload nginx" para que el proceso web cargue el nuevo archivo fullchain.pem en memoria.',
      },
    ],
    checklist: [
      'Ante un 502 Bad Gateway, comparar el puerto en proxy_pass contra los puertos reales en escucha (ss -tulnp / docker ps).',
      'Ejecutar siempre nginx -t antes de recargar o reiniciar Nginx.',
      'Ante alertas de certificado caducado, inspeccionar con openssl x509 -noout -dates, ejecutar certbot renew y recargar Nginx.',
    ],
  },
  {
    id: 'bloque-12-docker-cron',
    number: 12,
    title: 'Contenedores (Docker) y Automatización (Cron / Scripts)',
    subtitle: 'Ciclo de vida de contenedores, lectura de logs, variables de entorno, tareas programadas crontab y permisos de ejecución.',
    level: 'Nivel 2',
    estimatedMin: 20,
    sections: [
      {
        heading: '12.1 Diagnóstico de Contenedores Docker (Up, Exited, Restarting)',
        body: 'Un contenedor en estado "Up" opera normalmente; "Exited" indica que se detuvo; "Restarting" (CrashLoop) suele deberse a una variable de entorno errónea (ej. DB_PORT=5433 en lugar de 5432) o a una dependencia caída (como PostgreSQL detenido). El comando "docker ps" solo muestra contenedores activos; usa "docker ps -a" para descubrir contenedores detenidos y "docker logs <nombre>" para leer la causa exacta.',
        example: {
          title: 'Triaje rápido de Docker y Cron en SRV-CORE',
          code: `docker ps -a                               -> Lista TODOS los contenedores (incluidos Exited y Restarting).
docker logs worker-facturas                -> Lee el error exacto del CrashLoop (ej. ECONNREFUSED :5433).
docker restart worker-facturas             -> Reinicia el contenedor tras corregir variables de entorno.
crontab -l                                 -> Muestra tareas programadas (min hora día mes día_sem comando).
chmod +x /usr/local/bin/backup.sh          -> Soluciona exit 126 (Permission denied) en scripts de Cron.`,
        },
      },
      {
        heading: '12.2 Sintaxis Cron de 5 Campos y Permisos de Scripts',
        body: 'Una línea crontab se compone de 5 campos de tiempo (minuto, hora, día del mes, mes, día de la semana) seguidos de la ruta absoluta del script. Ejemplo: "0 0 * * * /usr/local/bin/backup.sh" corre todos los días a las 00:00. Si el script pierde el bit de ejecución (permisos 644 en lugar de 755), cron falla silenciosamente con código de salida 126 (Permission denied).',
      },
    ],
    checklist: [
      'Usar docker ps -a y docker logs <contenedor> antes de reiniciar a ciegas.',
      'Verificar que el puerto mapeado del contenedor (ej. 9000) también esté permitido en el firewall UFW.',
      'Revisar crontab -l y confirmar que los scripts tengan permiso de ejecución (chmod +x) y exit=0.',
    ],
  },
  {
    id: 'bloque-13-routing-nat-vpn-sla',
    number: 13,
    title: 'Enrutamiento Estático, NAT, VPN Site-to-Site y Monitoreo (SLA)',
    subtitle: 'Tablas de ruteo (ip route), Port Forwarding NAT, túneles WireGuard entre sedes, observabilidad y recuperación multi-causa.',
    level: 'Nivel 2',
    estimatedMin: 22,
    sections: [
      {
        heading: '13.1 Rutas Estáticas, VPN Site-to-Site (wg0) y NAT / Port Forwarding',
        body: 'Para comunicar dos sedes corporativas (Sede Central 192.168.10.0/24 ↔ Sucursal Norte 192.168.20.0/24) se requiere simultáneamente: 1) Túnel VPN cifrado activo (WireGuard wg0, puerto 51820/udp abierto en firewall) y 2) Ruta estática en la tabla de enrutamiento (192.168.20.0/24 vía wg0). Por otro lado, para exponer servicios internos a clientes de Internet se usa DNAT / Port Forwarding en el Router (ej. WAN :443/TCP → LAN 192.168.10.10:443).',
        example: {
          title: 'Diagnóstico de enrutamiento entre sedes y orden de recuperación ante crisis',
          code: `ip route                                   -> Verifica si existe la ruta 192.168.20.0/24 dev wg0.
tracert 192.168.20.10                      -> Confirma si el tráfico se detiene en el router 192.168.10.1.
journalctl -u nginx                        -> Revisa logs específicos de una unidad systemd.

# Orden lógico de recuperación en Crisis de Producción (Ticket 32):
1. Espacio en disco (/var al 100%)  -> rm /var/log/app-rotated.log
2. Base de datos (PostgreSQL)       -> systemctl start postgresql
3. Contenedor de aplicación         -> docker start api-inventario
4. Redundancia física (RAID-1)      -> Reemplazar /dev/sdb + completar Resync`,
        },
      },
      {
        heading: '13.2 Observabilidad, SLA e Incidentes Multi-Causa',
        body: 'En entornos de producción los incidentes críticos rara vez tienen una sola causa aislada. Un ingeniero Senior utiliza paneles de telemetría (Telemetry Watch) para ver todas las alertas simultáneas (disco lleno, servicios caídos, SSL, contenedores, RAID, VPN) y prioriza la recuperación de abajo hacia arriba según dependencias: primero infraestructura base (almacenamiento y red), luego datos (BD), luego aplicaciones (Docker/Nginx) y finalmente redundancia (RAID/backups).',
      },
    ],
    checklist: [
      'Usar ip route y tracert para distinguir entre falta de ruta estática y túnel VPN caído.',
      'Validar puerto 51820/udp en UFW cuando el túnel WireGuard (wg0) no logra conectar.',
      'Cuando un servicio funciona en LAN pero no desde Internet, revisar el mapeo NAT / Port Forwarding del Router.',
      'En caídas totales, seguir el orden de dependencias: Disco → Red/Firewall → BD → Contenedores/Web → RAID.',
    ],
  },
  {
    id: 'bloque-14-redes-enterprise',
    number: 14,
    title: 'Redes Enterprise (STP, Trunk 802.1Q, MTU, NTP/Kerberos y SPF/DKIM/DMARC)',
    subtitle: 'Prevención de bucles L2, fragmentación en túneles VPN, sincronización de relojes en dominio y autenticación de correo.',
    level: 'Nivel 2',
    estimatedMin: 22,
    sections: [
      {
        heading: '14.1 Spanning Tree (STP), Trunking 802.1Q y MTU en Túneles VPN',
        body: 'Conectar dos enlaces entre switches sin STP (Spanning Tree Protocol) genera una tormenta de broadcast que satura toda la LAN en segundos. En puertos Trunk 802.1Q deben declararse explícitamente todas las VLANs permitidas (ej. VLAN 10 y VLAN 20). En túneles VPN (WireGuard/IPsec), las cabeceras de cifrado reducen la carga útil: un MTU de 1500 causa fragmentación bloqueada en HTTPS mientras el ping pequeño funciona; el estándar WireGuard es MTU 1420.',
        example: {
          title: 'Pruebas de MTU, NTP y SPF/DMARC desde consola',
          code: `ping -f -l 1472 192.168.20.10   -> Prueba paquetes sin fragmentar (DF=1) hacia Sucursal Norte.
chronyc tracking                -> Verifica clock skew (Kerberos tolera máximo 5 minutos).
chronyc makestep                -> Resincroniza el reloj inmediatamente con NTP.
dig sysforge.local TXT          -> Audita registros SPF (v=spf1) y DMARC (v=DMARC1).`,
        },
      },
      {
        heading: '14.2 NTP/Kerberos, GPOs, Archivo hosts y Fail2Ban',
        body: 'Kerberos rechaza tickets si el reloj del servidor se desfasa más de 5 minutos (KRB_AP_ERR_SKEW). Ante errores que solo ocurren en un PC, revisa /etc/hosts (override local que ignora DNS). Para directivas aplicadas en Windows usa gpresult /r; para bloqueos SSH accidentales consulta fail2ban-client status sshd.',
      },
    ],
    checklist: [
      'Validar STP activo ante latencia masiva súbita en la LAN.',
      'Probar MTU con ping -f -l 1472 cuando el ping básico responde pero HTTPS se cuelga.',
      'Mantener offset NTP < 5s con chronyc makestep.',
      'Revisar /etc/hosts si un único equipo resuelve una IP distinta al resto.',
    ],
  },
  {
    id: 'bloque-15-storage-postgresql',
    number: 15,
    title: 'Storage Avanzado (LVM, Inodos, fstab, NFS) y PostgreSQL Admin',
    subtitle: 'Expansión en caliente sin downtime, agotamiento de inodos, locks/deadlocks, pg_hba.conf, índices y replicación WAL.',
    level: 'Nivel 2',
    estimatedMin: 25,
    sections: [
      {
        heading: '15.1 LVM Online, Inodos (df -i), /etc/fstab y NFS',
        body: 'LVM permite ampliar volúmenes lógicos en caliente en dos pasos obligatorios: primero ampliar el bloque lógico (lvextend -l +100%FREE) y luego expandir el sistema de archivos (resize2fs). Si df -h muestra espacio libre pero el sistema devuelve ENOSPC, revisa los inodos con df -i. En /etc/fstab un UUID erróneo impide montar con mount -a; en NFS, /etc/exports requiere modo rw y recarga con exportfs -ra.',
      },
      {
        heading: '15.2 Diagnóstico Avanzado de PostgreSQL',
        body: 'Usa pg_stat_activity para detectar sesiones "idle in transaction" o bloqueos exclusivos (LOCK TABLE) y termínalas con pg_terminate_backend(pid). Si un contenedor o pod Kubernetes recibe "no pg_hba.conf entry", autoriza su CIDR en pg_hba.conf. Ante queries lentas de 25s por Full Table Scan, crea el índice faltante (CREATE INDEX); ante errores de privilegio aplica GRANT.',
        example: {
          title: 'Comandos esenciales de Storage y PostgreSQL',
          code: `df -i                                                   -> Revisa agotamiento de inodos.
lvextend -l +100%FREE /dev/vg_data/lv_data && resize2fs /dev/vg_data/lv_data
psql -c "SELECT * FROM pg_stat_activity;"               -> Detecta locks y sesiones colgadas.
psql -c "SELECT pg_terminate_backend(4299);"            -> Termina PID bloqueante.
psql -c "GRANT ALL ON TABLE inventario TO app_user;"    -> Restaura permisos SQL.`,
        },
      },
    ],
    checklist: [
      'Comprobar siempre tanto df -h como df -i ante errores ENOSPC.',
      'Validar /etc/fstab con mount -a antes de reiniciar un servidor Linux.',
      'Terminar sesiones bloqueantes en pg_stat_activity antes de reiniciar toda la BD.',
      'Mantener subredes Docker/K8s autorizadas en pg_hba.conf.',
    ],
  },
  {
    id: 'bloque-16-ha-redis-waf',
    number: 16,
    title: 'Alta Disponibilidad (HAProxy, Keepalived VIP), Redis y Seguridad WAF',
    subtitle: 'Balanceo de carga, failover VRRP, políticas de memoria Redis, timeouts/CORS/TLS 1.3 en Nginx y mitigación DDoS L7.',
    level: 'Nivel 2',
    estimatedMin: 22,
    sections: [
      {
        heading: '16.1 HAProxy, Keepalived VIP y Sticky Sessions',
        body: 'Keepalived usa VRRP para mover una Virtual IP (VIP 192.168.10.5) automáticamente del balanceador primario al secundario ante fallos. HAProxy reparte tráfico entre backends (app-01, app-02) validando /health; si las sesiones se pierden al rebotar entre nodos, habilita Sticky Sessions o centraliza sesiones en Redis. Cuando HAProxy termina SSL y habla HTTP con Nginx, envía X-Forwarded-Proto https para evitar bucles ERR_TOO_MANY_REDIRECTS.',
      },
      {
        heading: '16.2 Redis OOM, Nginx Avanzado y WAF/Rate-Limiting',
        body: 'Con maxmemory-policy=noeviction, Redis bloquea escrituras al llenarse (OOM). Cambiar a allkeys-lru desaloja claves menos usadas automáticamente. En Nginx: 413 requiere subir client_max_body_size; 504 requiere subir proxy_read_timeout; cadena SSL incompleta requiere fullchain.pem; hardening exige TLSv1.2/1.3 + HSTS y rate-limiting + Fail2Ban contra ataques L7.',
      },
    ],
    checklist: [
      'Confirmar ambos backends UP y Keepalived activo sirviendo la VIP.',
      'Cambiar Redis a allkeys-lru ante errores OOM command not allowed.',
      'Usar fullchain.pem, TLS >= 1.2 y HSTS en producción.',
      'Ajustar excepciones del WAF ante falsos positivos 403 sin apagar la protección.',
    ],
  },
  {
    id: 'bloque-17-kubernetes-cicd',
    number: 17,
    title: 'Fundamentos Prácticos de Kubernetes (Pods, Services, Probes, Rollbacks) y CI/CD',
    subtitle: 'Triaje rápido de ImagePullBackOff, OOMKilled, CrashLoopBackOff, Pending, NetworkPolicies y despliegues seguros.',
    level: 'Nivel 2',
    estimatedMin: 24,
    sections: [
      {
        heading: '17.1 Estados Críticos de Pods y Comandos kubectl',
        body: 'ImagePullBackOff indica tag de imagen inexistente o credenciales de registro fallidas; OOMKilled (Exit 137) indica que el contenedor superó limits.memory; CrashLoopBackOff suele deberse a Secrets faltantes (JWT_SECRET), BD saturada o una Liveness Probe con initialDelaySeconds demasiado corto; Pending ocurre cuando los nodos están Cordoned o el CPU request supera la capacidad disponible.',
        example: {
          title: 'Flujo de diagnóstico Kubernetes en producción',
          code: `kubectl get pods                                -> Visión global de estados y reinicios.
kubectl describe pod api-inventario             -> Eventos exactos (ImagePull, OOM, Scheduling).
kubectl logs api-inventario                     -> Error de aplicación o Secret faltante.
kubectl uncordon worker-02                      -> Permite programar pods nuevamente en el nodo.
kubectl rollout undo deployment/api-inventario  -> Rollback inmediato ante versión con 500s.`,
        },
      },
      {
        heading: '17.2 Services, Ingress, NetworkPolicies y Pipelines CI/CD',
        body: 'Si los pods están Running pero el Service da timeout, revisa selector y targetPort. Si Ingress devuelve 404, verifica el nombre del Service backend. Si los pods no alcanzan la base de datos, revisa la NetworkPolicy. En CI/CD, tokens expirados frenan el stage Test y deben rotarse antes de relanzar el pipeline.',
      },
    ],
    checklist: [
      'Usar kubectl describe pod y kubectl logs antes de reiniciar un Deployment.',
      'Ante errores 500 masivos tras un despliegue, ejecutar kubectl rollout undo inmediatamente.',
      'Verificar selector/targetPort del Service, backend del Ingress y NetworkPolicies.',
    ],
  },
  {
    id: 'bloque-18-crisis-sre',
    number: 18,
    title: 'Gestión de Crisis SRE (Fallos en Cascada y Orden de Recuperación)',
    subtitle: 'Metodología Site Reliability Engineering para contener intrusiones, auditar ISO 27001 y superar caídas totales.',
    level: 'Nivel 2',
    estimatedMin: 20,
    sections: [
      {
        heading: '18.1 Orden de Recuperación por Dependencias (Operación Apocalipsis)',
        body: 'Cuando 4 a 6 subsistemas caen en cascada tras un apagón o un despliegue fallido, intentar arreglar la capa web primero es inútil porque sus dependencias están muertas. El orden determinista SRE es: 1) Almacenamiento físico y espacio (/var, inodos, RAID /dev/md0, fstab), 2) Red y tiempo (NTP, Switch/VLANs, Firewall UFW, Rutas/VPN), 3) Datos y Caché (PostgreSQL + pg_hba + Redis), 4) Cómputo y Orquestación (Docker / Kubernetes Secrets & Rollbacks), 5) Balanceo y Borde (HAProxy VIP, Nginx, SSL/TLS).',
      },
      {
        heading: '18.2 Contención Blue Team y Hardening ISO 27001',
        body: 'Ante una intrusión activa: bloquea cuentas backdoor en AD, elimina persistencia en Cron, cierra puertos inseguros en claro (21 FTP, 23 Telnet) y banea IPs atacantes en Fail2Ban. Valida finalmente que Telemetry Watch marque 100% de salud SLA.',
      },
    ],
    checklist: [
      'Estabilizar siempre primero almacenamiento (/var, inodos, RAID) y red base.',
      'Levantar PostgreSQL y Redis antes de reiniciar contenedores/pods de API.',
      'Restaurar Keepalived VIP y reglas UFW para devolver tráfico a los usuarios.',
      'Confirmar 0 alertas activas en Telemetry Watch antes de cerrar la crisis.',
    ],
  },
];

export function chapterToMarkdown(chapter: ManualChapter): string {
  if (chapter.isCommandDictionary) {
    return commandDictionaryToMarkdown();
  }
  const lines: string[] = [
    `# Bloque ${chapter.number}: ${chapter.title}`,
    '',
    `> ${chapter.subtitle}`,
    `> **Nivel:** ${chapter.level} | **Lectura estimada:** ${chapter.estimatedMin} min`,
    '',
  ];

  for (const sec of chapter.sections) {
    lines.push(`## ${sec.heading}`, '', sec.body, '');
    if (sec.example) {
      lines.push(`**${sec.example.title}:**`, '', '```text', sec.example.code, '```', '');
    }
  }

  lines.push('## Lista de Verificación de Diagnóstico', '');
  for (const item of chapter.checklist) {
    lines.push(`- [ ] ${item}`);
  }
  lines.push('');
  return lines.join('\n');
}

export function fullManualToMarkdown(): string {
  const header = [
    '# SysForge Lab — Manual Técnico TI Completo (De Cero a Soporte Nivel 2)',
    '',
    '> Guía integral de soporte técnico, redes TCP/IP, Windows/Active Directory, Linux y metodología profesional de troubleshooting.',
    '',
    '---',
    '',
  ].join('\n');

  return header + MANUAL_CHAPTERS.map(chapterToMarkdown).join('\n---\n\n');
}
