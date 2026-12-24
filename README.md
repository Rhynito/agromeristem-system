# Agromeristem · Plataforma interna

Plataforma web para administrar Agromeristem, pensada para reemplazar poco a poco los archivos de Excel.
Diseño sencillo, letra grande opcional y modo claro/oscuro, para que la use cualquier persona de la familia.

## Qué incluye

| Sección | Qué hace |
|---|---|
| **Inicio** | Resumen con números y gráficos de todo: personal, nómina, plantas, máquinas, finanzas y pendientes. |
| **Haciendas** | Lista de haciendas. Dentro de cada una: **Personal**, **Asistencia semanal** (qué labor hizo cada persona cada día), **Nómina** (se calcula sola con la asistencia; extras, descuentos, marcar pagado, subir comprobante y pasarla a Finanzas) e **Inventario de plantas** (entradas, salidas, descartes, enfermas y mutaciones con descripción; gráficos y PDF). |
| **Maquinaria** | Máquinas propias y alquiladas con su **hoja semanal** (horas, trabajo, cliente, gasolina, comida del operador, pagos adicionales) y PDF semanal o mensual. **Trabajos y precios**: tipos de trabajo, lo que cobra cada proveedor y **precios especiales por cliente**. **Órdenes de trabajo** con precio automático; al marcarla “cobrada” se registra el ingreso. |
| **Finanzas** | Movimientos de ingresos y gastos con categorías y archivo adjunto, **importación de facturas del SRI** (XML o reporte TXT de comprobantes recibidos) y **del banco** (CSV o Excel .xlsx), gráficos por mes y por categoría. |
| **Contactos** | Clientes y proveedores con formulario simple. Los proveedores de facturas del SRI se crean solos. |
| **Calendario** | Entregas, pagos programados, mantenimientos y fechas de entrega de las órdenes. |
| **Ajustes** | Labores (lista editable con color, pago por hora o por día y valor), categorías, usuarios administradores y “Mi cuenta” (tamaño de letra y tema por usuario). |

## Tecnología

- **Next.js 15** (React 19, TypeScript) — una sola aplicación Node.js.
- **MySQL** con Drizzle ORM (las migraciones están en `drizzle/` y se aplican solas al arrancar).
- Gráficos con Recharts; PDFs generados en el navegador con jsPDF.
- Sesiones firmadas (cookie segura, 30 días) y contraseñas con bcrypt. Solo cuentas de administrador por ahora.

## Probar en tu computadora

```bash
npm install
cp .env.example .env        # y completa DATABASE_URL y AUTH_SECRET
npm run db:seed             # labores, categorías y tipos de trabajo iniciales
npm run admin:create -- "David Andrade" tu@correo.com "una-clave-segura"
npm run dev                 # abre http://localhost:3000
```

Para ver la plataforma con datos de ejemplo usa `npm run db:seed -- --demo` en una base de pruebas (crea `demo@agromeristem.com` / `demo12345`). **No lo uses en la base real.**

## Publicar en Hostinger (Business Hosting) en `admin.agromeristem.com`

1. **Base de datos**: hPanel › Bases de datos › MySQL › crea una base y un usuario. Anota nombre, usuario y clave.
2. **Subdominio**: hPanel › Dominios › Subdominios › crea `admin` en `agromeristem.com`.
3. **App Node.js**: hPanel › Sitios web › Agregar sitio › *Node.js App* sobre `admin.agromeristem.com`, conectando este repositorio de GitHub (o subiendo el código).
   - Versión de Node: 20 o 22
   - Comando de build: `npm run build` · Comando de inicio: `npm start`
4. **Variables de entorno** (en la configuración de la app):
   - `DATABASE_URL=mysql://USUARIO:CLAVE@localhost:3306/BASE`
   - `AUTH_SECRET=` una clave larga al azar (`openssl rand -base64 48`)
   - `UPLOAD_DIR=` una carpeta **fuera** de la carpeta de la app, p. ej. `/home/uXXXXXXX/agromeristem-archivos`, para que los archivos subidos no se borren al volver a publicar.
   - `COMPANY_RUC=` el RUC de Agromeristem (para clasificar facturas emitidas/recibidas).
5. Despliega. Al arrancar, la app crea las tablas sola. Luego, por SSH (hPanel › Avanzado › Acceso SSH), dentro de la carpeta de la app:
   ```bash
   npm run db:seed
   npm run admin:create -- "Nombre" correo@dominio.com "clave-segura"
   ```
6. Activa el **SSL** gratuito para el subdominio (hPanel › Seguridad › SSL).

Los nombres exactos de los menús de hPanel pueden variar un poco.

### Respaldos
Todo vive en la base MySQL y en la carpeta `UPLOAD_DIR`. Hostinger hace respaldos automáticos; además conviene exportar la base cada semana (hPanel › Bases de datos › phpMyAdmin › Exportar).

## Archivos y Google Drive
Los comprobantes, fotos y XML se guardan en el servidor (`UPLOAD_DIR`). Opcionalmente también se suben a una carpeta de Google Drive: ver [docs/google-drive.md](docs/google-drive.md).

## Estructura
```
src/app/(app)/      pantallas (haciendas, maquinaria, finanzas, calendario, ajustes…)
src/app/login/      ingreso
src/db/schema.ts    tablas de la base de datos
src/lib/            sesiones, formatos, fechas, SRI, PDF, archivos, Drive
src/components/     piezas visuales reutilizables (tarjetas, gráficos, menú)
drizzle/            migraciones SQL
scripts/            seed, crear administrador, migrar
```

Para cambiar la base de datos: edita `src/db/schema.ts`, ejecuta `npm run db:generate` y sube la nueva migración junto con el código.
