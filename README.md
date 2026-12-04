# Miga & Miel — Pastelería artesanal

**Proyecto académico de Desarrollo de Software**  
**Desarrollador:** Francisco Javier Bracamontes Avendaño  
**Repositorio:** https://github.com/FranSpiller/miga-miel-pasteleria

## Descripción

Miga & Miel es una aplicación web académica para administrar pedidos de pasteles personalizados. Incluye un catálogo, un formulario de pedidos, seguimiento por folio y teléfono, y un panel de administración. La versión actual integra un servidor Node.js con Express y una base de datos MySQL.

## Tecnologías

- **Frontend:** HTML5, CSS3 y JavaScript.
- **Backend:** Node.js, Express y API HTTP/REST.
- **Base de datos:** MySQL, con acceso mediante `mysql2`.
- **Autenticación administrativa:** sesiones de Express y contraseñas cifradas con `bcryptjs`.
- **Archivos:** carga de fotografías de productos con `multer`.
- **Control de versiones:** Git y GitHub.

Algunas funciones del prototipo conservan datos temporales en el navegador, pero los productos, pedidos, cotizaciones, fechas bloqueadas y pagos simulados se integraron con MySQL.

## Funcionalidades

### Cliente

- Consultar los pasteles, precios de referencia y detalles.
- Personalizar tamaño, sabor, relleno, decoración y mensaje.
- Elegir una fecha de recolección disponible y enviar una solicitud.
- Recibir un folio para consultar el pedido con el teléfono registrado.
- Consultar y aceptar una cotización.
- Consultar el avance del pedido.
- Registrar un **pago simulado** después de aceptar la cotización. No se procesan cobros reales.

### Administración

- Iniciar y cerrar sesión.
- Agregar, editar, activar, desactivar y retirar pasteles del catálogo.
- Gestionar fotografías de los productos.
- Consultar solicitudes y enviar cotizaciones.
- Avanzar o retroceder el estado de los pedidos, con historial de cambios.
- Bloquear y desbloquear fechas para recibir nuevos pedidos.

## Organización principal

```text
miga-miel-pasteleria/
├── index.html                  # Interfaz del cliente y panel administrativo
├── backend/
│   ├── server.js              # Servidor y rutas de la API
│   ├── db.js                  # Conexión con MySQL
│   ├── auth.js                # Inicio y cierre de sesión
│   ├── crear-admin.js         # Alta inicial de una cuenta administrativa
│   ├── package.json          # Dependencias y comando de inicio
│   └── package-lock.json
├── img/                        # Fotografías de los productos
├── miga_miel_estructura.sql    # Estructura de la base de datos (sin registros)
├── README.md
└── .gitignore
```

Pueden existir carpetas adicionales de documentación y seguimiento del curso.

## Instalación y ejecución local

### Requisitos

- Node.js y npm.
- MySQL Server 8 o compatible y MySQL Workbench (recomendado).
- Un navegador web moderno.

### 1. Obtener el código

Clonar este repositorio o descargarlo como ZIP y extraerlo.

### 2. Crear la base de datos

En MySQL Workbench, ejecutar:

```sql
CREATE DATABASE IF NOT EXISTS miga_miel
CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Después, importar `miga_miel_estructura.sql` en la base `miga_miel` desde **Server > Data Import**, o ejecutar el script en Workbench. El archivo incluye solamente la estructura: **no contiene clientes, pedidos ni cuentas precreadas**.

**Precaución:** si el archivo incluye `DROP TABLE`, ejecutarlo sobre una base con datos podría eliminarlos. Usar una base de datos nueva para la instalación.

### 3. Configurar la conexión

Dentro de la carpeta `backend`, crear un archivo local llamado `.env` con los valores de su instalación:

```dotenv
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=CONTRASENA_LOCAL_DE_MYSQL
DB_NAME=miga_miel
SESSION_SECRET=CAMBIAR_POR_UNA_CADENA_LARGA_Y_ALEATORIA
PORT=3000
```

Reemplazar `DB_PASSWORD` y `SESSION_SECRET` por valores propios. **Nunca publicar el archivo `.env` en GitHub.**

### 4. Instalar dependencias y crear la cuenta administrativa

Abrir una terminal dentro de `backend` y ejecutar:

```powershell
npm install
node crear-admin.js
```

El script crea el administrador `admin@migamiel.demo` si no existe y muestra una **contraseña provisional aleatoria** una sola vez. Guardarla de manera privada. No existe una contraseña fija `demo123` en esta versión del backend.

### 5. Iniciar la aplicación

Desde la carpeta `backend`:

```powershell
npm start
```

Abrir **http://localhost:3000** en el navegador. Para utilizar las funciones conectadas a MySQL, **no abrir `index.html` mediante `file://` ni Live Server**.

## Ejemplo de demostración

1. Entrar al catálogo y elegir un pastel.
2. Personalizarlo y enviar una solicitud válida.
3. Copiar el folio generado.
4. Entrar como administrador y preparar una cotización.
5. En **Mi pedido**, buscar con folio y teléfono, y aceptar la cotización.
6. Desde administración, avanzar el estado del pedido.
7. Registrar un pago de demostración, sin usar datos bancarios reales.
8. Verificar los cambios en MySQL Workbench.

## Historias de usuario y planificación

El prototipo se planificó en **12 historias de usuario, 45 puntos y 3 sprints**:

| Sprint | Fechas planificadas | Historias | Puntos |
| --- | --- | --- | ---: |
| 1 | 26 octubre – 6 noviembre 2026 | HU08, HU09, HU01 | 11 |
| 2 | 9 – 20 noviembre 2026 | HU03, HU10, HU04, HU05 | 16 |
| 3 | 23 noviembre – 4 diciembre 2026 | HU11, HU02, HU06, HU12, HU07 | 18 |
| **Total** | | **12** | **45** |

Las 12 historias se registraron como terminadas **en el alcance del prototipo**. Esto no significa que se hayan aprobado formalmente todas las pruebas de los sprints ni que el sistema esté listo para producción.

## Seguimiento y evidencias

- Tablero Kanban en Trello.
- Registro Niko-Niko y gráficas Burndown en Excel.
- Repositorio GitHub con commits y archivos del proyecto.
- Pruebas de registro y consulta de pedidos, cotizaciones, cambios de estado, fechas bloqueadas y pagos simulados realizadas en el entorno local.

Las pruebas pendientes o la aceptación formal deben documentarse por separado; no se consideran realizadas solamente por existir el código.

## Seguridad y limitaciones

Este sistema es una **demostración académica**, no una aplicación de producción. No acepta pagos bancarios reales. Para pruebas usar datos ficticios. La consulta por folio y teléfono y las sesiones actuales no sustituyen los controles de seguridad de un servicio comercial; también faltan verificaciones finales de seguridad y despliegue.

No subir a GitHub archivos `.env`, dependencias instaladas (`node_modules`), respaldos SQL con registros personales ni contraseñas.

---

**Versión documental:** 4 de diciembre de 2026.
