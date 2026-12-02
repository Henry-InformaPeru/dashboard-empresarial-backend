# Dashboard Empresarial — Backend (API REST)

API REST multiempresa desarrollada con **NestJS 12**, **TypeScript 6**, **TypeORM** y **PostgreSQL 16** bajo Arquitectura Hexagonal (Ecosistema Sulotec · Informa Perú).

## Módulos principales

- `auth`: autenticación JWT (HS256, vigencia 1 h), bcrypt costo 12 y revalidación viva en PostgreSQL por cada petición (`AccesoActualService`).
- `empresas`: directorio de empresas clientes y aprovisionamiento automático de su dashboard exclusivo.
- `dashboards` y `asignaciones`: catálogo de reportes y asignaciones Empresa ↔ Dashboard en transacciones `SERIALIZABLE`.
- `periodos`: extracción y sanitización estricta de `<iframe>` / URLs de Power BI y enlaces de descarga MEGA (`enlacesPeriodo.ts`).
- `usuarios`: administración de cuentas `ADMIN` (1) y `CLIENT` (2), política unificada de contraseñas de 12–72 caracteres complejos y protección contra auto-desactivación / auto-eliminación.
- `licencias`: integración opcional (fail-open) con el servicio común de Licencias de Sulotec (`GET /licencia`, `LicenciaInterceptor` y control transaccional de cupo de usuarios).
- `health`: `GET /health` con verificación `SELECT 1` sobre PostgreSQL.

## Controles de seguridad incorporados

- Cabeceras HTTP de seguridad mediante `helmet()` (`src/main.ts`).
- Limitación de tasa con `@nestjs/throttler` (120 req/min global y 10 req/min en `POST /auth/login`; `GET /health` exento).
- Validación fail-fast de entorno con Joi (`src/config/env.validation.ts`, exigiendo `JWT_SECRET` ≥ 32 caracteres).
- `ValidationPipe` global con `whitelist: true` y `forbidNonWhitelisted: true`.
- Aislamiento multiempresa mediante `RolesGuard`, `EmpresaGuard` y validaciones cruzadas en casos de uso.

## Variables de entorno

Copia `.env.example` a `.env` y completa los valores requeridos:

| Variable | Obligatoria | Descripción |
|---|---|---|
| `PORT` | No (`3100`) | Puerto HTTP del servidor NestJS. |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL` | Sí (`DB_PORT=5432`, `DB_SSL=false`) | Conexión a PostgreSQL 16. |
| `JWT_SECRET` | Sí (≥ 32 chars) | Clave secreta para firmar JWT HS256. |
| `JWT_EXPIRES_IN` | No (`1h`) | Vigencia fija de tokens emitidos (`1h`). |
| `CORS_ORIGIN` | No | Orígenes permitidos separados por coma. |
| `TRUST_PROXY` | No (`false`) | `true` detrás de Cloudflare Zero Trust / proxy inverso. |
| `LICENCIAS_URL`, `LICENCIAS_PRODUCTO`, `LICENCIAS_TOKEN`, `LICENCIAS_EMPRESAS` | No | Integración opcional con Licencias de Sulotec (vacío = apagado). |

## Comandos principales

```bash
# Instalar dependencias
npm ci

# Aplicar esquema SQL idempotente
psql -v ON_ERROR_STOP=1 -f db/schema.sql

# Crear o restablecer cuenta de administrador general
node --env-file=.env scripts/crear-admin.js admin.sulotec [--resetear]

# Desarrollo, pruebas y compilación
npm run start:dev
npm test
npm run lint
npm run build
```
