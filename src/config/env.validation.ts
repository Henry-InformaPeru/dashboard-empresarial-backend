import * as Joi from 'joi';

export const envValidationSchema = Joi.object({
  PORT: Joi.number().port().default(3100),

  DB_HOST: Joi.string().required(),
  DB_PORT: Joi.number().port().default(5432),
  DB_NAME: Joi.string().required(),
  DB_USER: Joi.string().required(),
  DB_PASSWORD: Joi.string().required(),

  DB_SSL: Joi.boolean().default(false),

  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRES_IN: Joi.string().valid('1h').default('1h'),

  // Direcciones de la web que pueden llamar a la API, separadas por coma. Vacío = cualquiera (solo desarrollo).
  CORS_ORIGIN: Joi.string().allow('').default(''),
  // Detrás del túnel de Cloudflare hay un proxy: true para leer bien la IP del cliente
  TRUST_PROXY: Joi.boolean().default(false),

  // Cookies HttpOnly (Fase 2). COOKIE_SECURE vacío = automático (true si NODE_ENV=production o TRUST_PROXY=true)
  COOKIE_SECURE: Joi.boolean().optional(),
  COOKIE_SAME_SITE: Joi.string().valid('lax', 'strict', 'none').default('lax'),
  COOKIE_DOMAIN: Joi.string().allow('').default(''),

  // MFA TOTP (RFC 6238). Si MFA_ENCRYPTION_KEY está vacío, se deriva una clave AES-256 desde JWT_SECRET
  MFA_ENCRYPTION_KEY: Joi.string().allow('').default(''),
  MFA_ISSUER: Joi.string().default('Dashboard Empresarial Sulotec'),

  // Licencias de Sulotec (servicio común). LICENCIAS_TOKEN vacío = licencias apagadas: todo funciona como siempre.
  LICENCIAS_URL: Joi.string().allow('').default(''),
  LICENCIAS_PRODUCTO: Joi.string().allow('').default(''),
  LICENCIAS_TOKEN: Joi.string().allow('').default(''),
  // id_empresa=UUID de Keycloak de cada empresa, separados por coma (mientras el producto no guarde el UUID en su base)
  LICENCIAS_EMPRESAS: Joi.string().allow('').default(''),
});
