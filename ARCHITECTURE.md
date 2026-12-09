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
| Impresión | `Linking.openURL('rawbt:...')` (`src/services/ticketService.js`) | — | Tickets térmicos vía app Android **RawBT** |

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
- **Comandos de build:**
  ```bash
  npx eas-cli build --platform android --profile preview
  npx eas-cli build --platform android --profile production
  ```

---

## 3. Estructura de Carpetas

```text
├── App.js                        # Providers (Auth, Cart, Products) y navegación raíz
├── index.js                      # registerRootComponent(App)
├── app.json                      # Configuración Expo/EAS
├── eas.json                      # Perfiles de build en la nube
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
│   │   ├── sellerService.js      # Registro local de ventas, códigos y sincronización
│   │   ├── sellAndUdvProductsService.js
│   │   ├── updateUdvProductsService.js
│   │   └── ticketService.js      # Formateo de tickets RawBT (venta, corte, reportes)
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
- `clients (id, name, address, phone)`
- `sales (id, data, status)`
  - `status = 0`: pendiente de sincronizar con el backend.
  - `status = 1`: sincronizada exitosamente (`POST /api/sale`).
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
- **Pendiente — `sales.status` en `POST /api/sale` (`src/services/sellerService.js`):**
  - El servidor rechaza `status: null` (y Laravel convierte `""` a `null`). Actualmente se envía `status: 1` marcado con `TODO` hasta confirmar con el backend el valor definitivo esperado.
- **Pendiente — Refactor de tickets (`src/services/ticketService.js`):**
  - Pendiente para una etapa dedicada (limpiar bloques comentados y revisar formatos de impresión).
- **Pendiente — Escáner de códigos de barras:**
  - Retirado temporalmente (`expo-barcode-scanner` quedó deprecado en Expo 50+); cuando se retome, desarrollar desde cero sobre `expo-camera`.
