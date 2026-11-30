# Guía técnica y de inicio — Club de Videos Sakila

Esta guía explica cómo iniciar el videoclub desde una computadora con dos sesiones o compartirlo en red Wi-Fi, y detalla qué ocurre en el código desde que se pulsa un botón hasta que el cambio se guarda en PostgreSQL.

## Contenido

1. [Iniciar en tu computadora](#1-iniciar-en-tu-computadora)
2. [Abrir Sakila en la misma red Wi-Fi](#2-abrir-sakila-en-la-misma-red-wi-fi)
3. [Cómo se forma una pantalla](#3-cómo-se-forma-una-pantalla)
4. [Cómo leer los componentes de Vue](#4-cómo-leer-los-componentes-de-vue)
5. [Frameworks y bibliotecas](#5-frameworks-y-bibliotecas)
6. [Del botón a la base de datos](#6-del-botón-a-la-base-de-datos)


---

## 1. Iniciar en tu computadora

### Preparación e inicio

1. Entra a la carpeta `ClubDeVideosSakila` (donde están `package.json` y `.env`), escribe `powershell` en la barra de direcciones y pulsa Enter.
2. En una copia recién descargada o si cambió `package-lock.json`, instala las dependencias con conexión a internet:

```powershell
npm.cmd ci
```

3. Si el servidor ya está encendido y deseas cambiar de modo, detenlo con `Ctrl + C`. Luego ejecuta el siguiente bloque en PowerShell y deja la ventana abierta durante la presentación:

```powershell
$env:HOST = '127.0.0.1'
$env:PORT = '8765'
$env:APP_ORIGIN = '[http://127.0.0.1:8765](http://127.0.0.1:8765)'
$env:COOKIE_SECURE = 'false'
npm.cmd start
```

### Abrir dos sesiones para la presentación

* **Administrador:** Abre `http://127.0.0.1:8765/#/cuenta` en una ventana normal, inicia sesión con `adminprueba@ucb.edu.bo` y en **Mi cuenta** pulsa **Administrar el club**.
* **Socio:** En Chrome o Edge abre una ventana privada (`Ctrl + Mayús + N`), entra a `http://127.0.0.1:8765/#/cuenta` e inicia sesión con un socio o pulsa **Crear cuenta**.

Con PostgreSQL activo en la PC se pueden mostrar cuentas, inventario, alquileres y estadísticas sin internet. Las consultas nuevas a Cinemeta y recursos externos (carteles o tráileres) sí dependen de la conexión.



---

## 2. Abrir Sakila en la misma red Wi-Fi

La computadora ejecuta Sakila y PostgreSQL; el celular solo necesita un navegador conectado a la misma red Wi-Fi privada.

### Obtener la dirección IPv4

Ejecuta en PowerShell y copia la **Dirección IPv4** del adaptador de LAN inalámbrica Wi-Fi (por ejemplo, `192.168.0.3`):

```powershell
ipconfig
```

### Iniciar el servidor para la red local

Detén el servidor anterior con `Ctrl + C` y ejecuta estas líneas en PowerShell. Cuando `Read-Host` lo pida, escribe solo tu IPv4 y pulsa Enter:

```powershell
$ipSakila = Read-Host 'Escribe la IPv4 del Wi-Fi'
$env:HOST = '0.0.0.0'
$env:PORT = '8765'
$env:APP_ORIGIN = 'http://' + $ipSakila + ':8765'
$env:COOKIE_SECURE = 'false'
npm.cmd start
```

Abre `http://<TU_IPV4>:8765/#/cuenta` tanto en la PC como en el celular. Los ajustes duran mientras esa terminal siga abierta y `DATABASE_URL` conserva la conexión local a PostgreSQL.

### Comprobación y solución de errores

* **Datos compartidos:** Como administrador en la PC revisa **Cuentas registradas**, crea un socio desde el celular y pulsa **Actualizar** en la PC; el contador debe subir en uno.
* **Abre en la PC pero falla en el celular:** Verifica que ambos usen la misma Wi-Fi y la misma URL, revisa permisos de Node.js en el firewall de Windows para red privada y ten en cuenta que redes institucionales pueden aislar dispositivos.
* **Error «Origen de solicitud no permitido»:** Abre exactamente la dirección configurada en `APP_ORIGIN` y reinicia el servidor si cambias esta variable.


