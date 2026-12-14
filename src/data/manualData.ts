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
