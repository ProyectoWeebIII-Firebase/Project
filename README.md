<div align="center">

# UNIVERSIDAD TÉCNICA NACIONAL (UTN)
### Sede Central · Carrera: Ingeniería en Tecnologías de Información
#### Curso: ITI-621 · Tecnologías y Sistemas Web III

---

## TRABAJO FINAL
### **Panel Administrativo Web en Google Firebase — Barbería ITI-621**

**Estudiantes (orden alfabético):**
- Cristhian Andrey Bonilla
- Isaac Cruz Jiménez
- Vernon Fabián Bolaños

**Profesor:** Docente del curso ITI-621  
**Cuatrimestre:** III Cuatrimestre 2026  
**Fecha de entrega:** 09 de diciembre de 2026  

</div>

---

## Tabla de Contenidos
1. [Descripción del Problema](#1-descripción-del-problema)
2. [Objetivos del Trabajo](#2-objetivos-del-trabajo)
3. [Tecnologías y Servicios de Google Firebase Implementados](#3-tecnologías-y-servicios-de-google-firebase-implementados)
4. [Estructura del Proyecto y Colecciones en Firestore](#4-estructura-del-proyecto-y-colecciones-en-firestore)
5. [Diagramas de Secuencia UML (Mermaid)](#5-diagramas-de-secuencia-uml-mermaid)
   - [5.1 Autenticación, Guardia de Acceso y Perfil con Storage](#51-autenticación-guardia-de-acceso-y-perfil-con-storage)
   - [5.2 Mantenimiento de Servicios y Precios](#52-mantenimiento-de-servicios-y-precios)
   - [5.3 Mantenimiento de Materiales e Insumos](#53-mantenimiento-de-materiales-e-insumos)
   - [5.4 Mantenimiento de Barberos](#54-mantenimiento-de-barberos)
   - [5.5 Mantenimiento de Proveedores](#55-mantenimiento-de-proveedores)
   - [5.6 Proceso Principal: Caja, Inventario, Notificaciones y Liquidación](#56-proceso-principal-caja-inventario-notificaciones-y-liquidación)
6. [Conclusiones](#6-conclusiones)
   - [6.1 Logro de Objetivos](#61-logro-de-objetivos)
   - [6.2 Qué quedó pendiente por terminar](#62-qué-quedó-pendiente-por-terminar)
   - [6.3 Pasos para dar continuidad al proyecto](#63-pasos-para-dar-continuidad-al-proyecto)
   - [6.4 Evaluación de Google Firebase frente a una arquitectura relacional tradicional](#64-evaluación-de-google-firebase-frente-a-una-arquitectura-relacional-tradicional)
7. [Instalación y Despliegue](#7-instalación-y-despliegue)

---

## 1. Descripción del Problema

En muchas barberías locales la administración diaria se lleva de forma manual mediante libretas, hojas de cálculo aisladas o mensajería informal. Esto provoca problemas frecuentes para el dueño o encargado:

- **Falta de trazabilidad financiera:** resulta difícil consolidar con exactitud los ingresos diarios, semanales o mensuales en colones costarricenses (₡) frente a los egresos por compra de insumos.
- **Cálculo propenso a errores en planilla y comisiones:** cada barbero puede manejar un porcentaje de comisión distinto y realizar combos de varios servicios con precios ajustados, lo que complica saber cuánto se le debe liquidar y cuánto ya fue pagado.
- **Descontrol de inventario y proveedores:** no contar con alertas tempranas cuando un insumo alcanza su stock mínimo ni con un directorio centralizado de proveedores retrasa la reposición de productos esenciales.
- **Ausencia de respaldos y reportes formales:** la falta de almacenamiento en la nube y exportación a documentos PDF dificulta la auditoría y el cierre contable.

El sistema **Panel Administrativo Barbería ITI-621** resuelve esta problemática mediante una aplicación web centralizada en la nube utilizando **Google Firebase**, permitiendo al administrador gestionar autenticación segura, catálogos base, caja transaccional atómica, notificaciones automáticas de inventario y reportes PDF.

---

## 2. Objetivos del Trabajo

1. **Implementar una solución web administrativa integral basada en los servicios en la nube de Google Firebase**, demostrando el uso coordinado de Authentication (correo/contraseña y Google), Cloud Firestore (base de datos NoSQL con reglas de seguridad), Firebase Storage (gestión de fotografías de perfil), notificaciones en tiempo real y Firebase Hosting.
2. **Desarrollar los cuatro mantenimientos de datos base (Servicios, Materiales, Barberos y Proveedores) junto con la gestión de Perfil de usuario**, asegurando operaciones CRUD completas, consultas filtradas en Firestore y generación de reportes en pantalla y en formato `.pdf`.
3. **Automatizar el proceso principal de Caja y Liquidación de Barberos**, registrando ingresos por servicios/combos y egresos de insumos mediante transacciones atómicas que calculan comisiones, actualizan existencias de inventario, disparan alertas de stock bajo y producen el cierre financiero en CRC.

---

## 3. Tecnologías y Servicios de Google Firebase Implementados

| Componente | Uso en el proyecto |
| :--- | :--- |
| **Firebase Authentication** | Registro e inicio de sesión con **Correo/Contraseña** y **Google (`signInWithPopup`)**. |
| **Cloud Firestore** | Persistencia NoSQL para las colecciones `usuarios`, `servicios`, `barberos`, `materiales`, `proveedores`, `transacciones` y `notificaciones`, protegida mediante `firestore.rules`. |
| **Firebase Storage** | Almacenamiento de avatares de usuario bajo `/usuarios/{userId}/...` con validación de tipo `image/*` y tamaño máximo de 5 MB en `storage.rules`. |
| **Notificaciones en tiempo real** | Colección `notificaciones` alimentada automáticamente en transacciones de egreso cuando `stockActual <= stockMinimo` y escuchada con `onSnapshot`. |
| **Firebase Hosting** | Publicación de la compilación multipágina generada por Vite (`dist/`). |
| **Frontend y PDF** | HTML5, CSS3, JavaScript (ES Modules), Vite 6, `jsPDF` y `jsPDF-AutoTable`. |

---

## 4. Estructura del Proyecto y Colecciones en Firestore

```text
Project/
├── firebase.json
├── .firebaserc
├── firestore.rules
├── firestore.indexes.json
├── storage.rules
├── package.json
├── vite.config.js
├── README.md
├── public/
│   └── fonts/Roboto-Variable.ttf
└── src/
    ├── config/firebase.js
    ├── guards/authGuard.js
    ├── services/
    │   ├── authService.js
    │   ├── serviciosService.js
    │   ├── materialesService (2).js
    │   ├── barberosService (2).js
    │   ├── proveedoresService.js
    │   ├── transaccionesService.js
    │   └── notificacionesService.js
    ├── reports/
    │   ├── reporteFinanciero.js
    │   ├── pdfGenerator (2).js
    │   ├── reporteMateriales (2).js
    │   └── reporteServicios (2).js
    ├── pages/
    │   ├── login.html / login.js
    │   ├── dashboard.html / dashboard.js
    │   ├── transacciones.html / transacciones.js
    │   ├── mantenimientoServicios.html / mantenimientoServicios.js
    │   ├── mantenimientoMateriales (2).html
    │   ├── mantenimientoBarberos (2).html
    │   ├── mantenimientoProveedores.html / mantenimientoProveedores.js
    │   ├── perfil.html / perfil.js
    │   └── about.html / about.js
    ├── styles/integrante1.css
    └── utils/
        ├── formatters.js
        ├── moneda.js
        └── tilt3d.js
```

**Colecciones en Cloud Firestore:**
- `usuarios`: perfil del administrador (`uid`, `nombre`, `email`, `rol`, `fotoUrl`, `telefono`, `sucursal`, `notas`).
- `servicios`: catálogo de servicios (`nombre`, `descripcion`, `precio`, `duracionMin`, `categoria`, `estado`).
- `materiales`: inventario de insumos (`nombre`, `unidad`, `stockActual`, `stockMinimo`, `costoUnitario`, `categoria`, `estado`).
- `barberos`: personal de barbería (`nombre`, `apellido`, `telefono`, `correo`, `comision`, `estado`).
- `proveedores`: distribuidores de insumos (`nombre`, `contacto`, `telefono`, `correo`, `categoria`, `direccion`, `notas`, `estado`).
- `transacciones`: ingresos por atenciones/combos y egresos de insumos (`tipo`, `serviciosRealizados`, `barberoNombre`, `montoTotal`, `pagoBarbero`, `gananciaBarberia`, `estadoPagoBarbero`, `materialId`, `movimientoStock`, `fecha`, `estado`).
- `notificaciones`: alertas de stock bajo y avisos del sistema (`tipo`, `titulo`, `mensaje`, `materialId`, `stockActual`, `stockMinimo`, `leida`, `fecha`).

---

## 5. Diagramas de Secuencia UML (Mermaid)

### 5.1 Autenticación, Guardia de Acceso y Perfil con Storage

```mermaid
sequenceDiagram
    actor Admin as "Dueño / Administrador"
    participant Login as "login.html / login.js"
    participant Auth as "Firebase Auth"
    participant Guard as "authGuard.js"
    participant Perfil as "perfil.html / perfil.js"
    participant Storage as "Firebase Storage"
    participant DB as "Cloud Firestore (usuarios)"

    Admin->>Login: "Ingresa con Correo/Contraseña o Google"
    Login->>Auth: "signInWithEmailAndPassword / signInWithPopup"
    Auth-->>Login: "UserCredential (uid, email)"
    Login->>DB: "Verifica o crea documento usuarios/{uid} con rol admin"
    Login-->>Admin: "Redirige a dashboard.html"

    Admin->>Perfil: "Navega a Perfil"
    Perfil->>Guard: "protegerPagina()"
    Guard->>Auth: "onAuthStateChanged()"
    Guard->>DB: "getDoc(usuarios/{uid}) y valida rol == admin"
    Guard-->>Perfil: "Sesión validada y datos en barra lateral"

    Admin->>Perfil: "Selecciona nueva imagen y edita nombre/teléfono/sucursal"
    Perfil->>Storage: "uploadBytes(/usuarios/{uid}/avatar-...)"
    Storage-->>Perfil: "getDownloadURL()"
    Perfil->>DB: "updateDoc(usuarios/{uid}, datos + fotoUrl)"
    Perfil->>Auth: "updateProfile(displayName, photoURL)"
    Perfil-->>Admin: "Muestra confirmación y actualiza avatar en UI"
```

### 5.2 Mantenimiento de Servicios y Precios

```mermaid
sequenceDiagram
    actor Admin as "Dueño / Administrador"
    participant UI as "mantenimientoServicios.html"
    participant Svc as "serviciosService.js"
    participant DB as "Cloud Firestore (servicios)"

    Admin->>UI: "Abre Servicios y Precios"
    UI->>Svc: "obtenerServicios()"
    Svc->>DB: "getDocs(collection(db, servicios))"
    DB-->>UI: "Lista ordenada alfabéticamente"

    Admin->>UI: "Completa formulario y guarda servicio"
    UI->>Svc: "crearServicio() o actualizarServicio()"
    Svc->>Svc: "normalizarServicio() (valida precio y duracionMin)"
    Svc->>DB: "addDoc / updateDoc"
    DB-->>UI: "Confirma escritura y refresca tabla"

    Admin->>UI: "Ejecuta consulta por categoría o rango de precios"
    UI->>Svc: "consultarServiciosPorCategoria() / consultarServiciosActivosPorRangoPrecio()"
    Svc->>DB: "query(where(...))"
    DB-->>UI: "Renderiza resultados filtrados"

    Admin->>UI: "Elimina servicio"
    UI->>Svc: "eliminarServicio(id)"
    Svc->>DB: "deleteDoc(servicios/{id})"
```

### 5.3 Mantenimiento de Materiales e Insumos

```mermaid
sequenceDiagram
    actor Admin as "Dueño / Administrador"
    participant UI as "mantenimientoMateriales"
    participant Mat as "materialesService"
    participant Rep as "reporteMateriales"
    participant PDF as "pdfGenerator"
    participant DB as "Cloud Firestore (materiales)"

    Admin->>UI: "Abre Mantenimiento de Materiales"
    UI->>Mat: "listarMateriales() y suscribirStockBajo()"
    Mat->>DB: "getDocs / onSnapshot(where estado == Activo)"
    DB-->>UI: "Renderiza tabla y alerta de stock crítico"

    Admin->>UI: "Crea, edita, ajusta stock o elimina material"
    UI->>Mat: "crearMaterial / actualizarMaterial / actualizarStock / eliminarMaterial"
    Mat->>DB: "addDoc / updateDoc / deleteDoc"

    Admin->>UI: "Solicita exportar inventario a PDF"
    UI->>Rep: "cargarMateriales() y exportarPDF()"
    Rep->>PDF: "crearPdf(), agregarTabla(), guardar()"
    PDF-->>Admin: "Descarga Inventario_Materiales.pdf"
```

### 5.4 Mantenimiento de Barberos

```mermaid
sequenceDiagram
    actor Admin as "Dueño / Administrador"
    participant UI as "mantenimientoBarberos"
    participant Bar as "barberosService"
    participant DB as "Cloud Firestore (barberos)"

    Admin->>UI: "Abre Mantenimiento de Barberos"
    UI->>Bar: "listarBarberos() y suscribirBarberosActivos()"
    Bar->>DB: "query(orderBy nombre) / onSnapshot(where estado == Activo)"
    DB-->>UI: "Muestra lista y contadores total/activos"

    Admin->>UI: "Registra o actualiza barbero y porcentaje de comisión"
    UI->>Bar: "crearBarbero() / actualizarBarbero()"
    Bar->>DB: "addDoc / updateDoc"
    DB-->>UI: "Refresca tabla de personal"

    Admin->>UI: "Elimina barbero"
    UI->>Bar: "eliminarBarbero(id)"
    Bar->>DB: "deleteDoc(barberos/{id})"
```

### 5.5 Mantenimiento de Proveedores

```mermaid
sequenceDiagram
    actor Admin as "Dueño / Administrador"
    participant UI as "mantenimientoProveedores.html / .js"
    participant Prov as "proveedoresService.js"
    participant DB as "Cloud Firestore (proveedores)"
    participant PDF as "jsPDF + AutoTable"

    Admin->>UI: "Abre Proveedores (validado por authGuard)"
    UI->>Prov: "obtenerProveedores()"
    Prov->>DB: "getDocs(collection(db, proveedores))"
    DB-->>UI: "Muestra métricas y tabla de proveedores"

    Admin->>UI: "Registra o edita proveedor"
    UI->>Prov: "crearProveedor() / actualizarProveedor()"
    Prov->>Prov: "normalizarProveedor() (valida nombre, teléfono y correo)"
    Prov->>DB: "addDoc / updateDoc con serverTimestamp()"
    DB-->>UI: "Actualiza tabla y contadores"

    Admin->>UI: "Filtra por categoría o por estado"
    UI->>Prov: "consultarProveedoresPorCategoria() / consultarProveedoresPorEstado()"
    Prov->>DB: "query(where(...))"
    DB-->>UI: "Renderiza vista filtrada"

    Admin->>UI: "Presiona Descargar reporte PDF"
    UI->>PDF: "Genera tabla con Roboto-Variable.ttf"
    PDF-->>Admin: "Descarga reporte-proveedores-barberia.pdf"
```

### 5.6 Proceso Principal: Caja, Inventario, Notificaciones y Liquidación

```mermaid
sequenceDiagram
    actor Admin as "Dueño / Administrador"
    participant Caja as "transacciones.html / .js"
    participant Dash as "dashboard.html / .js"
    participant TxSvc as "transaccionesService.js"
    participant Notif as "notificacionesService.js"
    participant RepFin as "reporteFinanciero.js"
    participant DB as "Cloud Firestore"

    Note over Admin,DB: "Flujo 1: Registro de atención (Ingreso)"
    Admin->>Caja: "Selecciona barbero, servicios/combo y monto cobrado"
    Caja->>TxSvc: "registrarTransaccion(tipo: ingreso)"
    TxSvc->>DB: "Verifica barbero/servicios y calcula pagoBarbero y gananciaBarberia"
    TxSvc->>DB: "runTransaction: guarda documento en transacciones"
    DB-->>Caja: "Atención apuntada con estadoPagoBarbero: pendiente"

    Note over Admin,DB: "Flujo 2: Compra/consumo de insumos (Egreso + Stock + Notificación)"
    Admin->>Caja: "Registra egreso con materialId y movimientoStock"
    Caja->>TxSvc: "registrarTransaccion(tipo: egreso)"
    TxSvc->>DB: "runTransaction: lee material, valida stock >= 0 y actualiza stockActual"
    alt "nuevoStock <= stockMinimo"
        TxSvc->>DB: "Crea documento en notificaciones (tipo: stock_bajo, leida: false)"
        DB-->>Notif: "onSnapshot() notifica en tiempo real en Perfil"
    end

    Note over Admin,DB: "Flujo 3: Liquidación de planilla y Reporte Financiero PDF"
    Admin->>Dash: "Clic en Pagar todo lo pendiente para un barbero"
    Dash->>TxSvc: "marcarPagosBarberoPendientes(barberoNombre)"
    TxSvc->>DB: "writeBatch: actualiza estadoPagoBarbero = pagado"
    Admin->>Dash: "Solicita cierre financiero y descarga PDF"
    Dash->>RepFin: "cargarReporteFinanciero() y generarPDFFinanciero()"
    RepFin-->>Admin: "Descarga reporte-financiero-barberia.pdf en CRC"
```

---

## 6. Conclusiones

### 6.1 Logro de Objetivos
Se logró diseñar e implementar la arquitectura multipágina en **Google Firebase** para el panel administrativo de la barbería:
- **Autenticación y perfiles:** inicio de sesión dual (Correo/Contraseña y Google), guardia de rutas por rol (`authGuard.js`) y gestión de perfil con carga de imagen en **Firebase Storage**.
- **Cuatro mantenimientos base:** Servicios, Materiales, Barberos y Proveedores con operaciones CRUD, consultas filtradas en Firestore y generación de reportes.
- **Proceso principal y notificaciones:** registro transaccional de atenciones/combos y egresos de inventario con cálculo de comisiones, actualización atómica de existencias, alertas en `notificaciones`, liquidación por lotes y reporte financiero PDF en CRC.
- **Documentación externa:** consolidación de portada, problemática, objetivos, diagramas de secuencia UML en Mermaid y conclusiones en este `README.md`.

### 6.2 Qué quedó pendiente por terminar
De la revisión integral del repositorio actual se identifican puntos pendientes de unificación entre los módulos del equipo:
1. **Correcciones de integración en archivos de Integrante 1 y 2:**
   - Resolver la colisión de identificador `actualizarStockMaterial` en `src/services/transaccionesService.js` y la variable `employeeSnapshot` no declarada en `src/pages/transacciones.js`.
   - Unificar los nombres de campos entre `barberosService (2).js` (`comision`, `estado: "Activo"`) y `transaccionesService.js` (`porcentajeComision`, `estado: "inactivo"`).
   - Corregir la ruta relativa en `src/reports/reporteServicios (2).js` y reemplazar el import CDN UMD en `src/reports/pdfGenerator (2).js` por los paquetes locales `jspdf` y `jspdf-autotable`.
2. **Unificación visual y de rutas:** migrar `mantenimientoBarberos (2).html` y `mantenimientoMateriales (2).html` al layout, estilos (`integrante1.css`), guardia (`protegerPagina()`) y moneda en colones (`₡`) del resto del panel, registrándolos también en `vite.config.js` y quitando los sufijos `(2)`.
3. **Endurecimiento de seguridad en registro:** restringir en `firestore.rules` la auto-asignación libre del rol `admin` al crear cuentas nuevas si el sistema pasa a producción pública.

### 6.3 Pasos para dar continuidad al proyecto
1. Ejecutar `npm install`, corregir los fallos de integración pendientes de los módulos `(2)` y verificar que `npm run build` genere la carpeta `dist/` sin errores.
2. Desplegar reglas e índices actualizados junto con el sitio mediante `firebase deploy --only firestore:rules,storage,hosting`.
3. Incorporar soporte multi-rol real (por ejemplo, rol `barbero` de solo lectura para consultar sus propios cortes y comisiones sin acceso a caja ni configuraciones).
4. Agregar módulo de citas/reservas para clientes y notificaciones push web mediante Firebase Cloud Messaging (FCM).
5. Implementar pruebas automatizadas con Firebase Local Emulator Suite para validar reglas de seguridad y transacciones de inventario antes de cada despliegue.

### 6.4 Evaluación de Google Firebase frente a una arquitectura relacional tradicional
Comparando **Google Firebase** con una arquitectura clásica basada en **PHP + MySQL** utilizada en cursos anteriores:

| Criterio | Google Firebase (BaaS / NoSQL) | PHP + MySQL (Backend tradicional) |
| :--- | :--- | :--- |
| **Velocidad de desarrollo** | Muy alta: Auth, base de datos, Storage y Hosting vienen integrados sin configurar servidores ni APIs REST manuales. | Requiere construir endpoints, manejo de sesiones/JWT, subida de archivos y configurar servidor web + motor SQL. |
| **Tiempo real** | Nativo mediante `onSnapshot` (ideal para alertas de stock bajo y notificaciones). | Exige polling periódico o configurar WebSockets/SSE adicionales. |
| **Consultas y modelo de datos** | NoSQL orientada a documentos; consultas complejas (rangos múltiples o `JOIN`s) requieren índices compuestos o desnormalización. | SQL relacional muy potente para `JOIN`s, agregaciones complejas e integridad referencial estricta mediante llaves foráneas. |
| **Seguridad y despliegue** | Declarativa mediante `firestore.rules` y `storage.rules`; despliegue directo con `firebase deploy`. | Control total en código servidor, pero mayor responsabilidad en infraestructura, parches y certificados SSL. |
| **Dependencia de proveedor** | Alta dependencia del ecosistema Google Cloud y de sus límites/costos por lecturas y escrituras al escalar. | Alta portabilidad entre proveedores VPS/on-premise y costos más predecibles en esquemas relacionales estándar. |

**Balance general:** Para una aplicación administrativa ágil como el panel de barbería, Firebase redujo drásticamente el tiempo de implementación en autenticación, almacenamiento de archivos y sincronización en tiempo real, aunque exige disciplina al modelar documentos NoSQL y mantener las reglas de seguridad sincronizadas con el cliente.

---

## 7. Instalación y Despliegue

```bash
# 1. Instalar dependencias dentro de la carpeta del proyecto
npm install

# 2. Levantar servidor local de desarrollo (Vite)
npm run dev

# 3. Compilar versión de producción en dist/
npm run build

# 4. Desplegar en Firebase (Hosting, Firestore Rules y Storage Rules)
firebase deploy
```
