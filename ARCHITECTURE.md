# Arquitectura y Contexto Técnico — Arcox Ventas (`arcoxAPP`)

Documento de contexto actualizado de la aplicación móvil de punto de venta y ventas en ruta de **Distribuidora Arcox** (*Arcox Ventas*).

---

## 1. Stack y Entorno Actual

| Capa | Tecnología | Versión | Notas |
| :--- | :--- | :--- | :--- |
| Framework | **Expo (Managed Workflow)** | `^48.0.0` | Sin carpetas nativas `android/` ni `ios/` en el repo |
| Core | **React / React Native** | `18.2.0` / `0.71.8` | — |
| Navegación | `@react-navigation/native`, `native-stack`, `bottom-tabs` | v6 (`^6.x`) | Flujos `Auth`, `Home` (5 tabs) y `AdminReports` |
| UI & Iconos | Componentes propios (`src/components/ui/`), paleta (`src/theme/colors.js`), `@expo/vector-icons` | — | Sin dependencias legadas de UI |
| Estado | React Context (`AuthContext`, `CartContext`, `ProductsContext`) | — | Carrito y vendidos persistidos en `AsyncStorage` |
| Base local | `expo-sqlite` centralizado en `src/db/database.js` | `^11.1.1` | Base `arcox.db` (operación offline-first) |
| Imágenes | `expo-image` + caché en disco (`expo-file-system` / `imageCache.js`) | `~1.0.2` | Soporte offline para productos y categorías |
| Red | `axios` (`src/services/api.js`) + `@react-native-community/netinfo` | `^1.2.3` | Timeout de 15 s y host centralizado |
| Impresión | Bluetooth Classic nativo (`react-native-bluetooth-classic@1.60.0-rc.31` + ESC/POS en JS puro) | — | Font B/A configurable, logo raster `GS v 0` centrado, QR nativo `GS ( k` editable/desactivable, gestión en `Cuenta → Impresora Bluetooth` |

---

## 2. Compilación en la Nube (EAS Build)

El proyecto usa **Expo Managed Workflow**, por lo que EAS genera los proyectos nativos en la nube (*prebuild*) usando `app.json` y `eas.json`.

- **Identificador EAS (`app.json`):**
  - `expo.name`: `"Arcox Ventas"`
  - `expo.slug`: `"template-with-bottom-tabs-auth-flow"` *(se conserva para mantener vínculo con EAS)*
  - `expo.android.package`: `"com.kdnsty.authcontext"`
  - `expo.extra.eas.projectId`: `"496cf1c1-9ed4-4e29-ab68-59a2c20c3f1d"`
- **Perfiles en `eas.json`:**
  - `development`: Dev Client (`developmentClient: true`, distribución `internal`).
  - `preview`: Distribución `internal`, Android genera **APK** instalable (`"buildType": "apk"`).
  - `production`: Build de producción (Android AAB por defecto).
- **Comandos de build en EAS:**
  ```bash
  npx eas-cli build --platform android --profile preview
  npx eas-cli build --platform android --profile production
  ```
- **Alternativa rápida sin cola (GitHub Actions):**
  - Workflow manual en `.github/workflows/android-apk.yml` (*Actions → Build Android APK → Run workflow*), compila el APK en ~6–10 minutos en `ubuntu-latest` (Node 18 + JDK 11 + `expo prebuild` + `./gradlew assembleRelease`) y publica el `.apk` como artefacto descargable.

---

## 3. Estructura de Carpetas

```text
├── App.js                        # Providers (Auth, Cart, Products) y navegación raíz
├── index.js                      # registerRootComponent(App)
├── app.json                      # Configuración Expo/EAS (plugins expo-camera y withBluetoothClassic)
├── eas.json                      # Perfiles de build en la nube
├── plugins/
│   └── withBluetoothClassic.js   # Config Plugin: inyecta permisos Bluetooth Android 12+ en AndroidManifest.xml
├── src/
│   ├── theme/
│   │   └── colors.js             # Paleta visual unificada
│   ├── components/ui/
│   │   ├── AppButton.js          # Botón reutilizable (solid / outline / clear)
│   │   ├── AppInput.js           # Input reutilizable con iconos
│   │   └── AppCard.js            # Tarjeta reutilizable
│   ├── context/
│   │   ├── createDataContext.js  # Helper useReducer + Context
│   │   ├── AuthContext.js        # Login, signout y restauración de sesión (12h)
│   │   ├── CartContext.js        # Carrito persistido en AsyncStorage
│   │   └── ProductsContext.js    # Registro de productos vendidos en AsyncStorage
│   ├── db/
│   │   └── database.js           # ÚNICO módulo que accede a expo-sqlite (arcox.db)
│   ├── services/
│   │   ├── api.js                # Cliente Axios, API_HOST, authHeaders y getAssetUrl
│   │   ├── clientService.js      # Sincronización de clientes, parser QR y búsqueda rápida
│   │   ├── escposFormatter.js    # Font B/A, CP850, logo raster GS v 0 y QR nativo GS ( k
│   │   ├── printerService.js     # Gestión Bluetooth Classic (SPP), reconexión automática y configuración de ticket
│   │   ├── sellerService.js      # Registro local de ventas, códigos y sincronización
│   │   ├── sellAndUdvProductsService.js
│   │   ├── updateUdvProductsService.js
│   │   └── ticketService.js      # Formateo de tickets (venta, corte, reportes)
│   └── screens/
│       ├── Signin.js             # Login
│       ├── Categories.js         # Tab: Categorías
│       ├── Products.js           # Tab: Productos (offline + filtro + búsqueda)
│       ├── Profile.js            # Tab: Carrito (descuentos, efectivo, impresión RawBT)
│       ├── Sales.js              # Tab: Ventas (historial, estado y cancelación con stock)
│       ├── Account.js            # Tab: Cuenta (gastos, ventas pendientes, Cerrar Día)
│       ├── AdminReports.js       # Stack: Reportes protegidos y Cerrar Sesión
│       └── utils/imageCache.js   # Descarga/caché local de imágenes de productos
```

---

## 4. Modelo de Datos Local y Endpoints

### Tablas en SQLite (`arcox.db` vía `src/db/database.js`)
- `products (id, name, description, stock, barcode, price, image, category_id, category_name)`
- `categories (id, name, description, image)`
- `clients (id, name, business, address, phone, email)` *(campo `business` mapeado desde `business` / `bussiness` del backend; usado para búsqueda rápida y escaneo QR por ID)*
- `sales (id, data, status)`
  - `status = 0`: pendiente de sincronizar con el backend.
  - `status = 1`: sincronizada exitosamente (`POST /api/sale`, enviando `status: 'paid'` acorde al enum del backend y `client_id` opcional).
  - `status = 3`: cancelada localmente (restaura `products.stock` en transacción atómica).

### Endpoints REST (`http://www.distribuidoraarcox.com/api`)
- `POST /login` — Autenticación, devuelve token, vendedor, UDV y catálogo inicial.
- `GET /categories` — Categorías de productos.
- `GET /clients` — Catálogo de clientes.
- `POST /sale` — Envío de ventas pendientes durante **Cerrar Día**.

---

## 5. Puntos de Respaldo y Pendientes Conocidos

- **Respaldo previo a modernización:** tag Git `backup-sdk48-pre-modernizacion` (commit `fdd780a`).
- **Pendiente — Fase 4 (Actualización de Expo SDK):**
  - Requiere actualizar el entorno local de **Node `v16.17.0` → Node 20 LTS** (o usar `nvm-windows`).
  - Al subir a **Expo SDK 51/52+**, el cambio de `expo-sqlite` solo impacta internamente a `src/db/database.js`.
  - Si el backend sigue usando `http://`, agregar `expo-build-properties` (`android.usesCleartextTraffic: true`) o migrar `API_HOST` a `https://`.
- **Resuelto — `sales.status` en `POST /api/sale` (`src/services/sellerService.js`):**
  - Confirmado en la migración del backend (`enum('paid', 'pending', 'cancelled') default 'paid'`); ahora se envía `status: 'paid'` y `client_id` (`null` por defecto para venta anónima o ID del cliente identificado por QR/buscador).
- **Resuelto — Tickets e impresión Bluetooth (`src/services/ticketService.js`, `escposFormatter.js`, `printerService.js`):**
  - RawBT retirado; anchos dinámicos por tamaño de papel y fuente (Font B 42 cols / Font A 32 cols en 58 mm), logo D. Arcox centrado arriba y QR configurable al final del ticket de venta.
- **Pendiente — Escáner de productos por código de barras:**
  - `expo-camera` ya quedó integrado para QR de clientes (`ClientQrScannerModal.js`), lo que facilita agregar después un escáner de productos sobre el mismo módulo.
