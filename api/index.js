"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// backend/dist/config/env.js
var require_env = __commonJS({
  "backend/dist/config/env.js"(exports2) {
    "use strict";
    var __importDefault = exports2 && exports2.__importDefault || function(mod) {
      return mod && mod.__esModule ? mod : { "default": mod };
    };
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.env = void 0;
    var dotenv_1 = __importDefault(require("dotenv"));
    var path_1 = __importDefault(require("path"));
    dotenv_1.default.config({ path: path_1.default.resolve(process.cwd(), ".env") });
    var DEFAULT_PROD_ORIGINS = ["https://hazribook-app.vercel.app"];
    function parseCorsOrigins(raw, isProd) {
      const trimmed = (raw ?? "").trim();
      if (!trimmed || trimmed === "*") {
        return isProd ? DEFAULT_PROD_ORIGINS : true;
      }
      const list = trimmed.split(",").map((s) => s.trim()).filter((s) => s && s !== "*");
      if (list.length === 0) {
        return isProd ? DEFAULT_PROD_ORIGINS : true;
      }
      return list;
    }
    exports2.env = {
      nodeEnv: process.env.NODE_ENV ?? "development",
      isProd: process.env.NODE_ENV === "production",
      port: Number(process.env.PORT ?? 4e3),
      corsOrigin: process.env.CORS_ORIGIN ?? "",
      corsAllowedOrigins: parseCorsOrigins(process.env.CORS_ORIGIN, process.env.NODE_ENV === "production"),
      databaseUrl: (process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_PRISMA_URL || process.env.POSTGRES_URL_NON_POOLING || "").trim(),
      pgCaCert: (process.env.PG_CA_CERT ?? "").replace(/\\n/g, "\n").trim(),
      pgSslRejectUnauthorized: process.env.PG_SSL_REJECT_UNAUTHORIZED !== void 0 ? process.env.PG_SSL_REJECT_UNAUTHORIZED.toLowerCase() !== "false" : Boolean((process.env.PG_CA_CERT ?? "").trim()),
      pgliteDataDir: process.env.PGLITE_DATA_DIR ?? "./.local-pgdata",
      runMigrationsOnStart: (process.env.RUN_MIGRATIONS_ON_START ?? "true").toLowerCase() === "true",
      jwtAccessSecret: process.env.JWT_ACCESS_SECRET && process.env.JWT_ACCESS_SECRET.length >= 16 ? process.env.JWT_ACCESS_SECRET : "hazribook-dev-only-jwt-secret-change-in-production-2026",
      jwtAccessTtlSeconds: Number(process.env.JWT_ACCESS_TTL_SECONDS ?? 900),
      refreshTokenTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 1),
      googleClientId: (process.env.GOOGLE_CLIENT_ID ?? "").trim(),
      fieldEncryptionKey: process.env.FIELD_ENCRYPTION_KEY && process.env.FIELD_ENCRYPTION_KEY.length >= 16 ? process.env.FIELD_ENCRYPTION_KEY : "hazribook-dev-only-encryption-key-change-in-prod",
      rateLimitAuthPerMin: Number(process.env.RATE_LIMIT_AUTH_PER_MIN ?? 10),
      rateLimitApiPerMin: Number(process.env.RATE_LIMIT_API_PER_MIN ?? 120),
      minAppVersion: process.env.MIN_APP_VERSION ?? "1.0.0",
      latestAppVersion: process.env.LATEST_APP_VERSION ?? "1.0.0",
      appJoinBaseUrl: (process.env.APP_JOIN_BASE_URL ?? "https://hazribook-app.vercel.app/join").replace(/\/$/, "")
    };
    if (exports2.env.isProd) {
      if (!exports2.env.databaseUrl) {
        throw new Error("DATABASE_URL is required in production");
      }
      if (exports2.env.jwtAccessSecret.includes("dev-only")) {
        throw new Error("JWT_ACCESS_SECRET must be set to a strong secret in production");
      }
      if (exports2.env.fieldEncryptionKey.includes("dev-only")) {
        throw new Error("FIELD_ENCRYPTION_KEY must be set to a strong secret in production");
      }
    }
  }
});

// backend/dist/db/client.js
var require_client = __commonJS({
  "backend/dist/db/client.js"(exports2) {
    "use strict";
    var __createBinding = exports2 && exports2.__createBinding || (Object.create ? (function(o, m, k, k2) {
      if (k2 === void 0) k2 = k;
      var desc = Object.getOwnPropertyDescriptor(m, k);
      if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
        desc = { enumerable: true, get: function() {
          return m[k];
        } };
      }
      Object.defineProperty(o, k2, desc);
    }) : (function(o, m, k, k2) {
      if (k2 === void 0) k2 = k;
      o[k2] = m[k];
    }));
    var __setModuleDefault = exports2 && exports2.__setModuleDefault || (Object.create ? (function(o, v) {
      Object.defineProperty(o, "default", { enumerable: true, value: v });
    }) : function(o, v) {
      o["default"] = v;
    });
    var __importStar = exports2 && exports2.__importStar || /* @__PURE__ */ (function() {
      var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function(o2) {
          var ar = [];
          for (var k in o2) if (Object.prototype.hasOwnProperty.call(o2, k)) ar[ar.length] = k;
          return ar;
        };
        return ownKeys(o);
      };
      return function(mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) {
          for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        }
        __setModuleDefault(result, mod);
        return result;
      };
    })();
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.createPgClient = createPgClient;
    exports2.createPgliteClient = createPgliteClient;
    exports2.initDb = initDb;
    exports2.setDb = setDb;
    exports2.getDb = getDb;
    exports2.hasDb = hasDb;
    var pg_1 = require("pg");
    var env_1 = require_env();
    var activeDb = null;
    var warnedInsecureSsl = false;
    function createPgClient(connectionString) {
      const isLocal = connectionString.includes("localhost") || connectionString.includes("127.0.0.1");
      let cleanConn = connectionString;
      if (!isLocal) {
        try {
          const u = new URL(connectionString);
          u.searchParams.delete("sslmode");
          cleanConn = u.toString();
        } catch {
          cleanConn = connectionString;
        }
      }
      let sslConfig;
      if (!isLocal) {
        if (env_1.env.pgCaCert) {
          sslConfig = { rejectUnauthorized: true, ca: env_1.env.pgCaCert };
        } else if (env_1.env.pgSslRejectUnauthorized) {
          sslConfig = { rejectUnauthorized: true };
        } else {
          if (!warnedInsecureSsl && env_1.env.isProd) {
            warnedInsecureSsl = true;
            console.warn("[db] PG_CA_CERT is not set; TLS cert verification is relaxed for pooler compatibility. Set PG_CA_CERT in production to pin Supabase CA.");
          }
          sslConfig = { rejectUnauthorized: false };
        }
      }
      const pool = new pg_1.Pool({
        connectionString: cleanConn,
        max: process.env.VERCEL ? 3 : 10,
        idleTimeoutMillis: process.env.VERCEL ? 1e4 : 3e4,
        connectionTimeoutMillis: 1e4,
        ssl: sslConfig
      });
      return {
        kind: "pg",
        async query(sql, params = []) {
          const result = await pool.query(sql, params);
          return { rows: result.rows, rowCount: result.rowCount ?? result.rows.length };
        },
        async exec(sql) {
          await pool.query(sql);
        },
        async transaction(fn) {
          const client = await pool.connect();
          try {
            await client.query("BEGIN");
            const tx = {
              async query(sql, params = []) {
                const res = await client.query(sql, params);
                return { rows: res.rows, rowCount: res.rowCount ?? res.rows.length };
              },
              async exec(sql) {
                await client.query(sql);
              }
            };
            const out = await fn(tx);
            await client.query("COMMIT");
            return out;
          } catch (err) {
            await client.query("ROLLBACK");
            throw err;
          } finally {
            client.release();
          }
        },
        async close() {
          await pool.end();
        }
      };
    }
    async function createPgliteClient(dataDir) {
      const { PGlite } = await Promise.resolve().then(() => __importStar(require("@electric-sql/pglite")));
      const db = dataDir ? new PGlite(dataDir) : new PGlite();
      await db.waitReady;
      return {
        kind: "pglite",
        async query(sql, params = []) {
          const res = await db.query(sql, params);
          return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
        },
        async exec(sql) {
          await db.exec(sql);
        },
        async transaction(fn) {
          return db.transaction(async (rawTx) => {
            const tx = {
              async query(sql, params = []) {
                const res = await rawTx.query(sql, params);
                return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
              },
              async exec(sql) {
                await rawTx.exec(sql);
              }
            };
            return fn(tx);
          });
        },
        async close() {
          await db.close();
        }
      };
    }
    async function initDb(customClient) {
      if (customClient) {
        activeDb = customClient;
        return activeDb;
      }
      if (env_1.env.databaseUrl) {
        activeDb = createPgClient(env_1.env.databaseUrl);
      } else {
        activeDb = await createPgliteClient(env_1.env.pgliteDataDir);
      }
      return activeDb;
    }
    function setDb(client) {
      activeDb = client;
    }
    function getDb() {
      if (!activeDb) {
        throw new Error("Database has not been initialized. Call initDb() first.");
      }
      return activeDb;
    }
    function hasDb() {
      return Boolean(activeDb);
    }
  }
});

// backend/dist/lib/errors.js
var require_errors = __commonJS({
  "backend/dist/lib/errors.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.AppError = void 0;
    var AppError = class _AppError extends Error {
      statusCode;
      code;
      details;
      constructor(statusCode, code, message, details = {}) {
        super(message);
        this.name = "AppError";
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
      }
      static badRequest(code, message, details = {}) {
        return new _AppError(400, code, message, details);
      }
      static unauthorized(code = "UNAUTHORIZED", message = "Authentication required") {
        return new _AppError(401, code, message);
      }
      static forbidden(code = "FORBIDDEN", message = "You do not have permission for this action") {
        return new _AppError(403, code, message);
      }
      static notFound(code = "NOT_FOUND", message = "Resource not found") {
        return new _AppError(404, code, message);
      }
      static conflict(code, message, details = {}) {
        return new _AppError(409, code, message, details);
      }
      static unprocessable(code, message, details = {}) {
        return new _AppError(422, code, message, details);
      }
      static tooManyRequests(code = "RATE_LIMITED", message = "Too many requests, please wait") {
        return new _AppError(429, code, message);
      }
    };
    exports2.AppError = AppError;
  }
});

// backend/dist/lib/rateLimit.js
var require_rateLimit = __commonJS({
  "backend/dist/lib/rateLimit.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.SlidingWindowRateLimiter = void 0;
    exports2.rateLimitMiddleware = rateLimitMiddleware;
    exports2.dbRateLimitMiddleware = dbRateLimitMiddleware;
    var errors_1 = require_errors();
    var client_1 = require_client();
    var SlidingWindowRateLimiter = class {
      maxRequests;
      windowMs;
      buckets = /* @__PURE__ */ new Map();
      lastCleanup = Date.now();
      constructor(maxRequests, windowMs) {
        this.maxRequests = maxRequests;
        this.windowMs = windowMs;
      }
      check(key, now = Date.now()) {
        if (now - this.lastCleanup > this.windowMs) {
          this.cleanup(now);
        }
        const cutoff = now - this.windowMs;
        const bucket = this.buckets.get(key) ?? { timestamps: [] };
        bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);
        if (bucket.timestamps.length >= this.maxRequests) {
          const oldest = bucket.timestamps[0];
          const retryAfterSeconds = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1e3));
          this.buckets.set(key, bucket);
          return { allowed: false, retryAfterSeconds };
        }
        bucket.timestamps.push(now);
        this.buckets.set(key, bucket);
        return { allowed: true, retryAfterSeconds: 0 };
      }
      cleanup(now) {
        const cutoff = now - this.windowMs;
        for (const [k, v] of this.buckets.entries()) {
          const remaining = v.timestamps.filter((ts) => ts > cutoff);
          if (remaining.length === 0) {
            this.buckets.delete(k);
          } else {
            v.timestamps = remaining;
          }
        }
        this.lastCleanup = now;
      }
      reset() {
        this.buckets.clear();
      }
    };
    exports2.SlidingWindowRateLimiter = SlidingWindowRateLimiter;
    function rateLimitMiddleware(limiter, keyFn) {
      return (req, res, next) => {
        const { allowed, retryAfterSeconds } = limiter.check(keyFn(req));
        if (!allowed) {
          res.setHeader("Retry-After", String(retryAfterSeconds));
          return next(errors_1.AppError.tooManyRequests("RATE_LIMITED", `Too many requests. Please try again in ${retryAfterSeconds} seconds.`));
        }
        next();
      };
    }
    function dbRateLimitMiddleware(opts) {
      const memFallback = new SlidingWindowRateLimiter(opts.maxRequests, opts.windowMs);
      const windowSeconds = Math.max(1, Math.ceil(opts.windowMs / 1e3));
      return async (req, res, next) => {
        const rawKey = `${opts.name}:${opts.keyFn(req)}`.slice(0, 200);
        if (!(0, client_1.hasDb)()) {
          const r = memFallback.check(rawKey);
          if (!r.allowed) {
            res.setHeader("Retry-After", String(r.retryAfterSeconds));
            return next(errors_1.AppError.tooManyRequests("RATE_LIMITED", `Too many requests. Please try again in ${r.retryAfterSeconds} seconds.`));
          }
          return next();
        }
        try {
          const db = (0, client_1.getDb)();
          const result = await db.query(`insert into rate_limit_buckets (bucket_key, window_start, count, updated_at)
         values ($1, now(), 1, now())
         on conflict (bucket_key) do update
         set count = case
               when rate_limit_buckets.window_start + ($2::text || ' seconds')::interval <= now()
                 then 1
               else rate_limit_buckets.count + 1
             end,
             window_start = case
               when rate_limit_buckets.window_start + ($2::text || ' seconds')::interval <= now()
                 then now()
               else rate_limit_buckets.window_start
             end,
             updated_at = now()
         returning count, window_start`, [rawKey, String(windowSeconds)]);
          const row = result.rows[0];
          if (row && Number(row.count) > opts.maxRequests) {
            const ws = new Date(row.window_start).getTime();
            const retryAfterSeconds = Math.max(1, Math.ceil((ws + opts.windowMs - Date.now()) / 1e3));
            res.setHeader("Retry-After", String(retryAfterSeconds));
            return next(errors_1.AppError.tooManyRequests("RATE_LIMITED", `Too many requests. Please try again in ${retryAfterSeconds} seconds.`));
          }
          if (Math.random() < 0.01) {
            void db.query(`delete from rate_limit_buckets where updated_at < now() - interval '1 hour'`).catch(() => {
            });
          }
          return next();
        } catch {
          const r = memFallback.check(rawKey);
          if (!r.allowed) {
            res.setHeader("Retry-After", String(r.retryAfterSeconds));
            return next(errors_1.AppError.tooManyRequests("RATE_LIMITED", `Too many requests. Please try again in ${r.retryAfterSeconds} seconds.`));
          }
          return next();
        }
      };
    }
  }
});

// backend/dist/middleware/errorHandler.js
var require_errorHandler = __commonJS({
  "backend/dist/middleware/errorHandler.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.notFoundHandler = notFoundHandler;
    exports2.errorHandler = errorHandler;
    var errors_1 = require_errors();
    var env_1 = require_env();
    function notFoundHandler(_req, res) {
      res.status(404).json({
        error: {
          code: "ROUTE_NOT_FOUND",
          message: "API route not found.",
          details: {}
        }
      });
    }
    function errorHandler(err, _req, res, _next) {
      if (err instanceof errors_1.AppError) {
        return res.status(err.statusCode).json({
          error: {
            code: err.code,
            message: err.message,
            details: err.details
          }
        });
      }
      const pgCode = err?.code;
      if (pgCode === "23505") {
        return res.status(409).json({
          error: {
            code: "DUPLICATE_RECORD",
            message: "A record with the same unique value already exists.",
            details: {}
          }
        });
      }
      if (pgCode === "23503") {
        return res.status(422).json({
          error: {
            code: "INVALID_REFERENCE",
            message: "Referenced record does not exist.",
            details: {}
          }
        });
      }
      if (pgCode === "22P02") {
        return res.status(400).json({
          error: {
            code: "INVALID_INPUT_FORMAT",
            message: "Invalid ID or field format.",
            details: {}
          }
        });
      }
      console.error("[error]", err instanceof Error ? err.message : "Unknown error");
      return res.status(500).json({
        error: {
          code: "INTERNAL_ERROR",
          message: env_1.env.isProd ? "Something went wrong. Your saved data is safe." : err instanceof Error ? err.message : "Internal server error",
          details: {}
        }
      });
    }
  }
});

// backend/dist/lib/crypto.js
var require_crypto = __commonJS({
  "backend/dist/lib/crypto.js"(exports2) {
    "use strict";
    var __importDefault = exports2 && exports2.__importDefault || function(mod) {
      return mod && mod.__esModule ? mod : { "default": mod };
    };
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.hashPassword = hashPassword;
    exports2.hashPasswordAsync = hashPasswordAsync;
    exports2.verifyPassword = verifyPassword;
    exports2.verifyPasswordAsync = verifyPasswordAsync;
    exports2.dummyPasswordVerify = dummyPasswordVerify;
    exports2.sha256 = sha256;
    exports2.generateOpaqueToken = generateOpaqueToken;
    exports2.newId = newId;
    exports2.generateInviteCode = generateInviteCode;
    exports2.generateRecoveryCodeUniform = generateRecoveryCodeUniform;
    exports2.encryptField = encryptField;
    exports2.decryptField = decryptField;
    exports2.extractLast4 = extractLast4;
    var crypto_1 = __importDefault(require("crypto"));
    var util_1 = require("util");
    var env_1 = require_env();
    var scryptAsync = (0, util_1.promisify)(crypto_1.default.scrypt);
    function hashPassword(password) {
      const salt = crypto_1.default.randomBytes(16).toString("hex");
      const derived = crypto_1.default.scryptSync(password, salt, 64).toString("hex");
      return `${salt}:${derived}`;
    }
    async function hashPasswordAsync(password) {
      const salt = crypto_1.default.randomBytes(16).toString("hex");
      const derived = (await scryptAsync(password, salt, 64)).toString("hex");
      return `${salt}:${derived}`;
    }
    function verifyPassword(password, storedHash) {
      if (!storedHash || !storedHash.includes(":"))
        return false;
      const [salt, keyHex] = storedHash.split(":");
      if (!salt || !keyHex)
        return false;
      const expected = Buffer.from(keyHex, "hex");
      const actual = crypto_1.default.scryptSync(password, salt, expected.length);
      if (expected.length !== actual.length)
        return false;
      return crypto_1.default.timingSafeEqual(expected, actual);
    }
    async function verifyPasswordAsync(password, storedHash) {
      if (!storedHash || !storedHash.includes(":"))
        return false;
      const [salt, keyHex] = storedHash.split(":");
      if (!salt || !keyHex)
        return false;
      const expected = Buffer.from(keyHex, "hex");
      const actual = await scryptAsync(password, salt, expected.length);
      if (expected.length !== actual.length)
        return false;
      return crypto_1.default.timingSafeEqual(expected, actual);
    }
    var DUMMY_SCRYPT_HASH = hashPassword("hazribook-timing-equalization-dummy");
    async function dummyPasswordVerify(password) {
      await verifyPasswordAsync(password, DUMMY_SCRYPT_HASH);
    }
    function sha256(value) {
      return crypto_1.default.createHash("sha256").update(value).digest("hex");
    }
    function generateOpaqueToken(bytes = 48) {
      return crypto_1.default.randomBytes(bytes).toString("base64url");
    }
    function newId() {
      return crypto_1.default.randomUUID();
    }
    var INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    function generateInviteCode(length = 6) {
      let out = "";
      for (let i = 0; i < length; i++) {
        out += INVITE_ALPHABET[crypto_1.default.randomInt(0, INVITE_ALPHABET.length)];
      }
      return out;
    }
    var RECOVERY_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    function generateRecoveryCodeUniform() {
      let out = "";
      for (let i = 0; i < 8; i++) {
        out += RECOVERY_ALPHABET[crypto_1.default.randomInt(0, RECOVERY_ALPHABET.length)];
      }
      return `${out.slice(0, 4)}-${out.slice(4, 8)}`;
    }
    function getEncKeyV1() {
      return Buffer.from(crypto_1.default.hkdfSync("sha256", Buffer.from(env_1.env.fieldEncryptionKey, "utf8"), Buffer.from("hazribook-field-enc-salt-v1", "utf8"), Buffer.from("aes-256-gcm-field-key", "utf8"), 32));
    }
    function getLegacyEncKey() {
      return crypto_1.default.createHash("sha256").update(env_1.env.fieldEncryptionKey).digest();
    }
    function encryptField(plainText) {
      if (!plainText)
        return null;
      const iv = crypto_1.default.randomBytes(12);
      const cipher = crypto_1.default.createCipheriv("aes-256-gcm", getEncKeyV1(), iv);
      const enc = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
      const tag = cipher.getAuthTag();
      return `v1:${iv.toString("base64")}.${tag.toString("base64")}.${enc.toString("base64")}`;
    }
    function decryptField(encrypted) {
      if (!encrypted)
        return null;
      try {
        const isV1 = encrypted.startsWith("v1:");
        const payload = isV1 ? encrypted.slice(3) : encrypted;
        const parts = payload.split(".");
        if (parts.length !== 3)
          return null;
        const [ivB64, tagB64, dataB64] = parts;
        const key = isV1 ? getEncKeyV1() : getLegacyEncKey();
        const decipher = crypto_1.default.createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64"));
        decipher.setAuthTag(Buffer.from(tagB64, "base64"));
        const plain = Buffer.concat([
          decipher.update(Buffer.from(dataB64, "base64")),
          decipher.final()
        ]);
        return plain.toString("utf8");
      } catch {
        return null;
      }
    }
    function extractLast4(raw) {
      if (!raw)
        return null;
      const cleaned = raw.replace(/\s+/g, "");
      if (!cleaned)
        return null;
      return cleaned.slice(-4);
    }
  }
});

// backend/dist/lib/jwt.js
var require_jwt = __commonJS({
  "backend/dist/lib/jwt.js"(exports2) {
    "use strict";
    var __importDefault = exports2 && exports2.__importDefault || function(mod) {
      return mod && mod.__esModule ? mod : { "default": mod };
    };
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.signAccessToken = signAccessToken;
    exports2.verifyAccessToken = verifyAccessToken;
    var jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
    var env_1 = require_env();
    function signAccessToken(payload) {
      const token = jsonwebtoken_1.default.sign(payload, env_1.env.jwtAccessSecret, {
        algorithm: "HS256",
        expiresIn: env_1.env.jwtAccessTtlSeconds,
        issuer: "hazribook-api"
      });
      return { token, expiresIn: env_1.env.jwtAccessTtlSeconds };
    }
    function verifyAccessToken(token) {
      const decoded = jsonwebtoken_1.default.verify(token, env_1.env.jwtAccessSecret, {
        algorithms: ["HS256"],
        issuer: "hazribook-api"
      });
      if (!decoded.sub || !decoded.org_id || !decoded.role) {
        throw new Error("Malformed access token");
      }
      return {
        sub: String(decoded.sub),
        org_id: String(decoded.org_id),
        role: decoded.role,
        dev: decoded.dev ? String(decoded.dev) : void 0
      };
    }
  }
});

// backend/dist/lib/phone.js
var require_phone = __commonJS({
  "backend/dist/lib/phone.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.normalizeIndianPhone = normalizeIndianPhone;
    exports2.isValidIndianPhone = isValidIndianPhone;
    var errors_1 = require_errors();
    function normalizeIndianPhone(raw) {
      const digits = raw.replace(/\D/g, "");
      let local10 = "";
      if (digits.length === 10) {
        local10 = digits;
      } else if (digits.length === 11 && digits.startsWith("0")) {
        local10 = digits.slice(1);
      } else if (digits.length === 12 && digits.startsWith("91")) {
        local10 = digits.slice(2);
      } else {
        throw errors_1.AppError.badRequest("INVALID_PHONE", "Enter a valid 10-digit Indian mobile number (+91).");
      }
      if (!/^[6-9]\d{9}$/.test(local10)) {
        throw errors_1.AppError.badRequest("INVALID_PHONE", "Indian mobile number must start with 6, 7, 8, or 9.");
      }
      return `+91${local10}`;
    }
    function isValidIndianPhone(raw) {
      try {
        normalizeIndianPhone(raw);
        return true;
      } catch {
        return false;
      }
    }
  }
});

// backend/dist/middleware/validate.js
var require_validate = __commonJS({
  "backend/dist/middleware/validate.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.validateBody = validateBody;
    exports2.isUuid = isUuid;
    exports2.validateUuidParam = validateUuidParam;
    var errors_1 = require_errors();
    function validateBody(schema) {
      return (req, _res, next) => {
        const parsed = schema.safeParse(req.body);
        if (!parsed.success) {
          return next(errors_1.AppError.badRequest("VALIDATION_ERROR", "Invalid request body", {
            issues: parsed.error.issues.map((i) => ({
              path: i.path.join("."),
              message: i.message
            }))
          }));
        }
        req.body = parsed.data;
        next();
      };
    }
    var UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    function isUuid(val) {
      return typeof val === "string" && UUID_REGEX.test(val);
    }
    function validateUuidParam(paramName = "id") {
      return (req, _res, next) => {
        const val = req.params[paramName];
        if (!isUuid(val)) {
          return next(errors_1.AppError.badRequest("INVALID_ID", `Invalid UUID for parameter '${paramName}'.`));
        }
        next();
      };
    }
  }
});

// backend/dist/lib/rbac.js
var require_rbac = __commonJS({
  "backend/dist/lib/rbac.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.getPermissions = getPermissions;
    function getPermissions(role, munshiCanViewRates = false) {
      switch (role) {
        case "owner":
          return {
            canMarkAttendance: true,
            canViewRatesAndBalances: true,
            canAddWorker: true,
            canRecordMoney: true,
            canEditLockedEntries: true,
            canManageSettlements: true,
            canGenerateReports: true,
            canSoftDelete: true,
            canManageUsersAndSites: true,
            canViewAudit: true,
            canLockAttendanceDay: true
          };
        case "munshi":
          return {
            canMarkAttendance: true,
            canViewRatesAndBalances: munshiCanViewRates,
            canAddWorker: false,
            // Owner approves (or V2 request)
            canRecordMoney: false,
            // Owner/Accountant only
            canEditLockedEntries: false,
            canManageSettlements: false,
            canGenerateReports: true,
            // Own sites only
            canSoftDelete: false,
            canManageUsersAndSites: false,
            canViewAudit: false,
            canLockAttendanceDay: false
          };
        case "accountant":
          return {
            canMarkAttendance: false,
            // View only
            canViewRatesAndBalances: true,
            canAddWorker: true,
            canRecordMoney: true,
            canEditLockedEntries: false,
            canManageSettlements: true,
            canGenerateReports: true,
            canSoftDelete: false,
            canManageUsersAndSites: false,
            canViewAudit: true,
            canLockAttendanceDay: false
          };
      }
    }
  }
});

// backend/dist/lib/idempotency.js
var require_idempotency = __commonJS({
  "backend/dist/lib/idempotency.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.idempotencyMiddleware = idempotencyMiddleware;
    var client_1 = require_client();
    var crypto_1 = require_crypto();
    var errors_1 = require_errors();
    var MAX_IDEM_KEY_LENGTH = 128;
    function idempotencyMiddleware() {
      return async (req, res, next) => {
        if (req.method !== "POST" && req.method !== "PUT")
          return next();
        const idemKey = req.header("Idempotency-Key")?.trim();
        if (!idemKey || !req.auth)
          return next();
        if (idemKey.length > MAX_IDEM_KEY_LENGTH) {
          return next(errors_1.AppError.badRequest("INVALID_IDEMPOTENCY_KEY", `Idempotency-Key must be at most ${MAX_IDEM_KEY_LENGTH} characters.`));
        }
        const requestHash = (0, crypto_1.sha256)(JSON.stringify({
          m: req.method,
          p: req.originalUrl,
          b: req.body ?? null
        }));
        try {
          const db = (0, client_1.getDb)();
          const existing = await db.query(`select status_code, response_body, request_hash
         from idempotency_keys
         where org_id = $1 and user_id = $2 and idem_key = $3`, [req.auth.orgId, req.auth.userId, idemKey]);
          if (existing.rows.length > 0) {
            const cached = existing.rows[0];
            if (cached.request_hash && cached.request_hash !== requestHash) {
              return next(errors_1.AppError.conflict("IDEMPOTENCY_CONFLICT", "This Idempotency-Key was already used with a different request payload."));
            }
            res.setHeader("X-Idempotent-Replay", "true");
            return res.status(cached.status_code).json(cached.response_body);
          }
          const originalJson = res.json.bind(res);
          res.json = (body) => {
            if (res.statusCode < 500 && req.auth) {
              void db.query(`insert into idempotency_keys (org_id, user_id, idem_key, method, path, status_code, response_body, request_hash)
               values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
               on conflict (org_id, user_id, idem_key) do nothing`, [
                req.auth.orgId,
                req.auth.userId,
                idemKey,
                req.method,
                req.originalUrl,
                res.statusCode,
                JSON.stringify(body),
                requestHash
              ]).catch(() => {
              });
            }
            return originalJson(body);
          };
          next();
        } catch (err) {
          next(err);
        }
      };
    }
  }
});

// backend/dist/middleware/auth.js
var require_auth = __commonJS({
  "backend/dist/middleware/auth.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.requireAuth = requireAuth;
    exports2.requirePermission = requirePermission;
    var jwt_1 = require_jwt();
    var errors_1 = require_errors();
    var client_1 = require_client();
    var rbac_1 = require_rbac();
    var idempotency_1 = require_idempotency();
    var checkIdempotency = (0, idempotency_1.idempotencyMiddleware)();
    async function requireAuth(req, _res, next) {
      try {
        const header = req.header("Authorization");
        if (!header || !header.startsWith("Bearer ")) {
          throw errors_1.AppError.unauthorized("MISSING_TOKEN", "Authorization Bearer token is required");
        }
        const raw = header.slice(7).trim();
        if (!raw) {
          throw errors_1.AppError.unauthorized("MISSING_TOKEN", "Authorization Bearer token is empty");
        }
        let payload;
        try {
          payload = (0, jwt_1.verifyAccessToken)(raw);
        } catch {
          throw errors_1.AppError.unauthorized("INVALID_TOKEN", "Access token is invalid or expired");
        }
        const db = (0, client_1.getDb)();
        const membershipRes = await db.query(`select m.role, m.can_view_rates, m.status, o.munshi_can_view_rates
       from memberships m
       join organizations o on o.id = m.org_id
       where m.org_id = $1 and m.user_id = $2 and m.deleted_at is null and o.deleted_at is null`, [payload.org_id, payload.sub]);
        const membership = membershipRes.rows[0];
        if (!membership || membership.status !== "active") {
          throw errors_1.AppError.forbidden("MEMBERSHIP_REVOKED", "Your access to this organization is inactive");
        }
        const munshiRateAllowed = membership.role === "munshi" ? membership.can_view_rates ?? membership.munshi_can_view_rates : true;
        req.auth = {
          userId: payload.sub,
          orgId: payload.org_id,
          role: membership.role,
          deviceId: payload.dev,
          permissions: (0, rbac_1.getPermissions)(membership.role, munshiRateAllowed)
        };
        return checkIdempotency(req, _res, next);
      } catch (err) {
        next(err);
      }
    }
    function requirePermission(perm) {
      return (req, _res, next) => {
        if (!req.auth)
          return next(errors_1.AppError.unauthorized());
        if (!req.auth.permissions[perm]) {
          return next(errors_1.AppError.forbidden("PERMISSION_DENIED", `Role '${req.auth.role}' is not allowed to perform this action`));
        }
        next();
      };
    }
  }
});

// backend/dist/modules/auth/routes.js
var require_routes = __commonJS({
  "backend/dist/modules/auth/routes.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    var express_1 = require("express");
    var zod_1 = require("zod");
    var client_1 = require_client();
    var env_1 = require_env();
    var crypto_1 = require_crypto();
    var jwt_1 = require_jwt();
    var phone_1 = require_phone();
    var errors_1 = require_errors();
    var validate_1 = require_validate();
    var auth_1 = require_auth();
    var rbac_1 = require_rbac();
    var rateLimit_1 = require_rateLimit();
    var router = (0, express_1.Router)();
    var authRateLimit = (0, rateLimit_1.dbRateLimitMiddleware)({
      name: "auth",
      maxRequests: env_1.env.rateLimitAuthPerMin,
      windowMs: 6e4,
      keyFn: (req) => req.ip ?? "unknown"
    });
    var pinRateLimit = (0, rateLimit_1.dbRateLimitMiddleware)({
      name: "pin",
      maxRequests: 8,
      windowMs: 6e4,
      keyFn: (req) => req.auth?.userId ?? req.ip ?? "unknown"
    });
    function lockoutMinutesForFailures(fails) {
      if (fails >= 15)
        return 24 * 60;
      if (fails >= 10)
        return 60;
      return 15;
    }
    var registerSchema = zod_1.z.object({
      name: zod_1.z.string().trim().min(1).max(100),
      email: zod_1.z.string().trim().email().optional(),
      phone: zod_1.z.string().trim().optional(),
      password: zod_1.z.string().min(8, "Password must be at least 8 characters").max(128),
      org_name: zod_1.z.string().trim().min(1).max(120).optional(),
      language: zod_1.z.enum(["hi", "en", "hinglish"]).default("hi"),
      device_name: zod_1.z.string().trim().max(100).optional(),
      platform: zod_1.z.enum(["android", "ios", "web"]).default("android"),
      app_version: zod_1.z.string().trim().max(32).optional()
    }).refine((d) => Boolean(d.email || d.phone), {
      message: "Either email or mobile number is required"
    });
    var loginSchema = zod_1.z.object({
      identifier: zod_1.z.string().trim().min(3, "Enter your email or mobile number"),
      password: zod_1.z.string().min(1, "Password is required"),
      org_id: zod_1.z.string().uuid().optional(),
      device_name: zod_1.z.string().trim().max(100).optional(),
      platform: zod_1.z.enum(["android", "ios", "web"]).default("android"),
      app_version: zod_1.z.string().trim().max(32).optional()
    });
    var googleSchema = zod_1.z.object({
      id_token: zod_1.z.string().min(20),
      org_name: zod_1.z.string().trim().min(1).max(120).optional(),
      org_id: zod_1.z.string().uuid().optional(),
      device_name: zod_1.z.string().trim().max(100).optional(),
      platform: zod_1.z.enum(["android", "ios", "web"]).default("android"),
      app_version: zod_1.z.string().trim().max(32).optional()
    });
    var joinInviteSchema = zod_1.z.object({
      invite_code: zod_1.z.string().trim().min(4).max(12),
      name: zod_1.z.string().trim().min(1).max(100),
      email: zod_1.z.string().trim().email().optional(),
      phone: zod_1.z.string().trim().optional(),
      password: zod_1.z.string().min(8, "Password must be at least 8 characters").max(128),
      device_name: zod_1.z.string().trim().max(100).optional(),
      platform: zod_1.z.enum(["android", "ios", "web"]).default("android"),
      app_version: zod_1.z.string().trim().max(32).optional()
    }).refine((d) => Boolean(d.email || d.phone), {
      message: "Either email or mobile number is required"
    });
    var refreshSchema = zod_1.z.object({
      refresh_token: zod_1.z.string().min(20)
    });
    var pushTokenSchema = zod_1.z.object({
      push_token: zod_1.z.string().trim().min(10).max(512),
      app_version: zod_1.z.string().trim().max(32).optional()
    });
    var appPinSchema = zod_1.z.object({
      pin: zod_1.z.string().trim().regex(/^\d{4}$/, "m-PIN must be exactly 4 digits")
    });
    var setAppPinSchema = zod_1.z.object({
      pin: zod_1.z.string().trim().regex(/^\d{4}$/, "m-PIN must be exactly 4 digits"),
      current_password: zod_1.z.string().min(1).optional(),
      current_pin: zod_1.z.string().trim().regex(/^\d{4}$/).optional()
    });
    var deleteAppPinSchema = zod_1.z.object({
      current_password: zod_1.z.string().min(1).optional(),
      current_pin: zod_1.z.string().trim().regex(/^\d{4}$/).optional()
    }).optional();
    var recoveryGenSchema = zod_1.z.object({
      current_password: zod_1.z.string().min(1).optional()
    }).optional();
    var preferencesSchema = zod_1.z.object({
      lang: zod_1.z.enum(["hi", "en", "hinglish"]).optional()
    });
    var resetWithCodeSchema = zod_1.z.object({
      identifier: zod_1.z.string().trim().min(3),
      code: zod_1.z.string().trim().min(6).max(20),
      new_password: zod_1.z.string().min(8, "Password must be at least 8 characters").max(128)
    });
    var changePasswordSchema = zod_1.z.object({
      current_password: zod_1.z.string().min(1),
      new_password: zod_1.z.string().min(8, "Password must be at least 8 characters").max(128)
    });
    var recoveryTablesReady = false;
    async function ensureRecoveryTables(db) {
      if (recoveryTablesReady)
        return;
      await db.exec(`
    create table if not exists recovery_codes (
      id uuid primary key,
      user_id uuid not null references users(id) on delete cascade,
      code_hash text not null,
      code_lookup text,
      used_at timestamptz,
      created_at timestamptz not null default now()
    );
    alter table recovery_codes add column if not exists code_lookup text;
    create table if not exists password_resets (
      id uuid primary key,
      user_id uuid not null references users(id) on delete cascade,
      code_hash text not null,
      code_lookup text,
      expires_at timestamptz not null,
      created_by uuid references users(id),
      used_at timestamptz,
      created_at timestamptz not null default now()
    );
    alter table password_resets add column if not exists code_lookup text;
  `);
      recoveryTablesReady = true;
    }
    function generateRecoveryCode() {
      return (0, crypto_1.generateRecoveryCodeUniform)();
    }
    async function seedDefaultWorkTypes(tx, orgId, userId) {
      const defaults = [
        { name: "Plaster", name_hi: "\u092A\u094D\u0932\u093E\u0938\u094D\u091F\u0930", unit: "sq ft", rate: 2200 },
        { name: "Brickwork", name_hi: "\u0908\u0902\u091F \u091A\u093F\u0928\u093E\u0908", unit: "sq ft", rate: 1800 },
        { name: "Shuttering", name_hi: "\u0936\u091F\u0930\u093F\u0902\u0917", unit: "sq ft", rate: 2500 },
        { name: "Painting", name_hi: "\u092A\u0947\u0902\u091F\u093F\u0902\u0917", unit: "sq ft", rate: 1500 }
      ];
      for (const d of defaults) {
        await tx.query(`insert into work_types (id, org_id, name, name_hi, unit, default_rate_paise, created_by)
       values ($1, $2, $3, $4, $5, $6, $7)
       on conflict do nothing`, [(0, crypto_1.newId)(), orgId, d.name, d.name_hi, d.unit, d.rate, userId]);
      }
    }
    async function issueSession(tx, params) {
      const deviceId = (0, crypto_1.newId)();
      await tx.query(`insert into devices (id, org_id, user_id, device_name, platform, app_version)
     values ($1, $2, $3, $4, $5, $6)`, [
        deviceId,
        params.orgId,
        params.userId,
        params.deviceName ?? "Unknown device",
        params.platform ?? "android",
        params.appVersion ?? null
      ]);
      const rawRefresh = (0, crypto_1.generateOpaqueToken)(48);
      const refreshHash = (0, crypto_1.sha256)(rawRefresh);
      const expiresAt = new Date(Date.now() + env_1.env.refreshTokenTtlDays * 24 * 60 * 60 * 1e3);
      await tx.query(`insert into refresh_tokens (id, user_id, org_id, device_id, token_hash, expires_at)
     values ($1, $2, $3, $4, $5, $6)`, [(0, crypto_1.newId)(), params.userId, params.orgId, deviceId, refreshHash, expiresAt.toISOString()]);
      const { token: accessToken, expiresIn } = (0, jwt_1.signAccessToken)({
        sub: params.userId,
        org_id: params.orgId,
        role: params.role,
        dev: deviceId
      });
      return {
        access_token: accessToken,
        expires_in: expiresIn,
        refresh_token: rawRefresh,
        refresh_expires_at: expiresAt.toISOString(),
        device_id: deviceId
      };
    }
    router.post("/auth/register", authRateLimit, (0, validate_1.validateBody)(registerSchema), async (req, res, next) => {
      try {
        const body = req.body;
        const email = body.email ? body.email.toLowerCase() : null;
        const phoneE164 = body.phone ? (0, phone_1.normalizeIndianPhone)(body.phone) : null;
        const passwordHash = await (0, crypto_1.hashPasswordAsync)(body.password);
        const db = (0, client_1.getDb)();
        const result = await db.transaction(async (tx) => {
          if (email) {
            const dup = await tx.query(`select 1 from users where lower(email) = $1 and deleted_at is null`, [email]);
            if (dup.rows.length > 0) {
              throw errors_1.AppError.conflict("EMAIL_EXISTS", "An account with this email already exists.");
            }
          }
          if (phoneE164) {
            const dup = await tx.query(`select 1 from users where phone_e164 = $1 and deleted_at is null`, [phoneE164]);
            if (dup.rows.length > 0) {
              throw errors_1.AppError.conflict("PHONE_EXISTS", "An account with this mobile number already exists.");
            }
          }
          const userId = (0, crypto_1.newId)();
          const orgId = (0, crypto_1.newId)();
          const orgName = body.org_name ?? `${body.name}'s Business`;
          await tx.query(`insert into organizations (id, name, owner_name, phone_e164, default_language)
         values ($1, $2, $3, $4, $5)`, [orgId, orgName, body.name, phoneE164, body.language]);
          await tx.query(`insert into users (id, name, email, phone_e164, password_hash, preferred_language, last_login_at)
         values ($1, $2, $3, $4, $5, $6, now())`, [userId, body.name, email, phoneE164, passwordHash, body.language]);
          await tx.query(`insert into memberships (id, org_id, user_id, role, status)
         values ($1, $2, $3, 'owner', 'active')`, [(0, crypto_1.newId)(), orgId, userId]);
          await seedDefaultWorkTypes(tx, orgId, userId);
          const session = await issueSession(tx, {
            userId,
            orgId,
            role: "owner",
            deviceName: body.device_name,
            platform: body.platform,
            appVersion: body.app_version
          });
          return {
            ...session,
            user: {
              id: userId,
              name: body.name,
              email,
              phone_e164: phoneE164,
              preferred_language: body.language
            },
            org: { id: orgId, name: orgName, role: "owner" }
          };
        });
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    });
    router.post("/auth/login", authRateLimit, (0, validate_1.validateBody)(loginSchema), async (req, res, next) => {
      try {
        const body = req.body;
        const isEmail = body.identifier.includes("@");
        const lookupEmail = isEmail ? body.identifier.toLowerCase() : null;
        const lookupPhone = isEmail ? null : (0, phone_1.normalizeIndianPhone)(body.identifier);
        const db = (0, client_1.getDb)();
        const result = await db.transaction(async (tx) => {
          const userRes = await tx.query(isEmail ? `select id, name, email, phone_e164, password_hash, preferred_language, failed_login_count, locked_until
             from users where lower(email) = $1 and deleted_at is null` : `select id, name, email, phone_e164, password_hash, preferred_language, failed_login_count, locked_until
             from users where phone_e164 = $1 and deleted_at is null`, [isEmail ? lookupEmail : lookupPhone]);
          const user = userRes.rows[0];
          if (!user) {
            await (0, crypto_1.dummyPasswordVerify)(body.password);
            throw errors_1.AppError.unauthorized("INVALID_CREDENTIALS", "Invalid email/mobile or password.");
          }
          if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
            const minsLeft = Math.max(1, Math.ceil((new Date(user.locked_until).getTime() - Date.now()) / 6e4));
            throw errors_1.AppError.tooManyRequests("ACCOUNT_LOCKED", `Too many wrong attempts. Account locked for ${minsLeft} more minute(s).`);
          }
          if (!await (0, crypto_1.verifyPasswordAsync)(body.password, user.password_hash)) {
            const fails = (user.failed_login_count ?? 0) + 1;
            const lockUntil = fails >= 5 ? new Date(Date.now() + lockoutMinutesForFailures(fails) * 6e4).toISOString() : null;
            await tx.query(`update users set failed_login_count = $1, locked_until = $2, updated_at = now() where id = $3`, [fails, lockUntil, user.id]);
            throw errors_1.AppError.unauthorized("INVALID_CREDENTIALS", "Invalid email/mobile or password.");
          }
          await tx.query(`update users set failed_login_count = 0, locked_until = null, last_login_at = now(), updated_at = now()
         where id = $1`, [user.id]);
          const memRes = await tx.query(`select m.org_id, o.name as org_name, m.role
         from memberships m
         join organizations o on o.id = m.org_id
         where m.user_id = $1 and m.status = 'active' and m.deleted_at is null and o.deleted_at is null
         order by m.created_at asc`, [user.id]);
          if (memRes.rows.length === 0) {
            throw errors_1.AppError.forbidden("NO_ACTIVE_ORG", "No active organization found for this user.");
          }
          const targetMem = body.org_id ? memRes.rows.find((m) => m.org_id === body.org_id) ?? memRes.rows[0] : memRes.rows[0];
          const session = await issueSession(tx, {
            userId: user.id,
            orgId: targetMem.org_id,
            role: targetMem.role,
            deviceName: body.device_name,
            platform: body.platform,
            appVersion: body.app_version
          });
          return {
            ...session,
            user: {
              id: user.id,
              name: user.name,
              email: user.email,
              phone_e164: user.phone_e164,
              preferred_language: user.preferred_language
            },
            org: { id: targetMem.org_id, name: targetMem.org_name, role: targetMem.role }
          };
        });
        res.json(result);
      } catch (err) {
        next(err);
      }
    });
    router.post("/auth/google", authRateLimit, (0, validate_1.validateBody)(googleSchema), async (req, res, next) => {
      try {
        if (!env_1.env.googleClientId) {
          throw new errors_1.AppError(503, "GOOGLE_AUTH_DISABLED", "Google Sign-In is not configured on this server.");
        }
        const body = req.body;
        const verifyResp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(body.id_token)}`, { signal: AbortSignal.timeout(1e4) });
        if (!verifyResp.ok) {
          throw errors_1.AppError.unauthorized("INVALID_GOOGLE_TOKEN", "Google sign-in token could not be verified.");
        }
        const claims = await verifyResp.json();
        const validIss = claims.iss === "accounts.google.com" || claims.iss === "https://accounts.google.com";
        const expSec = Number(claims.exp ?? 0);
        if (!claims.sub || !claims.email || claims.email_verified !== "true" || !validIss || !Number.isFinite(expSec) || expSec * 1e3 < Date.now()) {
          throw errors_1.AppError.unauthorized("INVALID_GOOGLE_TOKEN", "Google account token is invalid or expired.");
        }
        if (claims.aud !== env_1.env.googleClientId) {
          throw errors_1.AppError.unauthorized("INVALID_GOOGLE_AUD", "Google token audience mismatch.");
        }
        const db = (0, client_1.getDb)();
        const result = await db.transaction(async (tx) => {
          const userRes = await tx.query(`select id, name, email, google_sub, password_hash, preferred_language from users
         where (google_sub = $1 or lower(email) = $2) and deleted_at is null
         limit 1`, [claims.sub, claims.email.toLowerCase()]);
          let userId;
          let userName;
          let orgId;
          let orgName;
          let role;
          if (userRes.rows.length === 0) {
            userId = (0, crypto_1.newId)();
            userName = claims.name ?? claims.email.split("@")[0];
            orgId = (0, crypto_1.newId)();
            orgName = body.org_name ?? `${userName}'s Business`;
            role = "owner";
            await tx.query(`insert into organizations (id, name, owner_name) values ($1, $2, $3)`, [orgId, orgName, userName]);
            await tx.query(`insert into users (id, name, email, google_sub, last_login_at)
           values ($1, $2, $3, $4, now())`, [userId, userName, claims.email.toLowerCase(), claims.sub]);
            await tx.query(`insert into memberships (id, org_id, user_id, role, status)
           values ($1, $2, $3, 'owner', 'active')`, [(0, crypto_1.newId)(), orgId, userId]);
            await seedDefaultWorkTypes(tx, orgId, userId);
          } else {
            const existingUser = userRes.rows[0];
            if (!existingUser.google_sub && existingUser.password_hash) {
              throw errors_1.AppError.conflict("ACCOUNT_EXISTS_WITH_PASSWORD", "This email is already registered with a password. Please sign in using your password.");
            }
            if (existingUser.google_sub && existingUser.google_sub !== claims.sub) {
              throw errors_1.AppError.unauthorized("INVALID_GOOGLE_TOKEN", "Google account mismatch.");
            }
            userId = existingUser.id;
            userName = existingUser.name;
            await tx.query(`update users set last_login_at = now(), updated_at = now() where id = $1`, [userId]);
            const memRes = await tx.query(`select m.org_id, o.name as org_name, m.role
           from memberships m join organizations o on o.id = m.org_id
           where m.user_id = $1 and m.status = 'active' and m.deleted_at is null and o.deleted_at is null
           order by m.created_at asc`, [userId]);
            if (memRes.rows.length === 0) {
              throw errors_1.AppError.forbidden("NO_ACTIVE_ORG", "No active organization found.");
            }
            const chosen = body.org_id ? memRes.rows.find((m) => m.org_id === body.org_id) ?? memRes.rows[0] : memRes.rows[0];
            orgId = chosen.org_id;
            orgName = chosen.org_name;
            role = chosen.role;
          }
          const session = await issueSession(tx, {
            userId,
            orgId,
            role,
            deviceName: body.device_name,
            platform: body.platform,
            appVersion: body.app_version
          });
          return {
            ...session,
            user: { id: userId, name: userName, email: claims.email.toLowerCase() },
            org: { id: orgId, name: orgName, role }
          };
        });
        res.json(result);
      } catch (err) {
        next(err);
      }
    });
    router.post("/auth/join-invite", authRateLimit, (0, validate_1.validateBody)(joinInviteSchema), async (req, res, next) => {
      try {
        const body = req.body;
        const code = body.invite_code.toUpperCase();
        const email = body.email ? body.email.toLowerCase() : null;
        const phoneE164 = body.phone ? (0, phone_1.normalizeIndianPhone)(body.phone) : null;
        const db = (0, client_1.getDb)();
        const result = await db.transaction(async (tx) => {
          const invRes = await tx.query(`select i.id, i.org_id, i.role, i.site_ids, i.expires_at, o.name as org_name
         from invitations i
         join organizations o on o.id = i.org_id
         where upper(i.code) = $1 and i.accepted_at is null and i.revoked_at is null and o.deleted_at is null`, [code]);
          const invite = invRes.rows[0];
          if (!invite) {
            throw errors_1.AppError.notFound("INVALID_INVITE", "Invite code is invalid or already used.");
          }
          if (new Date(invite.expires_at).getTime() < Date.now()) {
            throw errors_1.AppError.badRequest("INVITE_EXPIRED", "This invite code has expired. Ask the owner for a new one.");
          }
          if (email) {
            const dup = await tx.query(`select 1 from users where lower(email) = $1 and deleted_at is null`, [email]);
            if (dup.rows.length > 0) {
              throw errors_1.AppError.conflict("EMAIL_EXISTS", "An account with this email already exists.");
            }
          }
          if (phoneE164) {
            const dup = await tx.query(`select 1 from users where phone_e164 = $1 and deleted_at is null`, [phoneE164]);
            if (dup.rows.length > 0) {
              throw errors_1.AppError.conflict("PHONE_EXISTS", "An account with this mobile number already exists.");
            }
          }
          const userId = (0, crypto_1.newId)();
          const pwHash = await (0, crypto_1.hashPasswordAsync)(body.password);
          await tx.query(`insert into users (id, name, email, phone_e164, password_hash, last_login_at)
         values ($1, $2, $3, $4, $5, now())`, [userId, body.name, email, phoneE164, pwHash]);
          await tx.query(`insert into memberships (id, org_id, user_id, role, status)
         values ($1, $2, $3, $4, 'active')`, [(0, crypto_1.newId)(), invite.org_id, userId, invite.role]);
          const siteIds = Array.isArray(invite.site_ids) ? invite.site_ids : [];
          for (const siteId of siteIds) {
            await tx.query(`insert into site_members (id, org_id, site_id, user_id)
           values ($1, $2, $3, $4)
           on conflict do nothing`, [(0, crypto_1.newId)(), invite.org_id, siteId, userId]);
          }
          await tx.query(`update invitations set accepted_by = $1, accepted_at = now() where id = $2`, [userId, invite.id]);
          const session = await issueSession(tx, {
            userId,
            orgId: invite.org_id,
            role: invite.role,
            deviceName: body.device_name,
            platform: body.platform,
            appVersion: body.app_version
          });
          return {
            ...session,
            user: { id: userId, name: body.name, email, phone_e164: phoneE164 },
            org: { id: invite.org_id, name: invite.org_name, role: invite.role }
          };
        });
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    });
    router.post("/auth/refresh", authRateLimit, (0, validate_1.validateBody)(refreshSchema), async (req, res, next) => {
      try {
        const { refresh_token } = req.body;
        const tokenHash = (0, crypto_1.sha256)(refresh_token);
        const db = (0, client_1.getDb)();
        const result = await db.transaction(async (tx) => {
          const tokRes = await tx.query(`select id, user_id, org_id, device_id, expires_at, revoked_at
         from refresh_tokens where token_hash = $1`, [tokenHash]);
          const tok = tokRes.rows[0];
          if (!tok) {
            throw errors_1.AppError.unauthorized("INVALID_REFRESH_TOKEN", "Session expired. Please log in again.");
          }
          if (tok.revoked_at) {
            await tx.query(`update refresh_tokens set revoked_at = now() where user_id = $1 and revoked_at is null`, [tok.user_id]);
            throw errors_1.AppError.unauthorized("REFRESH_TOKEN_REUSED", "Security warning: session revoked. Please log in again.");
          }
          if (new Date(tok.expires_at).getTime() < Date.now()) {
            throw errors_1.AppError.unauthorized("INVALID_REFRESH_TOKEN", "Session expired. Please log in again.");
          }
          const memRes = await tx.query(`select role, status from memberships
         where org_id = $1 and user_id = $2 and deleted_at is null`, [tok.org_id, tok.user_id]);
          if (!memRes.rows[0] || memRes.rows[0].status !== "active") {
            throw errors_1.AppError.forbidden("MEMBERSHIP_REVOKED", "Access revoked.");
          }
          const newRawRefresh = (0, crypto_1.generateOpaqueToken)(48);
          const newRefreshId = (0, crypto_1.newId)();
          const newExpiresAt = new Date(tok.expires_at);
          await tx.query(`insert into refresh_tokens (id, user_id, org_id, device_id, token_hash, expires_at)
         values ($1, $2, $3, $4, $5, $6)`, [newRefreshId, tok.user_id, tok.org_id, tok.device_id, (0, crypto_1.sha256)(newRawRefresh), newExpiresAt.toISOString()]);
          await tx.query(`update refresh_tokens set revoked_at = now(), replaced_by_id = $1 where id = $2`, [newRefreshId, tok.id]);
          const { token: accessToken, expiresIn } = (0, jwt_1.signAccessToken)({
            sub: tok.user_id,
            org_id: tok.org_id,
            role: memRes.rows[0].role,
            dev: tok.device_id ?? void 0
          });
          return {
            access_token: accessToken,
            expires_in: expiresIn,
            refresh_token: newRawRefresh,
            refresh_expires_at: newExpiresAt.toISOString()
          };
        });
        res.json(result);
      } catch (err) {
        next(err);
      }
    });
    router.post("/auth/logout", auth_1.requireAuth, async (req, res, next) => {
      try {
        const logoutAll = req.query.all === "true";
        const db = (0, client_1.getDb)();
        if (logoutAll) {
          await db.query(`update refresh_tokens set revoked_at = now() where user_id = $1 and revoked_at is null`, [req.auth.userId]);
        } else if (req.auth.deviceId) {
          await db.query(`update refresh_tokens set revoked_at = now()
         where user_id = $1 and device_id = $2 and revoked_at is null`, [req.auth.userId, req.auth.deviceId]);
        }
        res.json({ ok: true, revoked_all: logoutAll });
      } catch (err) {
        next(err);
      }
    });
    router.get("/me", auth_1.requireAuth, async (req, res, next) => {
      try {
        const db = (0, client_1.getDb)();
        const userRes = await db.query(`select id, name, email, phone_e164, preferred_language, app_pin_hash
       from users where id = $1 and deleted_at is null`, [req.auth.userId]);
        const orgsRes = await db.query(`select m.org_id, o.name as org_name, m.role, o.munshi_can_view_rates
       from memberships m
       join organizations o on o.id = m.org_id
       where m.user_id = $1 and m.status = 'active' and m.deleted_at is null and o.deleted_at is null`, [req.auth.userId]);
        const row = userRes.rows[0];
        const hasAppPin = Boolean(row?.app_pin_hash);
        const user = row ? {
          id: row.id,
          name: row.name,
          email: row.email,
          phone_e164: row.phone_e164,
          preferred_language: row.preferred_language
        } : void 0;
        res.json({
          user,
          has_app_pin: hasAppPin,
          current_org_id: req.auth.orgId,
          role: req.auth.role,
          permissions: req.auth.permissions,
          organizations: orgsRes.rows.map((o) => ({
            id: o.org_id,
            name: o.org_name,
            role: o.role,
            permissions: (0, rbac_1.getPermissions)(o.role, o.munshi_can_view_rates)
          }))
        });
      } catch (err) {
        next(err);
      }
    });
    router.put("/me/pin", auth_1.requireAuth, pinRateLimit, (0, validate_1.validateBody)(setAppPinSchema), async (req, res, next) => {
      try {
        const { pin, current_password, current_pin } = req.body;
        const db = (0, client_1.getDb)();
        const uRes = await db.query(`select password_hash, app_pin_hash from users where id = $1 and deleted_at is null`, [req.auth.userId]);
        const u = uRes.rows[0];
        if (!u)
          throw errors_1.AppError.unauthorized("USER_NOT_FOUND", "User not found.");
        let verified = false;
        if (current_password && u.password_hash) {
          verified = await (0, crypto_1.verifyPasswordAsync)(current_password, u.password_hash);
        } else if (current_pin && u.app_pin_hash) {
          verified = await (0, crypto_1.verifyPasswordAsync)(current_pin, u.app_pin_hash);
        } else if (!u.password_hash && !u.app_pin_hash) {
          verified = true;
        }
        if (!verified) {
          throw errors_1.AppError.unauthorized("REAUTH_REQUIRED", "Please confirm your current password (or current m-PIN) to update m-PIN.");
        }
        const pinHash = await (0, crypto_1.hashPasswordAsync)(pin);
        await db.query(`update users set app_pin_hash = $1, failed_pin_count = 0, pin_locked_until = null, updated_at = now()
       where id = $2 and deleted_at is null`, [pinHash, req.auth.userId]);
        res.json({ ok: true, has_app_pin: true });
      } catch (err) {
        next(err);
      }
    });
    router.post("/me/pin/verify", auth_1.requireAuth, pinRateLimit, (0, validate_1.validateBody)(appPinSchema), async (req, res, next) => {
      try {
        const { pin } = req.body;
        const db = (0, client_1.getDb)();
        const userRes = await db.query(`select app_pin_hash, failed_pin_count, pin_locked_until from users where id = $1 and deleted_at is null`, [req.auth.userId]);
        const user = userRes.rows[0];
        if (!user?.app_pin_hash) {
          res.json({ ok: true, has_app_pin: false });
          return;
        }
        if (user.pin_locked_until && new Date(user.pin_locked_until).getTime() > Date.now()) {
          const minsLeft = Math.max(1, Math.ceil((new Date(user.pin_locked_until).getTime() - Date.now()) / 6e4));
          throw errors_1.AppError.tooManyRequests("PIN_LOCKED", `Too many wrong m-PIN attempts. Locked for ${minsLeft} more minute(s).`);
        }
        if (!await (0, crypto_1.verifyPasswordAsync)(pin, user.app_pin_hash)) {
          const fails = Number(user.failed_pin_count ?? 0) + 1;
          const lockUntil = fails >= 5 ? new Date(Date.now() + lockoutMinutesForFailures(fails) * 6e4).toISOString() : null;
          await db.query(`update users set failed_pin_count = $1, pin_locked_until = $2, updated_at = now() where id = $3`, [fails, lockUntil, req.auth.userId]);
          if (fails >= 10) {
            await db.query(`update refresh_tokens set revoked_at = now() where user_id = $1 and revoked_at is null`, [req.auth.userId]);
          }
          throw errors_1.AppError.unauthorized("INVALID_PIN", "Wrong m-PIN");
        }
        await db.query(`update users set failed_pin_count = 0, pin_locked_until = null where id = $1`, [req.auth.userId]);
        res.json({ ok: true, has_app_pin: true });
      } catch (err) {
        next(err);
      }
    });
    router.delete("/me/pin", auth_1.requireAuth, pinRateLimit, async (req, res, next) => {
      try {
        const parsed = deleteAppPinSchema.safeParse(req.body);
        const body = parsed.success ? parsed.data : void 0;
        const db = (0, client_1.getDb)();
        const uRes = await db.query(`select password_hash, app_pin_hash from users where id = $1 and deleted_at is null`, [req.auth.userId]);
        const u = uRes.rows[0];
        if (!u)
          throw errors_1.AppError.unauthorized("USER_NOT_FOUND", "User not found.");
        if (u.app_pin_hash) {
          let verified = false;
          if (body?.current_password && u.password_hash) {
            verified = await (0, crypto_1.verifyPasswordAsync)(body.current_password, u.password_hash);
          } else if (body?.current_pin) {
            verified = await (0, crypto_1.verifyPasswordAsync)(body.current_pin, u.app_pin_hash);
          }
          if (!verified) {
            throw errors_1.AppError.unauthorized("REAUTH_REQUIRED", "Please confirm your current password or m-PIN to disable m-PIN.");
          }
        }
        await db.query(`update users set app_pin_hash = null, failed_pin_count = 0, pin_locked_until = null, updated_at = now()
       where id = $1 and deleted_at is null`, [req.auth.userId]);
        res.json({ ok: true, has_app_pin: false });
      } catch (err) {
        next(err);
      }
    });
    router.patch("/me/preferences", auth_1.requireAuth, (0, validate_1.validateBody)(preferencesSchema), async (req, res, next) => {
      try {
        const { lang } = req.body;
        const db = (0, client_1.getDb)();
        if (lang) {
          await db.query(`update users set preferred_language = $1, updated_at = now() where id = $2 and deleted_at is null`, [lang, req.auth.userId]);
        }
        res.json({ ok: true, lang: lang ?? null });
      } catch (err) {
        next(err);
      }
    });
    router.get("/invites/:code/preview", authRateLimit, async (req, res, next) => {
      try {
        const code = String(req.params.code ?? "").trim().toUpperCase();
        if (code.length < 4 || code.length > 12) {
          throw errors_1.AppError.notFound("INVALID_INVITE", "Invalid invite code.");
        }
        const db = (0, client_1.getDb)();
        const r = await db.query(`select o.name as org_name, i.role, i.expires_at, i.accepted_at, i.revoked_at
       from invitations i
       join organizations o on o.id = i.org_id
       where upper(i.code) = $1`, [code]);
        const inv = r.rows[0];
        if (!inv || inv.revoked_at || inv.accepted_at || new Date(inv.expires_at).getTime() < Date.now()) {
          throw errors_1.AppError.notFound("INVALID_INVITE", "Invite code is invalid or expired.");
        }
        res.json({ org_name: inv.org_name, role: inv.role, expires_at: inv.expires_at });
      } catch (err) {
        next(err);
      }
    });
    router.post("/auth/recovery-codes/generate", auth_1.requireAuth, authRateLimit, async (req, res, next) => {
      try {
        const parsed = recoveryGenSchema.safeParse(req.body);
        const currentPassword = parsed.success ? parsed.data?.current_password : void 0;
        const db = (0, client_1.getDb)();
        await ensureRecoveryTables(db);
        const uRes = await db.query(`select password_hash from users where id = $1 and deleted_at is null`, [req.auth.userId]);
        const pwHash = uRes.rows[0]?.password_hash;
        if (pwHash) {
          if (!currentPassword || !await (0, crypto_1.verifyPasswordAsync)(currentPassword, pwHash)) {
            throw errors_1.AppError.unauthorized("REAUTH_REQUIRED", "Please confirm your current password to generate new recovery codes.");
          }
        }
        const codes = [];
        for (let i = 0; i < 10; i++) {
          codes.push(generateRecoveryCode());
        }
        await db.transaction(async (tx) => {
          await tx.query(`delete from recovery_codes where user_id = $1`, [req.auth.userId]);
          for (const code of codes) {
            const norm = code.replace(/-/g, "").toUpperCase();
            await tx.query(`insert into recovery_codes (id, user_id, code_hash, code_lookup) values ($1, $2, $3, $4)`, [(0, crypto_1.newId)(), req.auth.userId, await (0, crypto_1.hashPasswordAsync)(norm), (0, crypto_1.sha256)(norm)]);
          }
        });
        res.status(201).json({ codes, count: codes.length });
      } catch (err) {
        next(err);
      }
    });
    router.post("/auth/reset-with-code", authRateLimit, (0, validate_1.validateBody)(resetWithCodeSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const normalizedCode = b.code.replace(/-/g, "").toUpperCase();
        const lookupHash = (0, crypto_1.sha256)(normalizedCode);
        const isEmail = b.identifier.includes("@");
        const lookup = isEmail ? b.identifier.toLowerCase() : (0, phone_1.normalizeIndianPhone)(b.identifier);
        const db = (0, client_1.getDb)();
        await ensureRecoveryTables(db);
        const userRes = await db.query(isEmail ? `select id, failed_login_count, locked_until from users where lower(email) = $1 and deleted_at is null` : `select id, failed_login_count, locked_until from users where phone_e164 = $1 and deleted_at is null`, [lookup]);
        const user = userRes.rows[0];
        if (!user) {
          await (0, crypto_1.dummyPasswordVerify)(normalizedCode);
          throw errors_1.AppError.unauthorized("INVALID_RECOVERY_CODE", "Invalid or already used recovery code.");
        }
        if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
          await (0, crypto_1.dummyPasswordVerify)(normalizedCode);
          throw errors_1.AppError.unauthorized("INVALID_RECOVERY_CODE", "Invalid or already used recovery code.");
        }
        const rcRes = await db.query(`select id, code_hash from recovery_codes
       where user_id = $1 and used_at is null and (code_lookup = $2 or code_lookup is null)
       limit 2`, [user.id, lookupHash]);
        let matched = null;
        for (const row of rcRes.rows) {
          if (await (0, crypto_1.verifyPasswordAsync)(normalizedCode, row.code_hash)) {
            matched = { table: "recovery_codes", id: row.id };
            break;
          }
        }
        if (!matched) {
          const prRes = await db.query(`select id, code_hash from password_resets
         where user_id = $1 and used_at is null and expires_at > now() and (code_lookup = $2 or code_lookup is null)
         limit 2`, [user.id, lookupHash]);
          for (const row of prRes.rows) {
            if (await (0, crypto_1.verifyPasswordAsync)(normalizedCode, row.code_hash)) {
              matched = { table: "password_resets", id: row.id };
              break;
            }
          }
        }
        if (!matched) {
          const fails = Number(user.failed_login_count ?? 0) + 1;
          const lock = fails >= 5 ? new Date(Date.now() + lockoutMinutesForFailures(fails) * 6e4).toISOString() : null;
          await db.query(`update users set failed_login_count = $1, locked_until = $2 where id = $3`, [fails, lock, user.id]);
          throw errors_1.AppError.unauthorized("INVALID_RECOVERY_CODE", "Invalid or already used recovery code.");
        }
        const newHash = await (0, crypto_1.hashPasswordAsync)(b.new_password);
        await db.transaction(async (tx) => {
          await tx.query(`update ${matched.table} set used_at = now() where id = $1`, [matched.id]);
          await tx.query(`update users set password_hash = $1, failed_login_count = 0, locked_until = null, updated_at = now() where id = $2`, [newHash, user.id]);
          await tx.query(`update refresh_tokens set revoked_at = now() where user_id = $1 and revoked_at is null`, [user.id]);
        });
        res.json({ ok: true, message: "Password updated. All previous sessions were signed out." });
      } catch (err) {
        next(err);
      }
    });
    router.post("/auth/change-password", auth_1.requireAuth, authRateLimit, (0, validate_1.validateBody)(changePasswordSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const db = (0, client_1.getDb)();
        const uRes = await db.query(`select password_hash from users where id = $1 and deleted_at is null`, [req.auth.userId]);
        const curHash = uRes.rows[0]?.password_hash;
        if (!curHash || !await (0, crypto_1.verifyPasswordAsync)(b.current_password, curHash)) {
          throw errors_1.AppError.unauthorized("WRONG_PASSWORD", "Current password is incorrect.");
        }
        const newHash = await (0, crypto_1.hashPasswordAsync)(b.new_password);
        await db.transaction(async (tx) => {
          await tx.query(`update users set password_hash = $1, updated_at = now() where id = $2`, [
            newHash,
            req.auth.userId
          ]);
          if (req.auth.deviceId) {
            await tx.query(`update refresh_tokens set revoked_at = now() where user_id = $1 and device_id <> $2 and revoked_at is null`, [req.auth.userId, req.auth.deviceId]);
          }
        });
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    });
    router.get("/app/config", (_req, res) => {
      res.json({
        min_app_version: env_1.env.minAppVersion,
        latest_app_version: env_1.env.latestAppVersion,
        server_time: (/* @__PURE__ */ new Date()).toISOString(),
        auth_methods: {
          otp_enabled: false,
          password_enabled: true,
          google_enabled: Boolean(env_1.env.googleClientId),
          invite_code_enabled: true
        },
        feature_flags: {
          offline_sync: true,
          pdf_on_device: true,
          whatsapp_share: true
        }
      });
    });
    router.post("/devices/push-token", auth_1.requireAuth, (0, validate_1.validateBody)(pushTokenSchema), async (req, res, next) => {
      try {
        const body = req.body;
        if (!req.auth.deviceId) {
          throw errors_1.AppError.badRequest("MISSING_DEVICE", "Device ID missing from token.");
        }
        const db = (0, client_1.getDb)();
        await db.query(`update devices set push_token = $1, app_version = coalesce($2, app_version), last_seen_at = now()
       where id = $3 and user_id = $4`, [body.push_token, body.app_version ?? null, req.auth.deviceId, req.auth.userId]);
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    });
    exports2.default = router;
  }
});

// backend/dist/db/context.js
var require_context = __commonJS({
  "backend/dist/db/context.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.withOrgTransaction = withOrgTransaction;
    exports2.recordChangeLog = recordChangeLog;
    exports2.recordAuditLog = recordAuditLog;
    exports2.getWorkerDayRateOnDate = getWorkerDayRateOnDate;
    exports2.findClosedSettlementForDate = findClosedSettlementForDate;
    exports2.isUserAssignedToSite = isUserAssignedToSite;
    exports2.isUserAssignedToWorker = isUserAssignedToWorker;
    exports2.acquireTxLock = acquireTxLock;
    exports2.getOrgSettings = getOrgSettings;
    var client_1 = require_client();
    var crypto_1 = require_crypto();
    async function withOrgTransaction(orgId, fn) {
      return (0, client_1.getDb)().transaction(async (tx) => {
        await tx.query(`select set_config('app.org_id', $1, true)`, [orgId]);
        return fn(tx);
      });
    }
    async function recordChangeLog(tx, params) {
      const seqRes = await tx.query(`update organizations
     set change_seq = change_seq + 1
     where id = $1
     returning change_seq`, [params.orgId]);
      const seq = seqRes.rows[0]?.change_seq ?? "1";
      await tx.query(`insert into change_log (org_id, seq, entity, entity_id, action, rev, data)
     values ($1, $2, $3, $4, $5, $6, $7::jsonb)`, [
        params.orgId,
        seq,
        params.entity,
        params.entityId,
        params.action,
        params.rev,
        params.data ? JSON.stringify(params.data) : null
      ]);
      return String(seq);
    }
    async function recordAuditLog(tx, params) {
      await tx.query(`insert into audit_log (id, org_id, actor_user_id, entity, entity_id, action, reason, old_value, new_value)
     values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb)`, [
        (0, crypto_1.newId)(),
        params.orgId,
        params.actorUserId,
        params.entity,
        params.entityId,
        params.action,
        params.reason ?? null,
        params.oldValue ? JSON.stringify(params.oldValue) : null,
        params.newValue ? JSON.stringify(params.newValue) : null
      ]);
    }
    async function getWorkerDayRateOnDate(tx, orgId, workerId, workDate, monthlyDivisorSetting) {
      const res = await tx.query(`select rate_type, amount_paise
     from rate_history
     where org_id = $1 and worker_id = $2 and effective_from <= $3::date and deleted_at is null
     order by effective_from desc, created_at desc
     limit 1`, [orgId, workerId, workDate]);
      const fallbackRes = res.rows.length > 0 ? res : await tx.query(`select rate_type, amount_paise
           from rate_history
           where org_id = $1 and worker_id = $2 and deleted_at is null
           order by effective_from asc, created_at asc
           limit 1`, [orgId, workerId]);
      if (fallbackRes.rows.length === 0) {
        return { ratePaise: 0, rateType: "day" };
      }
      const row = fallbackRes.rows[0];
      const rawPaise = Number(row.amount_paise);
      if (row.rate_type === "month") {
        const [year, month] = workDate.split("-").map(Number);
        const divisor = monthlyDivisorSetting === "26" ? 26 : monthlyDivisorSetting === "30" ? 30 : new Date(Date.UTC(year, month, 0)).getUTCDate();
        return { ratePaise: Math.floor(rawPaise / divisor + 0.5 + 1e-9), rateType: "month" };
      }
      return { ratePaise: rawPaise, rateType: row.rate_type };
    }
    async function findClosedSettlementForDate(tx, orgId, dateStr) {
      const res = await tx.query(`select id, period_start::text as period_start, period_end::text as period_end
     from settlements
     where org_id = $1
       and status = 'closed'
       and deleted_at is null
       and $2::date between period_start and period_end
     limit 1`, [orgId, dateStr]);
      return res.rows[0] ?? null;
    }
    async function isUserAssignedToSite(tx, orgId, userId, siteId) {
      const res = await tx.query(`select 1 from site_members
     where org_id = $1 and site_id = $2 and user_id = $3 and deleted_at is null
     limit 1`, [orgId, siteId, userId]);
      return res.rows.length > 0;
    }
    async function isUserAssignedToWorker(tx, orgId, userId, workerId) {
      const res = await tx.query(`select 1 from worker_sites ws
     join site_members sm on sm.site_id = ws.site_id and sm.org_id = ws.org_id
     where ws.org_id = $1 and ws.worker_id = $2 and sm.user_id = $3
       and ws.deleted_at is null and sm.deleted_at is null
     limit 1`, [orgId, workerId, userId]);
      return res.rows.length > 0;
    }
    async function acquireTxLock(tx, key) {
      await tx.query(`select pg_advisory_xact_lock(hashtext($1))`, [key]);
    }
    async function getOrgSettings(tx, orgId) {
      const res = await tx.query(`select id, name, ot_multiplier, monthly_divisor, munshi_backdate_days,
            munshi_can_view_rates, pay_cycle, leave_paid_for_staff,
            wo_paid_for_staff, leave_paid_for_labour, wo_paid_for_labour,
            default_language
     from organizations
     where id = $1 and deleted_at is null`, [orgId]);
      return res.rows[0] ?? null;
    }
  }
});

// backend/dist/modules/org/routes.js
var require_routes2 = __commonJS({
  "backend/dist/modules/org/routes.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    var express_1 = require("express");
    var zod_1 = require("zod");
    var context_1 = require_context();
    var auth_1 = require_auth();
    var validate_1 = require_validate();
    var crypto_1 = require_crypto();
    var phone_1 = require_phone();
    var errors_1 = require_errors();
    var env_1 = require_env();
    var router = (0, express_1.Router)();
    router.use(auth_1.requireAuth);
    var patchOrgSchema = zod_1.z.object({
      name: zod_1.z.string().trim().min(1).max(120).optional(),
      owner_name: zod_1.z.string().trim().max(100).optional(),
      phone: zod_1.z.string().trim().optional(),
      address: zod_1.z.string().trim().max(300).optional()
    });
    var patchSettingsSchema = zod_1.z.object({
      pay_cycle: zod_1.z.enum(["weekly", "fortnightly", "monthly", "custom"]).optional(),
      ot_multiplier: zod_1.z.number().min(1).max(4).optional(),
      monthly_divisor: zod_1.z.enum(["26", "30", "actual"]).optional(),
      leave_paid_for_staff: zod_1.z.boolean().optional(),
      wo_paid_for_staff: zod_1.z.boolean().optional(),
      leave_paid_for_labour: zod_1.z.boolean().optional(),
      wo_paid_for_labour: zod_1.z.boolean().optional(),
      munshi_backdate_days: zod_1.z.number().int().min(0).max(30).optional(),
      munshi_can_view_rates: zod_1.z.boolean().optional(),
      default_language: zod_1.z.enum(["hi", "en", "hinglish"]).optional()
    });
    var inviteSchema = zod_1.z.object({
      role: zod_1.z.enum(["munshi", "accountant"]),
      invited_name: zod_1.z.string().trim().max(100).optional(),
      invited_phone: zod_1.z.string().trim().optional(),
      site_ids: zod_1.z.array(zod_1.z.string().uuid()).default([]),
      expires_in_days: zod_1.z.number().int().min(1).max(30).default(7)
    });
    var patchMemberSchema = zod_1.z.object({
      role: zod_1.z.enum(["owner", "munshi", "accountant"]).optional(),
      can_view_rates: zod_1.z.boolean().nullable().optional(),
      status: zod_1.z.enum(["active", "disabled"]).optional()
    });
    router.get("/org", async (req, res, next) => {
      try {
        const row = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const r = await tx.query(`select id, name, owner_name, phone_e164, address, logo_file_id,
                pay_cycle, ot_multiplier, monthly_divisor, default_language,
                created_at, updated_at
         from organizations where id = $1 and deleted_at is null`, [req.auth.orgId]);
          return r.rows[0];
        });
        res.json({ org: row });
      } catch (err) {
        next(err);
      }
    });
    router.patch("/org", (0, auth_1.requirePermission)("canManageUsersAndSites"), (0, validate_1.validateBody)(patchOrgSchema), async (req, res, next) => {
      try {
        const body = req.body;
        const phone = body.phone ? (0, phone_1.normalizeIndianPhone)(body.phone) : void 0;
        const updated = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const r = await tx.query(`update organizations
           set name = coalesce($1, name),
               owner_name = coalesce($2, owner_name),
               phone_e164 = coalesce($3, phone_e164),
               address = coalesce($4, address),
               rev = rev + 1,
               updated_at = now()
           where id = $5 and deleted_at is null
           returning id, name, owner_name, phone_e164, address, rev, updated_at`, [body.name ?? null, body.owner_name ?? null, phone ?? null, body.address ?? null, req.auth.orgId]);
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "organization",
            entityId: req.auth.orgId,
            action: "update",
            newValue: body
          });
          return r.rows[0];
        });
        res.json({ org: updated });
      } catch (err) {
        next(err);
      }
    });
    router.get("/org/settings", async (req, res, next) => {
      try {
        const settings = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const r = await tx.query(`select pay_cycle, ot_multiplier, monthly_divisor,
                leave_paid_for_staff, wo_paid_for_staff,
                leave_paid_for_labour, wo_paid_for_labour,
                munshi_backdate_days, munshi_can_view_rates,
                default_language, rounding_mode
         from organizations where id = $1 and deleted_at is null`, [req.auth.orgId]);
          return r.rows[0];
        });
        res.json({ settings: { ...settings, ot_multiplier: Number(settings.ot_multiplier) } });
      } catch (err) {
        next(err);
      }
    });
    router.patch("/org/settings", (0, auth_1.requirePermission)("canManageUsersAndSites"), (0, validate_1.validateBody)(patchSettingsSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const updated = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const r = await tx.query(`update organizations
           set pay_cycle = coalesce($1, pay_cycle),
               ot_multiplier = coalesce($2, ot_multiplier),
               monthly_divisor = coalesce($3, monthly_divisor),
               leave_paid_for_staff = coalesce($4, leave_paid_for_staff),
               wo_paid_for_staff = coalesce($5, wo_paid_for_staff),
               leave_paid_for_labour = coalesce($6, leave_paid_for_labour),
               wo_paid_for_labour = coalesce($7, wo_paid_for_labour),
               munshi_backdate_days = coalesce($8, munshi_backdate_days),
               munshi_can_view_rates = coalesce($9, munshi_can_view_rates),
               default_language = coalesce($10, default_language),
               rev = rev + 1,
               updated_at = now()
           where id = $11 and deleted_at is null
           returning pay_cycle, ot_multiplier, monthly_divisor,
                     leave_paid_for_staff, wo_paid_for_staff,
                     leave_paid_for_labour, wo_paid_for_labour,
                     munshi_backdate_days, munshi_can_view_rates,
                     default_language, rounding_mode`, [
            b.pay_cycle ?? null,
            b.ot_multiplier ?? null,
            b.monthly_divisor ?? null,
            b.leave_paid_for_staff ?? null,
            b.wo_paid_for_staff ?? null,
            b.leave_paid_for_labour ?? null,
            b.wo_paid_for_labour ?? null,
            b.munshi_backdate_days ?? null,
            b.munshi_can_view_rates ?? null,
            b.default_language ?? null,
            req.auth.orgId
          ]);
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "organization_settings",
            entityId: req.auth.orgId,
            action: "update",
            newValue: b
          });
          return r.rows[0];
        });
        res.json({ settings: { ...updated, ot_multiplier: Number(updated.ot_multiplier) } });
      } catch (err) {
        next(err);
      }
    });
    router.get("/org/members", async (req, res, next) => {
      try {
        const isAdmin = req.auth.permissions.canManageUsersAndSites;
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const members = await tx.query(`select m.id, m.user_id, u.name, u.email, u.phone_e164, m.role,
                m.can_view_rates, m.status, m.created_at
         from memberships m
         join users u on u.id = m.user_id
         where m.org_id = $1 and m.deleted_at is null
         order by m.created_at asc`, [req.auth.orgId]);
          const invites = isAdmin ? await tx.query(`select id, code, role, invited_name, invited_phone_e164, site_ids, expires_at, created_at
             from invitations
             where org_id = $1 and accepted_at is null and revoked_at is null and expires_at > now()
             order by created_at desc`, [req.auth.orgId]) : { rows: [] };
          return {
            members: isAdmin ? members.rows : members.rows.map((m) => ({
              id: m.id,
              user_id: m.user_id,
              name: m.name,
              email: m.user_id === req.auth.userId ? m.email : null,
              phone_e164: m.user_id === req.auth.userId ? m.phone_e164 : null,
              role: m.role,
              can_view_rates: null,
              status: m.status,
              created_at: m.created_at
            })),
            pending_invites: invites.rows
          };
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    });
    router.post("/org/members/invite", (0, auth_1.requirePermission)("canManageUsersAndSites"), (0, validate_1.validateBody)(inviteSchema), async (req, res, next) => {
      try {
        const body = req.body;
        const invitedPhone = body.invited_phone ? (0, phone_1.normalizeIndianPhone)(body.invited_phone) : null;
        const created = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const orgRes = await tx.query(`select name from organizations where id = $1`, [req.auth.orgId]);
          const orgName = orgRes.rows[0]?.name ?? "HazriBook";
          const code = (0, crypto_1.generateInviteCode)(6);
          const id = (0, crypto_1.newId)();
          const expiresAt = new Date(Date.now() + body.expires_in_days * 24 * 60 * 60 * 1e3);
          const r = await tx.query(`insert into invitations (id, org_id, code, role, invited_name, invited_phone_e164, site_ids, created_by, expires_at)
           values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)
           returning id, code, role, invited_name, invited_phone_e164, site_ids, expires_at, created_at`, [
            id,
            req.auth.orgId,
            code,
            body.role,
            body.invited_name ?? null,
            invitedPhone,
            JSON.stringify(body.site_ids),
            req.auth.userId,
            expiresAt.toISOString()
          ]);
          const joinLink = `${env_1.env.appJoinBaseUrl}?code=${code}`;
          const whatsappText = `Namaste${body.invited_name ? ` ${body.invited_name} ji` : ""},
Aapko "${orgName}" HazriBook team me ${body.role} role se joda gaya hai.
Invite Code: ${code}
Join link: ${joinLink}
App khol kar "Invite Code" chunein aur apna password set karein.`;
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "invitation",
            entityId: id,
            action: "create",
            newValue: { role: body.role, code }
          });
          return {
            invite: r.rows[0],
            join_link: joinLink,
            whatsapp_message: whatsappText
          };
        });
        res.status(201).json(created);
      } catch (err) {
        next(err);
      }
    });
    router.patch("/org/members/:id", (0, auth_1.requirePermission)("canManageUsersAndSites"), (0, validate_1.validateBody)(patchMemberSchema), async (req, res, next) => {
      try {
        const body = req.body;
        const memberId = String(req.params.id);
        const updated = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const cur = await tx.query(`select id, user_id, role, can_view_rates, status from memberships
           where id = $1 and org_id = $2 and deleted_at is null`, [memberId, req.auth.orgId]);
          const existing = cur.rows[0];
          if (!existing)
            throw errors_1.AppError.notFound("MEMBER_NOT_FOUND", "Team member not found");
          const demotingOwner = existing.role === "owner" && (body.role && body.role !== "owner" || body.status === "disabled");
          if (demotingOwner) {
            const owners = await tx.query(`select count(*)::int as c from memberships
             where org_id = $1 and role = 'owner' and status = 'active' and deleted_at is null`, [req.auth.orgId]);
            if (Number(owners.rows[0]?.c ?? 0) <= 1) {
              throw errors_1.AppError.badRequest("LAST_OWNER", "Cannot disable or demote the last active owner of this organization.");
            }
          }
          const r = await tx.query(`update memberships
           set role = coalesce($1, role),
               can_view_rates = case when $2::boolean is not null then $2::boolean else can_view_rates end,
               status = coalesce($3, status),
               updated_at = now()
           where id = $4 and org_id = $5
           returning id, user_id, role, can_view_rates, status`, [
            body.role ?? null,
            body.can_view_rates === void 0 ? null : body.can_view_rates,
            body.status ?? null,
            memberId,
            req.auth.orgId
          ]);
          const nextRow = r.rows[0];
          if (body.status === "disabled" || body.role && body.role !== existing.role) {
            await tx.query(`update refresh_tokens set revoked_at = now()
             where user_id = $1 and org_id = $2 and revoked_at is null`, [existing.user_id, req.auth.orgId]);
          }
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "membership",
            entityId: memberId,
            action: "update",
            oldValue: existing,
            newValue: nextRow
          });
          return nextRow;
        });
        res.json({ member: updated });
      } catch (err) {
        next(err);
      }
    });
    router.delete("/org/members/:id", (0, auth_1.requirePermission)("canManageUsersAndSites"), async (req, res, next) => {
      try {
        const memberId = String(req.params.id);
        await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const cur = await tx.query(`select user_id, role from memberships
           where id = $1 and org_id = $2 and deleted_at is null`, [memberId, req.auth.orgId]);
          if (!cur.rows[0])
            throw errors_1.AppError.notFound("MEMBER_NOT_FOUND", "Team member not found");
          if (cur.rows[0].user_id === req.auth.userId) {
            throw errors_1.AppError.badRequest("CANNOT_REMOVE_SELF", "You cannot remove yourself from the organization.");
          }
          await tx.query(`update memberships set status = 'disabled', deleted_at = now(), updated_at = now()
           where id = $1 and org_id = $2`, [memberId, req.auth.orgId]);
          await tx.query(`update refresh_tokens set revoked_at = now()
           where user_id = $1 and org_id = $2 and revoked_at is null`, [cur.rows[0].user_id, req.auth.orgId]);
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "membership",
            entityId: memberId,
            action: "delete"
          });
        });
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    });
    exports2.default = router;
  }
});

// backend/dist/modules/sites/routes.js
var require_routes3 = __commonJS({
  "backend/dist/modules/sites/routes.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    var express_1 = require("express");
    var zod_1 = require("zod");
    var context_1 = require_context();
    var auth_1 = require_auth();
    var validate_1 = require_validate();
    var crypto_1 = require_crypto();
    var errors_1 = require_errors();
    var router = (0, express_1.Router)();
    router.use(auth_1.requireAuth);
    var createSiteSchema = zod_1.z.object({
      id: zod_1.z.string().uuid().optional(),
      name: zod_1.z.string().trim().min(1).max(120),
      client_name: zod_1.z.string().trim().max(120).optional(),
      address: zod_1.z.string().trim().max(300).optional(),
      lat: zod_1.z.number().min(-90).max(90).optional(),
      lng: zod_1.z.number().min(-180).max(180).optional()
    });
    var patchSiteSchema = zod_1.z.object({
      name: zod_1.z.string().trim().min(1).max(120).optional(),
      client_name: zod_1.z.string().trim().max(120).nullable().optional(),
      address: zod_1.z.string().trim().max(300).nullable().optional(),
      lat: zod_1.z.number().min(-90).max(90).nullable().optional(),
      lng: zod_1.z.number().min(-180).max(180).nullable().optional(),
      status: zod_1.z.enum(["active", "archived"]).optional()
    });
    var assignIdsSchema = zod_1.z.object({
      user_ids: zod_1.z.array(zod_1.z.string().uuid()).optional(),
      worker_ids: zod_1.z.array(zod_1.z.string().uuid()).optional()
    });
    router.get("/sites", async (req, res, next) => {
      try {
        const sites = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          if (req.auth.role === "munshi") {
            const r2 = await tx.query(`select s.*,
                  (select count(*)::int from worker_sites ws
                   join workers w on w.id = ws.worker_id and w.deleted_at is null and w.status = 'active'
                   where ws.site_id = s.id and ws.deleted_at is null) as worker_count
           from sites s
           join site_members sm on sm.site_id = s.id and sm.user_id = $2 and sm.deleted_at is null
           where s.org_id = $1 and s.deleted_at is null
           order by s.created_at asc`, [req.auth.orgId, req.auth.userId]);
            return r2.rows;
          }
          const r = await tx.query(`select s.*,
                (select count(*)::int from worker_sites ws
                 join workers w on w.id = ws.worker_id and w.deleted_at is null and w.status = 'active'
                 where ws.site_id = s.id and ws.deleted_at is null) as worker_count
         from sites s
         where s.org_id = $1 and s.deleted_at is null
         order by s.created_at asc`, [req.auth.orgId]);
          return r.rows;
        });
        res.json({ sites });
      } catch (err) {
        next(err);
      }
    });
    router.post("/sites", (0, auth_1.requirePermission)("canManageUsersAndSites"), (0, validate_1.validateBody)(createSiteSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const site = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const id = b.id ?? (0, crypto_1.newId)();
          const r = await tx.query(`insert into sites (id, org_id, name, client_name, address, lat, lng, created_by, updated_by)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $8)
           returning *`, [
            id,
            req.auth.orgId,
            b.name,
            b.client_name ?? null,
            b.address ?? null,
            b.lat ?? null,
            b.lng ?? null,
            req.auth.userId
          ]);
          await (0, context_1.recordChangeLog)(tx, {
            orgId: req.auth.orgId,
            entity: "site",
            entityId: id,
            action: "upsert",
            rev: 1,
            data: r.rows[0]
          });
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "site",
            entityId: id,
            action: "create",
            newValue: r.rows[0]
          });
          return r.rows[0];
        });
        res.status(201).json({ site });
      } catch (err) {
        next(err);
      }
    });
    router.get("/sites/:id", (0, validate_1.validateUuidParam)("id"), async (req, res, next) => {
      try {
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          if (req.auth.role === "munshi") {
            const assigned = await (0, context_1.isUserAssignedToSite)(tx, req.auth.orgId, req.auth.userId, String(req.params.id));
            if (!assigned)
              throw errors_1.AppError.forbidden("SITE_NOT_ASSIGNED", "You are not assigned to this site.");
          }
          const siteRes = await tx.query(`select * from sites where id = $1 and org_id = $2 and deleted_at is null`, [req.params.id, req.auth.orgId]);
          if (!siteRes.rows[0])
            throw errors_1.AppError.notFound("SITE_NOT_FOUND", "Site not found");
          const members = await tx.query(`select u.id, u.name, m.role from site_members sm
         join users u on u.id = sm.user_id
         join memberships m on m.user_id = u.id and m.org_id = sm.org_id
         where sm.site_id = $1 and sm.org_id = $2 and sm.deleted_at is null`, [req.params.id, req.auth.orgId]);
          const workers = await tx.query(`select w.id, w.name, w.category, w.phone_e164
         from worker_sites ws
         join workers w on w.id = ws.worker_id
         where ws.site_id = $1 and ws.org_id = $2 and ws.deleted_at is null and w.deleted_at is null`, [req.params.id, req.auth.orgId]);
          return { site: siteRes.rows[0], members: members.rows, workers: workers.rows };
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    });
    router.patch("/sites/:id", (0, auth_1.requirePermission)("canManageUsersAndSites"), (0, validate_1.validateBody)(patchSiteSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const site = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const cur = await tx.query(`select * from sites where id = $1 and org_id = $2 and deleted_at is null`, [req.params.id, req.auth.orgId]);
          if (!cur.rows[0])
            throw errors_1.AppError.notFound("SITE_NOT_FOUND", "Site not found");
          const r = await tx.query(`update sites
           set name = coalesce($1, name),
               client_name = case when $2::text is not null then $2::text else client_name end,
               address = case when $3::text is not null then $3::text else address end,
               lat = case when $4::numeric is not null then $4::numeric else lat end,
               lng = case when $5::numeric is not null then $5::numeric else lng end,
               status = coalesce($6, status),
               rev = rev + 1,
               updated_by = $7,
               updated_at = now()
           where id = $8 and org_id = $9
           returning *`, [
            b.name ?? null,
            b.client_name ?? null,
            b.address ?? null,
            b.lat ?? null,
            b.lng ?? null,
            b.status ?? null,
            req.auth.userId,
            req.params.id,
            req.auth.orgId
          ]);
          await (0, context_1.recordChangeLog)(tx, {
            orgId: req.auth.orgId,
            entity: "site",
            entityId: r.rows[0].id,
            action: "upsert",
            rev: r.rows[0].rev,
            data: r.rows[0]
          });
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "site",
            entityId: r.rows[0].id,
            action: "update",
            oldValue: cur.rows[0],
            newValue: r.rows[0]
          });
          return r.rows[0];
        });
        res.json({ site });
      } catch (err) {
        next(err);
      }
    });
    router.delete("/sites/:id", (0, auth_1.requirePermission)("canSoftDelete"), async (req, res, next) => {
      try {
        await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const r = await tx.query(`update sites set deleted_at = now(), status = 'archived', rev = rev + 1, updated_by = $1, updated_at = now()
           where id = $2 and org_id = $3 and deleted_at is null
           returning id, rev`, [req.auth.userId, req.params.id, req.auth.orgId]);
          if (!r.rows[0])
            throw errors_1.AppError.notFound("SITE_NOT_FOUND", "Site not found");
          await (0, context_1.recordChangeLog)(tx, {
            orgId: req.auth.orgId,
            entity: "site",
            entityId: r.rows[0].id,
            action: "delete",
            rev: r.rows[0].rev,
            data: { id: r.rows[0].id, deleted: true }
          });
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "site",
            entityId: r.rows[0].id,
            action: "delete"
          });
        });
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    });
    router.put("/sites/:id/members", (0, validate_1.validateUuidParam)("id"), (0, auth_1.requirePermission)("canManageUsersAndSites"), (0, validate_1.validateBody)(assignIdsSchema), async (req, res, next) => {
      try {
        const userIds = Array.from(new Set(req.body.user_ids ?? []));
        await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const s = await tx.query(`select 1 from sites where id = $1 and org_id = $2 and deleted_at is null`, [
            req.params.id,
            req.auth.orgId
          ]);
          if (!s.rows[0])
            throw errors_1.AppError.notFound("SITE_NOT_FOUND", "Site not found");
          if (userIds.length > 0) {
            const valid = await tx.query(`select user_id from memberships where org_id = $1 and user_id = any($2::uuid[]) and deleted_at is null`, [req.auth.orgId, userIds]);
            if (valid.rows.length !== userIds.length) {
              throw errors_1.AppError.badRequest("INVALID_MEMBER_ID", "One or more users do not belong to this organization.");
            }
          }
          await tx.query(`update site_members set deleted_at = now() where site_id = $1 and org_id = $2 and deleted_at is null`, [req.params.id, req.auth.orgId]);
          for (const uid of userIds) {
            await tx.query(`insert into site_members (id, org_id, site_id, user_id) values ($1, $2, $3, $4)`, [(0, crypto_1.newId)(), req.auth.orgId, req.params.id, uid]);
          }
        });
        res.json({ ok: true, assigned_count: userIds.length });
      } catch (err) {
        next(err);
      }
    });
    router.put("/sites/:id/workers", (0, validate_1.validateUuidParam)("id"), (0, auth_1.requirePermission)("canManageUsersAndSites"), (0, validate_1.validateBody)(assignIdsSchema), async (req, res, next) => {
      try {
        const workerIds = Array.from(new Set(req.body.worker_ids ?? []));
        await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const s = await tx.query(`select 1 from sites where id = $1 and org_id = $2 and deleted_at is null`, [
            req.params.id,
            req.auth.orgId
          ]);
          if (!s.rows[0])
            throw errors_1.AppError.notFound("SITE_NOT_FOUND", "Site not found");
          if (workerIds.length > 0) {
            const valid = await tx.query(`select id from workers where org_id = $1 and id = any($2::uuid[]) and deleted_at is null`, [req.auth.orgId, workerIds]);
            if (valid.rows.length !== workerIds.length) {
              throw errors_1.AppError.badRequest("INVALID_WORKER_ID", "One or more workers do not belong to this organization.");
            }
          }
          await tx.query(`update worker_sites set deleted_at = now() where site_id = $1 and org_id = $2 and deleted_at is null`, [req.params.id, req.auth.orgId]);
          for (const wid of workerIds) {
            await tx.query(`insert into worker_sites (id, org_id, worker_id, site_id) values ($1, $2, $3, $4)`, [(0, crypto_1.newId)(), req.auth.orgId, wid, req.params.id]);
          }
        });
        res.json({ ok: true, assigned_count: workerIds.length });
      } catch (err) {
        next(err);
      }
    });
    exports2.default = router;
  }
});

// backend/dist/lib/dates.js
var require_dates = __commonJS({
  "backend/dist/lib/dates.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.todayIST = todayIST;
    exports2.isValidISODate = isValidISODate;
    exports2.diffDays = diffDays;
    exports2.formatDDMMYYYY = formatDDMMYYYY;
    exports2.monthBounds = monthBounds;
    exports2.formatMonthLabel = formatMonthLabel;
    exports2.addDays = addDays;
    exports2.toISODateString = toISODateString;
    function todayIST() {
      const now = /* @__PURE__ */ new Date();
      const istMs = now.getTime() + 5.5 * 60 * 60 * 1e3;
      return new Date(istMs).toISOString().slice(0, 10);
    }
    function isValidISODate(dateStr) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr))
        return false;
      const [y, m, d] = dateStr.split("-").map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d));
      return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
    }
    function diffDays(dateA, dateB) {
      const a = Date.parse(`${dateA}T00:00:00Z`);
      const b = Date.parse(`${dateB}T00:00:00Z`);
      return Math.round((a - b) / (24 * 60 * 60 * 1e3));
    }
    function formatDDMMYYYY(isoDate) {
      const [y, m, d] = isoDate.split("-");
      return `${d}-${m}-${y}`;
    }
    function monthBounds(monthStr) {
      if (!/^\d{4}-\d{2}$/.test(monthStr)) {
        throw new Error("month must be YYYY-MM");
      }
      const [year, month] = monthStr.split("-").map(Number);
      if (month < 1 || month > 12)
        throw new Error("Invalid month");
      const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
      return {
        start: `${year}-${String(month).padStart(2, "0")}-01`,
        end: `${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`,
        year,
        month,
        daysInMonth
      };
    }
    function formatMonthLabel(monthOrStart) {
      const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const [y, m] = monthOrStart.split("-").map(Number);
      return `${months[(m ?? 1) - 1]} ${y}`;
    }
    function addDays(isoDate, days) {
      const dt = /* @__PURE__ */ new Date(`${isoDate}T00:00:00Z`);
      dt.setUTCDate(dt.getUTCDate() + days);
      return dt.toISOString().slice(0, 10);
    }
    function toISODateString(value) {
      if (typeof value === "string") {
        if (/^\d{4}-\d{2}-\d{2}/.test(value))
          return value.slice(0, 10);
      }
      if (value instanceof Date && !Number.isNaN(value.getTime())) {
        const y = value.getFullYear();
        const m = String(value.getMonth() + 1).padStart(2, "0");
        const d = String(value.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
      }
      return String(value ?? "").slice(0, 10);
    }
  }
});

// backend/dist/modules/workers/routes.js
var require_routes4 = __commonJS({
  "backend/dist/modules/workers/routes.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    var express_1 = require("express");
    var zod_1 = require("zod");
    var context_1 = require_context();
    var auth_1 = require_auth();
    var validate_1 = require_validate();
    var crypto_1 = require_crypto();
    var phone_1 = require_phone();
    var dates_1 = require_dates();
    var errors_1 = require_errors();
    var router = (0, express_1.Router)();
    router.use(auth_1.requireAuth);
    var createWorkerSchema = zod_1.z.object({
      id: zod_1.z.string().uuid().optional(),
      name: zod_1.z.string().trim().min(1).max(120),
      phone: zod_1.z.string().trim().min(10),
      category: zod_1.z.enum(["labour", "skilled", "staff", "piece", "gang_member"]),
      rate_type: zod_1.z.enum(["day", "month", "hour"]).default("day"),
      rate_paise: zod_1.z.number().int().min(0),
      effective_from: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      site_ids: zod_1.z.array(zod_1.z.string().uuid()).default([]),
      opening_balance_paise: zod_1.z.number().int().optional(),
      // + owed to worker, - worker owes contractor
      gang_id: zod_1.z.string().uuid().nullable().optional(),
      joined_on: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      address: zod_1.z.string().trim().max(300).optional(),
      id_type: zod_1.z.string().trim().max(40).optional(),
      id_number: zod_1.z.string().trim().max(40).optional(),
      upi_id: zod_1.z.string().trim().max(100).optional(),
      bank_account: zod_1.z.string().trim().max(40).optional(),
      ifsc: zod_1.z.string().trim().max(20).optional(),
      emergency_name: zod_1.z.string().trim().max(100).optional(),
      emergency_phone: zod_1.z.string().trim().max(20).optional(),
      notes: zod_1.z.string().trim().max(500).optional()
    });
    var patchWorkerSchema = zod_1.z.object({
      name: zod_1.z.string().trim().min(1).max(120).optional(),
      phone: zod_1.z.string().trim().min(10).optional(),
      category: zod_1.z.enum(["labour", "skilled", "staff", "piece", "gang_member"]).optional(),
      gang_id: zod_1.z.string().uuid().nullable().optional(),
      joined_on: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      left_on: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      address: zod_1.z.string().trim().max(300).nullable().optional(),
      id_type: zod_1.z.string().trim().max(40).nullable().optional(),
      id_number: zod_1.z.string().trim().max(40).nullable().optional(),
      upi_id: zod_1.z.string().trim().max(100).nullable().optional(),
      bank_account: zod_1.z.string().trim().max(40).nullable().optional(),
      ifsc: zod_1.z.string().trim().max(20).nullable().optional(),
      emergency_name: zod_1.z.string().trim().max(100).nullable().optional(),
      emergency_phone: zod_1.z.string().trim().max(20).nullable().optional(),
      notes: zod_1.z.string().trim().max(500).nullable().optional(),
      status: zod_1.z.enum(["active", "archived"]).optional()
    });
    var addRateSchema = zod_1.z.object({
      id: zod_1.z.string().uuid().optional(),
      effective_from: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      rate_type: zod_1.z.enum(["day", "month", "hour"]).default("day"),
      amount_paise: zod_1.z.number().int().min(0),
      ot_rate_paise: zod_1.z.number().int().min(0).nullable().optional()
    });
    var gangSchema = zod_1.z.object({
      id: zod_1.z.string().uuid().optional(),
      name: zod_1.z.string().trim().min(1).max(120),
      leader_worker_id: zod_1.z.string().uuid().nullable().optional(),
      pay_through_leader: zod_1.z.boolean().default(false)
    });
    router.get("/workers", async (req, res, next) => {
      try {
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
        const siteId = typeof req.query.site === "string" ? req.query.site.trim() : "";
        const status = typeof req.query.status === "string" ? req.query.status.trim() : "active";
        const category = typeof req.query.category === "string" ? req.query.category.trim() : "";
        const balanceFilter = typeof req.query.balance === "string" ? req.query.balance.trim() : "";
        const canSeeMoney = req.auth.permissions.canViewRatesAndBalances;
        const workers = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const params = [req.auth.orgId];
          const where = ["w.org_id = $1"];
          if (status === "archived") {
            where.push(`w.status = 'archived'`);
          } else {
            where.push("w.deleted_at is null");
            if (status !== "all") {
              params.push(status);
              where.push(`w.status = $${params.length}`);
            }
          }
          if (category) {
            params.push(category);
            where.push(`w.category = $${params.length}::worker_category`);
          }
          if (search) {
            params.push(`%${search.toLowerCase()}%`);
            where.push(`(lower(w.name) like $${params.length} or w.phone_e164 like $${params.length})`);
          }
          if (siteId) {
            params.push(siteId);
            where.push(`exists (select 1 from worker_sites ws where ws.worker_id = w.id and ws.site_id = $${params.length} and ws.deleted_at is null)`);
          }
          if (req.auth.role === "munshi") {
            params.push(req.auth.userId);
            where.push(`exists (
            select 1 from worker_sites ws
            join site_members sm on sm.site_id = ws.site_id and sm.user_id = $${params.length} and sm.deleted_at is null
            where ws.worker_id = w.id and ws.deleted_at is null
          )`);
          }
          const refDate = typeof req.query.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date) ? req.query.date : (0, dates_1.todayIST)();
          const monthStart = `${refDate.slice(0, 7)}-01`;
          const monthDaysIn = new Date(Date.UTC(Number(refDate.slice(0, 4)), Number(refDate.slice(5, 7)), 0)).getUTCDate();
          const monthEnd = `${refDate.slice(0, 7)}-${String(monthDaysIn).padStart(2, "0")}`;
          params.push(monthStart, monthEnd);
          const msIdx = params.length - 1;
          const meIdx = params.length;
          const r = await tx.query(`select w.id, w.name, w.phone_e164, w.category, w.gang_id, w.joined_on::text as joined_on,
                w.left_on::text as left_on, w.photo_file_id, w.status, w.id_type, w.id_last4,
                w.upi_id, w.ifsc, w.notes, w.rev, w.created_at, w.updated_at,
                coalesce(wb.balance_paise, 0)::bigint as balance_paise,
                (select coalesce(sum(a.units), 0) from attendance a
                 where a.worker_id = w.id and a.org_id = w.org_id and a.work_date between $${msIdx}::date and $${meIdx}::date and a.deleted_at is null) as month_days,
                (select coalesce(sum(a.earned_paise), 0)::bigint from attendance a
                 where a.worker_id = w.id and a.org_id = w.org_id and a.work_date between $${msIdx}::date and $${meIdx}::date and a.deleted_at is null) as month_att_paise,
                (select coalesce(sum(l.amount_paise), 0)::bigint from work_logs l
                 where l.worker_id = w.id and l.org_id = w.org_id and l.counts_for_pay and l.work_date between $${msIdx}::date and $${meIdx}::date and l.deleted_at is null) as month_piece_paise,
                (select max(t.txn_date)::text from transactions t
                 where t.worker_id = w.id and t.org_id = w.org_id and t.type in ('payment', 'advance') and t.deleted_at is null) as last_payment_at,
                (select rh.amount_paise from rate_history rh
                 where rh.worker_id = w.id and rh.deleted_at is null
                 order by rh.effective_from desc, rh.created_at desc limit 1)::bigint as current_rate_paise,
                (select rh.rate_type from rate_history rh
                 where rh.worker_id = w.id and rh.deleted_at is null
                 order by rh.effective_from desc, rh.created_at desc limit 1) as current_rate_type
         from workers w
         left join worker_balance wb on wb.worker_id = w.id
         where ${where.join(" and ")}
         order by w.name asc`, params);
          let rows = r.rows.map((row) => ({
            ...row,
            balance_paise: canSeeMoney ? Number(row.balance_paise ?? 0) : null,
            month_days: Number(Number(row.month_days ?? 0).toFixed(2)),
            month_earned_paise: canSeeMoney ? Number(row.month_att_paise ?? 0) + Number(row.month_piece_paise ?? 0) : null,
            last_payment_at: row.last_payment_at ?? null,
            current_rate_paise: canSeeMoney && row.current_rate_paise != null ? Number(row.current_rate_paise) : null
          }));
          if (canSeeMoney && balanceFilter === "owed") {
            rows = rows.filter((x) => (x.balance_paise ?? 0) > 0);
          } else if (canSeeMoney && balanceFilter === "advance") {
            rows = rows.filter((x) => (x.balance_paise ?? 0) < 0);
          }
          return rows;
        });
        res.json({ workers });
      } catch (err) {
        next(err);
      }
    });
    router.post("/workers", (0, auth_1.requirePermission)("canAddWorker"), (0, validate_1.validateBody)(createWorkerSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const phoneE164 = (0, phone_1.normalizeIndianPhone)(b.phone);
        const effectiveFrom = b.effective_from ?? b.joined_on ?? (0, dates_1.todayIST)();
        const result = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const dup = await tx.query(`select id, name from workers
           where org_id = $1 and phone_e164 = $2 and deleted_at is null`, [req.auth.orgId, phoneE164]);
          if (dup.rows.length > 0) {
            throw errors_1.AppError.conflict("DUPLICATE_WORKER_PHONE", `A worker named "${dup.rows[0].name}" already uses ${phoneE164}.`, { existing_worker_id: dup.rows[0].id });
          }
          const workerId = b.id ?? (0, crypto_1.newId)();
          const r = await tx.query(`insert into workers (
             id, org_id, name, phone_e164, category, gang_id, joined_on, address,
             id_type, id_last4, id_number_enc, upi_id, bank_account_enc, ifsc,
             emergency_name, emergency_phone, notes, created_by, updated_by
           ) values (
             $1, $2, $3, $4, $5::worker_category, $6, $7::date, $8,
             $9, $10, $11, $12, $13, $14,
             $15, $16, $17, $18, $18
           )
           returning id, name, phone_e164, category, gang_id, joined_on::text as joined_on,
                     address, id_type, id_last4, upi_id, ifsc, emergency_name, emergency_phone,
                     notes, status, rev, created_at, updated_at`, [
            workerId,
            req.auth.orgId,
            b.name,
            phoneE164,
            b.category,
            b.gang_id ?? null,
            b.joined_on ?? (0, dates_1.todayIST)(),
            b.address ?? null,
            b.id_type ?? null,
            (0, crypto_1.extractLast4)(b.id_number),
            (0, crypto_1.encryptField)(b.id_number),
            b.upi_id ?? null,
            (0, crypto_1.encryptField)(b.bank_account),
            b.ifsc ?? null,
            b.emergency_name ?? null,
            b.emergency_phone ?? null,
            b.notes ?? null,
            req.auth.userId
          ]);
          await tx.query(`insert into rate_history (id, org_id, worker_id, effective_from, rate_type, amount_paise, created_by, updated_by)
           values ($1, $2, $3, $4::date, $5, $6, $7, $7)`, [(0, crypto_1.newId)(), req.auth.orgId, workerId, effectiveFrom, b.rate_type, b.rate_paise, req.auth.userId]);
          for (const siteId of b.site_ids) {
            await tx.query(`insert into worker_sites (id, org_id, worker_id, site_id)
             values ($1, $2, $3, $4)
             on conflict do nothing`, [(0, crypto_1.newId)(), req.auth.orgId, workerId, siteId]);
          }
          if (b.opening_balance_paise && b.opening_balance_paise !== 0) {
            const direction = b.opening_balance_paise > 0 ? "credit" : "debit";
            const absAmt = Math.abs(b.opening_balance_paise);
            await tx.query(`insert into transactions (id, org_id, worker_id, site_id, txn_date, type, direction, amount_paise, note, created_by)
             values ($1, $2, $3, $4, $5::date, 'opening', $6, $7, 'Purani baaki', $8)`, [
              (0, crypto_1.newId)(),
              req.auth.orgId,
              workerId,
              b.site_ids[0] ?? null,
              effectiveFrom,
              direction,
              absAmt,
              req.auth.userId
            ]);
          }
          await (0, context_1.recordChangeLog)(tx, {
            orgId: req.auth.orgId,
            entity: "worker",
            entityId: workerId,
            action: "upsert",
            rev: 1,
            data: r.rows[0]
          });
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "worker",
            entityId: workerId,
            action: "create",
            newValue: { ...r.rows[0], rate_paise: b.rate_paise, opening_balance_paise: b.opening_balance_paise ?? 0 }
          });
          return {
            ...r.rows[0],
            current_rate_paise: b.rate_paise,
            current_rate_type: b.rate_type,
            balance_paise: b.opening_balance_paise ?? 0
          };
        });
        res.status(201).json({ worker: result });
      } catch (err) {
        next(err);
      }
    });
    router.get("/workers/:id", (0, validate_1.validateUuidParam)("id"), async (req, res, next) => {
      try {
        const canSeeMoney = req.auth.permissions.canViewRatesAndBalances;
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          if (req.auth.role === "munshi") {
            const ok = await (0, context_1.isUserAssignedToWorker)(tx, req.auth.orgId, req.auth.userId, String(req.params.id));
            if (!ok)
              throw errors_1.AppError.forbidden("WORKER_NOT_ASSIGNED", "You are not assigned to this worker.");
          }
          const r = await tx.query(`select w.id, w.name, w.phone_e164, w.category, w.gang_id, w.joined_on::text as joined_on,
                w.left_on::text as left_on, w.photo_file_id, w.address, w.id_type, w.id_last4,
                w.upi_id, w.ifsc, w.emergency_name, w.emergency_phone, w.notes, w.status, w.rev,
                w.created_at, w.updated_at,
                coalesce(wb.balance_paise, 0)::bigint as balance_paise
         from workers w
         left join worker_balance wb on wb.worker_id = w.id
         where w.id = $1 and w.org_id = $2 and w.deleted_at is null`, [req.params.id, req.auth.orgId]);
          if (!r.rows[0])
            throw errors_1.AppError.notFound("WORKER_NOT_FOUND", "Worker not found");
          const sites = await tx.query(`select s.id, s.name from worker_sites ws
         join sites s on s.id = ws.site_id
         where ws.worker_id = $1 and ws.org_id = $2 and ws.deleted_at is null and s.deleted_at is null`, [req.params.id, req.auth.orgId]);
          const wRow = r.rows[0];
          return {
            worker: {
              ...wRow,
              balance_paise: canSeeMoney ? Number(wRow.balance_paise ?? 0) : null,
              upi_id: canSeeMoney ? wRow.upi_id : null,
              ifsc: canSeeMoney ? wRow.ifsc : null,
              id_last4: canSeeMoney ? wRow.id_last4 : null,
              id_type: canSeeMoney ? wRow.id_type : null
            },
            sites: sites.rows
          };
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    });
    router.patch("/workers/:id", (0, auth_1.requirePermission)("canAddWorker"), (0, validate_1.validateBody)(patchWorkerSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const phoneE164 = b.phone ? (0, phone_1.normalizeIndianPhone)(b.phone) : null;
        const worker = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const cur = await tx.query(`select * from workers where id = $1 and org_id = $2 and deleted_at is null`, [req.params.id, req.auth.orgId]);
          if (!cur.rows[0])
            throw errors_1.AppError.notFound("WORKER_NOT_FOUND", "Worker not found");
          if (phoneE164 && phoneE164 !== cur.rows[0].phone_e164) {
            const dup = await tx.query(`select id, name from workers
             where org_id = $1 and phone_e164 = $2 and id <> $3 and deleted_at is null`, [req.auth.orgId, phoneE164, req.params.id]);
            if (dup.rows.length > 0) {
              throw errors_1.AppError.conflict("DUPLICATE_WORKER_PHONE", `A worker named "${dup.rows[0].name}" already uses ${phoneE164}.`, { existing_worker_id: dup.rows[0].id });
            }
          }
          const r = await tx.query(`update workers
           set name = coalesce($1, name),
               phone_e164 = coalesce($2, phone_e164),
               category = coalesce($3::worker_category, category),
               gang_id = case when $4::boolean then $5::uuid else gang_id end,
               joined_on = case when $6::boolean then $7::date else joined_on end,
               left_on = case when $8::boolean then $9::date else left_on end,
               address = case when $10::boolean then $11 else address end,
               id_type = case when $12::boolean then $13 else id_type end,
               id_last4 = case when $14::boolean then $15 else id_last4 end,
               id_number_enc = case when $14::boolean then $16 else id_number_enc end,
               upi_id = case when $17::boolean then $18 else upi_id end,
               bank_account_enc = case when $19::boolean then $20 else bank_account_enc end,
               ifsc = case when $21::boolean then $22 else ifsc end,
               emergency_name = case when $23::boolean then $24 else emergency_name end,
               emergency_phone = case when $25::boolean then $26 else emergency_phone end,
               notes = case when $27::boolean then $28 else notes end,
               status = coalesce($29, status),
               rev = rev + 1,
               updated_by = $30,
               updated_at = now()
           where id = $31 and org_id = $32
           returning id, name, phone_e164, category, gang_id, joined_on::text as joined_on,
                     left_on::text as left_on, address, id_type, id_last4, upi_id, ifsc,
                     emergency_name, emergency_phone, notes, status, rev, updated_at`, [
            b.name ?? null,
            phoneE164,
            b.category ?? null,
            b.gang_id !== void 0,
            b.gang_id ?? null,
            b.joined_on !== void 0,
            b.joined_on ?? null,
            b.left_on !== void 0,
            b.left_on ?? null,
            b.address !== void 0,
            b.address ?? null,
            b.id_type !== void 0,
            b.id_type ?? null,
            b.id_number !== void 0,
            (0, crypto_1.extractLast4)(b.id_number),
            (0, crypto_1.encryptField)(b.id_number),
            b.upi_id !== void 0,
            b.upi_id ?? null,
            b.bank_account !== void 0,
            (0, crypto_1.encryptField)(b.bank_account),
            b.ifsc !== void 0,
            b.ifsc ?? null,
            b.emergency_name !== void 0,
            b.emergency_name ?? null,
            b.emergency_phone !== void 0,
            b.emergency_phone ?? null,
            b.notes !== void 0,
            b.notes ?? null,
            b.status ?? null,
            req.auth.userId,
            req.params.id,
            req.auth.orgId
          ]);
          await (0, context_1.recordChangeLog)(tx, {
            orgId: req.auth.orgId,
            entity: "worker",
            entityId: r.rows[0].id,
            action: "upsert",
            rev: r.rows[0].rev,
            data: r.rows[0]
          });
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "worker",
            entityId: r.rows[0].id,
            action: "update",
            newValue: r.rows[0]
          });
          return r.rows[0];
        });
        res.json({ worker });
      } catch (err) {
        next(err);
      }
    });
    router.delete("/workers/:id", (0, auth_1.requirePermission)("canSoftDelete"), async (req, res, next) => {
      try {
        await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const r = await tx.query(`update workers set deleted_at = now(), status = 'archived', rev = rev + 1, updated_by = $1, updated_at = now()
           where id = $2 and org_id = $3 and deleted_at is null
           returning id, rev`, [req.auth.userId, req.params.id, req.auth.orgId]);
          if (!r.rows[0])
            throw errors_1.AppError.notFound("WORKER_NOT_FOUND", "Worker not found");
          await (0, context_1.recordChangeLog)(tx, {
            orgId: req.auth.orgId,
            entity: "worker",
            entityId: r.rows[0].id,
            action: "delete",
            rev: r.rows[0].rev,
            data: { id: r.rows[0].id, deleted: true }
          });
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "worker",
            entityId: r.rows[0].id,
            action: "delete"
          });
        });
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    });
    router.post("/workers/:id/restore", (0, auth_1.requirePermission)("canSoftDelete"), async (req, res, next) => {
      try {
        const worker = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const r = await tx.query(`update workers set deleted_at = null, status = 'active', rev = rev + 1, updated_by = $1, updated_at = now()
           where id = $2 and org_id = $3
           returning id, name, phone_e164, category, status, rev`, [req.auth.userId, req.params.id, req.auth.orgId]);
          if (!r.rows[0])
            throw errors_1.AppError.notFound("WORKER_NOT_FOUND", "Worker not found");
          await (0, context_1.recordChangeLog)(tx, {
            orgId: req.auth.orgId,
            entity: "worker",
            entityId: r.rows[0].id,
            action: "upsert",
            rev: r.rows[0].rev,
            data: r.rows[0]
          });
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "worker",
            entityId: r.rows[0].id,
            action: "restore"
          });
          return r.rows[0];
        });
        res.json({ worker });
      } catch (err) {
        next(err);
      }
    });
    router.get("/workers/:id/balance", (0, auth_1.requirePermission)("canViewRatesAndBalances"), async (req, res, next) => {
      try {
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const r = await tx.query(`select attendance_earned_paise, piece_earned_paise, txn_net_paise, balance_paise
           from worker_balance
           where worker_id = $1 and org_id = $2`, [req.params.id, req.auth.orgId]);
          if (!r.rows[0])
            throw errors_1.AppError.notFound("WORKER_NOT_FOUND", "Worker not found");
          const row = r.rows[0];
          return {
            worker_id: req.params.id,
            attendance_earned_paise: Number(row.attendance_earned_paise),
            piece_earned_paise: Number(row.piece_earned_paise),
            txn_net_paise: Number(row.txn_net_paise),
            balance_paise: Number(row.balance_paise)
          };
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    });
    router.get("/workers/:id/rates", (0, auth_1.requirePermission)("canViewRatesAndBalances"), async (req, res, next) => {
      try {
        const rates = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const r = await tx.query(`select id, worker_id, effective_from::text as effective_from, rate_type, amount_paise, ot_rate_paise, rev, created_at
           from rate_history
           where worker_id = $1 and org_id = $2 and deleted_at is null
           order by effective_from desc, created_at desc`, [req.params.id, req.auth.orgId]);
          return r.rows.map((x) => ({
            ...x,
            amount_paise: Number(x.amount_paise),
            ot_rate_paise: x.ot_rate_paise != null ? Number(x.ot_rate_paise) : null
          }));
        });
        res.json({ rates });
      } catch (err) {
        next(err);
      }
    });
    router.post("/workers/:id/rates", (0, auth_1.requirePermission)("canAddWorker"), (0, validate_1.validateBody)(addRateSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const rate = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const w = await tx.query(`select 1 from workers where id = $1 and org_id = $2 and deleted_at is null`, [
            req.params.id,
            req.auth.orgId
          ]);
          if (!w.rows[0])
            throw errors_1.AppError.notFound("WORKER_NOT_FOUND", "Worker not found");
          const id = b.id ?? (0, crypto_1.newId)();
          const r = await tx.query(`insert into rate_history (id, org_id, worker_id, effective_from, rate_type, amount_paise, ot_rate_paise, created_by, updated_by)
           values ($1, $2, $3, $4::date, $5, $6, $7, $8, $8)
           returning id, worker_id, effective_from::text as effective_from, rate_type, amount_paise, ot_rate_paise, rev`, [
            id,
            req.auth.orgId,
            req.params.id,
            b.effective_from,
            b.rate_type,
            b.amount_paise,
            b.ot_rate_paise ?? null,
            req.auth.userId
          ]);
          await (0, context_1.recordChangeLog)(tx, {
            orgId: req.auth.orgId,
            entity: "rate_history",
            entityId: id,
            action: "upsert",
            rev: 1,
            data: r.rows[0]
          });
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "rate_history",
            entityId: id,
            action: "create",
            newValue: r.rows[0]
          });
          return {
            ...r.rows[0],
            amount_paise: Number(r.rows[0].amount_paise),
            ot_rate_paise: r.rows[0].ot_rate_paise != null ? Number(r.rows[0].ot_rate_paise) : null
          };
        });
        res.status(201).json({ rate });
      } catch (err) {
        next(err);
      }
    });
    router.get("/gangs", async (req, res, next) => {
      try {
        const gangs = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const r = await tx.query(`select g.*, w.name as leader_name
         from gangs g
         left join workers w on w.id = g.leader_worker_id
         where g.org_id = $1 and g.deleted_at is null
         order by g.name asc`, [req.auth.orgId]);
          return r.rows;
        });
        res.json({ gangs });
      } catch (err) {
        next(err);
      }
    });
    router.post("/gangs", (0, auth_1.requirePermission)("canAddWorker"), (0, validate_1.validateBody)(gangSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const gang = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const id = b.id ?? (0, crypto_1.newId)();
          const r = await tx.query(`insert into gangs (id, org_id, name, leader_worker_id, pay_through_leader, created_by, updated_by)
           values ($1, $2, $3, $4, $5, $6, $6)
           returning *`, [id, req.auth.orgId, b.name, b.leader_worker_id ?? null, b.pay_through_leader, req.auth.userId]);
          return r.rows[0];
        });
        res.status(201).json({ gang });
      } catch (err) {
        next(err);
      }
    });
    router.patch("/gangs/:id", (0, auth_1.requirePermission)("canAddWorker"), (0, validate_1.validateBody)(gangSchema.partial()), async (req, res, next) => {
      try {
        const b = req.body;
        const gang = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const r = await tx.query(`update gangs
           set name = coalesce($1, name),
               leader_worker_id = case when $2::boolean then $3::uuid else leader_worker_id end,
               pay_through_leader = coalesce($4, pay_through_leader),
               rev = rev + 1,
               updated_by = $5,
               updated_at = now()
           where id = $6 and org_id = $7 and deleted_at is null
           returning *`, [
            b.name ?? null,
            b.leader_worker_id !== void 0,
            b.leader_worker_id ?? null,
            b.pay_through_leader ?? null,
            req.auth.userId,
            req.params.id,
            req.auth.orgId
          ]);
          if (!r.rows[0])
            throw errors_1.AppError.notFound("GANG_NOT_FOUND", "Gang not found");
          return r.rows[0];
        });
        res.json({ gang });
      } catch (err) {
        next(err);
      }
    });
    exports2.default = router;
  }
});

// backend/dist/calc/engine.js
var require_engine = __commonJS({
  "backend/dist/calc/engine.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.roundHalfUp = roundHalfUp;
    exports2.assertPaiseInt = assertPaiseInt;
    exports2.rupeesToPaise = rupeesToPaise;
    exports2.inferMarkFromUnits = inferMarkFromUnits;
    exports2.calculateDailyEarnings = calculateDailyEarnings;
    exports2.resolveMonthlyDivisor = resolveMonthlyDivisor;
    exports2.calculateMonthlyStaffEarnings = calculateMonthlyStaffEarnings;
    exports2.calculatePieceWorkEarnings = calculatePieceWorkEarnings;
    exports2.getDefaultTxnDirection = getDefaultTxnDirection;
    exports2.summarizeWorkerPeriod = summarizeWorkerPeriod;
    exports2.calculateLedgerBalance = calculateLedgerBalance;
    exports2.formatINRPaise = formatINRPaise;
    exports2.buildWhatsAppSummaryMessage = buildWhatsAppSummaryMessage;
    function roundHalfUp(value) {
      const eps = 1e-9;
      if (value >= 0) {
        return Math.floor(value + 0.5 + eps);
      }
      return -Math.floor(-value + 0.5 + eps);
    }
    function assertPaiseInt(value, fieldName = "amount_paise") {
      if (!Number.isFinite(value) || !Number.isInteger(value)) {
        throw new Error(`${fieldName} must be an integer in paise, got ${value}`);
      }
      return value;
    }
    function rupeesToPaise(rupees) {
      if (!Number.isFinite(rupees)) {
        throw new Error(`Invalid rupee amount: ${rupees}`);
      }
      return roundHalfUp(rupees * 100);
    }
    function inferMarkFromUnits(units) {
      if (units === 0)
        return "A";
      if (units === 0.5)
        return "H";
      if (units === 1)
        return "P";
      return "X";
    }
    function calculateDailyEarnings(input) {
      const { units, dayRatePaise, otHours = 0, otMultiplier = 2 } = input;
      assertPaiseInt(dayRatePaise, "dayRatePaise");
      if (dayRatePaise < 0) {
        throw new Error("dayRatePaise cannot be negative");
      }
      if (!Number.isFinite(units) || units < 0 || units > 3) {
        throw new Error(`units must be between 0 and 3, got ${units}`);
      }
      if (!Number.isFinite(otHours) || otHours < 0 || otHours > 16) {
        throw new Error(`otHours must be between 0 and 16, got ${otHours}`);
      }
      if (!Number.isFinite(otMultiplier) || otMultiplier < 1 || otMultiplier > 4) {
        throw new Error(`otMultiplier must be between 1 and 4, got ${otMultiplier}`);
      }
      const rawBase = units * dayRatePaise;
      const rawOt = otHours * (dayRatePaise / 8) * otMultiplier;
      const earnedPaise = roundHalfUp(rawBase + rawOt);
      const basePaise = roundHalfUp(rawBase);
      const otPaise = earnedPaise - basePaise;
      const warnings = [];
      if (units > 1 && otHours > 0) {
        warnings.push("OVERTIME_DOUBLE_CHECK: Hazri units > 1 and OT hours are both filled. Confirm you are not paying overtime twice.");
      }
      return { earnedPaise, basePaise, otPaise, warnings };
    }
    function resolveMonthlyDivisor(setting, year, month) {
      if (setting === "26")
        return 26;
      if (setting === "30")
        return 30;
      if (!year || !month) {
        throw new Error('year and month are required when monthly divisor is "actual"');
      }
      return new Date(Date.UTC(year, month, 0)).getUTCDate();
    }
    function calculateMonthlyStaffEarnings(monthlySalaryPaise, divisor, payableDays) {
      assertPaiseInt(monthlySalaryPaise, "monthlySalaryPaise");
      if (monthlySalaryPaise < 0)
        throw new Error("monthlySalaryPaise cannot be negative");
      if (!Number.isFinite(divisor) || divisor <= 0)
        throw new Error("divisor must be > 0");
      if (!Number.isFinite(payableDays) || payableDays < 0)
        throw new Error("payableDays must be >= 0");
      const exactDailyRate = monthlySalaryPaise / divisor;
      return {
        dailyRatePaise: roundHalfUp(exactDailyRate),
        earnedPaise: roundHalfUp(payableDays * exactDailyRate)
      };
    }
    function calculatePieceWorkEarnings(quantity, ratePerUnitPaise) {
      assertPaiseInt(ratePerUnitPaise, "ratePerUnitPaise");
      if (!Number.isFinite(quantity) || quantity < 0)
        throw new Error("quantity must be >= 0");
      if (ratePerUnitPaise < 0)
        throw new Error("ratePerUnitPaise cannot be negative");
      return roundHalfUp(quantity * ratePerUnitPaise);
    }
    function getDefaultTxnDirection(type, openingOwedToWorker = true) {
      switch (type) {
        case "bonus":
          return "credit";
        case "advance":
        case "payment":
        case "deduction":
          return "debit";
        case "opening":
          return openingOwedToWorker ? "credit" : "debit";
        case "reversal":
          throw new Error("Reversal direction must be copied as the opposite of the target transaction");
      }
    }
    function summarizeWorkerPeriod(input) {
      const priorOpeningPaise = assertPaiseInt(input.openingPaise ?? 0, "openingPaise");
      let attendanceEarnedPaise = 0;
      let otEarnedPaise = 0;
      for (const row of input.attendanceRows) {
        const rowEarned = assertPaiseInt(row.earnedPaise, "attendance.earnedPaise");
        attendanceEarnedPaise += rowEarned;
        const otHrs = row.otHours ?? 0;
        if (otHrs > 0 && row.dayRatePaise != null && row.dayRatePaise > 0) {
          const mult = row.otMultiplier ?? 2;
          const ot = roundHalfUp(otHrs * (row.dayRatePaise / 8) * mult);
          otEarnedPaise += Math.min(ot, rowEarned);
        }
      }
      const baseAttendancePaise = attendanceEarnedPaise - otEarnedPaise;
      let pieceEarnedPaise = 0;
      for (const p of input.pieceEarningsPaise ?? []) {
        pieceEarnedPaise += assertPaiseInt(p, "pieceEarnedPaise");
      }
      const earnedPaise = attendanceEarnedPaise + pieceEarnedPaise;
      let bonusPaise = 0;
      let advancesPaise = 0;
      let paidPaise = 0;
      let deductionsPaise = 0;
      let periodOpeningTxnPaise = 0;
      let reversalsNetPaise = 0;
      for (const txn of input.transactions) {
        const amt = assertPaiseInt(txn.amountPaise, "transaction.amountPaise");
        if (amt <= 0)
          throw new Error("transaction.amountPaise must be > 0");
        const signed = txn.direction === "credit" ? amt : -amt;
        switch (txn.type) {
          case "bonus":
            bonusPaise += txn.direction === "credit" ? amt : -amt;
            break;
          case "advance":
            advancesPaise += txn.direction === "debit" ? amt : -amt;
            break;
          case "payment":
            paidPaise += txn.direction === "debit" ? amt : -amt;
            break;
          case "deduction":
            deductionsPaise += txn.direction === "debit" ? amt : -amt;
            break;
          case "opening":
            periodOpeningTxnPaise += signed;
            break;
          case "reversal":
            reversalsNetPaise += signed;
            break;
        }
      }
      const adjustmentsPaise = periodOpeningTxnPaise + reversalsNetPaise;
      const periodNetPaise = earnedPaise + bonusPaise + adjustmentsPaise - advancesPaise - paidPaise - deductionsPaise;
      const payablePaise = priorOpeningPaise + periodNetPaise;
      return {
        openingPaise: priorOpeningPaise,
        attendanceEarnedPaise,
        baseAttendancePaise,
        otEarnedPaise,
        pieceEarnedPaise,
        earnedPaise,
        bonusPaise,
        advancesPaise,
        paidPaise,
        deductionsPaise,
        periodOpeningTxnPaise,
        reversalsNetPaise,
        adjustmentsPaise,
        periodNetPaise,
        payablePaise
      };
    }
    function calculateLedgerBalance(input) {
      const openingPaise = assertPaiseInt(input.openingPaise ?? 0, "openingPaise");
      let earnedPaise = 0;
      for (const amt of input.attendanceEarningsPaise) {
        earnedPaise += assertPaiseInt(amt, "attendanceEarnedPaise");
      }
      for (const amt of input.pieceEarningsPaise ?? []) {
        earnedPaise += assertPaiseInt(amt, "pieceEarnedPaise");
      }
      let bonusPaise = 0;
      let advancesPaise = 0;
      let paymentsPaise = 0;
      let deductionsPaise = 0;
      let openingFromTxns = 0;
      let reversalsNetPaise = 0;
      let totalCreditsPaise = openingPaise > 0 ? openingPaise : 0;
      let totalDebitsPaise = openingPaise < 0 ? Math.abs(openingPaise) : 0;
      for (const txn of input.transactions) {
        const amt = assertPaiseInt(txn.amountPaise, "transaction.amountPaise");
        if (amt <= 0)
          throw new Error("transaction.amountPaise must be > 0");
        const signed = txn.direction === "credit" ? amt : -amt;
        if (txn.direction === "credit") {
          totalCreditsPaise += amt;
        } else {
          totalDebitsPaise += amt;
        }
        switch (txn.type) {
          case "bonus":
            bonusPaise += txn.direction === "credit" ? amt : -amt;
            break;
          case "advance":
            advancesPaise += txn.direction === "debit" ? amt : -amt;
            break;
          case "payment":
            paymentsPaise += txn.direction === "debit" ? amt : -amt;
            break;
          case "deduction":
            deductionsPaise += txn.direction === "debit" ? amt : -amt;
            break;
          case "opening":
            openingFromTxns += signed;
            break;
          case "reversal":
            reversalsNetPaise += signed;
            break;
        }
      }
      const finalOpeningPaise = openingPaise + openingFromTxns;
      const balancePaise = earnedPaise + totalCreditsPaise - totalDebitsPaise;
      return {
        openingPaise: finalOpeningPaise,
        earnedPaise,
        bonusPaise,
        advancesPaise,
        paymentsPaise,
        deductionsPaise,
        reversalsNetPaise,
        totalDebitsPaise,
        totalCreditsPaise,
        balancePaise
      };
    }
    function formatINRPaise(paise) {
      assertPaiseInt(paise, "paise");
      const isNegative = paise < 0;
      const absPaise = Math.abs(paise);
      const wholeRupees = Math.floor(absPaise / 100);
      const remPaise = absPaise % 100;
      const digits = wholeRupees.toString();
      let grouped;
      if (digits.length <= 3) {
        grouped = digits;
      } else {
        const last3 = digits.slice(-3);
        const rest = digits.slice(0, -3);
        grouped = `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${last3}`;
      }
      const fraction = remPaise > 0 ? `.${remPaise.toString().padStart(2, "0")}` : "";
      return `${isNegative ? "-" : ""}\u20B9${grouped}${fraction}`;
    }
    function buildWhatsAppSummaryMessage(params) {
      const firstName = params.workerName.trim().split(/\s+/)[0] || params.workerName;
      const lines = [
        `${firstName} ji, ${params.periodLabel} ka hisaab`,
        `Hazri: ${params.totalUnits} din`
      ];
      if (params.openingPaise !== 0) {
        lines.push(`Purani baaki: ${formatINRPaise(params.openingPaise)}`);
      }
      lines.push(`Kamayi: ${formatINRPaise(params.earnedPaise)}`);
      if (params.bonusPaise > 0) {
        lines.push(`Bonus: +${formatINRPaise(params.bonusPaise)}`);
      }
      const paidAndAdv = params.advancesPaise + params.paymentsPaise;
      lines.push(`Paid / Advance: -${formatINRPaise(paidAndAdv)}`);
      if (params.deductionsPaise > 0) {
        lines.push(`Deduction: -${formatINRPaise(params.deductionsPaise)}`);
      }
      if (params.balancePaise > 0) {
        lines.push(`Baaki (Dena hai): ${formatINRPaise(params.balancePaise)}`);
      } else if (params.balancePaise < 0) {
        lines.push(`Advance excess (Lena hai): ${formatINRPaise(Math.abs(params.balancePaise))}`);
      } else {
        lines.push(`Baaki: \u20B90 (Hisaab barabar)`);
      }
      if (params.includePdfNote !== false) {
        lines.push("PDF attached.");
      }
      return lines.join("\n");
    }
  }
});

// backend/dist/modules/attendance/routes.js
var require_routes5 = __commonJS({
  "backend/dist/modules/attendance/routes.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    var express_1 = require("express");
    var zod_1 = require("zod");
    var context_1 = require_context();
    var auth_1 = require_auth();
    var validate_1 = require_validate();
    var engine_1 = require_engine();
    var dates_1 = require_dates();
    var crypto_1 = require_crypto();
    var errors_1 = require_errors();
    var router = (0, express_1.Router)();
    router.use(auth_1.requireAuth);
    var entrySchema = zod_1.z.object({
      id: zod_1.z.string().uuid().optional(),
      worker_id: zod_1.z.string().uuid(),
      units: zod_1.z.number().min(0).max(3),
      mark: zod_1.z.enum(["P", "H", "A", "L", "WO", "X"]).optional(),
      ot_hours: zod_1.z.number().min(0).max(16).default(0),
      in_time: zod_1.z.string().max(10).nullable().optional(),
      out_time: zod_1.z.string().max(10).nullable().optional(),
      note: zod_1.z.string().max(300).nullable().optional(),
      reason: zod_1.z.string().max(300).optional()
      // required for owner editing locked past entry
    });
    var saveDaySchema = zod_1.z.object({
      site_id: zod_1.z.string().uuid(),
      work_date: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      entries: zod_1.z.array(entrySchema).min(1).max(1e3),
      reason: zod_1.z.string().max(300).optional()
    });
    var copySchema = zod_1.z.object({
      site_id: zod_1.z.string().uuid(),
      from_date: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      to_date: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
    });
    var siteDateSchema = zod_1.z.object({
      site_id: zod_1.z.string().uuid(),
      work_date: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
    });
    function enforceAttendanceDateRules(role, workDate, backdateDays) {
      if (!(0, dates_1.isValidISODate)(workDate)) {
        throw errors_1.AppError.badRequest("INVALID_DATE", "work_date must be a valid YYYY-MM-DD date.");
      }
      const today = (0, dates_1.todayIST)();
      if (workDate > today) {
        throw errors_1.AppError.unprocessable("FUTURE_DATE_NOT_ALLOWED", "Cannot mark attendance for a future date.");
      }
      if (role === "munshi") {
        const age = (0, dates_1.diffDays)(today, workDate);
        if (age > backdateDays) {
          throw errors_1.AppError.forbidden("BACKDATE_LIMIT_EXCEEDED", `Munshi can only mark or edit attendance for the last ${backdateDays} day(s).`);
        }
      }
    }
    router.get("/attendance", async (req, res, next) => {
      try {
        const siteId = typeof req.query.site === "string" ? req.query.site.trim() : "";
        const workDate = typeof req.query.date === "string" ? req.query.date.trim() : (0, dates_1.todayIST)();
        if (!siteId)
          throw errors_1.AppError.badRequest("MISSING_SITE", 'Query param "site" is required.');
        if (!(0, dates_1.isValidISODate)(workDate))
          throw errors_1.AppError.badRequest("INVALID_DATE", 'Query param "date" must be YYYY-MM-DD.');
        const canSeeMoney = req.auth.permissions.canViewRatesAndBalances;
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          if (req.auth.role === "munshi") {
            const assigned = await (0, context_1.isUserAssignedToSite)(tx, req.auth.orgId, req.auth.userId, siteId);
            if (!assigned)
              throw errors_1.AppError.forbidden("SITE_NOT_ASSIGNED", "You are not assigned to this site.");
          }
          const locked = await (0, context_1.findClosedSettlementForDate)(tx, req.auth.orgId, workDate);
          const r = await tx.query(`select a.id, a.worker_id, w.name as worker_name, w.category as worker_category,
                a.site_id, a.work_date::text as work_date, a.mark, a.units, a.ot_hours,
                a.in_time, a.out_time, a.day_rate_paise, a.ot_multiplier, a.earned_paise,
                a.note, a.state, a.settlement_id, a.rev, a.updated_at
         from attendance a
         join workers w on w.id = a.worker_id
         where a.org_id = $1 and a.site_id = $2 and a.work_date = $3::date and a.deleted_at is null
         order by w.name asc`, [req.auth.orgId, siteId, workDate]);
          let present = 0;
          let absent = 0;
          let unitsTotal = 0;
          let costPaise = 0;
          const entries = r.rows.map((row) => {
            const units = Number(row.units);
            const earned = Number(row.earned_paise);
            if (units > 0)
              present++;
            else
              absent++;
            unitsTotal += units;
            costPaise += earned;
            return {
              ...row,
              units,
              ot_hours: Number(row.ot_hours),
              ot_multiplier: Number(row.ot_multiplier),
              day_rate_paise: canSeeMoney ? Number(row.day_rate_paise) : null,
              earned_paise: canSeeMoney ? earned : null
            };
          });
          return {
            site_id: siteId,
            work_date: workDate,
            is_locked: Boolean(locked),
            settlement_id: locked?.id ?? null,
            summary: {
              present,
              absent,
              units: Number(unitsTotal.toFixed(2)),
              cost_paise: canSeeMoney ? costPaise : null
            },
            entries
          };
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    });
    router.put("/attendance/day", (0, auth_1.requirePermission)("canMarkAttendance"), (0, validate_1.validateBody)(saveDaySchema), async (req, res, next) => {
      try {
        const b = req.body;
        const canSeeMoney = req.auth.permissions.canViewRatesAndBalances;
        const result = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const settings = await (0, context_1.getOrgSettings)(tx, req.auth.orgId);
          if (!settings)
            throw errors_1.AppError.notFound("ORG_NOT_FOUND", "Organization not found");
          enforceAttendanceDateRules(req.auth.role, b.work_date, settings.munshi_backdate_days);
          await (0, context_1.acquireTxLock)(tx, `period:${req.auth.orgId}:${b.work_date}`);
          if (req.auth.role === "munshi") {
            const assigned = await (0, context_1.isUserAssignedToSite)(tx, req.auth.orgId, req.auth.userId, b.site_id);
            if (!assigned)
              throw errors_1.AppError.forbidden("SITE_NOT_ASSIGNED", "You are not assigned to this site.");
          }
          const lockedSettlement = await (0, context_1.findClosedSettlementForDate)(tx, req.auth.orgId, b.work_date);
          if (lockedSettlement) {
            if (!req.auth.permissions.canEditLockedEntries) {
              throw errors_1.AppError.conflict("PERIOD_LOCKED", "Entry is inside a closed settlement. Only the owner can edit with a reason.");
            }
            if (!b.reason?.trim()) {
              throw errors_1.AppError.unprocessable("REASON_REQUIRED", "A written reason is required to edit entries inside a closed settlement.");
            }
          }
          const otMultiplier = Number(settings.ot_multiplier);
          const warnings = [];
          const savedEntries = [];
          let present = 0;
          let absent = 0;
          let totalUnits = 0;
          let costPaise = 0;
          for (const item of b.entries) {
            const wRes = await tx.query(`select id, category from workers where id = $1 and org_id = $2 and deleted_at is null`, [item.worker_id, req.auth.orgId]);
            if (!wRes.rows[0]) {
              throw errors_1.AppError.notFound("WORKER_NOT_FOUND", `Worker ${item.worker_id} not found.`);
            }
            const workerCat = wRes.rows[0].category;
            let effectiveUnits = item.units;
            const mark = item.mark ?? (0, engine_1.inferMarkFromUnits)(item.units);
            if (mark === "L") {
              const paid = workerCat === "staff" ? settings.leave_paid_for_staff : settings.leave_paid_for_labour;
              effectiveUnits = paid ? 1 : 0;
            } else if (mark === "WO") {
              const paid = workerCat === "staff" ? settings.wo_paid_for_staff : settings.wo_paid_for_labour;
              effectiveUnits = paid ? 1 : 0;
            }
            const otherUnitsRes = await tx.query(`select coalesce(sum(units), 0) as other_units
             from attendance
             where org_id = $1 and worker_id = $2 and work_date = $3::date
               and site_id <> $4 and deleted_at is null`, [req.auth.orgId, item.worker_id, b.work_date, b.site_id]);
            const otherUnits = Number(otherUnitsRes.rows[0]?.other_units ?? 0);
            if (otherUnits + effectiveUnits > 3) {
              throw errors_1.AppError.unprocessable("DAILY_UNIT_LIMIT_EXCEEDED", `Worker already has ${otherUnits} units at another site on ${b.work_date}. Combined units cannot exceed 3.`);
            }
            const { ratePaise } = await (0, context_1.getWorkerDayRateOnDate)(tx, req.auth.orgId, item.worker_id, b.work_date, settings.monthly_divisor);
            const calc = (0, engine_1.calculateDailyEarnings)({
              units: effectiveUnits,
              dayRatePaise: ratePaise,
              otHours: item.ot_hours,
              otMultiplier
            });
            for (const w of calc.warnings) {
              warnings.push({ worker_id: item.worker_id, warning: w });
            }
            const existingRes = await tx.query(`select id, rev, state, units, earned_paise
             from attendance
             where org_id = $1 and worker_id = $2 and site_id = $3 and work_date = $4::date and deleted_at is null`, [req.auth.orgId, item.worker_id, b.site_id, b.work_date]);
            let savedRow;
            if (existingRes.rows[0]) {
              const existing = existingRes.rows[0];
              if (existing.state === "locked" && !req.auth.permissions.canEditLockedEntries) {
                throw errors_1.AppError.conflict("ENTRY_LOCKED", "This attendance day is locked by the owner.");
              }
              if (existing.state === "locked" && !b.reason?.trim() && !item.reason?.trim()) {
                throw errors_1.AppError.unprocessable("REASON_REQUIRED", "Reason is required to edit a locked entry.");
              }
              const upd = await tx.query(`update attendance
               set mark = $1, units = $2, ot_hours = $3, in_time = $4, out_time = $5,
                   day_rate_paise = $6, ot_multiplier = $7, earned_paise = $8,
                   note = $9, marked_by = $10, rev = rev + 1, updated_by = $10, updated_at = now()
               where id = $11 and org_id = $12
               returning *`, [
                mark,
                effectiveUnits,
                item.ot_hours,
                item.in_time ?? null,
                item.out_time ?? null,
                ratePaise,
                otMultiplier,
                calc.earnedPaise,
                item.note ?? null,
                req.auth.userId,
                existing.id,
                req.auth.orgId
              ]);
              savedRow = upd.rows[0];
              await (0, context_1.recordAuditLog)(tx, {
                orgId: req.auth.orgId,
                actorUserId: req.auth.userId,
                entity: "attendance",
                entityId: savedRow.id,
                action: "update",
                reason: item.reason ?? b.reason ?? null,
                oldValue: existing,
                newValue: savedRow
              });
            } else {
              const id = item.id ?? (0, crypto_1.newId)();
              const ins = await tx.query(`insert into attendance (
                 id, org_id, worker_id, site_id, work_date, mark, units, ot_hours,
                 in_time, out_time, day_rate_paise, ot_multiplier, earned_paise,
                 note, state, settlement_id, marked_by, created_by, updated_by
               ) values (
                 $1, $2, $3, $4, $5::date, $6, $7, $8,
                 $9, $10, $11, $12, $13,
                 $14, $15, $16, $17, $17, $17
               ) returning *`, [
                id,
                req.auth.orgId,
                item.worker_id,
                b.site_id,
                b.work_date,
                mark,
                effectiveUnits,
                item.ot_hours,
                item.in_time ?? null,
                item.out_time ?? null,
                ratePaise,
                otMultiplier,
                calc.earnedPaise,
                item.note ?? null,
                lockedSettlement ? "locked" : "open",
                lockedSettlement?.id ?? null,
                req.auth.userId
              ]);
              savedRow = ins.rows[0];
              await (0, context_1.recordAuditLog)(tx, {
                orgId: req.auth.orgId,
                actorUserId: req.auth.userId,
                entity: "attendance",
                entityId: savedRow.id,
                action: "create",
                reason: item.reason ?? b.reason ?? null,
                newValue: savedRow
              });
            }
            await (0, context_1.recordChangeLog)(tx, {
              orgId: req.auth.orgId,
              entity: "attendance",
              entityId: savedRow.id,
              action: "upsert",
              rev: savedRow.rev,
              data: savedRow
            });
            if (effectiveUnits > 0)
              present++;
            else
              absent++;
            totalUnits += effectiveUnits;
            costPaise += calc.earnedPaise;
            savedEntries.push({
              id: savedRow.id,
              worker_id: savedRow.worker_id,
              rev: savedRow.rev,
              earned_paise: canSeeMoney ? Number(savedRow.earned_paise) : null
            });
          }
          return {
            saved: savedEntries.length,
            summary: {
              present,
              absent,
              units: Number(totalUnits.toFixed(2)),
              cost_paise: canSeeMoney ? costPaise : null
            },
            entries: savedEntries,
            warnings
          };
        });
        res.json(result);
      } catch (err) {
        next(err);
      }
    });
    router.put("/attendance/:id", (0, validate_1.validateUuidParam)("id"), (0, auth_1.requirePermission)("canMarkAttendance"), (0, validate_1.validateBody)(entrySchema.omit({ worker_id: true }).partial()), async (req, res, next) => {
      try {
        const b = req.body;
        const canSeeMoney = req.auth.permissions.canViewRatesAndBalances;
        const updated = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const curRes = await tx.query(`select * from attendance where id = $1 and org_id = $2 and deleted_at is null`, [req.params.id, req.auth.orgId]);
          const cur = curRes.rows[0];
          if (!cur)
            throw errors_1.AppError.notFound("ATTENDANCE_NOT_FOUND", "Attendance row not found");
          if (req.auth.role === "munshi") {
            const assigned = await (0, context_1.isUserAssignedToSite)(tx, req.auth.orgId, req.auth.userId, cur.site_id);
            if (!assigned)
              throw errors_1.AppError.forbidden("SITE_NOT_ASSIGNED", "You are not assigned to this site.");
          }
          const settings = await (0, context_1.getOrgSettings)(tx, req.auth.orgId);
          const workDate = (0, dates_1.toISODateString)(cur.work_date);
          enforceAttendanceDateRules(req.auth.role, workDate, settings?.munshi_backdate_days ?? 2);
          await (0, context_1.acquireTxLock)(tx, `period:${req.auth.orgId}:${workDate}`);
          const lockedSettlement = await (0, context_1.findClosedSettlementForDate)(tx, req.auth.orgId, workDate);
          if (lockedSettlement || cur.state === "locked") {
            if (!req.auth.permissions.canEditLockedEntries) {
              throw errors_1.AppError.conflict("PERIOD_LOCKED", "Entry is locked inside a closed settlement.");
            }
            if (!b.reason?.trim()) {
              throw errors_1.AppError.unprocessable("REASON_REQUIRED", "Reason is required to edit a locked entry.");
            }
          }
          const units = b.units ?? Number(cur.units);
          const otherUnitsRes = await tx.query(`select coalesce(sum(units), 0) as other_units
           from attendance
           where org_id = $1 and worker_id = $2 and work_date = $3::date
             and site_id <> $4 and deleted_at is null`, [req.auth.orgId, cur.worker_id, workDate, cur.site_id]);
          const otherUnits = Number(otherUnitsRes.rows[0]?.other_units ?? 0);
          if (otherUnits + units > 3) {
            throw errors_1.AppError.unprocessable("DAILY_UNIT_LIMIT_EXCEEDED", `Worker already has ${otherUnits} units at another site on ${workDate}. Combined units cannot exceed 3.`);
          }
          const otHours = b.ot_hours ?? Number(cur.ot_hours);
          const mark = b.mark ?? (0, engine_1.inferMarkFromUnits)(units);
          const dayRatePaise = Number(cur.day_rate_paise);
          const otMultiplier = Number(cur.ot_multiplier);
          const calc = (0, engine_1.calculateDailyEarnings)({ units, dayRatePaise, otHours, otMultiplier });
          const upd = await tx.query(`update attendance
           set mark = $1, units = $2, ot_hours = $3,
               in_time = coalesce($4, in_time), out_time = coalesce($5, out_time),
               earned_paise = $6, note = coalesce($7, note),
               rev = rev + 1, updated_by = $8, updated_at = now()
           where id = $9 and org_id = $10
           returning *`, [
            mark,
            units,
            otHours,
            b.in_time ?? null,
            b.out_time ?? null,
            calc.earnedPaise,
            b.note ?? null,
            req.auth.userId,
            cur.id,
            req.auth.orgId
          ]);
          const row = upd.rows[0];
          await (0, context_1.recordChangeLog)(tx, {
            orgId: req.auth.orgId,
            entity: "attendance",
            entityId: row.id,
            action: "upsert",
            rev: row.rev,
            data: row
          });
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "attendance",
            entityId: row.id,
            action: "update",
            reason: b.reason ?? null,
            oldValue: cur,
            newValue: row
          });
          return {
            ...row,
            units: Number(row.units),
            ot_hours: Number(row.ot_hours),
            day_rate_paise: canSeeMoney ? Number(row.day_rate_paise) : null,
            earned_paise: canSeeMoney ? Number(row.earned_paise) : null,
            warnings: calc.warnings
          };
        });
        res.json({ entry: updated });
      } catch (err) {
        next(err);
      }
    });
    router.get("/attendance/month", async (req, res, next) => {
      try {
        const workerId = typeof req.query.worker === "string" ? req.query.worker.trim() : "";
        const monthStr = typeof req.query.month === "string" ? req.query.month.trim() : (0, dates_1.todayIST)().slice(0, 7);
        if (!workerId)
          throw errors_1.AppError.badRequest("MISSING_WORKER", 'Query param "worker" is required.');
        const bounds = (0, dates_1.monthBounds)(monthStr);
        const canSeeMoney = req.auth.permissions.canViewRatesAndBalances;
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          if (req.auth.role === "munshi") {
            const assigned = await (0, context_1.isUserAssignedToWorker)(tx, req.auth.orgId, req.auth.userId, workerId);
            if (!assigned)
              throw errors_1.AppError.forbidden("WORKER_NOT_ASSIGNED", "You are not assigned to this worker.");
          }
          const r = await tx.query(`select id, site_id, work_date::text as work_date, mark, units, ot_hours,
                day_rate_paise, earned_paise, note, state
         from attendance
         where org_id = $1 and worker_id = $2
           and work_date between $3::date and $4::date
           and deleted_at is null
         order by work_date asc`, [req.auth.orgId, workerId, bounds.start, bounds.end]);
          let daysWorked = 0;
          let absentDays = 0;
          let totalUnits = 0;
          let totalOtHours = 0;
          let totalEarnedPaise = 0;
          const rows = r.rows.map((row) => {
            const u = Number(row.units);
            const ot = Number(row.ot_hours);
            const earned = Number(row.earned_paise);
            if (u > 0)
              daysWorked++;
            else
              absentDays++;
            totalUnits += u;
            totalOtHours += ot;
            totalEarnedPaise += earned;
            return {
              ...row,
              units: u,
              ot_hours: ot,
              day_rate_paise: canSeeMoney ? Number(row.day_rate_paise) : null,
              earned_paise: canSeeMoney ? earned : null
            };
          });
          return {
            worker_id: workerId,
            month: monthStr,
            days_in_month: bounds.daysInMonth,
            totals: {
              days_worked: daysWorked,
              absent_days: absentDays,
              total_units: Number(totalUnits.toFixed(2)),
              total_ot_hours: Number(totalOtHours.toFixed(2)),
              earned_paise: canSeeMoney ? totalEarnedPaise : null
            },
            entries: rows
          };
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    });
    router.post("/attendance/copy", (0, auth_1.requirePermission)("canMarkAttendance"), (0, validate_1.validateBody)(copySchema), async (req, res, next) => {
      try {
        const b = req.body;
        const result = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          if (req.auth.role === "munshi") {
            const assigned = await (0, context_1.isUserAssignedToSite)(tx, req.auth.orgId, req.auth.userId, b.site_id);
            if (!assigned)
              throw errors_1.AppError.forbidden("SITE_NOT_ASSIGNED", "You are not assigned to this site.");
          }
          const settings = await (0, context_1.getOrgSettings)(tx, req.auth.orgId);
          if (!settings)
            throw errors_1.AppError.notFound("ORG_NOT_FOUND", "Organization not found");
          enforceAttendanceDateRules(req.auth.role, b.to_date, settings.munshi_backdate_days);
          await (0, context_1.acquireTxLock)(tx, `period:${req.auth.orgId}:${b.to_date}`);
          const locked = await (0, context_1.findClosedSettlementForDate)(tx, req.auth.orgId, b.to_date);
          if (locked)
            throw errors_1.AppError.conflict("PERIOD_LOCKED", "Target date is inside a closed settlement.");
          const src = await tx.query(`select worker_id, mark, units, ot_hours
           from attendance
           where org_id = $1 and site_id = $2 and work_date = $3::date and deleted_at is null`, [req.auth.orgId, b.site_id, b.from_date]);
          if (src.rows.length === 0) {
            return { copied: 0, message: "No attendance found on source date." };
          }
          const otMultiplier = Number(settings.ot_multiplier);
          let copied = 0;
          for (const s of src.rows) {
            const exists = await tx.query(`select 1 from attendance
             where org_id = $1 and worker_id = $2 and site_id = $3 and work_date = $4::date and deleted_at is null`, [req.auth.orgId, s.worker_id, b.site_id, b.to_date]);
            if (exists.rows.length > 0)
              continue;
            const { ratePaise } = await (0, context_1.getWorkerDayRateOnDate)(tx, req.auth.orgId, s.worker_id, b.to_date, settings.monthly_divisor);
            const calc = (0, engine_1.calculateDailyEarnings)({
              units: Number(s.units),
              dayRatePaise: ratePaise,
              otHours: 0,
              otMultiplier
            });
            const id = (0, crypto_1.newId)();
            const ins = await tx.query(`insert into attendance (
               id, org_id, worker_id, site_id, work_date, mark, units, ot_hours,
               day_rate_paise, ot_multiplier, earned_paise, state, marked_by, created_by, updated_by
             ) values ($1, $2, $3, $4, $5::date, $6, $7, 0, $8, $9, $10, 'open', $11, $11, $11)
             returning *`, [
              id,
              req.auth.orgId,
              s.worker_id,
              b.site_id,
              b.to_date,
              s.mark,
              s.units,
              ratePaise,
              otMultiplier,
              calc.earnedPaise,
              req.auth.userId
            ]);
            await (0, context_1.recordChangeLog)(tx, {
              orgId: req.auth.orgId,
              entity: "attendance",
              entityId: id,
              action: "upsert",
              rev: 1,
              data: ins.rows[0]
            });
            copied++;
          }
          return { copied, from_date: b.from_date, to_date: b.to_date };
        });
        res.json(result);
      } catch (err) {
        next(err);
      }
    });
    router.post("/attendance/day/submit", (0, auth_1.requirePermission)("canMarkAttendance"), (0, validate_1.validateBody)(siteDateSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const result = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          if (req.auth.role === "munshi") {
            const assigned = await (0, context_1.isUserAssignedToSite)(tx, req.auth.orgId, req.auth.userId, b.site_id);
            if (!assigned)
              throw errors_1.AppError.forbidden("SITE_NOT_ASSIGNED", "You are not assigned to this site.");
          }
          const r = await tx.query(`update attendance set state = 'submitted', rev = rev + 1, updated_by = $1, updated_at = now()
           where org_id = $2 and site_id = $3 and work_date = $4::date and state = 'open' and deleted_at is null
           returning id`, [req.auth.userId, req.auth.orgId, b.site_id, b.work_date]);
          return { submitted: r.rowCount };
        });
        res.json(result);
      } catch (err) {
        next(err);
      }
    });
    router.post("/attendance/day/lock", (0, auth_1.requirePermission)("canLockAttendanceDay"), (0, validate_1.validateBody)(siteDateSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const result = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          if (req.auth.role === "munshi") {
            const assigned = await (0, context_1.isUserAssignedToSite)(tx, req.auth.orgId, req.auth.userId, b.site_id);
            if (!assigned)
              throw errors_1.AppError.forbidden("SITE_NOT_ASSIGNED", "You are not assigned to this site.");
          }
          const r = await tx.query(`update attendance set state = 'locked', rev = rev + 1, updated_by = $1, updated_at = now()
           where org_id = $2 and site_id = $3 and work_date = $4::date and deleted_at is null
           returning id`, [req.auth.userId, req.auth.orgId, b.site_id, b.work_date]);
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "attendance_day",
            entityId: b.site_id,
            action: "lock",
            newValue: { work_date: b.work_date, locked_count: r.rowCount }
          });
          return { locked: r.rowCount };
        });
        res.json(result);
      } catch (err) {
        next(err);
      }
    });
    exports2.default = router;
  }
});

// backend/dist/modules/worklogs/routes.js
var require_routes6 = __commonJS({
  "backend/dist/modules/worklogs/routes.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    var express_1 = require("express");
    var zod_1 = require("zod");
    var context_1 = require_context();
    var auth_1 = require_auth();
    var validate_1 = require_validate();
    var engine_1 = require_engine();
    var dates_1 = require_dates();
    var crypto_1 = require_crypto();
    var errors_1 = require_errors();
    var router = (0, express_1.Router)();
    router.use(auth_1.requireAuth);
    var workTypeSchema = zod_1.z.object({
      id: zod_1.z.string().uuid().optional(),
      name: zod_1.z.string().trim().min(1).max(80),
      name_hi: zod_1.z.string().trim().max(80).optional(),
      unit: zod_1.z.string().trim().min(1).max(20).default("sq ft"),
      default_rate_paise: zod_1.z.number().int().min(0).default(0)
    });
    var workLogSchema = zod_1.z.object({
      id: zod_1.z.string().uuid().optional(),
      worker_id: zod_1.z.string().uuid(),
      site_id: zod_1.z.string().uuid().nullable().optional(),
      work_date: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      work_type_id: zod_1.z.string().uuid(),
      quantity: zod_1.z.number().min(0),
      unit: zod_1.z.string().trim().min(1).max(20),
      rate_paise: zod_1.z.number().int().min(0).optional(),
      counts_for_pay: zod_1.z.boolean().default(false),
      note: zod_1.z.string().max(400).optional()
    });
    router.get("/work-types", async (req, res, next) => {
      try {
        const types = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const r = await tx.query(`select id, name, name_hi, unit, default_rate_paise, rev
         from work_types where org_id = $1 and deleted_at is null order by name asc`, [req.auth.orgId]);
          return r.rows.map((x) => ({ ...x, default_rate_paise: Number(x.default_rate_paise) }));
        });
        res.json({ work_types: types });
      } catch (err) {
        next(err);
      }
    });
    router.post("/work-types", (0, auth_1.requirePermission)("canAddWorker"), (0, validate_1.validateBody)(workTypeSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const wt = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const id = b.id ?? (0, crypto_1.newId)();
          const r = await tx.query(`insert into work_types (id, org_id, name, name_hi, unit, default_rate_paise, created_by, updated_by)
           values ($1, $2, $3, $4, $5, $6, $7, $7)
           returning id, name, name_hi, unit, default_rate_paise, rev`, [id, req.auth.orgId, b.name, b.name_hi ?? null, b.unit, b.default_rate_paise, req.auth.userId]);
          return { ...r.rows[0], default_rate_paise: Number(r.rows[0].default_rate_paise) };
        });
        res.status(201).json({ work_type: wt });
      } catch (err) {
        next(err);
      }
    });
    router.get("/worklogs", async (req, res, next) => {
      try {
        const workerId = typeof req.query.worker === "string" ? req.query.worker.trim() : "";
        const siteId = typeof req.query.site === "string" ? req.query.site.trim() : "";
        const fromDate = typeof req.query.from === "string" ? req.query.from.trim() : "";
        const toDate = typeof req.query.to === "string" ? req.query.to.trim() : "";
        const canSeeMoney = req.auth.permissions.canViewRatesAndBalances;
        const logs = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          if (req.auth.role === "munshi" && siteId) {
            const assigned = await (0, context_1.isUserAssignedToSite)(tx, req.auth.orgId, req.auth.userId, siteId);
            if (!assigned)
              throw errors_1.AppError.forbidden("SITE_NOT_ASSIGNED", "You are not assigned to this site.");
          }
          const params = [req.auth.orgId];
          const where = ["l.org_id = $1", "l.deleted_at is null"];
          if (workerId) {
            params.push(workerId);
            where.push(`l.worker_id = $${params.length}`);
          }
          if (siteId) {
            params.push(siteId);
            where.push(`l.site_id = $${params.length}`);
          }
          if (fromDate) {
            params.push(fromDate);
            where.push(`l.work_date >= $${params.length}::date`);
          }
          if (toDate) {
            params.push(toDate);
            where.push(`l.work_date <= $${params.length}::date`);
          }
          if (req.auth.role === "munshi") {
            params.push(req.auth.userId);
            where.push(`exists (select 1 from site_members sm where sm.org_id = l.org_id and sm.site_id = l.site_id and sm.user_id = $${params.length} and sm.deleted_at is null)`);
          }
          const r = await tx.query(`select l.id, l.worker_id, w.name as worker_name, l.site_id, l.work_date::text as work_date,
                l.work_type_id, wt.name as work_type_name, wt.name_hi as work_type_name_hi,
                l.quantity, l.unit, l.rate_paise, l.amount_paise, l.counts_for_pay, l.note, l.rev
         from work_logs l
         join workers w on w.id = l.worker_id
         join work_types wt on wt.id = l.work_type_id
         where ${where.join(" and ")}
         order by l.work_date desc, l.created_at desc`, params);
          return r.rows.map((x) => ({
            ...x,
            quantity: Number(x.quantity),
            rate_paise: canSeeMoney ? Number(x.rate_paise) : null,
            amount_paise: canSeeMoney ? Number(x.amount_paise) : null
          }));
        });
        res.json({ work_logs: logs });
      } catch (err) {
        next(err);
      }
    });
    router.post("/worklogs", (0, auth_1.requirePermission)("canMarkAttendance"), (0, validate_1.validateBody)(workLogSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const canSeeMoney = req.auth.permissions.canViewRatesAndBalances;
        const log = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          if (!(0, dates_1.isValidISODate)(b.work_date)) {
            throw errors_1.AppError.badRequest("INVALID_DATE", "work_date must be a valid YYYY-MM-DD date.");
          }
          const today = (0, dates_1.todayIST)();
          if (b.work_date > today) {
            throw errors_1.AppError.unprocessable("FUTURE_DATE_NOT_ALLOWED", "Cannot add work log for a future date.");
          }
          if (req.auth.role === "munshi") {
            const settings = await (0, context_1.getOrgSettings)(tx, req.auth.orgId);
            if ((0, dates_1.diffDays)(today, b.work_date) > (settings?.munshi_backdate_days ?? 2)) {
              throw errors_1.AppError.forbidden("BACKDATE_LIMIT_EXCEEDED", "Backdate limit exceeded for work log.");
            }
            if (!b.site_id) {
              throw errors_1.AppError.badRequest("MISSING_SITE", "site_id is required for munshi work logs.");
            }
            const assigned = await (0, context_1.isUserAssignedToSite)(tx, req.auth.orgId, req.auth.userId, b.site_id);
            if (!assigned)
              throw errors_1.AppError.forbidden("SITE_NOT_ASSIGNED", "You are not assigned to this site.");
          }
          const wCheck = await tx.query(`select 1 from workers where id = $1 and org_id = $2 and deleted_at is null`, [
            b.worker_id,
            req.auth.orgId
          ]);
          if (!wCheck.rows[0])
            throw errors_1.AppError.notFound("WORKER_NOT_FOUND", "Worker not found.");
          if (b.site_id) {
            const sCheck = await tx.query(`select 1 from sites where id = $1 and org_id = $2 and deleted_at is null`, [
              b.site_id,
              req.auth.orgId
            ]);
            if (!sCheck.rows[0])
              throw errors_1.AppError.notFound("SITE_NOT_FOUND", "Site not found.");
          }
          const locked = await (0, context_1.findClosedSettlementForDate)(tx, req.auth.orgId, b.work_date);
          if (locked)
            throw errors_1.AppError.conflict("PERIOD_LOCKED", "Date is inside a closed settlement.");
          const wtRes = await tx.query(`select default_rate_paise from work_types where id = $1 and org_id = $2 and deleted_at is null`, [b.work_type_id, req.auth.orgId]);
          if (!wtRes.rows[0])
            throw errors_1.AppError.notFound("WORK_TYPE_NOT_FOUND", "Work type not found");
          const ratePaise = canSeeMoney ? b.rate_paise ?? Number(wtRes.rows[0].default_rate_paise) : Number(wtRes.rows[0].default_rate_paise);
          const amountPaise = b.counts_for_pay ? (0, engine_1.calculatePieceWorkEarnings)(b.quantity, ratePaise) : 0;
          const id = b.id ?? (0, crypto_1.newId)();
          const r = await tx.query(`insert into work_logs (
             id, org_id, worker_id, site_id, work_date, work_type_id,
             quantity, unit, rate_paise, amount_paise, counts_for_pay, note,
             created_by, updated_by
           ) values ($1, $2, $3, $4, $5::date, $6, $7, $8, $9, $10, $11, $12, $13, $13)
           returning *`, [
            id,
            req.auth.orgId,
            b.worker_id,
            b.site_id ?? null,
            b.work_date,
            b.work_type_id,
            b.quantity,
            b.unit,
            ratePaise,
            amountPaise,
            b.counts_for_pay,
            b.note ?? null,
            req.auth.userId
          ]);
          await (0, context_1.recordChangeLog)(tx, {
            orgId: req.auth.orgId,
            entity: "work_log",
            entityId: id,
            action: "upsert",
            rev: 1,
            data: r.rows[0]
          });
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "work_log",
            entityId: id,
            action: "create",
            newValue: r.rows[0]
          });
          return {
            ...r.rows[0],
            quantity: Number(r.rows[0].quantity),
            rate_paise: canSeeMoney ? Number(r.rows[0].rate_paise) : null,
            amount_paise: canSeeMoney ? Number(r.rows[0].amount_paise) : null
          };
        });
        res.status(201).json({ work_log: log });
      } catch (err) {
        next(err);
      }
    });
    router.patch("/worklogs/:id", (0, validate_1.validateUuidParam)("id"), (0, auth_1.requirePermission)("canMarkAttendance"), (0, validate_1.validateBody)(workLogSchema.partial()), async (req, res, next) => {
      try {
        const b = req.body;
        const canSeeMoney = req.auth.permissions.canViewRatesAndBalances;
        const log = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const curRes = await tx.query(`select * from work_logs where id = $1 and org_id = $2 and deleted_at is null`, [req.params.id, req.auth.orgId]);
          const cur = curRes.rows[0];
          if (!cur)
            throw errors_1.AppError.notFound("WORK_LOG_NOT_FOUND", "Work log not found");
          if (req.auth.role === "munshi") {
            const ok = cur.site_id ? await (0, context_1.isUserAssignedToSite)(tx, req.auth.orgId, req.auth.userId, cur.site_id) : await (0, context_1.isUserAssignedToWorker)(tx, req.auth.orgId, req.auth.userId, cur.worker_id);
            if (!ok)
              throw errors_1.AppError.forbidden("SITE_NOT_ASSIGNED", "You are not assigned to this work log.");
          }
          const workDate = (0, dates_1.toISODateString)(cur.work_date);
          const locked = await (0, context_1.findClosedSettlementForDate)(tx, req.auth.orgId, workDate);
          if (locked) {
            throw errors_1.AppError.conflict("PERIOD_LOCKED", "Cannot edit a work log inside a closed settlement.");
          }
          const quantity = b.quantity ?? Number(cur.quantity);
          const ratePaise = canSeeMoney ? b.rate_paise ?? Number(cur.rate_paise) : Number(cur.rate_paise);
          const countsForPay = b.counts_for_pay ?? Boolean(cur.counts_for_pay);
          const amountPaise = countsForPay ? (0, engine_1.calculatePieceWorkEarnings)(quantity, ratePaise) : 0;
          const r = await tx.query(`update work_logs
           set quantity = $1, unit = coalesce($2, unit), rate_paise = $3,
               amount_paise = $4, counts_for_pay = $5, note = coalesce($6, note),
               rev = rev + 1, updated_by = $7, updated_at = now()
           where id = $8 and org_id = $9
           returning *`, [
            quantity,
            b.unit ?? null,
            ratePaise,
            amountPaise,
            countsForPay,
            b.note ?? null,
            req.auth.userId,
            cur.id,
            req.auth.orgId
          ]);
          return {
            ...r.rows[0],
            quantity: Number(r.rows[0].quantity),
            rate_paise: canSeeMoney ? Number(r.rows[0].rate_paise) : null,
            amount_paise: canSeeMoney ? Number(r.rows[0].amount_paise) : null
          };
        });
        res.json({ work_log: log });
      } catch (err) {
        next(err);
      }
    });
    router.delete("/worklogs/:id", (0, auth_1.requirePermission)("canSoftDelete"), async (req, res, next) => {
      try {
        await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const r = await tx.query(`update work_logs set deleted_at = now(), rev = rev + 1, updated_by = $1, updated_at = now()
         where id = $2 and org_id = $3 and deleted_at is null returning id`, [req.auth.userId, req.params.id, req.auth.orgId]);
          if (!r.rows[0])
            throw errors_1.AppError.notFound("WORK_LOG_NOT_FOUND", "Work log not found");
        });
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    });
    exports2.default = router;
  }
});

// backend/dist/modules/ledger/routes.js
var require_routes7 = __commonJS({
  "backend/dist/modules/ledger/routes.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    var express_1 = require("express");
    var zod_1 = require("zod");
    var context_1 = require_context();
    var auth_1 = require_auth();
    var validate_1 = require_validate();
    var engine_1 = require_engine();
    var crypto_1 = require_crypto();
    var dates_1 = require_dates();
    var errors_1 = require_errors();
    var router = (0, express_1.Router)();
    router.use(auth_1.requireAuth);
    var createTxnSchema = zod_1.z.object({
      id: zod_1.z.string().uuid().optional(),
      worker_id: zod_1.z.string().uuid(),
      site_id: zod_1.z.string().uuid().nullable().optional(),
      txn_date: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      type: zod_1.z.enum(["advance", "payment", "deduction", "bonus", "opening"]),
      direction: zod_1.z.enum(["credit", "debit"]).optional(),
      amount_paise: zod_1.z.number().int().positive(),
      mode: zod_1.z.enum(["cash", "upi", "bank", "cheque", "other"]).nullable().optional(),
      note: zod_1.z.string().max(400).optional(),
      confirm_overpay: zod_1.z.boolean().optional()
    });
    var reverseSchema = zod_1.z.object({
      reason: zod_1.z.string().trim().min(1, "Reason is required for reversal").max(300)
    });
    var editTxnSchema = zod_1.z.object({
      worker_id: zod_1.z.string().uuid().optional(),
      site_id: zod_1.z.string().uuid().nullable().optional(),
      txn_date: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      type: zod_1.z.enum(["advance", "payment", "deduction", "bonus"]).optional(),
      amount_paise: zod_1.z.number().int().positive().optional(),
      mode: zod_1.z.enum(["cash", "upi", "bank", "cheque", "other"]).nullable().optional(),
      note: zod_1.z.string().max(400).nullable().optional(),
      reason: zod_1.z.string().trim().max(300).optional()
    });
    router.get("/transactions", (0, auth_1.requirePermission)("canViewRatesAndBalances"), async (req, res, next) => {
      try {
        const workerId = typeof req.query.worker === "string" ? req.query.worker.trim() : "";
        const type = typeof req.query.type === "string" ? req.query.type.trim() : "";
        const fromDate = typeof req.query.from === "string" ? req.query.from.trim() : "";
        const toDate = typeof req.query.to === "string" ? req.query.to.trim() : "";
        const rows = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const params = [req.auth.orgId];
          const where = ["t.org_id = $1", "t.deleted_at is null"];
          if (workerId) {
            params.push(workerId);
            where.push(`t.worker_id = $${params.length}`);
          }
          if (type) {
            params.push(type);
            where.push(`t.type = $${params.length}::txn_type`);
          }
          if (fromDate) {
            params.push(fromDate);
            where.push(`t.txn_date >= $${params.length}::date`);
          }
          if (toDate) {
            params.push(toDate);
            where.push(`t.txn_date <= $${params.length}::date`);
          }
          const r = await tx.query(`select t.id, t.worker_id, w.name as worker_name, t.site_id, t.txn_date::text as txn_date,
                  t.type, t.direction, t.amount_paise, t.mode, t.note, t.reverses_txn_id,
                  t.settlement_id, t.created_by, t.created_at,
                  exists(select 1 from transactions rv where rv.reverses_txn_id = t.id and rv.deleted_at is null) as is_reversed
           from transactions t
           join workers w on w.id = t.worker_id
           where ${where.join(" and ")}
           order by t.txn_date desc, t.created_at desc`, params);
          return r.rows.map((x) => ({ ...x, amount_paise: Number(x.amount_paise) }));
        });
        res.json({ transactions: rows });
      } catch (err) {
        next(err);
      }
    });
    router.post("/transactions", (0, auth_1.requirePermission)("canRecordMoney"), (0, validate_1.validateBody)(createTxnSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const result = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          if (b.txn_date > (0, dates_1.todayIST)()) {
            throw errors_1.AppError.unprocessable("FUTURE_DATE_NOT_ALLOWED", "Cannot record a transaction for a future date.");
          }
          const w = await tx.query(`select id from workers where id = $1 and org_id = $2 and deleted_at is null`, [b.worker_id, req.auth.orgId]);
          if (!w.rows[0])
            throw errors_1.AppError.notFound("WORKER_NOT_FOUND", "Worker not found");
          if (b.site_id) {
            const s = await tx.query(`select id from sites where id = $1 and org_id = $2 and deleted_at is null`, [b.site_id, req.auth.orgId]);
            if (!s.rows[0])
              throw errors_1.AppError.notFound("SITE_NOT_FOUND", "Site not found");
          }
          await (0, context_1.acquireTxLock)(tx, `period:${req.auth.orgId}:${b.txn_date}`);
          const locked = await (0, context_1.findClosedSettlementForDate)(tx, req.auth.orgId, b.txn_date);
          if (locked) {
            throw errors_1.AppError.conflict("PERIOD_LOCKED", "Transaction date falls inside a closed settlement.");
          }
          const direction = b.type === "opening" && b.direction ? b.direction : (0, engine_1.getDefaultTxnDirection)(b.type);
          const balBeforeRes = await tx.query(`select balance_paise from worker_balance where worker_id = $1 and org_id = $2`, [b.worker_id, req.auth.orgId]);
          const balanceBefore = Number(balBeforeRes.rows[0]?.balance_paise ?? 0);
          const id = b.id ?? (0, crypto_1.newId)();
          const r = await tx.query(`insert into transactions (
             id, org_id, worker_id, site_id, txn_date, type, direction,
             amount_paise, mode, note, created_by, updated_by
           ) values ($1, $2, $3, $4, $5::date, $6::txn_type, $7, $8, $9, $10, $11, $11)
           returning id, worker_id, site_id, txn_date::text as txn_date, type, direction,
                     amount_paise, mode, note, created_by, rev, created_at`, [
            id,
            req.auth.orgId,
            b.worker_id,
            b.site_id ?? null,
            b.txn_date,
            b.type,
            direction,
            b.amount_paise,
            b.mode ?? null,
            b.note ?? null,
            req.auth.userId
          ]);
          const row = { ...r.rows[0], amount_paise: Number(r.rows[0].amount_paise) };
          const balanceAfter = balanceBefore + (direction === "credit" ? b.amount_paise : -b.amount_paise);
          await (0, context_1.recordChangeLog)(tx, {
            orgId: req.auth.orgId,
            entity: "transaction",
            entityId: id,
            action: "upsert",
            rev: 1,
            data: row
          });
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "transaction",
            entityId: id,
            action: "create",
            newValue: row
          });
          return {
            transaction: row,
            balance_before_paise: balanceBefore,
            balance_after_paise: balanceAfter,
            overpaid_warning: direction === "debit" && balanceBefore >= 0 && balanceAfter < 0
          };
        });
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    });
    router.post("/transactions/:id/reverse", (0, auth_1.requirePermission)("canRecordMoney"), (0, validate_1.validateBody)(reverseSchema), async (req, res, next) => {
      try {
        const { reason } = req.body;
        const result = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const curRes = await tx.query(`select * from transactions where id = $1 and org_id = $2 and deleted_at is null`, [req.params.id, req.auth.orgId]);
          const orig = curRes.rows[0];
          if (!orig)
            throw errors_1.AppError.notFound("TXN_NOT_FOUND", "Transaction not found");
          if (orig.type === "reversal") {
            throw errors_1.AppError.unprocessable("CANNOT_REVERSE_REVERSAL", "Cannot reverse a reversal entry.");
          }
          if (orig.type === "opening") {
            throw errors_1.AppError.unprocessable("CANNOT_REVERSE_OPENING", "Opening balance entries cannot be reversed. Add an adjustment entry instead.");
          }
          const already = await tx.query(`select 1 from transactions where reverses_txn_id = $1 and deleted_at is null`, [orig.id]);
          if (already.rows.length > 0) {
            throw errors_1.AppError.conflict("ALREADY_REVERSED", "This transaction has already been reversed.");
          }
          const txnDate = (0, dates_1.toISODateString)(orig.txn_date);
          const locked = await (0, context_1.findClosedSettlementForDate)(tx, req.auth.orgId, txnDate);
          if (locked && !req.auth.permissions.canEditLockedEntries) {
            throw errors_1.AppError.conflict("PERIOD_LOCKED", "Cannot reverse a transaction inside a closed settlement.");
          }
          const flipDir = orig.direction === "credit" ? "debit" : "credit";
          const revId = (0, crypto_1.newId)();
          const r = await tx.query(`insert into transactions (
             id, org_id, worker_id, site_id, txn_date, type, direction,
             amount_paise, mode, note, reverses_txn_id, created_by, updated_by
           ) values ($1, $2, $3, $4, $5::date, 'reversal', $6, $7, $8, $9, $10, $11, $11)
           returning id, worker_id, site_id, txn_date::text as txn_date, type, direction,
                     amount_paise, mode, note, reverses_txn_id, created_by, rev, created_at`, [
            revId,
            req.auth.orgId,
            orig.worker_id,
            orig.site_id,
            txnDate,
            flipDir,
            orig.amount_paise,
            orig.mode,
            `Reversal: ${reason}`,
            orig.id,
            req.auth.userId
          ]);
          const row = { ...r.rows[0], amount_paise: Number(r.rows[0].amount_paise) };
          await (0, context_1.recordChangeLog)(tx, {
            orgId: req.auth.orgId,
            entity: "transaction",
            entityId: revId,
            action: "upsert",
            rev: 1,
            data: row
          });
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "transaction",
            entityId: orig.id,
            action: "reverse",
            reason,
            oldValue: { id: orig.id, type: orig.type, amount_paise: Number(orig.amount_paise) },
            newValue: row
          });
          const balRes = await tx.query(`select balance_paise from worker_balance where worker_id = $1 and org_id = $2`, [orig.worker_id, req.auth.orgId]);
          return { reversal: row, balance_paise: Number(balRes.rows[0]?.balance_paise ?? 0) };
        });
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    });
    router.patch("/transactions/:id", (0, auth_1.requirePermission)("canRecordMoney"), (0, validate_1.validateBody)(editTxnSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const result = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const curRes = await tx.query(`select * from transactions where id = $1 and org_id = $2 and deleted_at is null`, [req.params.id, req.auth.orgId]);
          const orig = curRes.rows[0];
          if (!orig)
            throw errors_1.AppError.notFound("TXN_NOT_FOUND", "Transaction not found");
          if (orig.type === "reversal") {
            throw errors_1.AppError.unprocessable("CANNOT_EDIT_REVERSAL", "Reversal entries cannot be edited.");
          }
          if (orig.type === "opening") {
            throw errors_1.AppError.unprocessable("CANNOT_EDIT_OPENING", "Opening balance entries cannot be edited. Add an adjustment entry instead.");
          }
          const already = await tx.query(`select 1 from transactions where reverses_txn_id = $1 and deleted_at is null`, [orig.id]);
          if (already.rows.length > 0) {
            throw errors_1.AppError.conflict("ALREADY_REVERSED", "This transaction has already been reversed or edited.");
          }
          const origDate = (0, dates_1.toISODateString)(orig.txn_date);
          const newWorkerId = b.worker_id ?? orig.worker_id;
          const newSiteId = b.site_id !== void 0 ? b.site_id : orig.site_id;
          const newDate = b.txn_date ?? origDate;
          const newType = b.type ?? orig.type;
          const newDirection = (0, engine_1.getDefaultTxnDirection)(newType);
          const newAmountPaise = b.amount_paise ?? Number(orig.amount_paise);
          const newMode = b.mode !== void 0 ? b.mode : orig.mode;
          const newNote = b.note !== void 0 ? b.note?.trim() || null : orig.note;
          if (newWorkerId !== orig.worker_id) {
            const wRes = await tx.query(`select id from workers where id = $1 and org_id = $2 and deleted_at is null`, [newWorkerId, req.auth.orgId]);
            if (!wRes.rows[0])
              throw errors_1.AppError.notFound("WORKER_NOT_FOUND", "Target worker not found");
          }
          const origLocked = await (0, context_1.findClosedSettlementForDate)(tx, req.auth.orgId, origDate);
          const newLocked = newDate !== origDate ? await (0, context_1.findClosedSettlementForDate)(tx, req.auth.orgId, newDate) : origLocked;
          if ((origLocked || newLocked) && !req.auth.permissions.canEditLockedEntries) {
            throw errors_1.AppError.conflict("PERIOD_LOCKED", "Cannot edit a transaction inside a closed settlement.");
          }
          const nothingChanged = newWorkerId === orig.worker_id && newSiteId === orig.site_id && newDate === origDate && newType === orig.type && newAmountPaise === Number(orig.amount_paise) && newMode === orig.mode && (newNote ?? null) === (orig.note ?? null);
          if (nothingChanged) {
            const balRes = await tx.query(`select balance_paise from worker_balance where worker_id = $1 and org_id = $2`, [orig.worker_id, req.auth.orgId]);
            return {
              reversal: null,
              transaction: {
                ...orig,
                txn_date: origDate,
                amount_paise: Number(orig.amount_paise)
              },
              balance_after_paise: Number(balRes.rows[0]?.balance_paise ?? 0),
              unchanged: true
            };
          }
          const flipDir = orig.direction === "credit" ? "debit" : "credit";
          const reasonText = b.reason?.trim() || "Corrected entry";
          const revNote = `Reversal (Edit): ${reasonText}`.slice(0, 400);
          const revId = (0, crypto_1.newId)();
          const revRes = await tx.query(`insert into transactions (
             id, org_id, worker_id, site_id, txn_date, type, direction,
             amount_paise, mode, note, reverses_txn_id, created_by, updated_by
           ) values ($1, $2, $3, $4, $5::date, 'reversal', $6, $7, $8, $9, $10, $11, $11)
           returning id, worker_id, site_id, txn_date::text as txn_date, type, direction,
                     amount_paise, mode, note, reverses_txn_id, created_by, rev, created_at`, [
            revId,
            req.auth.orgId,
            orig.worker_id,
            orig.site_id,
            origDate,
            flipDir,
            orig.amount_paise,
            orig.mode,
            revNote,
            orig.id,
            req.auth.userId
          ]);
          const revRow = { ...revRes.rows[0], amount_paise: Number(revRes.rows[0].amount_paise) };
          const newTxnId = (0, crypto_1.newId)();
          const newRes = await tx.query(`insert into transactions (
             id, org_id, worker_id, site_id, txn_date, type, direction,
             amount_paise, mode, note, created_by, updated_by
           ) values ($1, $2, $3, $4, $5::date, $6::txn_type, $7, $8, $9, $10, $11, $11)
           returning id, worker_id, site_id, txn_date::text as txn_date, type, direction,
                     amount_paise, mode, note, reverses_txn_id, created_by, rev, created_at`, [
            newTxnId,
            req.auth.orgId,
            newWorkerId,
            newSiteId,
            newDate,
            newType,
            newDirection,
            newAmountPaise,
            newMode,
            newNote,
            req.auth.userId
          ]);
          const newRow = { ...newRes.rows[0], amount_paise: Number(newRes.rows[0].amount_paise) };
          await (0, context_1.recordChangeLog)(tx, {
            orgId: req.auth.orgId,
            entity: "transaction",
            entityId: revId,
            action: "upsert",
            rev: 1,
            data: revRow
          });
          await (0, context_1.recordChangeLog)(tx, {
            orgId: req.auth.orgId,
            entity: "transaction",
            entityId: newTxnId,
            action: "upsert",
            rev: 1,
            data: newRow
          });
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "transaction",
            entityId: orig.id,
            action: "update",
            reason: reasonText,
            oldValue: {
              id: orig.id,
              worker_id: orig.worker_id,
              txn_date: origDate,
              type: orig.type,
              direction: orig.direction,
              amount_paise: Number(orig.amount_paise),
              mode: orig.mode,
              note: orig.note
            },
            newValue: newRow
          });
          const newBalRes = await tx.query(`select balance_paise from worker_balance where worker_id = $1 and org_id = $2`, [newWorkerId, req.auth.orgId]);
          const oldBalRes = newWorkerId !== orig.worker_id ? await tx.query(`select balance_paise from worker_balance where worker_id = $1 and org_id = $2`, [orig.worker_id, req.auth.orgId]) : newBalRes;
          return {
            reversal: revRow,
            transaction: newRow,
            balance_after_paise: Number(newBalRes.rows[0]?.balance_paise ?? 0),
            old_worker_balance_paise: Number(oldBalRes.rows[0]?.balance_paise ?? 0)
          };
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    });
    router.get("/workers/:id/ledger", (0, auth_1.requirePermission)("canViewRatesAndBalances"), async (req, res, next) => {
      try {
        const fromDate = typeof req.query.from === "string" ? req.query.from.trim() : "";
        const toDate = typeof req.query.to === "string" ? req.query.to.trim() : "";
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const wRes = await tx.query(`select id, name, phone_e164, category from workers where id = $1 and org_id = $2 and deleted_at is null`, [req.params.id, req.auth.orgId]);
          if (!wRes.rows[0])
            throw errors_1.AppError.notFound("WORKER_NOT_FOUND", "Worker not found");
          const attRes = await tx.query(`select id, work_date::text as date, mark, units, ot_hours, earned_paise, note, created_at
           from attendance
           where org_id = $1 and worker_id = $2 and deleted_at is null and earned_paise > 0`, [req.auth.orgId, req.params.id]);
          const pieceRes = await tx.query(`select l.id, l.work_date::text as date, wt.name as work_type_name, l.quantity, l.unit, l.amount_paise, l.note, l.created_at
           from work_logs l
           join work_types wt on wt.id = l.work_type_id
           where l.org_id = $1 and l.worker_id = $2 and l.counts_for_pay and l.deleted_at is null and l.amount_paise > 0`, [req.auth.orgId, req.params.id]);
          const txnRes = await tx.query(`select id, txn_date::text as date, type, direction, amount_paise, mode, note, reverses_txn_id, created_at
           from transactions
           where org_id = $1 and worker_id = $2 and deleted_at is null`, [req.auth.orgId, req.params.id]);
          const all = [];
          for (const a of attRes.rows) {
            const otPart = Number(a.ot_hours) > 0 ? ` + ${Number(a.ot_hours)}h OT` : "";
            all.push({
              id: a.id,
              date: a.date,
              kind: "attendance",
              description: `Hazri ${Number(a.units)}${otPart}`,
              mode: null,
              credit_paise: Number(a.earned_paise),
              debit_paise: 0,
              sort_ts: new Date(a.created_at).getTime(),
              note: a.note ?? null
            });
          }
          for (const p of pieceRes.rows) {
            all.push({
              id: p.id,
              date: p.date,
              kind: "piece_work",
              description: `${p.work_type_name} (${Number(p.quantity)} ${p.unit})`,
              mode: null,
              credit_paise: Number(p.amount_paise),
              debit_paise: 0,
              sort_ts: new Date(p.created_at).getTime(),
              note: p.note ?? null
            });
          }
          for (const t of txnRes.rows) {
            const amt = Number(t.amount_paise);
            const label = t.type.charAt(0).toUpperCase() + t.type.slice(1);
            all.push({
              id: t.id,
              date: t.date,
              kind: t.type,
              description: t.mode ? `${label} - ${t.mode}` : label,
              mode: t.mode ?? null,
              credit_paise: t.direction === "credit" ? amt : 0,
              debit_paise: t.direction === "debit" ? amt : 0,
              sort_ts: new Date(t.created_at).getTime(),
              note: t.note ?? null,
              reverses_txn_id: t.reverses_txn_id ?? null
            });
          }
          all.sort((a, b) => {
            if (a.date !== b.date)
              return a.date.localeCompare(b.date);
            if (a.kind === "opening" && b.kind !== "opening")
              return -1;
            if (b.kind === "opening" && a.kind !== "opening")
              return 1;
            return a.sort_ts - b.sort_ts;
          });
          let running = 0;
          let openingBeforeFilter = 0;
          const rowsOut = [];
          for (const item of all) {
            const delta = item.credit_paise - item.debit_paise;
            if (fromDate && item.date < fromDate) {
              running += delta;
              openingBeforeFilter = running;
              continue;
            }
            if (toDate && item.date > toDate) {
              continue;
            }
            running += delta;
            const { sort_ts: _ignore, ...clean } = item;
            rowsOut.push({ ...clean, running_balance_paise: running });
          }
          return {
            worker: wRes.rows[0],
            period: { from: fromDate || null, to: toDate || null },
            opening_balance_paise: openingBeforeFilter,
            closing_balance_paise: running,
            entries: rowsOut
          };
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    });
    exports2.default = router;
  }
});

// backend/dist/modules/settlements/routes.js
var require_routes8 = __commonJS({
  "backend/dist/modules/settlements/routes.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    var express_1 = require("express");
    var zod_1 = require("zod");
    var context_1 = require_context();
    var auth_1 = require_auth();
    var validate_1 = require_validate();
    var engine_1 = require_engine();
    var crypto_1 = require_crypto();
    var errors_1 = require_errors();
    var router = (0, express_1.Router)();
    router.use("/settlements", auth_1.requireAuth, (0, auth_1.requirePermission)("canManageSettlements"));
    var periodSchema = zod_1.z.object({
      period_start: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      period_end: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      site_id: zod_1.z.string().uuid().optional(),
      notes: zod_1.z.string().max(400).optional()
    });
    var closeSchema = zod_1.z.object({
      mark_all_paid: zod_1.z.boolean().default(false),
      mode: zod_1.z.enum(["cash", "upi", "bank", "cheque", "other"]).default("cash")
    });
    var batchPaymentsSchema = zod_1.z.object({
      payments: zod_1.z.array(zod_1.z.object({
        worker_id: zod_1.z.string().uuid(),
        amount_paise: zod_1.z.number().int().positive(),
        mode: zod_1.z.enum(["cash", "upi", "bank", "cheque", "other"]).default("cash"),
        txn_date: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        note: zod_1.z.string().max(300).optional()
      })).min(1)
    });
    var reopenSchema = zod_1.z.object({
      reason: zod_1.z.string().trim().min(3, "Reason is required to reopen a closed settlement").max(300)
    });
    async function computeSettlementPreview(tx, orgId, periodStart, periodEnd, siteId) {
      if (periodEnd < periodStart) {
        throw errors_1.AppError.badRequest("INVALID_PERIOD", "period_end must be on or after period_start.");
      }
      const wParams = [orgId];
      const wWhere = ["w.org_id = $1", "w.deleted_at is null"];
      if (siteId) {
        wParams.push(siteId);
        wWhere.push(`exists (select 1 from worker_sites ws where ws.worker_id = w.id and ws.site_id = $${wParams.length} and ws.deleted_at is null)`);
      }
      const workersRes = await tx.query(`select w.id, w.name, w.category from workers w where ${wWhere.join(" and ")} order by w.name asc`, wParams);
      const workerIds = workersRes.rows.map((w) => w.id);
      if (workerIds.length === 0) {
        return {
          period_start: periodStart,
          period_end: periodEnd,
          worker_count: 0,
          total_payable_paise: 0,
          lines: []
        };
      }
      const [prevAttRes, prevPieceRes, prevTxnRes, curAttRes, curPieceRes, curTxnRes] = await Promise.all([
        tx.query(`select worker_id, coalesce(sum(earned_paise), 0)::bigint as s from attendance
       where org_id = $1 and worker_id = any($2::uuid[]) and work_date < $3::date and deleted_at is null
       group by worker_id`, [orgId, workerIds, periodStart]),
        tx.query(`select worker_id, coalesce(sum(amount_paise), 0)::bigint as s from work_logs
       where org_id = $1 and worker_id = any($2::uuid[]) and counts_for_pay and work_date < $3::date and deleted_at is null
       group by worker_id`, [orgId, workerIds, periodStart]),
        tx.query(`select worker_id, coalesce(sum(case when direction = 'credit' then amount_paise else -amount_paise end), 0)::bigint as s
       from transactions
       where org_id = $1 and worker_id = any($2::uuid[]) and txn_date < $3::date and deleted_at is null
       group by worker_id`, [orgId, workerIds, periodStart]),
        tx.query(`select worker_id, earned_paise from attendance
       where org_id = $1 and worker_id = any($2::uuid[]) and work_date between $3::date and $4::date and deleted_at is null`, [orgId, workerIds, periodStart, periodEnd]),
        tx.query(`select worker_id, amount_paise from work_logs
       where org_id = $1 and worker_id = any($2::uuid[]) and counts_for_pay and work_date between $3::date and $4::date and deleted_at is null`, [orgId, workerIds, periodStart, periodEnd]),
        tx.query(`select t.worker_id, t.type, t.direction, t.amount_paise from transactions t
       where t.org_id = $1 and t.worker_id = any($2::uuid[]) and t.txn_date between $3::date and $4::date and t.deleted_at is null
         and t.type <> 'reversal'
         and not exists (select 1 from transactions rv where rv.reverses_txn_id = t.id and rv.deleted_at is null)`, [orgId, workerIds, periodStart, periodEnd])
      ]);
      const openingMap = /* @__PURE__ */ new Map();
      for (const r of prevAttRes.rows)
        openingMap.set(r.worker_id, (openingMap.get(r.worker_id) ?? 0) + Number(r.s));
      for (const r of prevPieceRes.rows)
        openingMap.set(r.worker_id, (openingMap.get(r.worker_id) ?? 0) + Number(r.s));
      for (const r of prevTxnRes.rows)
        openingMap.set(r.worker_id, (openingMap.get(r.worker_id) ?? 0) + Number(r.s));
      const attMap = /* @__PURE__ */ new Map();
      for (const r of curAttRes.rows) {
        const arr = attMap.get(r.worker_id) ?? [];
        arr.push({ earnedPaise: Number(r.earned_paise) });
        attMap.set(r.worker_id, arr);
      }
      const pieceMap = /* @__PURE__ */ new Map();
      for (const r of curPieceRes.rows) {
        const arr = pieceMap.get(r.worker_id) ?? [];
        arr.push(Number(r.amount_paise));
        pieceMap.set(r.worker_id, arr);
      }
      const txnMap = /* @__PURE__ */ new Map();
      for (const r of curTxnRes.rows) {
        const arr = txnMap.get(r.worker_id) ?? [];
        arr.push({ type: r.type, direction: r.direction, amountPaise: Number(r.amount_paise) });
        txnMap.set(r.worker_id, arr);
      }
      const lines = [];
      let totalPayablePaise = 0;
      for (const w of workersRes.rows) {
        const summary = (0, engine_1.summarizeWorkerPeriod)({
          openingPaise: openingMap.get(w.id) ?? 0,
          attendanceRows: attMap.get(w.id) ?? [],
          pieceEarningsPaise: pieceMap.get(w.id) ?? [],
          transactions: txnMap.get(w.id) ?? []
        });
        totalPayablePaise += summary.payablePaise;
        lines.push({
          worker_id: w.id,
          worker_name: w.name,
          category: w.category,
          opening_paise: summary.openingPaise + summary.periodOpeningTxnPaise,
          prior_opening_paise: summary.openingPaise,
          period_opening_txn_paise: summary.periodOpeningTxnPaise,
          attendance_earned_paise: summary.attendanceEarnedPaise,
          piece_earned_paise: summary.pieceEarnedPaise,
          earned_paise: summary.earnedPaise,
          bonus_paise: summary.bonusPaise,
          advances_paise: summary.advancesPaise,
          payments_paise: summary.paidPaise,
          deductions_paise: summary.deductionsPaise,
          reversals_net_paise: summary.reversalsNetPaise,
          payable_paise: summary.payablePaise
        });
      }
      return {
        period_start: periodStart,
        period_end: periodEnd,
        worker_count: lines.length,
        total_payable_paise: totalPayablePaise,
        lines
      };
    }
    router.post("/settlements/preview", (0, validate_1.validateBody)(periodSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const preview = await (0, context_1.withOrgTransaction)(req.auth.orgId, (tx) => computeSettlementPreview(tx, req.auth.orgId, b.period_start, b.period_end, b.site_id));
        res.json(preview);
      } catch (err) {
        next(err);
      }
    });
    router.post("/settlements", (0, validate_1.validateBody)(periodSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const preview = await computeSettlementPreview(tx, req.auth.orgId, b.period_start, b.period_end, b.site_id);
          const settlementId = (0, crypto_1.newId)();
          const sRes = await tx.query(`insert into settlements (id, org_id, period_start, period_end, status, notes, created_by, updated_by)
         values ($1, $2, $3::date, $4::date, 'open', $5, $6, $6)
         returning id, period_start::text as period_start, period_end::text as period_end, status, notes, created_at`, [settlementId, req.auth.orgId, b.period_start, b.period_end, b.notes ?? null, req.auth.userId]);
          for (const l of preview.lines) {
            await tx.query(`insert into settlement_lines (
             id, org_id, settlement_id, worker_id, opening_paise, earned_paise,
             bonus_paise, advances_paise, payments_paise, deductions_paise, payable_paise, paid_paise
           ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 0)`, [
              (0, crypto_1.newId)(),
              req.auth.orgId,
              settlementId,
              l.worker_id,
              l.opening_paise,
              l.earned_paise,
              l.bonus_paise,
              l.advances_paise,
              l.payments_paise,
              l.deductions_paise,
              l.payable_paise
            ]);
          }
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "settlement",
            entityId: settlementId,
            action: "create",
            newValue: { period_start: b.period_start, period_end: b.period_end, worker_count: preview.worker_count }
          });
          return { settlement: sRes.rows[0], lines: preview.lines };
        });
        res.status(201).json(data);
      } catch (err) {
        next(err);
      }
    });
    router.post("/settlements/:id/close", (0, validate_1.validateBody)(closeSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const sRes = await tx.query(`select id, period_start::text as period_start, period_end::text as period_end, status
         from settlements where id = $1 and org_id = $2 and deleted_at is null`, [req.params.id, req.auth.orgId]);
          const settlement = sRes.rows[0];
          if (!settlement)
            throw errors_1.AppError.notFound("SETTLEMENT_NOT_FOUND", "Settlement not found");
          if (settlement.status === "closed") {
            throw errors_1.AppError.conflict("ALREADY_CLOSED", "Settlement period is already closed.");
          }
          await (0, context_1.acquireTxLock)(tx, `settlement:${req.auth.orgId}`);
          let autoPaymentsCreated = 0;
          if (b.mark_all_paid) {
            const linesRes = await tx.query(`select id, worker_id, payable_paise from settlement_lines where settlement_id = $1 and org_id = $2`, [settlement.id, req.auth.orgId]);
            for (const l of linesRes.rows) {
              const payable = Number(l.payable_paise);
              if (payable > 0) {
                const txnId = (0, crypto_1.newId)();
                const txnIns = await tx.query(`insert into transactions (
                 id, org_id, worker_id, txn_date, type, direction, amount_paise, mode, note, settlement_id, created_by
               ) values ($1, $2, $3, $4::date, 'payment', 'debit', $5, $6, $7, $8, $9)
               returning *`, [
                  txnId,
                  req.auth.orgId,
                  l.worker_id,
                  settlement.period_end,
                  payable,
                  b.mode,
                  `Final settlement (${settlement.period_start} to ${settlement.period_end})`,
                  settlement.id,
                  req.auth.userId
                ]);
                await tx.query(`update settlement_lines set paid_paise = $1 where id = $2`, [payable, l.id]);
                await (0, context_1.recordChangeLog)(tx, {
                  orgId: req.auth.orgId,
                  entity: "transaction",
                  entityId: txnId,
                  action: "upsert",
                  rev: 1,
                  data: txnIns.rows[0]
                });
                autoPaymentsCreated++;
              }
            }
          }
          const attLock = await tx.query(`update attendance set state = 'locked', settlement_id = $1, rev = rev + 1, updated_at = now()
         where org_id = $2 and work_date between $3::date and $4::date and deleted_at is null`, [settlement.id, req.auth.orgId, settlement.period_start, settlement.period_end]);
          await tx.query(`update transactions set settlement_id = $1
         where org_id = $2 and txn_date between $3::date and $4::date and settlement_id is null and deleted_at is null`, [settlement.id, req.auth.orgId, settlement.period_start, settlement.period_end]);
          await tx.query(`update work_logs set settlement_id = $1
         where org_id = $2 and work_date between $3::date and $4::date and settlement_id is null and deleted_at is null`, [settlement.id, req.auth.orgId, settlement.period_start, settlement.period_end]);
          const closed = await tx.query(`update settlements set status = 'closed', closed_by = $1, closed_at = now(), rev = rev + 1, updated_at = now()
         where id = $2 and org_id = $3
         returning id, period_start::text as period_start, period_end::text as period_end, status, closed_at`, [req.auth.userId, settlement.id, req.auth.orgId]);
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "settlement",
            entityId: settlement.id,
            action: "close",
            newValue: { locked_attendance_rows: attLock.rowCount, auto_payments_created: autoPaymentsCreated }
          });
          return {
            settlement: closed.rows[0],
            locked_attendance_rows: attLock.rowCount,
            auto_payments_created: autoPaymentsCreated
          };
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    });
    router.post("/settlements/:id/payments", (0, validate_1.validateBody)(batchPaymentsSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const sRes = await tx.query(`select id, period_start::text as period_start, period_end::text as period_end, status
         from settlements where id = $1 and org_id = $2 and deleted_at is null`, [req.params.id, req.auth.orgId]);
          const settlement = sRes.rows[0];
          if (!settlement)
            throw errors_1.AppError.notFound("SETTLEMENT_NOT_FOUND", "Settlement not found");
          if (settlement.status === "closed") {
            throw errors_1.AppError.conflict("ALREADY_CLOSED", "Reopen this settlement before adding batch payments.");
          }
          const created = [];
          for (const p of b.payments) {
            const wCheck = await tx.query(`select 1 from workers where id = $1 and org_id = $2 and deleted_at is null`, [
              p.worker_id,
              req.auth.orgId
            ]);
            if (!wCheck.rows[0]) {
              throw errors_1.AppError.notFound("WORKER_NOT_FOUND", "Worker does not belong to this organization.");
            }
            const txnId = (0, crypto_1.newId)();
            const txnDate = p.txn_date ?? settlement.period_end;
            const ins = await tx.query(`insert into transactions (
             id, org_id, worker_id, txn_date, type, direction, amount_paise, mode, note, settlement_id, created_by, updated_by
           ) values ($1, $2, $3, $4::date, 'payment', 'debit', $5, $6, $7, $8, $9, $9)
           returning id, worker_id, txn_date::text as txn_date, type, direction, amount_paise, mode, note`, [
              txnId,
              req.auth.orgId,
              p.worker_id,
              txnDate,
              p.amount_paise,
              p.mode,
              p.note ?? `Settlement payment (${settlement.period_start} to ${settlement.period_end})`,
              settlement.id,
              req.auth.userId
            ]);
            await tx.query(`update settlement_lines
           set paid_paise = paid_paise + $1
           where settlement_id = $2 and worker_id = $3 and org_id = $4`, [p.amount_paise, settlement.id, p.worker_id, req.auth.orgId]);
            await (0, context_1.recordChangeLog)(tx, {
              orgId: req.auth.orgId,
              entity: "transaction",
              entityId: txnId,
              action: "upsert",
              rev: 1,
              data: ins.rows[0]
            });
            created.push({ ...ins.rows[0], amount_paise: Number(ins.rows[0].amount_paise) });
          }
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "settlement",
            entityId: settlement.id,
            action: "update",
            reason: "batch_payments",
            newValue: { count: created.length, total_paise: created.reduce((s, x) => s + x.amount_paise, 0) }
          });
          return { created, count: created.length };
        });
        res.status(201).json(data);
      } catch (err) {
        next(err);
      }
    });
    router.post("/settlements/:id/reopen", (0, auth_1.requirePermission)("canEditLockedEntries"), (0, validate_1.validateBody)(reopenSchema), async (req, res, next) => {
      try {
        const { reason } = req.body;
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const sRes = await tx.query(`select id, status from settlements where id = $1 and org_id = $2 and deleted_at is null`, [req.params.id, req.auth.orgId]);
          const settlement = sRes.rows[0];
          if (!settlement)
            throw errors_1.AppError.notFound("SETTLEMENT_NOT_FOUND", "Settlement not found");
          if (settlement.status !== "closed") {
            throw errors_1.AppError.conflict("NOT_CLOSED", "Settlement is already open.");
          }
          const attUnlock = await tx.query(`update attendance set state = 'open', settlement_id = null, rev = rev + 1, updated_at = now()
           where org_id = $1 and settlement_id = $2 and deleted_at is null`, [req.auth.orgId, settlement.id]);
          await tx.query(`update transactions set settlement_id = null
           where org_id = $1 and settlement_id = $2 and deleted_at is null`, [req.auth.orgId, settlement.id]);
          await tx.query(`update work_logs set settlement_id = null
           where org_id = $1 and settlement_id = $2 and deleted_at is null`, [req.auth.orgId, settlement.id]);
          const opened = await tx.query(`update settlements set status = 'open', closed_by = null, closed_at = null, rev = rev + 1, updated_at = now()
           where id = $1 and org_id = $2
           returning id, period_start::text as period_start, period_end::text as period_end, status`, [settlement.id, req.auth.orgId]);
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "settlement",
            entityId: settlement.id,
            action: "update",
            reason: `reopen: ${reason}`,
            newValue: { unlocked_attendance_rows: attUnlock.rowCount }
          });
          return { settlement: opened.rows[0], unlocked_attendance_rows: attUnlock.rowCount };
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    });
    router.get("/settlements", async (req, res, next) => {
      try {
        const rows = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const r = await tx.query(`select s.id, s.period_start::text as period_start, s.period_end::text as period_end,
                s.status, s.notes, s.closed_at, s.created_at,
                (select count(*)::int from settlement_lines sl where sl.settlement_id = s.id) as worker_count,
                coalesce((select sum(sl.payable_paise) from settlement_lines sl where sl.settlement_id = s.id), 0)::bigint as total_payable_paise
         from settlements s
         where s.org_id = $1 and s.deleted_at is null
         order by s.period_end desc, s.created_at desc`, [req.auth.orgId]);
          return r.rows.map((x) => ({ ...x, total_payable_paise: Number(x.total_payable_paise) }));
        });
        res.json({ settlements: rows });
      } catch (err) {
        next(err);
      }
    });
    router.get("/settlements/:id", async (req, res, next) => {
      try {
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const sRes = await tx.query(`select id, period_start::text as period_start, period_end::text as period_end,
                status, notes, closed_by, closed_at, created_at
         from settlements where id = $1 and org_id = $2 and deleted_at is null`, [req.params.id, req.auth.orgId]);
          if (!sRes.rows[0])
            throw errors_1.AppError.notFound("SETTLEMENT_NOT_FOUND", "Settlement not found");
          const linesRes = await tx.query(`select sl.*, w.name as worker_name, w.category
         from settlement_lines sl join workers w on w.id = sl.worker_id
         where sl.settlement_id = $1 and sl.org_id = $2
         order by w.name asc`, [req.params.id, req.auth.orgId]);
          return {
            settlement: sRes.rows[0],
            lines: linesRes.rows.map((l) => ({
              ...l,
              opening_paise: Number(l.opening_paise),
              earned_paise: Number(l.earned_paise),
              bonus_paise: Number(l.bonus_paise),
              advances_paise: Number(l.advances_paise),
              payments_paise: Number(l.payments_paise),
              deductions_paise: Number(l.deductions_paise),
              payable_paise: Number(l.payable_paise),
              paid_paise: Number(l.paid_paise)
            }))
          };
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    });
    exports2.default = router;
  }
});

// backend/dist/lib/statementPdf.js
var require_statementPdf = __commonJS({
  "backend/dist/lib/statementPdf.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.buildWorkerStatementPdfFilename = buildWorkerStatementPdfFilename;
    exports2.buildCleanWhatsAppCaption = buildCleanWhatsAppCaption;
    exports2.buildWorkerStatementPdf = buildWorkerStatementPdf;
    var engine_1 = require_engine();
    var PAGE_W = 595.28;
    var PAGE_H = 841.89;
    var MARGIN = 36;
    var CONTENT_W = PAGE_W - MARGIN * 2;
    function toPdfAscii(input) {
      const s = String(input ?? "").replace(/₹/g, "Rs.").replace(/−|–|—/g, "-").replace(/·|•/g, "|").replace(/→/g, "->").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\x20-\x7E]/g, " ").replace(/\s+/g, " ").trim();
      return s;
    }
    function pdfEscape(input) {
      return toPdfAscii(input).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
    }
    function rs(paise) {
      return (0, engine_1.formatINRPaise)(Math.round(Number(paise || 0))).replace("\u20B9", "Rs.");
    }
    function truncateText(text, maxChars) {
      const clean = toPdfAscii(text);
      if (clean.length <= maxChars)
        return clean;
      return `${clean.slice(0, Math.max(1, maxChars - 3))}...`;
    }
    function rgb(hex) {
      const h = hex.replace("#", "");
      const r = parseInt(h.slice(0, 2), 16) / 255;
      const g = parseInt(h.slice(2, 4), 16) / 255;
      const b = parseInt(h.slice(4, 6), 16) / 255;
      return `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)}`;
    }
    function formatDateDMY(value) {
      if (!value)
        return "-";
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value).trim());
      if (!m)
        return String(value);
      return `${m[3]}-${m[2]}-${m[1]}`;
    }
    function monthTitleAscii(periodStart) {
      const d = /* @__PURE__ */ new Date(`${periodStart.slice(0, 7)}-15T12:00:00Z`);
      if (Number.isNaN(d.getTime()))
        return periodStart.slice(0, 7);
      return new Intl.DateTimeFormat("en-IN", {
        month: "long",
        year: "numeric",
        timeZone: "UTC"
      }).format(d).toUpperCase();
    }
    function daysInMonthOf(ym) {
      const y = Number(ym.slice(0, 4));
      const m = Number(ym.slice(5, 7));
      return new Date(Date.UTC(y, m, 0)).getUTCDate();
    }
    function approxTextWidth(text, fontSize, bold = false) {
      const factor = bold ? 0.56 : 0.51;
      return toPdfAscii(text).length * fontSize * factor;
    }
    var PdfCanvas = class {
      ops = [];
      rect(x, yTop, w, h, opts = {}) {
        const y = PAGE_H - yTop - h;
        this.ops.push("q");
        if (opts.lineWidth)
          this.ops.push(`${opts.lineWidth.toFixed(2)} w`);
        if (opts.fill)
          this.ops.push(`${rgb(opts.fill)} rg`);
        if (opts.stroke)
          this.ops.push(`${rgb(opts.stroke)} RG`);
        this.ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re`);
        if (opts.fill && opts.stroke)
          this.ops.push("B");
        else if (opts.fill)
          this.ops.push("f");
        else if (opts.stroke)
          this.ops.push("S");
        this.ops.push("Q");
      }
      line(x1, y1Top, x2, y2Top, color, lineWidth = 1) {
        const y1 = PAGE_H - y1Top;
        const y2 = PAGE_H - y2Top;
        this.ops.push("q");
        this.ops.push(`${lineWidth.toFixed(2)} w ${rgb(color)} RG`);
        this.ops.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
        this.ops.push("Q");
      }
      text(str, x, yTop, opts = {}) {
        const size = opts.size ?? 10;
        const bold = Boolean(opts.bold);
        const color = opts.color ?? "#1a1a1a";
        const clean = pdfEscape(str);
        const width = approxTextWidth(str, size, bold);
        let drawX = x;
        if (opts.align === "right")
          drawX = x - width;
        else if (opts.align === "center")
          drawX = x - width / 2;
        const yBaseline = PAGE_H - yTop - size * 0.82;
        this.ops.push("BT");
        this.ops.push(`/${bold ? "F2" : "F1"} ${size.toFixed(2)} Tf`);
        this.ops.push(`${rgb(color)} rg`);
        this.ops.push(`1 0 0 1 ${drawX.toFixed(2)} ${yBaseline.toFixed(2)} Tm`);
        this.ops.push(`(${clean}) Tj`);
        this.ops.push("ET");
      }
      buildStream() {
        return this.ops.join("\n");
      }
    };
    function buildWorkerStatementPdfFilename(workerName, periodStart) {
      const safeName = toPdfAscii(workerName).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "worker";
      const ym = /^\d{4}-\d{2}/.test(periodStart) ? periodStart.slice(0, 7) : "statement";
      return `HazriBook-${safeName}-${ym}.pdf`;
    }
    function buildCleanWhatsAppCaption(data) {
      const t = data.totals;
      const monthLabel = monthTitleAscii(data.period_start);
      const lines = [
        `*${data.business_name}*`,
        `Worker Statement: ${data.worker.name} (${monthLabel})`,
        `Days: ${t.days_worked} | Units: ${t.total_units}`
      ];
      if (t.openingPaise !== 0)
        lines.push(`Opening: ${(0, engine_1.formatINRPaise)(t.openingPaise)}`);
      lines.push(`Earned: ${(0, engine_1.formatINRPaise)(t.earnedPaise)}`);
      if (t.bonusPaise !== 0)
        lines.push(`Bonus: +${(0, engine_1.formatINRPaise)(t.bonusPaise)}`);
      if (t.advancesPaise > 0)
        lines.push(`Advances: -${(0, engine_1.formatINRPaise)(t.advancesPaise)}`);
      if (t.paymentsPaise > 0)
        lines.push(`Payments: -${(0, engine_1.formatINRPaise)(t.paymentsPaise)}`);
      if (t.deductionsPaise > 0)
        lines.push(`Deductions: -${(0, engine_1.formatINRPaise)(t.deductionsPaise)}`);
      const balLabel = t.balancePaise >= 0 ? "Balance Due (Dena hai)" : "Advance Excess (Lena hai)";
      lines.push(`*${balLabel}: ${(0, engine_1.formatINRPaise)(Math.abs(t.balancePaise))}*`);
      return lines.join("\n");
    }
    function buildWorkerStatementPdf(data) {
      const c = new PdfCanvas();
      let y = 34;
      const NAVY_DEEP = "#13263e";
      const NAVY = "#1f3a5f";
      const ORANGE = "#f28c28";
      const SOFT_NAVY = "#edf2f7";
      const PAPER = "#f7f8fa";
      const LINE = "#d8dee6";
      const MUTED = "#5b6470";
      const INK = "#1a1a1a";
      const RED = "#c62828";
      const GREEN = "#2e7d32";
      const TEAL = "#00695f";
      c.rect(0, 0, PAGE_W, 68, { fill: NAVY_DEEP });
      c.rect(0, 68, PAGE_W, 4, { fill: ORANGE });
      c.text(`MONTHLY WORKER STATEMENT  |  ${monthTitleAscii(data.period_start)}`, MARGIN, 15, {
        size: 7.8,
        bold: true,
        color: "#ffd8a8"
      });
      c.text(truncateText(data.business_name, 36), MARGIN, 29, { size: 20, bold: true, color: "#ffffff" });
      c.text(`${formatDateDMY(data.period_start)} -> ${formatDateDMY(data.period_end)}`, PAGE_W - MARGIN, 36, {
        size: 8.8,
        bold: true,
        color: "#cfe0f5",
        align: "right"
      });
      y = 86;
      c.rect(MARGIN, y, CONTENT_W, 48, { fill: PAPER, stroke: LINE, lineWidth: 0.9 });
      const initials = toPdfAscii(data.worker.name).split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]).join("").toUpperCase() || "W";
      c.rect(MARGIN + 11, y + 9, 30, 30, { fill: NAVY });
      c.text(initials, MARGIN + 26, y + 18, { size: 11.5, bold: true, color: "#ffffff", align: "center" });
      c.text(truncateText(data.worker.name, 32), MARGIN + 51, y + 10, { size: 14, bold: true, color: NAVY });
      if (data.worker.phone_e164) {
        c.text(toPdfAscii(data.worker.phone_e164), MARGIN + 51, y + 29, { size: 8.6, color: MUTED });
      }
      if (data.worker.current_rate_paise != null) {
        const unitLbl = data.worker.current_rate_type === "month" ? "mo" : "day";
        c.rect(PAGE_W - MARGIN - 108, y + 8, 97, 32, { fill: "#fff5e8", stroke: "#f0c28f", lineWidth: 0.8 });
        c.text("RATE", PAGE_W - MARGIN - 59.5, y + 12, { size: 6.4, bold: true, color: "#8d4e13", align: "center" });
        c.text(`${rs(data.worker.current_rate_paise)}/${unitLbl}`, PAGE_W - MARGIN - 59.5, y + 22, {
          size: 10.6,
          bold: true,
          color: NAVY,
          align: "center"
        });
      }
      y += 58;
      const paidOutTotal = Number(data.totals.paymentsPaise ?? 0) + Number(data.totals.advancesPaise ?? 0);
      const kpis = [
        { lbl: "DAYS WORKED", val: String(data.totals.days_worked), bg: "#ffffff", color: NAVY },
        { lbl: "TOTAL UNITS", val: String(data.totals.total_units), bg: "#e4f6f2", color: TEAL },
        { lbl: "TOTAL EARNED", val: rs(data.totals.earnedPaise), bg: SOFT_NAVY, color: NAVY }
      ];
      if (paidOutTotal > 0) {
        kpis.push({ lbl: "PAID / ADVANCE", val: rs(paidOutTotal), bg: "#fff5f4", color: RED });
      }
      const kGap = 8;
      const kW = (CONTENT_W - kGap * (kpis.length - 1)) / kpis.length;
      for (let i = 0; i < kpis.length; i++) {
        const k = kpis[i];
        const kx = MARGIN + i * (kW + kGap);
        c.rect(kx, y, kW, 34, { fill: k.bg, stroke: LINE, lineWidth: 0.7 });
        c.text(k.lbl, kx + kW / 2, y + 5.5, { size: 6.4, bold: true, color: MUTED, align: "center" });
        c.text(k.val, kx + kW / 2, y + 16, { size: 11.4, bold: true, color: k.color, align: "center" });
      }
      y += 46;
      c.text("MONTHLY ATTENDANCE CALENDAR", MARGIN, y, { size: 8.5, bold: true, color: NAVY });
      const legends = [
        { lbl: "1=Full", bg: "#eaf5e9", fg: GREEN, w: 38 },
        { lbl: "0.5=Half", bg: "#fff3d9", fg: "#805100", w: 46 },
        { lbl: "1.5=OT", bg: "#e4f6f2", fg: TEAL, w: 40 },
        { lbl: "2=2x", bg: "#eaf0fa", fg: NAVY, w: 34 },
        { lbl: "A=Abs", bg: "#ffefed", fg: RED, w: 38 }
      ];
      let lx = PAGE_W - MARGIN;
      for (let i = legends.length - 1; i >= 0; i--) {
        const lg = legends[i];
        lx -= lg.w;
        c.rect(lx, y - 3, lg.w, 13, { fill: lg.bg });
        c.text(lg.lbl, lx + lg.w / 2, y, { size: 6.7, bold: true, color: lg.fg, align: "center" });
        lx -= 4;
      }
      y += 16;
      const ym = data.period_start.slice(0, 7);
      const totalDays = daysInMonthOf(ym);
      const attMap = /* @__PURE__ */ new Map();
      for (const a of data.attendance) {
        attMap.set(a.work_date, (attMap.get(a.work_date) ?? 0) + Number(a.units));
      }
      const cols = 7;
      const gap = 4;
      const cellW = (CONTENT_W - gap * (cols - 1)) / cols;
      const cellH = 26;
      const rowsCount = Math.ceil(totalDays / cols);
      for (let d = 1; d <= totalDays; d++) {
        const idx = d - 1;
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = MARGIN + col * (cellW + gap);
        const cy = y + row * (cellH + gap);
        const dateKey = `${ym}-${String(d).padStart(2, "0")}`;
        const u = attMap.get(dateKey);
        let bg = "#ffffff";
        let fg = "#9aa3af";
        let border = "#e5e9ef";
        if (u !== void 0) {
          if (u === 0) {
            bg = "#ffefed";
            fg = RED;
            border = "#f3b7b3";
          } else if (u === 0.5) {
            bg = "#fff3d9";
            fg = "#805100";
            border = "#f2d38a";
          } else if (u === 1.5) {
            bg = "#e4f6f2";
            fg = "#00695f";
            border = "#9fd7cb";
          } else if (u >= 2) {
            bg = "#eaf0fa";
            fg = NAVY;
            border = "#adc0de";
          } else {
            bg = "#eaf5e9";
            fg = GREEN;
            border = "#a7d7a6";
          }
        }
        c.rect(cx, cy, cellW, cellH, { fill: bg, stroke: border, lineWidth: 0.7 });
        c.text(String(d), cx + cellW / 2, cy + 3.5, { size: 6.8, color: "#6b7280", align: "center" });
        c.text(u === void 0 ? "-" : u === 0 ? "A" : String(u), cx + cellW / 2, cy + 12.5, {
          size: 9.5,
          bold: u !== void 0,
          color: fg,
          align: "center"
        });
      }
      y += rowsCount * (cellH + gap) + 14;
      const buckets = /* @__PURE__ */ new Map();
      for (const a of data.attendance) {
        const u = Number(a.units);
        if (u <= 0)
          continue;
        const key = String(u);
        const lbl = u === 1 ? "Full Day (1)" : u === 0.5 ? "Half Day (0.5)" : u === 1.5 ? "1.5 Day Shift" : u === 2 ? "Double Day (2)" : `${u} Units`;
        const cur = buckets.get(key) ?? { label: lbl, count: 0, earned: 0 };
        cur.count += 1;
        cur.earned += Number(a.earned_paise || 0);
        buckets.set(key, cur);
      }
      const bucketList = Array.from(buckets.values());
      const hasPiece = Number(data.totals.pieceEarnedPaise ?? 0) > 0;
      const hasWorkLog = data.work_done.length > 0;
      const earnW = hasWorkLog ? CONTENT_W * 0.5 - 6 : CONTENT_W;
      const earnStartY = y;
      c.text("EARNINGS BREAKDOWN", MARGIN, y, { size: 8.5, bold: true, color: NAVY });
      let ey = y + 13;
      const rowH = 20;
      if (bucketList.length === 0) {
        c.rect(MARGIN, ey, earnW, rowH, { fill: "#ffffff", stroke: LINE, lineWidth: 0.6 });
        c.text("No attendance earnings", MARGIN + 8, ey + 6, { size: 8.5, color: MUTED });
        ey += rowH;
      } else {
        for (const b of bucketList) {
          c.rect(MARGIN, ey, earnW, rowH, { fill: "#ffffff", stroke: LINE, lineWidth: 0.6 });
          c.text(`${b.count} x ${b.label}`, MARGIN + 8, ey + 6, { size: 8.5, color: INK });
          c.text(rs(b.earned), MARGIN + earnW - 8, ey + 6, { size: 8.5, bold: true, color: INK, align: "right" });
          ey += rowH;
        }
      }
      if (hasPiece) {
        c.rect(MARGIN, ey, earnW, rowH, { fill: "#ffffff", stroke: LINE, lineWidth: 0.6 });
        c.text("Piece-rate work", MARGIN + 8, ey + 6, { size: 8.5, color: INK });
        c.text(rs(data.totals.pieceEarnedPaise ?? 0), MARGIN + earnW - 8, ey + 6, { size: 8.5, bold: true, color: INK, align: "right" });
        ey += rowH;
      }
      c.rect(MARGIN, ey, earnW, rowH + 1, { fill: SOFT_NAVY, stroke: LINE, lineWidth: 0.7 });
      c.text(hasPiece ? "Total Earned (Hazri + Piece)" : "Total Earned", MARGIN + 8, ey + 6.5, { size: 8.5, bold: true, color: NAVY });
      c.text(rs(data.totals.earnedPaise), MARGIN + earnW - 8, ey + 6.5, { size: 8.8, bold: true, color: NAVY, align: "right" });
      ey += rowH + 1;
      if (data.totals.bonusPaise > 0) {
        c.rect(MARGIN, ey, earnW, rowH, { fill: "#ffffff", stroke: LINE, lineWidth: 0.6 });
        c.text("Bonus", MARGIN + 8, ey + 6, { size: 8.5, color: GREEN });
        c.text(`+${rs(data.totals.bonusPaise)}`, MARGIN + earnW - 8, ey + 6, { size: 8.5, bold: true, color: GREEN, align: "right" });
        ey += rowH;
      }
      let wy = earnStartY;
      if (hasWorkLog) {
        const wx = MARGIN + earnW + 12;
        const ww = CONTENT_W - earnW - 12;
        c.text("WORK LOG", wx, wy, { size: 8.5, bold: true, color: NAVY });
        wy += 13;
        c.rect(wx, wy, ww, rowH, { fill: PAPER, stroke: LINE, lineWidth: 0.6 });
        c.text("Date", wx + 6, wy + 6, { size: 7.8, bold: true, color: INK });
        c.text("Work", wx + 62, wy + 6, { size: 7.8, bold: true, color: INK });
        c.text("Qty", wx + ww - 6, wy + 6, { size: 7.8, bold: true, color: INK, align: "right" });
        wy += rowH;
        const shownWork = data.work_done.slice(0, 6);
        for (const w of shownWork) {
          c.rect(wx, wy, ww, rowH, { fill: "#ffffff", stroke: LINE, lineWidth: 0.6 });
          c.text(formatDateDMY(w.work_date), wx + 6, wy + 6, { size: 7.6, color: MUTED });
          c.text(truncateText(w.work_type, 18), wx + 62, wy + 6, { size: 7.8, color: INK });
          c.text(`${w.quantity} ${w.unit}`, wx + ww - 6, wy + 6, { size: 7.8, bold: true, color: INK, align: "right" });
          wy += rowH;
        }
        if (data.work_done.length > shownWork.length) {
          c.text(`+ ${data.work_done.length - shownWork.length} more work entries`, wx + 6, wy + 4, { size: 7.5, color: MUTED });
          wy += 14;
        }
      }
      y = Math.max(ey, wy) + 18;
      const presentTypes = new Set(data.transactions.map((t2) => String(t2.type)));
      const headingParts = [];
      if (presentTypes.has("payment"))
        headingParts.push("PAYMENTS");
      if (presentTypes.has("advance"))
        headingParts.push("ADVANCES");
      if (presentTypes.has("deduction"))
        headingParts.push("DEDUCTIONS");
      if (presentTypes.has("bonus"))
        headingParts.push("BONUS");
      if (presentTypes.has("opening"))
        headingParts.push("OPENING");
      if (presentTypes.has("reversal"))
        headingParts.push("REVERSALS");
      const txnHeading = headingParts.length > 0 ? headingParts.join(" | ") : "PAYMENTS";
      c.text(txnHeading, MARGIN, y, { size: 8.5, bold: true, color: NAVY });
      y += 13;
      c.rect(MARGIN, y, CONTENT_W, rowH, { fill: PAPER, stroke: LINE, lineWidth: 0.7 });
      c.text("Date", MARGIN + 8, y + 6, { size: 8, bold: true, color: INK });
      c.text("Type", MARGIN + 84, y + 6, { size: 8, bold: true, color: INK });
      c.text("Mode", MARGIN + 158, y + 6, { size: 8, bold: true, color: INK });
      c.text("Note", MARGIN + 220, y + 6, { size: 8, bold: true, color: INK });
      c.text("Amount", PAGE_W - MARGIN - 8, y + 6, { size: 8, bold: true, color: INK, align: "right" });
      y += rowH;
      if (data.transactions.length === 0) {
        c.rect(MARGIN, y, CONTENT_W, 28, { fill: "#ffffff", stroke: LINE, lineWidth: 0.6 });
        c.text("No payments recorded in this month.", MARGIN + CONTENT_W / 2, y + 10, {
          size: 8.5,
          color: MUTED,
          align: "center"
        });
        y += 28;
      } else {
        const maxBottomForTable = PAGE_H - 165;
        const maxRows = Math.max(4, Math.floor((maxBottomForTable - y) / 19));
        const shownTxns = data.transactions.slice(0, maxRows);
        for (const tx of shownTxns) {
          const trH = 19;
          c.rect(MARGIN, y, CONTENT_W, trH, { fill: "#ffffff", stroke: LINE, lineWidth: 0.55 });
          c.text(formatDateDMY(tx.txn_date), MARGIN + 8, y + 5.5, { size: 8, color: MUTED });
          const typeTitle = tx.type.charAt(0).toUpperCase() + tx.type.slice(1);
          c.text(typeTitle, MARGIN + 84, y + 5.5, { size: 8, bold: true, color: INK });
          c.text((tx.mode ?? "-").toUpperCase(), MARGIN + 158, y + 5.5, { size: 7.8, color: MUTED });
          c.text(truncateText(tx.note ?? "", 34), MARGIN + 220, y + 5.5, { size: 7.8, color: MUTED });
          const isCredit = tx.direction === "credit";
          c.text(`${isCredit ? "+" : "-"}${rs(tx.amount_paise)}`, PAGE_W - MARGIN - 8, y + 5.5, {
            size: 8.2,
            bold: true,
            color: isCredit ? GREEN : RED,
            align: "right"
          });
          y += trH;
        }
        if (data.transactions.length > shownTxns.length) {
          c.rect(MARGIN, y, CONTENT_W, 18, { fill: PAPER, stroke: LINE, lineWidth: 0.5 });
          c.text(`+ ${data.transactions.length - shownTxns.length} more transactions included in the balance total below.`, MARGIN + 8, y + 5, { size: 7.6, color: MUTED });
          y += 18;
        }
      }
      y += 18;
      const t = data.totals;
      const line1Parts = [];
      if (t.openingPaise !== 0)
        line1Parts.push(`Opening: ${rs(t.openingPaise)}`);
      line1Parts.push(`Earned: ${rs(t.earnedPaise)}`);
      if (t.bonusPaise !== 0)
        line1Parts.push(`Bonus: ${t.bonusPaise > 0 ? "+" : "-"}${rs(Math.abs(t.bonusPaise))}`);
      const line2Parts = [];
      if (t.advancesPaise > 0)
        line2Parts.push(`Advances: -${rs(t.advancesPaise)}`);
      if (t.paymentsPaise > 0)
        line2Parts.push(`Payments: -${rs(t.paymentsPaise)}`);
      if (t.deductionsPaise > 0)
        line2Parts.push(`Deduction: -${rs(t.deductionsPaise)}`);
      const isDue = t.balancePaise > 0;
      const isAdv = t.balancePaise < 0;
      const heroBg = isDue ? "#fff3f2" : isAdv ? "#effaf0" : SOFT_NAVY;
      const heroBorder = isDue ? "#e7b1ad" : isAdv ? "#a7d7a6" : NAVY;
      const heroAccent = isDue ? RED : isAdv ? GREEN : NAVY;
      const boxH = line2Parts.length > 0 ? 64 : 54;
      c.rect(MARGIN, y, CONTENT_W, boxH, { fill: heroBg, stroke: heroBorder, lineWidth: 1.2 });
      c.rect(MARGIN, y, 5, boxH, { fill: heroAccent });
      const textY1 = line2Parts.length > 0 ? y + 17 : y + 22;
      c.text(line1Parts.join("  |  "), MARGIN + 18, textY1, { size: 9.2, bold: true, color: INK });
      if (line2Parts.length > 0) {
        c.text(line2Parts.join("  |  "), MARGIN + 18, y + 36, { size: 9.2, bold: true, color: INK });
      }
      c.text(isDue ? "BALANCE DUE (DENA HAI)" : isAdv ? "ADVANCE EXCESS (LENA HAI)" : "SETTLED (CHUKTA)", PAGE_W - MARGIN - 16, y + (line2Parts.length > 0 ? 13 : 10), { size: 7.8, bold: true, color: NAVY, align: "right" });
      c.text(rs(Math.abs(t.balancePaise)), PAGE_W - MARGIN - 16, y + (line2Parts.length > 0 ? 27 : 21), {
        size: 22,
        bold: true,
        color: heroAccent,
        align: "right"
      });
      const sigY = Math.max(y + boxH + 40, PAGE_H - 76);
      c.line(MARGIN + 20, sigY, MARGIN + 210, sigY, INK, 0.8);
      c.text("Worker Signature", MARGIN + 115, sigY + 6, { size: 8.5, bold: true, color: MUTED, align: "center" });
      c.line(PAGE_W - MARGIN - 210, sigY, PAGE_W - MARGIN - 20, sigY, INK, 0.8);
      c.text("Contractor Signature", PAGE_W - MARGIN - 115, sigY + 6, { size: 8.5, bold: true, color: MUTED, align: "center" });
      c.text("Powered by HazriBook  |  Digital Site Register", PAGE_W / 2, PAGE_H - 30, { size: 7.5, color: "#7b8794", align: "center" });
      const contentStream = c.buildStream();
      const streamLen = Buffer.byteLength(contentStream, "latin1");
      const objects = [
        "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        `3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>
endobj
`,
        "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n",
        "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n",
        `6 0 obj
<< /Length ${streamLen} >>
stream
${contentStream}
endstream
endobj
`
      ];
      const header = "%PDF-1.4\n";
      const chunks = [Buffer.from(header, "latin1")];
      const offsets = [0];
      let pos = Buffer.byteLength(header, "latin1");
      for (const obj of objects) {
        offsets.push(pos);
        const buf = Buffer.from(obj, "latin1");
        chunks.push(buf);
        pos += buf.length;
      }
      const xrefPos = pos;
      let xref = `xref
0 ${objects.length + 1}
0000000000 65535 f 
`;
      for (let i = 1; i <= objects.length; i++) {
        xref += `${String(offsets[i]).padStart(10, "0")} 00000 n 
`;
      }
      const trailer = `trailer
<< /Size ${objects.length + 1} /Root 1 0 R >>
startxref
${xrefPos}
%%EOF
`;
      chunks.push(Buffer.from(xref + trailer, "latin1"));
      return Buffer.concat(chunks);
    }
  }
});

// backend/dist/modules/reports/routes.js
var require_routes9 = __commonJS({
  "backend/dist/modules/reports/routes.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    var express_1 = require("express");
    var zod_1 = require("zod");
    var context_1 = require_context();
    var auth_1 = require_auth();
    var validate_1 = require_validate();
    var rateLimit_1 = require_rateLimit();
    var engine_1 = require_engine();
    var statementPdf_1 = require_statementPdf();
    var dates_1 = require_dates();
    var crypto_1 = require_crypto();
    var errors_1 = require_errors();
    var router = (0, express_1.Router)();
    router.use(auth_1.requireAuth);
    var whatsappRateLimit = (0, rateLimit_1.dbRateLimitMiddleware)({
      name: "wa_send",
      maxRequests: 10,
      windowMs: 60 * 6e4,
      keyFn: (req) => `${req.auth?.orgId ?? "anon"}:${String(req.body?.worker_id ?? req.ip ?? "x")}`
    });
    var workerStmtSchema = zod_1.z.object({
      worker_id: zod_1.z.string().uuid(),
      period_start: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      period_end: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
    });
    var siteSummarySchema = zod_1.z.object({
      site_id: zod_1.z.string().uuid().optional(),
      period_start: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      period_end: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
    });
    var monthlyOverviewSchema = zod_1.z.object({
      site_id: zod_1.z.string().uuid().optional(),
      months: zod_1.z.number().int().min(3).max(24).default(12)
    });
    var musterSchema = zod_1.z.object({
      site_id: zod_1.z.string().uuid().optional(),
      period_start: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      period_end: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
    });
    var receiptSchema = zod_1.z.object({
      transaction_id: zod_1.z.string().uuid()
    });
    async function fetchWorkerStatementData(orgId, b, siteName) {
      return (0, context_1.withOrgTransaction)(orgId, async (tx) => {
        const orgRes = await tx.query(`select name from organizations where id = $1`, [orgId]);
        const wRes = await tx.query(`select w.id, w.name, w.phone_e164, w.category,
              (select rh.amount_paise from rate_history rh
               where rh.worker_id = w.id and rh.deleted_at is null
               order by rh.effective_from desc, rh.created_at desc limit 1)::bigint as current_rate_paise,
              (select rh.rate_type from rate_history rh
               where rh.worker_id = w.id and rh.deleted_at is null
               order by rh.effective_from desc, rh.created_at desc limit 1) as current_rate_type,
              (select s.name from worker_sites ws join sites s on s.id = ws.site_id
               where ws.worker_id = w.id and ws.deleted_at is null and s.deleted_at is null
               order by ws.created_at asc limit 1) as primary_site_name
       from workers w where w.id = $1 and w.org_id = $2`, [b.worker_id, orgId]);
        if (!wRes.rows[0])
          throw errors_1.AppError.notFound("WORKER_NOT_FOUND", "Worker not found");
        const worker = {
          id: wRes.rows[0].id,
          name: wRes.rows[0].name,
          phone_e164: wRes.rows[0].phone_e164 ?? null,
          category: wRes.rows[0].category ?? null,
          current_rate_paise: wRes.rows[0].current_rate_paise != null ? Number(wRes.rows[0].current_rate_paise) : null,
          current_rate_type: wRes.rows[0].current_rate_type ?? null
        };
        const resolvedSiteName = siteName ?? wRes.rows[0].primary_site_name ?? null;
        const prevAtt = await tx.query(`select coalesce(sum(earned_paise), 0)::bigint as s from attendance
       where org_id = $1 and worker_id = $2 and work_date < $3::date and deleted_at is null`, [orgId, worker.id, b.period_start]);
        const prevPiece = await tx.query(`select coalesce(sum(amount_paise), 0)::bigint as s from work_logs
       where org_id = $1 and worker_id = $2 and counts_for_pay and work_date < $3::date and deleted_at is null`, [orgId, worker.id, b.period_start]);
        const prevTxn = await tx.query(`select coalesce(sum(case when direction = 'credit' then amount_paise else -amount_paise end), 0)::bigint as s
       from transactions where org_id = $1 and worker_id = $2 and txn_date < $3::date and deleted_at is null`, [orgId, worker.id, b.period_start]);
        const openingPaise = Number(prevAtt.rows[0].s) + Number(prevPiece.rows[0].s) + Number(prevTxn.rows[0].s);
        const att = await tx.query(`select work_date::text as work_date, mark, units, ot_hours, day_rate_paise, earned_paise, note
       from attendance
       where org_id = $1 and worker_id = $2 and work_date between $3::date and $4::date and deleted_at is null
       order by work_date asc`, [orgId, worker.id, b.period_start, b.period_end]);
        const work = await tx.query(`select l.work_date::text as work_date, wt.name as work_type, l.quantity, l.unit, l.amount_paise, l.counts_for_pay
       from work_logs l join work_types wt on wt.id = l.work_type_id
       where l.org_id = $1 and l.worker_id = $2 and l.work_date between $3::date and $4::date and l.deleted_at is null
       order by l.work_date asc`, [orgId, worker.id, b.period_start, b.period_end]);
        const txns = await tx.query(`select t.id, t.txn_date::text as txn_date, t.type, t.direction, t.amount_paise, t.mode, t.note
       from transactions t
       where t.org_id = $1 and t.worker_id = $2 and t.txn_date between $3::date and $4::date and t.deleted_at is null
         and t.type <> 'reversal'
         and not exists (select 1 from transactions rv where rv.reverses_txn_id = t.id and rv.deleted_at is null)
       order by t.txn_date asc, t.created_at asc`, [orgId, worker.id, b.period_start, b.period_end]);
        const summary = (0, engine_1.summarizeWorkerPeriod)({
          openingPaise,
          attendanceRows: att.rows.map((a) => ({
            earnedPaise: Number(a.earned_paise),
            otHours: Number(a.ot_hours ?? 0),
            dayRatePaise: Number(a.day_rate_paise ?? 0)
          })),
          pieceEarningsPaise: work.rows.filter((w) => w.counts_for_pay).map((w) => Number(w.amount_paise)),
          transactions: txns.rows.map((t) => ({
            type: t.type,
            direction: t.direction,
            amountPaise: Number(t.amount_paise)
          }))
        });
        const totalUnits = Number(att.rows.reduce((acc, r) => acc + Number(r.units), 0).toFixed(2));
        const periodLabel = (0, dates_1.formatMonthLabel)(b.period_start);
        const whatsappMessage = (0, engine_1.buildWhatsAppSummaryMessage)({
          workerName: worker.name,
          periodLabel,
          totalUnits,
          openingPaise: summary.openingPaise + summary.periodOpeningTxnPaise,
          earnedPaise: summary.earnedPaise,
          bonusPaise: summary.bonusPaise,
          advancesPaise: summary.advancesPaise,
          paymentsPaise: summary.paidPaise,
          deductionsPaise: summary.deductionsPaise,
          balancePaise: summary.payablePaise
        });
        const payload = {
          business_name: orgRes.rows[0]?.name ?? "HazriBook",
          site_name: resolvedSiteName,
          worker,
          period_start: b.period_start,
          period_end: b.period_end,
          totals: {
            openingPaise: summary.openingPaise + summary.periodOpeningTxnPaise,
            priorOpeningPaise: summary.openingPaise,
            periodOpeningTxnPaise: summary.periodOpeningTxnPaise,
            attendanceEarnedPaise: summary.attendanceEarnedPaise,
            baseAttendancePaise: summary.baseAttendancePaise,
            otEarnedPaise: summary.otEarnedPaise,
            pieceEarnedPaise: summary.pieceEarnedPaise,
            earnedPaise: summary.earnedPaise,
            bonusPaise: summary.bonusPaise,
            advancesPaise: summary.advancesPaise,
            paymentsPaise: summary.paidPaise,
            deductionsPaise: summary.deductionsPaise,
            reversalsNetPaise: summary.reversalsNetPaise,
            adjustmentsPaise: summary.adjustmentsPaise,
            periodNetPaise: summary.periodNetPaise,
            balancePaise: summary.payablePaise,
            days_worked: att.rows.filter((r) => Number(r.units) > 0).length,
            absent_days: att.rows.filter((r) => Number(r.units) === 0).length,
            total_units: totalUnits
          },
          attendance: att.rows.map((r) => ({
            ...r,
            units: Number(r.units),
            ot_hours: Number(r.ot_hours),
            day_rate_paise: Number(r.day_rate_paise),
            earned_paise: Number(r.earned_paise)
          })),
          work_done: work.rows.map((r) => ({
            ...r,
            quantity: Number(r.quantity),
            amount_paise: Number(r.amount_paise)
          })),
          transactions: txns.rows.map((r) => ({
            ...r,
            amount_paise: Number(r.amount_paise)
          }))
        };
        return { payload, whatsappMessage };
      });
    }
    router.get("/sites/:id/overview", (0, validate_1.validateUuidParam)("id"), async (req, res, next) => {
      try {
        const siteId = String(req.params.id);
        const dateStr = typeof req.query.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date) ? req.query.date : (0, dates_1.todayIST)();
        const monthStart = `${dateStr.slice(0, 7)}-01`;
        const canSeeMoney = req.auth.permissions.canViewRatesAndBalances;
        const overview = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          if (req.auth.role === "munshi") {
            const assigned = await (0, context_1.isUserAssignedToSite)(tx, req.auth.orgId, req.auth.userId, siteId);
            if (!assigned)
              throw errors_1.AppError.forbidden("SITE_NOT_ASSIGNED", "You are not assigned to this site.");
          }
          const siteCheck = await tx.query(`select id, name from sites where id = $1 and org_id = $2 and deleted_at is null`, [siteId, req.auth.orgId]);
          if (!siteCheck.rows[0])
            throw errors_1.AppError.notFound("SITE_NOT_FOUND", "Site not found");
          const totalWorkersRes = await tx.query(`select count(*)::int as c from workers w
         where w.org_id = $1 and w.status = 'active' and w.deleted_at is null
           and exists (select 1 from worker_sites ws where ws.worker_id = w.id and ws.site_id = $2 and ws.deleted_at is null)`, [req.auth.orgId, siteId]);
          const totalWorkers = Number(totalWorkersRes.rows[0]?.c ?? 0);
          const attRes = await tx.query(`select
           count(*) filter (where units > 0)::int as present,
           count(*) filter (where units = 0)::int as absent,
           count(*)::int as marked,
           coalesce(sum(units), 0) as units,
           coalesce(sum(earned_paise), 0)::bigint as cost
         from attendance
         where org_id = $1 and site_id = $2 and work_date = $3::date and deleted_at is null`, [req.auth.orgId, siteId, dateStr]);
          const balRes = await tx.query(`select
           coalesce(sum(case when wb.balance_paise > 0 then wb.balance_paise else 0 end), 0)::bigint as due_total,
           count(*) filter (where wb.balance_paise > 0)::int as due_count,
           coalesce(sum(case when wb.balance_paise < 0 then abs(wb.balance_paise) else 0 end), 0)::bigint as adv_total
         from worker_balance wb
         join workers w on w.id = wb.worker_id
         where wb.org_id = $1 and w.status = 'active' and w.deleted_at is null
           and exists (select 1 from worker_sites ws where ws.worker_id = w.id and ws.site_id = $2 and ws.deleted_at is null)`, [req.auth.orgId, siteId]);
          const paidMonthRes = await tx.query(`select coalesce(sum(t.amount_paise), 0)::bigint as s from transactions t
         where t.org_id = $1 and t.site_id = $2 and t.type in ('payment', 'advance') and t.direction = 'debit'
           and t.txn_date between $3::date and $4::date and t.deleted_at is null
           and not exists (select 1 from transactions rv where rv.reverses_txn_id = t.id and rv.deleted_at is null)`, [req.auth.orgId, siteId, monthStart, dateStr]);
          const topDueRes = canSeeMoney ? await tx.query(`select w.id, w.name, w.category, w.phone_e164, wb.balance_paise
             from worker_balance wb
             join workers w on w.id = wb.worker_id
             where wb.org_id = $1 and wb.balance_paise > 0 and w.status = 'active' and w.deleted_at is null
               and exists (select 1 from worker_sites ws where ws.worker_id = w.id and ws.site_id = $2 and ws.deleted_at is null)
             order by wb.balance_paise desc
             limit 8`, [req.auth.orgId, siteId]) : { rows: [] };
          const present = Number(attRes.rows[0]?.present ?? 0);
          const absent = Number(attRes.rows[0]?.absent ?? 0);
          const marked = Number(attRes.rows[0]?.marked ?? 0);
          return {
            site: siteCheck.rows[0],
            date: dateStr,
            today: {
              present,
              absent,
              pending: Math.max(0, totalWorkers - marked),
              total: totalWorkers,
              units: Number(Number(attRes.rows[0]?.units ?? 0).toFixed(2)),
              cost_paise: canSeeMoney ? Number(attRes.rows[0]?.cost ?? 0) : null
            },
            due_total_paise: canSeeMoney ? Number(balRes.rows[0]?.due_total ?? 0) : null,
            due_count: Number(balRes.rows[0]?.due_count ?? 0),
            advance_excess_paise: canSeeMoney ? Number(balRes.rows[0]?.adv_total ?? 0) : null,
            month_paid_paise: canSeeMoney ? Number(paidMonthRes.rows[0]?.s ?? 0) : null,
            top_due: topDueRes.rows.map((r) => ({ ...r, balance_paise: Number(r.balance_paise) }))
          };
        });
        res.setHeader("Cache-Control", "private, max-age=30");
        res.json(overview);
      } catch (err) {
        next(err);
      }
    });
    router.get("/dashboard/summary", async (req, res, next) => {
      try {
        const dateStr = typeof req.query.date === "string" ? req.query.date.trim() : (0, dates_1.todayIST)();
        const monthStart = `${dateStr.slice(0, 7)}-01`;
        const canSeeMoney = req.auth.permissions.canViewRatesAndBalances;
        const isMunshi = req.auth.role === "munshi";
        const summary = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const todayAtt = await tx.query(isMunshi ? `select
               count(*) filter (where a.units > 0)::int as present,
               count(*) filter (where a.units = 0)::int as absent,
               coalesce(sum(a.units), 0) as units,
               coalesce(sum(a.earned_paise), 0)::bigint as cost
             from attendance a
             join site_members sm on sm.site_id = a.site_id and sm.org_id = a.org_id and sm.user_id = $3 and sm.deleted_at is null
             where a.org_id = $1 and a.work_date = $2::date and a.deleted_at is null` : `select
               count(*) filter (where units > 0)::int as present,
               count(*) filter (where units = 0)::int as absent,
               coalesce(sum(units), 0) as units,
               coalesce(sum(earned_paise), 0)::bigint as cost
             from attendance
             where org_id = $1 and work_date = $2::date and deleted_at is null`, isMunshi ? [req.auth.orgId, dateStr, req.auth.userId] : [req.auth.orgId, dateStr]);
          const totals = await tx.query(isMunshi ? `select
               count(*)::int as workers,
               0::bigint as outstanding,
               0::bigint as advance_excess
             from workers w
             where w.org_id = $1 and w.deleted_at is null
               and exists (select 1 from worker_sites ws join site_members sm on sm.site_id = ws.site_id and sm.org_id = ws.org_id
                           where ws.worker_id = w.id and sm.user_id = $2 and ws.deleted_at is null and sm.deleted_at is null)` : `select
               count(*)::int as workers,
               coalesce(sum(case when balance_paise > 0 then balance_paise else 0 end), 0)::bigint as outstanding,
               coalesce(sum(case when balance_paise < 0 then abs(balance_paise) else 0 end), 0)::bigint as advance_excess
             from worker_balance where org_id = $1`, isMunshi ? [req.auth.orgId, req.auth.userId] : [req.auth.orgId]);
          const advMonth = await tx.query(`select coalesce(sum(t.amount_paise), 0)::bigint as s from transactions t
         where t.org_id = $1 and t.type = 'advance' and t.direction = 'debit'
           and t.txn_date between $2::date and $3::date and t.deleted_at is null
           and not exists (select 1 from transactions rv where rv.reverses_txn_id = t.id and rv.deleted_at is null)`, [req.auth.orgId, monthStart, dateStr]);
          const topBaaki = canSeeMoney ? await tx.query(`select w.id, w.name, w.category, w.phone_e164, wb.balance_paise
             from worker_balance wb
             join workers w on w.id = wb.worker_id
             where wb.org_id = $1 and wb.balance_paise <> 0
             order by abs(wb.balance_paise) desc
             limit 5`, [req.auth.orgId]) : { rows: [] };
          return {
            date: dateStr,
            today: {
              present_count: Number(todayAtt.rows[0].present),
              absent_count: Number(todayAtt.rows[0].absent),
              total_units: Number(todayAtt.rows[0].units),
              cost_paise: canSeeMoney ? Number(todayAtt.rows[0].cost) : null,
              hazri_marked: Number(todayAtt.rows[0].present) + Number(todayAtt.rows[0].absent) > 0
            },
            totals: {
              active_workers: Number(totals.rows[0].workers),
              total_outstanding_paise: canSeeMoney ? Number(totals.rows[0].outstanding) : null,
              total_advance_excess_paise: canSeeMoney ? Number(totals.rows[0].advance_excess) : null,
              advances_this_month_paise: canSeeMoney ? Number(advMonth.rows[0].s) : null
            },
            top_baaki: topBaaki.rows.map((r) => ({
              ...r,
              balance_paise: Number(r.balance_paise),
              balance_formatted: (0, engine_1.formatINRPaise)(Number(r.balance_paise))
            }))
          };
        });
        res.json(summary);
      } catch (err) {
        next(err);
      }
    });
    router.post("/reports/worker-statement", (0, auth_1.requirePermission)("canViewRatesAndBalances"), (0, validate_1.validateBody)(workerStmtSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const orgRes = await tx.query(`select name from organizations where id = $1`, [req.auth.orgId]);
          const wRes = await tx.query(`select w.id, w.name, w.phone_e164, w.category,
                  (select rh.amount_paise from rate_history rh
                   where rh.worker_id = w.id and rh.deleted_at is null
                   order by rh.effective_from desc, rh.created_at desc limit 1)::bigint as current_rate_paise,
                  (select rh.rate_type from rate_history rh
                   where rh.worker_id = w.id and rh.deleted_at is null
                   order by rh.effective_from desc, rh.created_at desc limit 1) as current_rate_type
           from workers w where w.id = $1 and w.org_id = $2`, [b.worker_id, req.auth.orgId]);
          if (!wRes.rows[0])
            throw errors_1.AppError.notFound("WORKER_NOT_FOUND", "Worker not found");
          const worker = {
            ...wRes.rows[0],
            current_rate_paise: wRes.rows[0].current_rate_paise != null ? Number(wRes.rows[0].current_rate_paise) : null
          };
          const prevAtt = await tx.query(`select coalesce(sum(earned_paise), 0)::bigint as s from attendance
           where org_id = $1 and worker_id = $2 and work_date < $3::date and deleted_at is null`, [req.auth.orgId, worker.id, b.period_start]);
          const prevPiece = await tx.query(`select coalesce(sum(amount_paise), 0)::bigint as s from work_logs
           where org_id = $1 and worker_id = $2 and counts_for_pay and work_date < $3::date and deleted_at is null`, [req.auth.orgId, worker.id, b.period_start]);
          const prevTxn = await tx.query(`select coalesce(sum(case when direction = 'credit' then amount_paise else -amount_paise end), 0)::bigint as s
           from transactions where org_id = $1 and worker_id = $2 and txn_date < $3::date and deleted_at is null`, [req.auth.orgId, worker.id, b.period_start]);
          const openingPaise = Number(prevAtt.rows[0].s) + Number(prevPiece.rows[0].s) + Number(prevTxn.rows[0].s);
          const att = await tx.query(`select work_date::text as work_date, mark, units, ot_hours, day_rate_paise, earned_paise, note
           from attendance
           where org_id = $1 and worker_id = $2 and work_date between $3::date and $4::date and deleted_at is null
           order by work_date asc`, [req.auth.orgId, worker.id, b.period_start, b.period_end]);
          const work = await tx.query(`select l.work_date::text as work_date, wt.name as work_type, l.quantity, l.unit, l.amount_paise, l.counts_for_pay
           from work_logs l join work_types wt on wt.id = l.work_type_id
           where l.org_id = $1 and l.worker_id = $2 and l.work_date between $3::date and $4::date and l.deleted_at is null
           order by l.work_date asc`, [req.auth.orgId, worker.id, b.period_start, b.period_end]);
          const txns = await tx.query(`select t.id, t.txn_date::text as txn_date, t.type, t.direction, t.amount_paise, t.mode, t.note
           from transactions t
           where t.org_id = $1 and t.worker_id = $2 and t.txn_date between $3::date and $4::date and t.deleted_at is null
             and t.type <> 'reversal'
             and not exists (select 1 from transactions rv where rv.reverses_txn_id = t.id and rv.deleted_at is null)
           order by t.txn_date asc, t.created_at asc`, [req.auth.orgId, worker.id, b.period_start, b.period_end]);
          const summary = (0, engine_1.summarizeWorkerPeriod)({
            openingPaise,
            attendanceRows: att.rows.map((a) => ({
              earnedPaise: Number(a.earned_paise),
              otHours: Number(a.ot_hours ?? 0),
              dayRatePaise: Number(a.day_rate_paise ?? 0)
            })),
            pieceEarningsPaise: work.rows.filter((w) => w.counts_for_pay).map((w) => Number(w.amount_paise)),
            transactions: txns.rows.map((t) => ({
              type: t.type,
              direction: t.direction,
              amountPaise: Number(t.amount_paise)
            }))
          });
          const totalUnits = Number(att.rows.reduce((acc, r) => acc + Number(r.units), 0).toFixed(2));
          const periodLabel = (0, dates_1.formatMonthLabel)(b.period_start);
          const whatsappMessage = (0, engine_1.buildWhatsAppSummaryMessage)({
            workerName: worker.name,
            periodLabel,
            totalUnits,
            openingPaise: summary.openingPaise + summary.periodOpeningTxnPaise,
            earnedPaise: summary.earnedPaise,
            bonusPaise: summary.bonusPaise,
            advancesPaise: summary.advancesPaise,
            paymentsPaise: summary.paidPaise,
            deductionsPaise: summary.deductionsPaise,
            balancePaise: summary.payablePaise
          });
          const payload = {
            business_name: orgRes.rows[0]?.name ?? "HazriBook",
            worker,
            period_start: b.period_start,
            period_end: b.period_end,
            totals: {
              openingPaise: summary.openingPaise + summary.periodOpeningTxnPaise,
              priorOpeningPaise: summary.openingPaise,
              periodOpeningTxnPaise: summary.periodOpeningTxnPaise,
              attendanceEarnedPaise: summary.attendanceEarnedPaise,
              baseAttendancePaise: summary.baseAttendancePaise,
              otEarnedPaise: summary.otEarnedPaise,
              pieceEarnedPaise: summary.pieceEarnedPaise,
              earnedPaise: summary.earnedPaise,
              bonusPaise: summary.bonusPaise,
              advancesPaise: summary.advancesPaise,
              paymentsPaise: summary.paidPaise,
              deductionsPaise: summary.deductionsPaise,
              reversalsNetPaise: summary.reversalsNetPaise,
              adjustmentsPaise: summary.adjustmentsPaise,
              periodNetPaise: summary.periodNetPaise,
              balancePaise: summary.payablePaise,
              days_worked: att.rows.filter((r) => Number(r.units) > 0).length,
              absent_days: att.rows.filter((r) => Number(r.units) === 0).length,
              total_units: totalUnits
            },
            attendance: att.rows.map((r) => ({
              ...r,
              units: Number(r.units),
              ot_hours: Number(r.ot_hours),
              day_rate_paise: Number(r.day_rate_paise),
              earned_paise: Number(r.earned_paise)
            })),
            work_done: work.rows.map((r) => ({
              ...r,
              quantity: Number(r.quantity),
              amount_paise: Number(r.amount_paise)
            })),
            transactions: txns.rows.map((r) => ({
              ...r,
              amount_paise: Number(r.amount_paise)
            }))
          };
          const exportId = (0, crypto_1.newId)();
          return { export_id: exportId, status: "ready", whatsapp_message: whatsappMessage, statement: payload };
        });
        res.status(200).json(data);
      } catch (err) {
        next(err);
      }
    });
    router.post("/reports/worker-statement/pdf", (0, auth_1.requirePermission)("canViewRatesAndBalances"), (0, validate_1.validateBody)(workerStmtSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const { payload } = await fetchWorkerStatementData(req.auth.orgId, b);
        const pdfBuffer = (0, statementPdf_1.buildWorkerStatementPdf)(payload);
        const filename = (0, statementPdf_1.buildWorkerStatementPdfFilename)(payload.worker.name, b.period_start);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `inline; filename="${filename}"`);
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("Content-Length", String(pdfBuffer.length));
        res.status(200).send(pdfBuffer);
      } catch (err) {
        next(err);
      }
    });
    router.post("/reports/worker-statement/send-whatsapp", (0, auth_1.requirePermission)("canRecordMoney"), (0, validate_1.validateBody)(workerStmtSchema), whatsappRateLimit, async (req, res, next) => {
      try {
        const b = req.body;
        const { payload } = await fetchWorkerStatementData(req.auth.orgId, b);
        const phone = payload.worker.phone_e164?.trim() ?? "";
        const digits = phone.replace(/\D/g, "");
        if (!digits || digits.length < 10) {
          throw errors_1.AppError.unprocessable("NO_WORKER_PHONE", "Worker does not have a valid saved mobile number.");
        }
        const filename = (0, statementPdf_1.buildWorkerStatementPdfFilename)(payload.worker.name, b.period_start);
        const caption = (0, statementPdf_1.buildCleanWhatsAppCaption)(payload);
        const waToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
        const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
        const waVersion = process.env.WHATSAPP_GRAPH_VERSION?.trim() || "v21.0";
        if (!waToken || !waPhoneId) {
          res.status(200).json({
            sent: false,
            mode: "fallback",
            reason: "WHATSAPP_NOT_CONFIGURED",
            recipient: phone,
            recipient_digits: digits,
            filename,
            caption,
            whatsapp_url: `https://wa.me/${digits}?text=${encodeURIComponent(caption)}`,
            pdf_available: true
          });
          return;
        }
        const pdfBuffer = (0, statementPdf_1.buildWorkerStatementPdf)(payload);
        const form = new FormData();
        form.append("messaging_product", "whatsapp");
        form.append("type", "application/pdf");
        const pdfBytes = new Uint8Array(pdfBuffer);
        form.append("file", new Blob([pdfBytes], { type: "application/pdf" }), filename);
        const uploadRes = await fetch(`https://graph.facebook.com/${waVersion}/${waPhoneId}/media`, {
          method: "POST",
          headers: { Authorization: `Bearer ${waToken}` },
          body: form
        });
        const uploadJson = await uploadRes.json().catch(() => ({}));
        if (!uploadRes.ok || !uploadJson.id) {
          res.status(200).json({
            sent: false,
            mode: "fallback",
            reason: "WHATSAPP_UPLOAD_FAILED",
            error_detail: uploadJson.error?.message ?? `Media upload failed (${uploadRes.status})`,
            recipient: phone,
            recipient_digits: digits,
            filename,
            caption,
            whatsapp_url: `https://wa.me/${digits}?text=${encodeURIComponent(caption)}`,
            pdf_available: true
          });
          return;
        }
        const sendRes = await fetch(`https://graph.facebook.com/${waVersion}/${waPhoneId}/messages`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${waToken}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: digits,
            type: "document",
            document: {
              id: uploadJson.id,
              filename,
              caption
            }
          })
        });
        const sendJson = await sendRes.json().catch(() => ({}));
        if (!sendRes.ok) {
          res.status(200).json({
            sent: false,
            mode: "fallback",
            reason: "WHATSAPP_SEND_FAILED",
            error_detail: sendJson.error?.message ?? `Send failed (${sendRes.status})`,
            recipient: phone,
            recipient_digits: digits,
            filename,
            caption,
            whatsapp_url: `https://wa.me/${digits}?text=${encodeURIComponent(caption)}`,
            pdf_available: true
          });
          return;
        }
        const messageId = sendJson.messages?.[0]?.id ?? null;
        await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "worker_statement",
            entityId: payload.worker.id,
            action: "create",
            reason: `Sent single-page PDF statement on WhatsApp to ${phone}`,
            newValue: {
              channel: "whatsapp_cloud_api",
              recipient: phone,
              period_start: b.period_start,
              period_end: b.period_end,
              filename,
              message_id: messageId
            }
          });
        });
        res.status(200).json({
          sent: true,
          mode: "cloud_api",
          recipient: phone,
          filename,
          message_id: messageId
        });
      } catch (err) {
        next(err);
      }
    });
    router.post("/reports/site-summary", (0, auth_1.requirePermission)("canViewRatesAndBalances"), (0, validate_1.validateBody)(siteSummarySchema), async (req, res, next) => {
      try {
        const b = req.body;
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const orgRes = await tx.query(`select name from organizations where id = $1`, [req.auth.orgId]);
          let siteRow = { id: null, name: "All Sites" };
          if (b.site_id) {
            const siteRes = await tx.query(`select id, name from sites where id = $1 and org_id = $2 and deleted_at is null`, [
              b.site_id,
              req.auth.orgId
            ]);
            if (!siteRes.rows[0])
              throw errors_1.AppError.notFound("SITE_NOT_FOUND", "Site not found");
            siteRow = siteRes.rows[0];
          }
          const attParams = [req.auth.orgId, b.period_start, b.period_end];
          let attSiteFilter = "";
          let wlSiteFilter = "";
          let txnSiteFilter = "";
          if (b.site_id) {
            attParams.push(b.site_id);
            attSiteFilter = `and a.site_id = $4`;
            wlSiteFilter = `and l.site_id = $4`;
            txnSiteFilter = `and t.site_id = $4`;
          }
          const workerListParams = [req.auth.orgId];
          let workerSiteWhere = "";
          if (b.site_id) {
            workerListParams.push(b.site_id);
            workerSiteWhere = `and exists (select 1 from worker_sites ws where ws.worker_id = w.id and ws.site_id = $2 and ws.deleted_at is null)`;
          }
          const wRows = await tx.query(`select w.id, w.name, w.category, w.phone_e164, coalesce(wb.balance_paise, 0)::bigint as balance_paise
           from workers w
           left join worker_balance wb on wb.worker_id = w.id
           where w.org_id = $1 and w.deleted_at is null ${workerSiteWhere}
           order by w.name asc`, workerListParams);
          const attRows = await tx.query(`select a.worker_id,
                  count(*) filter (where a.units > 0)::int as days_worked,
                  count(*) filter (where a.units = 0)::int as absent_days,
                  count(*) filter (where a.units = 0.5)::int as half_days,
                  coalesce(sum(a.ot_hours), 0) as ot_hours,
                  coalesce(sum(a.units), 0) as total_units,
                  coalesce(sum(a.earned_paise), 0)::bigint as earned_paise
           from attendance a
           where a.org_id = $1 and a.work_date between $2::date and $3::date and a.deleted_at is null ${attSiteFilter}
           group by a.worker_id`, attParams);
          const wlRows = await tx.query(`select l.worker_id,
                  coalesce(sum(case when l.counts_for_pay then l.amount_paise else 0 end), 0)::bigint as piece_earned_paise
           from work_logs l
           where l.org_id = $1 and l.work_date between $2::date and $3::date and l.deleted_at is null ${wlSiteFilter}
           group by l.worker_id`, attParams);
          const txnRows = await tx.query(`select t.worker_id,
                  coalesce(sum(case when t.type = 'bonus' and t.direction = 'credit' then t.amount_paise else 0 end), 0)::bigint as bonus_paise,
                  coalesce(sum(case when t.type = 'advance' and t.direction = 'debit' then t.amount_paise else 0 end), 0)::bigint as advances_paise,
                  coalesce(sum(case when t.type = 'payment' and t.direction = 'debit' then t.amount_paise else 0 end), 0)::bigint as payments_paise,
                  coalesce(sum(case when t.type = 'deduction' and t.direction = 'debit' then t.amount_paise else 0 end), 0)::bigint as deductions_paise,
                  coalesce(sum(case when t.type = 'reversal' then (case when t.direction = 'credit' then -t.amount_paise else t.amount_paise end) else 0 end), 0)::bigint as reversal_adj_paise,
                  coalesce(sum(case when t.direction = 'credit' then t.amount_paise else -t.amount_paise end), 0)::bigint as txn_net_paise
           from transactions t
           where t.org_id = $1 and t.txn_date between $2::date and $3::date and t.deleted_at is null ${txnSiteFilter}
             and t.type <> 'reversal'
             and not exists (select 1 from transactions rv where rv.reverses_txn_id = t.id and rv.deleted_at is null)
           group by t.worker_id`, attParams);
          const dailyRows = await tx.query(`select a.work_date::text as work_date,
                  count(*) filter (where a.units > 0)::int as present_count,
                  count(*) filter (where a.units = 0)::int as absent_count,
                  coalesce(sum(a.units), 0) as total_units,
                  coalesce(sum(a.earned_paise), 0)::bigint as cost_paise
           from attendance a
           where a.org_id = $1 and a.work_date between $2::date and $3::date and a.deleted_at is null ${attSiteFilter}
           group by a.work_date
           order by a.work_date asc`, attParams);
          const attMap = new Map(attRows.rows.map((r) => [r.worker_id, r]));
          const wlMap = new Map(wlRows.rows.map((r) => [r.worker_id, r]));
          const txnMap = new Map(txnRows.rows.map((r) => [r.worker_id, r]));
          const attListRows = await tx.query(`select a.worker_id, a.earned_paise, a.ot_hours, a.day_rate_paise
           from attendance a
           where a.org_id = $1 and a.work_date between $2::date and $3::date and a.deleted_at is null ${attSiteFilter}`, attParams);
          const wlListRows = await tx.query(`select l.worker_id, l.amount_paise
           from work_logs l
           where l.org_id = $1 and l.counts_for_pay and l.work_date between $2::date and $3::date and l.deleted_at is null ${wlSiteFilter}`, attParams);
          const txnListRows = await tx.query(`select t.worker_id, t.type, t.direction, t.amount_paise
           from transactions t
           where t.org_id = $1 and t.txn_date between $2::date and $3::date and t.deleted_at is null ${txnSiteFilter}
             and t.type <> 'reversal'
             and not exists (select 1 from transactions rv where rv.reverses_txn_id = t.id and rv.deleted_at is null)`, attParams);
          const attByW = /* @__PURE__ */ new Map();
          for (const r of attListRows.rows) {
            const list = attByW.get(r.worker_id) ?? [];
            list.push({ earnedPaise: Number(r.earned_paise), otHours: Number(r.ot_hours ?? 0), dayRatePaise: Number(r.day_rate_paise ?? 0) });
            attByW.set(r.worker_id, list);
          }
          const wlByW = /* @__PURE__ */ new Map();
          for (const r of wlListRows.rows) {
            const list = wlByW.get(r.worker_id) ?? [];
            list.push(Number(r.amount_paise));
            wlByW.set(r.worker_id, list);
          }
          const txnByW = /* @__PURE__ */ new Map();
          for (const r of txnListRows.rows) {
            const list = txnByW.get(r.worker_id) ?? [];
            list.push({ type: r.type, direction: r.direction, amountPaise: Number(r.amount_paise) });
            txnByW.set(r.worker_id, list);
          }
          const workers = wRows.rows.map((w) => {
            const a = attMap.get(w.id);
            const s = (0, engine_1.summarizeWorkerPeriod)({
              openingPaise: 0,
              attendanceRows: attByW.get(w.id) ?? [],
              pieceEarningsPaise: wlByW.get(w.id) ?? [],
              transactions: txnByW.get(w.id) ?? []
            });
            return {
              worker_id: w.id,
              worker_name: w.name,
              category: w.category,
              phone_e164: w.phone_e164,
              days_worked: Number(a?.days_worked ?? 0),
              absent_days: Number(a?.absent_days ?? 0),
              half_days: Number(a?.half_days ?? 0),
              ot_hours: Number(a?.ot_hours ?? 0),
              total_units: Number(Number(a?.total_units ?? 0).toFixed(2)),
              earned_paise: s.earnedPaise,
              attendance_earned_paise: s.attendanceEarnedPaise,
              piece_earned_paise: s.pieceEarnedPaise,
              bonus_paise: s.bonusPaise,
              advances_paise: s.advancesPaise,
              payments_paise: s.paidPaise,
              deductions_paise: s.deductionsPaise,
              opening_adjustments_paise: s.adjustmentsPaise,
              net_paise: s.periodNetPaise,
              current_balance_paise: Number(w.balance_paise ?? 0)
            };
          });
          const totalUnits = Number(workers.reduce((s, w) => s + w.total_units, 0).toFixed(2));
          const attEarnedTotal = workers.reduce((s, w) => s + w.attendance_earned_paise, 0);
          const pieceEarnedTotal = workers.reduce((s, w) => s + w.piece_earned_paise, 0);
          const earnedTotal = attEarnedTotal + pieceEarnedTotal;
          const bonusTotal = workers.reduce((s, w) => s + w.bonus_paise, 0);
          const advancesTotal = workers.reduce((s, w) => s + w.advances_paise, 0);
          const paymentsTotal = workers.reduce((s, w) => s + w.payments_paise, 0);
          const deductionsTotal = workers.reduce((s, w) => s + w.deductions_paise, 0);
          const adjustmentsTotal = workers.reduce((s, w) => s + w.opening_adjustments_paise, 0);
          const totalCostPaise = earnedTotal;
          const netPayablePaise = workers.reduce((s, w) => s + w.net_paise, 0);
          const dailyTotals = dailyRows.rows.map((d) => ({
            work_date: d.work_date,
            present_count: Number(d.present_count),
            absent_count: Number(d.absent_count),
            total_units: Number(Number(d.total_units).toFixed(2)),
            cost_paise: Number(d.cost_paise)
          }));
          const whatsappMessage = [
            `*${orgRes.rows[0]?.name ?? "HazriBook"}* \u2014 ${siteRow.name}`,
            `Period: ${b.period_start} to ${b.period_end}`,
            `Workers: ${workers.length} | Units: ${totalUnits}`,
            `Earned (Hazri + Work): ${(0, engine_1.formatINRPaise)(attEarnedTotal + pieceEarnedTotal)}`,
            bonusTotal > 0 ? `Bonus: +${(0, engine_1.formatINRPaise)(bonusTotal)}` : null,
            `Advances: ${(0, engine_1.formatINRPaise)(advancesTotal)} | Paid: ${(0, engine_1.formatINRPaise)(paymentsTotal)}`,
            deductionsTotal > 0 ? `Deductions: ${(0, engine_1.formatINRPaise)(deductionsTotal)}` : null,
            `*Net Period Balance: ${(0, engine_1.formatINRPaise)(netPayablePaise)}*`
          ].filter(Boolean).join("\n");
          const exportId = (0, crypto_1.newId)();
          const payload = {
            business_name: orgRes.rows[0]?.name ?? "HazriBook",
            site: siteRow,
            period_start: b.period_start,
            period_end: b.period_end,
            worker_count: workers.length,
            total_units: totalUnits,
            attendance_earned_paise: attEarnedTotal,
            piece_earned_paise: pieceEarnedTotal,
            bonus_paise: bonusTotal,
            advances_paise: advancesTotal,
            payments_paise: paymentsTotal,
            deductions_paise: deductionsTotal,
            total_cost_paise: totalCostPaise,
            opening_adjustments_paise: adjustmentsTotal,
            net_payable_paise: netPayablePaise,
            daily_totals: dailyTotals,
            workers
          };
          return { export_id: exportId, status: "ready", whatsapp_message: whatsappMessage, summary: payload };
        });
        res.status(200).json(data);
      } catch (err) {
        next(err);
      }
    });
    router.post("/reports/monthly-overview", (0, auth_1.requirePermission)("canViewRatesAndBalances"), (0, validate_1.validateBody)(monthlyOverviewSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const today = (0, dates_1.todayIST)();
          const endDate = today;
          const startD = /* @__PURE__ */ new Date(`${today.slice(0, 7)}-01T12:00:00Z`);
          startD.setUTCMonth(startD.getUTCMonth() - (b.months - 1));
          const startDate = startD.toISOString().slice(0, 10);
          const params = [req.auth.orgId, startDate, endDate];
          let siteFilterAtt = "";
          let siteFilterWl = "";
          let siteFilterTxn = "";
          if (b.site_id) {
            params.push(b.site_id);
            siteFilterAtt = "and site_id = $4";
            siteFilterWl = "and site_id = $4";
            siteFilterTxn = "and site_id = $4";
          }
          const attRes = await tx.query(`select to_char(work_date, 'YYYY-MM') as ym,
                  work_date::text as work_date,
                  earned_paise,
                  ot_hours,
                  day_rate_paise,
                  units
           from attendance
           where org_id = $1 and work_date between $2::date and $3::date and deleted_at is null ${siteFilterAtt}`, params);
          const wlRes = await tx.query(`select to_char(work_date, 'YYYY-MM') as ym, amount_paise
           from work_logs
           where org_id = $1 and counts_for_pay and work_date between $2::date and $3::date and deleted_at is null ${siteFilterWl}`, params);
          const txnRes = await tx.query(`select to_char(txn_date, 'YYYY-MM') as ym, type, direction, amount_paise
           from transactions t
           where t.org_id = $1 and t.txn_date between $2::date and $3::date and t.deleted_at is null ${siteFilterTxn}
             and t.type <> 'reversal'
             and not exists (select 1 from transactions rv where rv.reverses_txn_id = t.id and rv.deleted_at is null)`, params);
          const attByM = /* @__PURE__ */ new Map();
          for (const r of attRes.rows) {
            const list = attByM.get(r.ym) ?? [];
            list.push(r);
            attByM.set(r.ym, list);
          }
          const wlByM = /* @__PURE__ */ new Map();
          for (const r of wlRes.rows) {
            const list = wlByM.get(r.ym) ?? [];
            list.push(Number(r.amount_paise));
            wlByM.set(r.ym, list);
          }
          const txnByM = /* @__PURE__ */ new Map();
          for (const r of txnRes.rows) {
            const list = txnByM.get(r.ym) ?? [];
            list.push({ type: r.type, direction: r.direction, amountPaise: Number(r.amount_paise) });
            txnByM.set(r.ym, list);
          }
          const months = [];
          const cur = new Date(startD.getTime());
          for (let i = 0; i < b.months; i++) {
            const ym = cur.toISOString().slice(0, 7);
            const aRows = attByM.get(ym) ?? [];
            const wAmounts = wlByM.get(ym) ?? [];
            const tRows = txnByM.get(ym) ?? [];
            const s = (0, engine_1.summarizeWorkerPeriod)({
              openingPaise: 0,
              attendanceRows: aRows.map((x) => ({
                earnedPaise: Number(x.earned_paise),
                otHours: Number(x.ot_hours ?? 0),
                dayRatePaise: Number(x.day_rate_paise ?? 0)
              })),
              pieceEarningsPaise: wAmounts,
              transactions: tRows
            });
            const distinctDays = new Set(aRows.map((x) => x.work_date)).size;
            const presentEntries = aRows.filter((x) => Number(x.units) > 0).length;
            const totalUnits = Number(aRows.reduce((acc, x) => acc + Number(x.units), 0).toFixed(2));
            months.push({
              month: ym,
              label: (0, dates_1.formatMonthLabel)(`${ym}-01`),
              days_recorded: distinctDays,
              present_entries: presentEntries,
              total_units: totalUnits,
              attendance_earned_paise: s.attendanceEarnedPaise,
              piece_earned_paise: s.pieceEarnedPaise,
              bonus_paise: s.bonusPaise,
              advances_paise: s.advancesPaise,
              payments_paise: s.paidPaise,
              deductions_paise: s.deductionsPaise,
              opening_adjustments_paise: s.adjustmentsPaise,
              total_wages_paise: s.earnedPaise,
              total_cost_paise: s.earnedPaise,
              // RP-3: wages = attendance + piece (bonus kept separate!)
              total_paid_out_paise: s.advancesPaise + s.paidPaise,
              net_dues_paise: s.periodNetPaise
              // EXACT sum: earned + bonus + opening/adjustments - adv - paid - ded
            });
            cur.setUTCMonth(cur.getUTCMonth() + 1);
          }
          return {
            period_start: startDate,
            period_end: endDate,
            months,
            totals: {
              total_units: Number(months.reduce((s, m) => s + m.total_units, 0).toFixed(2)),
              total_wages_paise: months.reduce((s, m) => s + m.total_wages_paise, 0),
              total_cost_paise: months.reduce((s, m) => s + m.total_cost_paise, 0),
              bonus_paise: months.reduce((s, m) => s + m.bonus_paise, 0),
              opening_adjustments_paise: months.reduce((s, m) => s + m.opening_adjustments_paise, 0),
              total_paid_out_paise: months.reduce((s, m) => s + m.total_paid_out_paise, 0),
              advances_paise: months.reduce((s, m) => s + m.advances_paise, 0),
              payments_paise: months.reduce((s, m) => s + m.payments_paise, 0),
              deductions_paise: months.reduce((s, m) => s + m.deductions_paise, 0),
              net_dues_paise: months.reduce((s, m) => s + m.net_dues_paise, 0)
            }
          };
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    });
    router.post("/reports/muster-roll", (0, auth_1.requirePermission)("canGenerateReports"), (0, validate_1.validateBody)(musterSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const canSeeMoney = req.auth.permissions.canViewRatesAndBalances;
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          if (req.auth.role === "munshi") {
            if (!b.site_id) {
              throw errors_1.AppError.forbidden("SITE_REQUIRED", "Munshi can only request muster roll for an assigned site.");
            }
            const assigned = await (0, context_1.isUserAssignedToSite)(tx, req.auth.orgId, req.auth.userId, b.site_id);
            if (!assigned)
              throw errors_1.AppError.forbidden("SITE_NOT_ASSIGNED", "You are not assigned to this site.");
          }
          const orgRes = await tx.query(`select name from organizations where id = $1`, [req.auth.orgId]);
          let siteName = "All Sites";
          const params = [req.auth.orgId, b.period_start, b.period_end];
          let siteClause = "";
          if (b.site_id) {
            const sRes = await tx.query(`select name from sites where id = $1 and org_id = $2`, [b.site_id, req.auth.orgId]);
            if (sRes.rows[0])
              siteName = sRes.rows[0].name;
            params.push(b.site_id);
            siteClause = `and a.site_id = $${params.length}`;
          }
          const rows = await tx.query(`select w.id as worker_id, w.name as worker_name, w.category, a.work_date::text as work_date,
                  a.mark, a.units, a.ot_hours, a.day_rate_paise, a.earned_paise
           from attendance a
           join workers w on w.id = a.worker_id
           where a.org_id = $1 and a.work_date between $2::date and $3::date and a.deleted_at is null ${siteClause}
           order by w.name asc, a.work_date asc`, params);
          const pieceClause = b.site_id ? `and l.site_id = $4` : "";
          const pieceRows = await tx.query(`select w.id as worker_id, w.name as worker_name, w.category, l.amount_paise
           from work_logs l
           join workers w on w.id = l.worker_id
           where l.org_id = $1 and l.counts_for_pay and l.work_date between $2::date and $3::date and l.deleted_at is null ${pieceClause}`, params);
          const byWorker = /* @__PURE__ */ new Map();
          const ensureEntry = (workerId, workerName, category) => {
            let entry = byWorker.get(workerId);
            if (!entry) {
              entry = {
                worker_id: workerId,
                worker_name: workerName,
                category,
                days: {},
                marks: {},
                present_days: 0,
                half_days: 0,
                absent_days: 0,
                ot_days: 0,
                ot_hours: 0,
                total_units: 0,
                attendance_items: [],
                piece_items: [],
                attendance_earned_paise: 0,
                piece_earned_paise: 0,
                total_earned_paise: 0
              };
              byWorker.set(workerId, entry);
            }
            return entry;
          };
          for (const r of rows.rows) {
            const entry = ensureEntry(r.worker_id, r.worker_name, r.category);
            const u = Number(r.units);
            entry.days[r.work_date] = (entry.days[r.work_date] ?? 0) + u;
            entry.marks[r.work_date] = r.mark;
            if (u === 0)
              entry.absent_days++;
            else if (u === 0.5)
              entry.half_days++;
            else {
              entry.present_days++;
              if (u > 1)
                entry.ot_days++;
            }
            entry.ot_hours = Number((entry.ot_hours + Number(r.ot_hours ?? 0)).toFixed(2));
            entry.total_units = Number((entry.total_units + u).toFixed(2));
            entry.attendance_items.push({
              earnedPaise: Number(r.earned_paise),
              otHours: Number(r.ot_hours ?? 0),
              dayRatePaise: Number(r.day_rate_paise ?? 0)
            });
          }
          for (const p of pieceRows.rows) {
            const entry = ensureEntry(p.worker_id, p.worker_name, p.category);
            entry.piece_items.push(Number(p.amount_paise));
          }
          const finalRows = Array.from(byWorker.values()).sort((a, b2) => a.worker_name.localeCompare(b2.worker_name)).map(({ attendance_items, piece_items, ...rest }) => {
            const s = (0, engine_1.summarizeWorkerPeriod)({
              openingPaise: 0,
              attendanceRows: attendance_items,
              pieceEarningsPaise: piece_items,
              transactions: []
            });
            return {
              ...rest,
              attendance_earned_paise: canSeeMoney ? s.attendanceEarnedPaise : null,
              piece_earned_paise: canSeeMoney ? s.pieceEarnedPaise : null,
              total_earned_paise: canSeeMoney ? s.earnedPaise : null
            };
          });
          const payload = {
            business_name: orgRes.rows[0]?.name ?? "HazriBook",
            site_name: siteName,
            period_start: b.period_start,
            period_end: b.period_end,
            totals: {
              attendance_earned_paise: canSeeMoney ? finalRows.reduce((s, r) => s + Number(r.attendance_earned_paise ?? 0), 0) : null,
              piece_earned_paise: canSeeMoney ? finalRows.reduce((s, r) => s + Number(r.piece_earned_paise ?? 0), 0) : null,
              total_earned_paise: canSeeMoney ? finalRows.reduce((s, r) => s + Number(r.total_earned_paise ?? 0), 0) : null
            },
            rows: finalRows
          };
          const exportId = (0, crypto_1.newId)();
          return { export_id: exportId, status: "ready", muster_roll: payload };
        });
        res.status(200).json(data);
      } catch (err) {
        next(err);
      }
    });
    router.post("/reports/outstanding", (0, auth_1.requirePermission)("canViewRatesAndBalances"), async (req, res, next) => {
      try {
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const rows = await tx.query(`select w.id as worker_id, w.name as worker_name, w.phone_e164, w.category, wb.balance_paise
           from worker_balance wb
           join workers w on w.id = wb.worker_id
           where wb.org_id = $1 and wb.balance_paise <> 0
           order by wb.balance_paise desc`, [req.auth.orgId]);
          const denaHai = rows.rows.filter((r) => Number(r.balance_paise) > 0);
          const lenaHai = rows.rows.filter((r) => Number(r.balance_paise) < 0);
          const payload = {
            total_to_pay_paise: denaHai.reduce((s, r) => s + Number(r.balance_paise), 0),
            total_advance_excess_paise: lenaHai.reduce((s, r) => s + Math.abs(Number(r.balance_paise)), 0),
            to_pay: denaHai.map((r) => ({ ...r, balance_paise: Number(r.balance_paise) })),
            to_collect: lenaHai.map((r) => ({ ...r, balance_paise: Number(r.balance_paise) }))
          };
          const exportId = (0, crypto_1.newId)();
          return { export_id: exportId, status: "ready", report: payload };
        });
        res.status(200).json(data);
      } catch (err) {
        next(err);
      }
    });
    router.post("/reports/payment-receipt", (0, auth_1.requirePermission)("canViewRatesAndBalances"), (0, validate_1.validateBody)(receiptSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const tRes = await tx.query(`select t.*, w.name as worker_name, w.phone_e164, o.name as business_name
           from transactions t
           join workers w on w.id = t.worker_id
           join organizations o on o.id = t.org_id
           where t.id = $1 and t.org_id = $2 and t.deleted_at is null`, [b.transaction_id, req.auth.orgId]);
          if (!tRes.rows[0])
            throw errors_1.AppError.notFound("TXN_NOT_FOUND", "Transaction not found");
          const balRes = await tx.query(`select balance_paise from worker_balance where worker_id = $1 and org_id = $2`, [tRes.rows[0].worker_id, req.auth.orgId]);
          const payload = {
            business_name: tRes.rows[0].business_name,
            transaction_id: tRes.rows[0].id,
            txn_date: (0, dates_1.toISODateString)(tRes.rows[0].txn_date),
            worker_name: tRes.rows[0].worker_name,
            worker_phone: tRes.rows[0].phone_e164,
            type: tRes.rows[0].type,
            direction: tRes.rows[0].direction,
            amount_paise: Number(tRes.rows[0].amount_paise),
            mode: tRes.rows[0].mode,
            note: tRes.rows[0].note,
            current_balance_paise: Number(balRes.rows[0]?.balance_paise ?? 0)
          };
          const exportId = (0, crypto_1.newId)();
          return { export_id: exportId, status: "ready", receipt: payload };
        });
        res.status(200).json(data);
      } catch (err) {
        next(err);
      }
    });
    router.get("/exports/:id", (0, validate_1.validateUuidParam)("id"), (0, auth_1.requirePermission)("canViewRatesAndBalances"), async (req, res, next) => {
      try {
        const exp = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const r = await tx.query(`select id, report_type, status, payload, whatsapp_message, created_at
         from exports where id = $1 and org_id = $2`, [req.params.id, req.auth.orgId]);
          return r.rows[0];
        });
        if (!exp)
          throw errors_1.AppError.notFound("EXPORT_NOT_FOUND", "Export not found");
        res.json({ export: exp });
      } catch (err) {
        next(err);
      }
    });
    exports2.default = router;
  }
});

// backend/dist/modules/sync/routes.js
var require_routes10 = __commonJS({
  "backend/dist/modules/sync/routes.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    var express_1 = require("express");
    var zod_1 = require("zod");
    var context_1 = require_context();
    var auth_1 = require_auth();
    var validate_1 = require_validate();
    var engine_1 = require_engine();
    var phone_1 = require_phone();
    var crypto_1 = require_crypto();
    var dates_1 = require_dates();
    var errors_1 = require_errors();
    var router = (0, express_1.Router)();
    router.use(auth_1.requireAuth);
    var syncOpSchema = zod_1.z.object({
      op_id: zod_1.z.string().uuid(),
      entity: zod_1.z.enum(["worker", "site", "attendance", "transaction"]),
      action: zod_1.z.enum(["create", "update", "delete"]),
      base_rev: zod_1.z.number().int().positive().optional(),
      data: zod_1.z.record(zod_1.z.any())
    });
    var syncPushSchema = zod_1.z.object({
      device_id: zod_1.z.string().uuid().optional(),
      ops: zod_1.z.array(syncOpSchema).min(1).max(200)
    });
    var syncTxnCreateSchema = zod_1.z.object({
      id: zod_1.z.string().uuid().optional(),
      worker_id: zod_1.z.string().uuid(),
      site_id: zod_1.z.string().uuid().nullable().optional(),
      txn_date: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      type: zod_1.z.enum(["advance", "payment", "deduction", "bonus", "opening"]),
      direction: zod_1.z.enum(["credit", "debit"]).optional(),
      amount_paise: zod_1.z.number().int().positive().max(1e10),
      mode: zod_1.z.enum(["cash", "upi", "bank", "cheque", "other"]).nullable().optional(),
      note: zod_1.z.string().max(400).nullable().optional()
    });
    var syncAttCreateSchema = zod_1.z.object({
      id: zod_1.z.string().uuid().optional(),
      worker_id: zod_1.z.string().uuid(),
      site_id: zod_1.z.string().uuid(),
      work_date: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      units: zod_1.z.number().min(0).max(3),
      ot_hours: zod_1.z.number().min(0).max(16).default(0),
      mark: zod_1.z.enum(["P", "H", "A", "L", "WO", "X"]).optional(),
      note: zod_1.z.string().max(300).nullable().optional()
    });
    var syncAttUpdateSchema = zod_1.z.object({
      id: zod_1.z.string().uuid(),
      units: zod_1.z.number().min(0).max(3).optional(),
      ot_hours: zod_1.z.number().min(0).max(16).optional(),
      mark: zod_1.z.enum(["P", "H", "A", "L", "WO", "X"]).optional(),
      note: zod_1.z.string().max(300).nullable().optional()
    });
    var syncWorkerCreateSchema = zod_1.z.object({
      id: zod_1.z.string().uuid().optional(),
      name: zod_1.z.string().trim().min(1).max(120),
      phone: zod_1.z.string().trim().min(10).optional(),
      phone_e164: zod_1.z.string().trim().min(10).optional(),
      category: zod_1.z.enum(["labour", "skilled", "staff", "piece", "gang_member"]).default("labour")
    });
    router.get("/sync/pull", async (req, res, next) => {
      try {
        const cursor = BigInt(typeof req.query.cursor === "string" && /^\d+$/.test(req.query.cursor) ? req.query.cursor : "0");
        const limitRaw = Number(req.query.limit ?? 100);
        const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(1, Math.floor(limitRaw)), 500) : 100;
        const isMunshi = req.auth.role === "munshi";
        const canSeeMoney = req.auth.permissions.canViewRatesAndBalances;
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const assignedSiteIds = /* @__PURE__ */ new Set();
          const assignedWorkerIds = /* @__PURE__ */ new Set();
          if (isMunshi) {
            const sRes = await tx.query(`select site_id from site_members where org_id = $1 and user_id = $2 and deleted_at is null`, [req.auth.orgId, req.auth.userId]);
            for (const row of sRes.rows)
              assignedSiteIds.add(row.site_id);
            if (assignedSiteIds.size > 0) {
              const wRes = await tx.query(`select distinct worker_id from worker_sites
             where org_id = $1 and site_id = any($2::uuid[]) and deleted_at is null`, [req.auth.orgId, Array.from(assignedSiteIds)]);
              for (const row of wRes.rows)
                assignedWorkerIds.add(row.worker_id);
            }
          }
          const r = await tx.query(`select seq::text as seq, entity, entity_id, action, rev, data, created_at
         from change_log
         where org_id = $1 and seq > $2
         order by seq asc
         limit $3`, [req.auth.orgId, cursor.toString(), limit]);
          const nextCursor = r.rows.length > 0 ? r.rows[r.rows.length - 1].seq : cursor.toString();
          const filteredChanges = r.rows.filter((row) => {
            if (!canSeeMoney && (row.entity === "transaction" || row.entity === "rate_history")) {
              return false;
            }
            if (isMunshi) {
              const d = row.data ?? {};
              if (row.entity === "site" && !assignedSiteIds.has(row.entity_id))
                return false;
              if (row.entity === "worker" && !assignedWorkerIds.has(row.entity_id))
                return false;
              if ((row.entity === "attendance" || row.entity === "work_log") && typeof d.site_id === "string" && !assignedSiteIds.has(d.site_id)) {
                return false;
              }
            }
            return true;
          }).map((row) => {
            if (!canSeeMoney && row.data) {
              const d = { ...row.data };
              if (row.entity === "attendance") {
                delete d.day_rate_paise;
                delete d.earned_paise;
              } else if (row.entity === "work_log") {
                delete d.rate_paise;
                delete d.amount_paise;
              } else if (row.entity === "worker") {
                delete d.upi_id;
                delete d.ifsc;
                delete d.id_last4;
                delete d.id_type;
                delete d.id_number_enc;
                delete d.bank_account_enc;
              }
              return { ...row, data: d };
            }
            return row;
          });
          if (req.auth.deviceId) {
            await tx.query(`update devices set last_sync_cursor = greatest(last_sync_cursor, $1::bigint), last_seen_at = now()
           where id = $2 and user_id = $3`, [nextCursor, req.auth.deviceId, req.auth.userId]);
          }
          return {
            changes: filteredChanges,
            next_cursor: nextCursor,
            has_more: r.rows.length === limit
          };
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    });
    router.post("/sync/push", (0, validate_1.validateBody)(syncPushSchema), async (req, res, next) => {
      try {
        const b = req.body;
        const deviceId = b.device_id ?? req.auth.deviceId ?? null;
        const today = (0, dates_1.todayIST)();
        const response = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const settings = await (0, context_1.getOrgSettings)(tx, req.auth.orgId);
          if (!settings)
            throw errors_1.AppError.notFound("ORG_NOT_FOUND", "Organization not found");
          const results = [];
          for (const op of b.ops) {
            const dup = await tx.query(`select status, code, message, response from sync_ops where org_id = $1 and op_id = $2`, [req.auth.orgId, op.op_id]);
            if (dup.rows[0]) {
              results.push({
                op_id: op.op_id,
                status: "duplicate",
                rev: dup.rows[0].response?.rev,
                code: dup.rows[0].code ?? void 0,
                message: dup.rows[0].message ?? "Already processed"
              });
              continue;
            }
            const sp = `op_${op.op_id.replace(/-/g, "").slice(0, 12)}`;
            await tx.exec(`savepoint ${sp}`);
            try {
              let outcome;
              if (op.entity === "transaction") {
                if (!req.auth.permissions.canRecordMoney) {
                  outcome = { status: "rejected", code: "PERMISSION_DENIED", message: "Role cannot record transactions" };
                } else if (op.action !== "create") {
                  outcome = { status: "rejected", code: "APPEND_ONLY", message: "Transactions are append-only; use reversal." };
                } else {
                  const parsed = syncTxnCreateSchema.safeParse(op.data);
                  if (!parsed.success) {
                    outcome = { status: "rejected", code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message ?? "Invalid transaction data" };
                  } else {
                    const d = parsed.data;
                    if (!(0, dates_1.isValidISODate)(d.txn_date) || d.txn_date > today) {
                      outcome = { status: "rejected", code: "INVALID_DATE", message: "Transaction date must be a valid date up to today." };
                    } else {
                      const wOk = await tx.query(`select 1 from workers where id = $1 and org_id = $2 and deleted_at is null`, [d.worker_id, req.auth.orgId]);
                      const sOk = d.site_id ? await tx.query(`select 1 from sites where id = $1 and org_id = $2 and deleted_at is null`, [d.site_id, req.auth.orgId]) : { rows: [{}] };
                      if (!wOk.rows[0]) {
                        outcome = { status: "rejected", code: "WORKER_NOT_FOUND", message: "Worker not found in organization" };
                      } else if (!sOk.rows[0]) {
                        outcome = { status: "rejected", code: "SITE_NOT_FOUND", message: "Site not found in organization" };
                      } else {
                        await (0, context_1.acquireTxLock)(tx, `period:${req.auth.orgId}:${d.txn_date}`);
                        const locked = await (0, context_1.findClosedSettlementForDate)(tx, req.auth.orgId, d.txn_date);
                        if (locked) {
                          outcome = { status: "rejected", code: "PERIOD_LOCKED", message: "Entry is inside a closed settlement" };
                        } else {
                          const txnId = d.id ?? (0, crypto_1.newId)();
                          const dir = d.type === "opening" && d.direction ? d.direction : (0, engine_1.getDefaultTxnDirection)(d.type);
                          const ins = await tx.query(`insert into transactions (id, org_id, worker_id, site_id, txn_date, type, direction, amount_paise, mode, note, created_by, updated_by)
                         values ($1, $2, $3, $4, $5::date, $6::txn_type, $7, $8, $9, $10, $11, $11)
                         returning id, worker_id, site_id, txn_date::text as txn_date, type, direction, amount_paise, mode, note, rev`, [
                            txnId,
                            req.auth.orgId,
                            d.worker_id,
                            d.site_id ?? null,
                            d.txn_date,
                            d.type,
                            dir,
                            d.amount_paise,
                            d.mode ?? null,
                            d.note ?? null,
                            req.auth.userId
                          ]);
                          await (0, context_1.recordChangeLog)(tx, {
                            orgId: req.auth.orgId,
                            entity: "transaction",
                            entityId: txnId,
                            action: "upsert",
                            rev: 1,
                            data: ins.rows[0]
                          });
                          outcome = { status: "applied", rev: 1 };
                        }
                      }
                    }
                  }
                }
              } else if (op.entity === "attendance") {
                if (!req.auth.permissions.canMarkAttendance) {
                  outcome = { status: "rejected", code: "PERMISSION_DENIED", message: "Role cannot mark attendance" };
                } else if (op.action === "delete") {
                  if (!req.auth.permissions.canSoftDelete) {
                    outcome = { status: "rejected", code: "PERMISSION_DENIED", message: "Only owner can delete" };
                  } else if (typeof op.data.id !== "string") {
                    outcome = { status: "rejected", code: "VALIDATION_ERROR", message: "Missing attendance id" };
                  } else {
                    const del = await tx.query(`update attendance set deleted_at = now(), rev = rev + 1, updated_at = now()
                   where id = $1 and org_id = $2 and deleted_at is null returning id, rev`, [op.data.id, req.auth.orgId]);
                    if (!del.rows[0]) {
                      outcome = { status: "rejected", code: "NOT_FOUND", message: "Attendance row not found" };
                    } else {
                      await (0, context_1.recordChangeLog)(tx, {
                        orgId: req.auth.orgId,
                        entity: "attendance",
                        entityId: del.rows[0].id,
                        action: "delete",
                        rev: del.rows[0].rev,
                        data: { id: del.rows[0].id, deleted: true }
                      });
                      outcome = { status: "applied", rev: del.rows[0].rev };
                    }
                  }
                } else if (op.action === "update") {
                  const parsed = syncAttUpdateSchema.safeParse(op.data);
                  if (!parsed.success) {
                    outcome = { status: "rejected", code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message ?? "Invalid attendance update" };
                  } else {
                    const d = parsed.data;
                    const curRes = await tx.query(`select * from attendance where id = $1 and org_id = $2 and deleted_at is null`, [d.id, req.auth.orgId]);
                    const cur = curRes.rows[0];
                    if (!cur) {
                      outcome = { status: "rejected", code: "NOT_FOUND", message: "Attendance row not found" };
                    } else {
                      const workDate = (0, dates_1.toISODateString)(cur.work_date);
                      const siteOk = req.auth.role !== "munshi" || await (0, context_1.isUserAssignedToSite)(tx, req.auth.orgId, req.auth.userId, cur.site_id);
                      const backdateBad = req.auth.role === "munshi" && (0, dates_1.diffDays)(today, workDate) > settings.munshi_backdate_days;
                      if (!siteOk) {
                        outcome = { status: "rejected", code: "SITE_NOT_ASSIGNED", message: "You are not assigned to this site" };
                      } else if (workDate > today || backdateBad) {
                        outcome = { status: "rejected", code: "DATE_NOT_ALLOWED", message: "Date violates attendance rules" };
                      } else {
                        await (0, context_1.acquireTxLock)(tx, `period:${req.auth.orgId}:${workDate}`);
                        const locked = await (0, context_1.findClosedSettlementForDate)(tx, req.auth.orgId, workDate);
                        if (locked || cur.state === "locked") {
                          outcome = { status: "rejected", code: "PERIOD_LOCKED", message: "Entry is inside a closed settlement" };
                        } else if (op.base_rev !== void 0 && Number(cur.rev) > op.base_rev) {
                          outcome = {
                            status: "conflict",
                            rev: Number(cur.rev),
                            code: "REV_CONFLICT",
                            message: `Server has newer revision ${cur.rev} (base_rev was ${op.base_rev}).`
                          };
                        } else {
                          const units = d.units !== void 0 ? d.units : Number(cur.units);
                          const otHours = d.ot_hours !== void 0 ? d.ot_hours : Number(cur.ot_hours);
                          const otherRes = await tx.query(`select coalesce(sum(units), 0) as s from attendance
                         where org_id = $1 and worker_id = $2 and work_date = $3::date and site_id <> $4 and deleted_at is null`, [req.auth.orgId, cur.worker_id, workDate, cur.site_id]);
                          if (Number(otherRes.rows[0]?.s ?? 0) + units > 3) {
                            outcome = { status: "rejected", code: "DAILY_UNIT_LIMIT_EXCEEDED", message: "Combined daily units cannot exceed 3." };
                          } else {
                            const mark = d.mark ?? (0, engine_1.inferMarkFromUnits)(units);
                            const calc = (0, engine_1.calculateDailyEarnings)({
                              units,
                              dayRatePaise: Number(cur.day_rate_paise),
                              otHours,
                              otMultiplier: Number(cur.ot_multiplier)
                            });
                            const upd = await tx.query(`update attendance set mark = $1, units = $2, ot_hours = $3, earned_paise = $4,
                                  note = coalesce($5, note), rev = rev + 1, updated_by = $6, updated_at = now()
                           where id = $7 and org_id = $8 returning *`, [mark, units, otHours, calc.earnedPaise, d.note ?? null, req.auth.userId, cur.id, req.auth.orgId]);
                            await (0, context_1.recordChangeLog)(tx, {
                              orgId: req.auth.orgId,
                              entity: "attendance",
                              entityId: cur.id,
                              action: "upsert",
                              rev: upd.rows[0].rev,
                              data: upd.rows[0]
                            });
                            outcome = { status: "applied", rev: upd.rows[0].rev };
                          }
                        }
                      }
                    }
                  }
                } else {
                  const parsed = syncAttCreateSchema.safeParse(op.data);
                  if (!parsed.success) {
                    outcome = { status: "rejected", code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message ?? "Invalid attendance data" };
                  } else {
                    const d = parsed.data;
                    const siteOk = req.auth.role !== "munshi" || await (0, context_1.isUserAssignedToSite)(tx, req.auth.orgId, req.auth.userId, d.site_id);
                    const backdateBad = req.auth.role === "munshi" && (0, dates_1.diffDays)(today, d.work_date) > settings.munshi_backdate_days;
                    if (!siteOk) {
                      outcome = { status: "rejected", code: "SITE_NOT_ASSIGNED", message: "You are not assigned to this site" };
                    } else if (!(0, dates_1.isValidISODate)(d.work_date) || d.work_date > today || backdateBad) {
                      outcome = { status: "rejected", code: "DATE_NOT_ALLOWED", message: "Date violates attendance rules" };
                    } else {
                      const wOk = await tx.query(`select 1 from workers where id = $1 and org_id = $2 and deleted_at is null`, [d.worker_id, req.auth.orgId]);
                      const sOk = await tx.query(`select 1 from sites where id = $1 and org_id = $2 and deleted_at is null`, [d.site_id, req.auth.orgId]);
                      if (!wOk.rows[0] || !sOk.rows[0]) {
                        outcome = { status: "rejected", code: "NOT_FOUND", message: "Worker or site not found in organization" };
                      } else {
                        await (0, context_1.acquireTxLock)(tx, `period:${req.auth.orgId}:${d.work_date}`);
                        const locked = await (0, context_1.findClosedSettlementForDate)(tx, req.auth.orgId, d.work_date);
                        if (locked) {
                          outcome = { status: "rejected", code: "PERIOD_LOCKED", message: "Entry is inside a closed settlement" };
                        } else {
                          const otherRes = await tx.query(`select coalesce(sum(units), 0) as s from attendance
                         where org_id = $1 and worker_id = $2 and work_date = $3::date and site_id <> $4 and deleted_at is null`, [req.auth.orgId, d.worker_id, d.work_date, d.site_id]);
                          if (Number(otherRes.rows[0]?.s ?? 0) + d.units > 3) {
                            outcome = { status: "rejected", code: "DAILY_UNIT_LIMIT_EXCEEDED", message: "Combined daily units cannot exceed 3." };
                          } else {
                            const { ratePaise } = await (0, context_1.getWorkerDayRateOnDate)(tx, req.auth.orgId, d.worker_id, d.work_date, settings.monthly_divisor);
                            const calc = (0, engine_1.calculateDailyEarnings)({
                              units: d.units,
                              dayRatePaise: ratePaise,
                              otHours: d.ot_hours,
                              otMultiplier: Number(settings.ot_multiplier)
                            });
                            const id = d.id ?? (0, crypto_1.newId)();
                            const ins = await tx.query(`insert into attendance (id, org_id, worker_id, site_id, work_date, mark, units, ot_hours, day_rate_paise, ot_multiplier, earned_paise, note, marked_by, created_by, updated_by)
                           values ($1, $2, $3, $4, $5::date, $6, $7, $8, $9, $10, $11, $12, $13, $13, $13)
                           returning *`, [
                              id,
                              req.auth.orgId,
                              d.worker_id,
                              d.site_id,
                              d.work_date,
                              d.mark ?? (0, engine_1.inferMarkFromUnits)(d.units),
                              d.units,
                              d.ot_hours,
                              ratePaise,
                              Number(settings.ot_multiplier),
                              calc.earnedPaise,
                              d.note ?? null,
                              req.auth.userId
                            ]);
                            await (0, context_1.recordChangeLog)(tx, {
                              orgId: req.auth.orgId,
                              entity: "attendance",
                              entityId: id,
                              action: "upsert",
                              rev: 1,
                              data: ins.rows[0]
                            });
                            outcome = { status: "applied", rev: 1 };
                          }
                        }
                      }
                    }
                  }
                }
              } else if (op.entity === "worker") {
                if (!req.auth.permissions.canAddWorker) {
                  outcome = { status: "rejected", code: "PERMISSION_DENIED", message: "Role cannot edit workers" };
                } else if (op.action === "create") {
                  const parsed = syncWorkerCreateSchema.safeParse(op.data);
                  if (!parsed.success || !(parsed.data.phone || parsed.data.phone_e164)) {
                    outcome = { status: "rejected", code: "VALIDATION_ERROR", message: "Invalid worker data" };
                  } else {
                    const d = parsed.data;
                    const id = d.id ?? (0, crypto_1.newId)();
                    const phone = (0, phone_1.normalizeIndianPhone)(String(d.phone ?? d.phone_e164));
                    const ins = await tx.query(`insert into workers (id, org_id, name, phone_e164, category, created_by, updated_by)
                   values ($1, $2, $3, $4, $5::worker_category, $6, $6)
                   returning id, name, phone_e164, category, status, rev`, [id, req.auth.orgId, d.name, phone, d.category, req.auth.userId]);
                    await (0, context_1.recordChangeLog)(tx, {
                      orgId: req.auth.orgId,
                      entity: "worker",
                      entityId: id,
                      action: "upsert",
                      rev: 1,
                      data: ins.rows[0]
                    });
                    outcome = { status: "applied", rev: 1 };
                  }
                } else {
                  outcome = { status: "rejected", code: "UNSUPPORTED_OP", message: "Use REST endpoint for worker updates/deletes" };
                }
              } else {
                outcome = { status: "rejected", code: "UNSUPPORTED_OP", message: "Unsupported sync entity" };
              }
              await tx.exec(`release savepoint ${sp}`);
              await tx.query(`insert into sync_ops (op_id, org_id, device_id, user_id, entity, action, status, code, message, response)
             values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)`, [
                op.op_id,
                req.auth.orgId,
                deviceId,
                req.auth.userId,
                op.entity,
                op.action,
                outcome.status,
                outcome.code ?? null,
                outcome.message ?? null,
                JSON.stringify(outcome)
              ]);
              results.push({ op_id: op.op_id, ...outcome });
            } catch (opErr) {
              await tx.exec(`rollback to savepoint ${sp}`);
              const msg = opErr?.message ?? "Operation failed";
              const code = opErr?.code ?? "OP_FAILED";
              await tx.query(`insert into sync_ops (op_id, org_id, device_id, user_id, entity, action, status, code, message, response)
             values ($1, $2, $3, $4, $5, $6, 'rejected', $7, $8, '{}'::jsonb)
             on conflict (op_id) do nothing`, [op.op_id, req.auth.orgId, deviceId, req.auth.userId, op.entity, op.action, code, msg]);
              results.push({ op_id: op.op_id, status: "rejected", code, message: msg });
            }
          }
          const seqRes = await tx.query(`select change_seq::text as change_seq from organizations where id = $1`, [req.auth.orgId]);
          await (0, context_1.recordAuditLog)(tx, {
            orgId: req.auth.orgId,
            actorUserId: req.auth.userId,
            entity: "sync",
            entityId: deviceId ?? req.auth.userId,
            action: "create",
            newValue: { ops_count: b.ops.length, applied: results.filter((r) => r.status === "applied").length }
          });
          return {
            results,
            server_cursor: seqRes.rows[0]?.change_seq ?? "0"
          };
        });
        res.json(response);
      } catch (err) {
        next(err);
      }
    });
    router.get("/sync/status", async (req, res, next) => {
      try {
        const data = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const seqRes = await tx.query(`select change_seq::text as change_seq from organizations where id = $1`, [req.auth.orgId]);
          const rejected = await tx.query(`select op_id, entity, action, status, code, message, created_at
         from sync_ops
         where org_id = $1 and status in ('conflict', 'rejected')
         order by created_at desc
         limit 50`, [req.auth.orgId]);
          return {
            server_cursor: seqRes.rows[0]?.change_seq ?? "0",
            needs_attention: rejected.rows
          };
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    });
    exports2.default = router;
  }
});

// backend/dist/modules/audit/routes.js
var require_routes11 = __commonJS({
  "backend/dist/modules/audit/routes.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    var express_1 = require("express");
    var context_1 = require_context();
    var auth_1 = require_auth();
    var router = (0, express_1.Router)();
    router.use("/audit", auth_1.requireAuth, (0, auth_1.requirePermission)("canViewAudit"));
    router.get("/audit", async (req, res, next) => {
      try {
        const entity = typeof req.query.entity === "string" ? req.query.entity.trim() : "";
        const entityId = typeof req.query.entity_id === "string" ? req.query.entity_id.trim() : "";
        const limit = Math.min(Math.max(1, Number(req.query.limit ?? 50)), 200);
        const logs = await (0, context_1.withOrgTransaction)(req.auth.orgId, async (tx) => {
          const params = [req.auth.orgId];
          const where = ["a.org_id = $1"];
          if (entity) {
            params.push(entity);
            where.push(`a.entity = $${params.length}`);
          }
          if (entityId) {
            params.push(entityId);
            where.push(`a.entity_id = $${params.length}`);
          }
          params.push(limit);
          const r = await tx.query(`select a.id, a.entity, a.entity_id, a.action, a.reason,
                a.old_value, a.new_value, a.created_at,
                u.name as actor_name
         from audit_log a
         left join users u on u.id = a.actor_user_id
         where ${where.join(" and ")}
         order by a.created_at desc
         limit $${params.length}`, params);
          return r.rows;
        });
        res.json({ audit_logs: logs });
      } catch (err) {
        next(err);
      }
    });
    exports2.default = router;
  }
});

// backend/dist/app.js
var require_app = __commonJS({
  "backend/dist/app.js"(exports2) {
    "use strict";
    var __importDefault = exports2 && exports2.__importDefault || function(mod) {
      return mod && mod.__esModule ? mod : { "default": mod };
    };
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.createApp = createApp;
    var express_1 = __importDefault(require("express"));
    var cors_1 = __importDefault(require("cors"));
    var helmet_1 = __importDefault(require("helmet"));
    var env_1 = require_env();
    var client_1 = require_client();
    var rateLimit_1 = require_rateLimit();
    var errorHandler_1 = require_errorHandler();
    var routes_1 = __importDefault(require_routes());
    var routes_2 = __importDefault(require_routes2());
    var routes_3 = __importDefault(require_routes3());
    var routes_4 = __importDefault(require_routes4());
    var routes_5 = __importDefault(require_routes5());
    var routes_6 = __importDefault(require_routes6());
    var routes_7 = __importDefault(require_routes7());
    var routes_8 = __importDefault(require_routes8());
    var routes_9 = __importDefault(require_routes9());
    var routes_10 = __importDefault(require_routes10());
    var routes_11 = __importDefault(require_routes11());
    function createApp() {
      const app = (0, express_1.default)();
      app.set("trust proxy", 1);
      app.use((0, helmet_1.default)());
      app.use((0, cors_1.default)({
        origin: (origin, cb) => {
          if (!origin)
            return cb(null, true);
          if (env_1.env.corsAllowedOrigins === true)
            return cb(null, true);
          if (env_1.env.corsAllowedOrigins.includes(origin))
            return cb(null, true);
          return cb(null, false);
        },
        credentials: true
      }));
      app.use(express_1.default.json({ limit: "1mb" }));
      const apiLimiter = new rateLimit_1.SlidingWindowRateLimiter(env_1.env.rateLimitApiPerMin, 6e4);
      app.use("/api/v1", (0, rateLimit_1.rateLimitMiddleware)(apiLimiter, (req) => `api:${req.ip ?? "unknown"}`));
      app.get("/health", async (_req, res) => {
        let dbConnected = false;
        try {
          const db = (0, client_1.getDb)();
          await db.query("select 1");
          dbConnected = true;
        } catch {
          dbConnected = false;
        }
        res.status(dbConnected ? 200 : 503).json({
          ok: dbConnected,
          service: "hazribook-api"
        });
      });
      app.use("/api/v1", routes_1.default);
      app.use("/api/v1", routes_2.default);
      app.use("/api/v1", routes_3.default);
      app.use("/api/v1", routes_4.default);
      app.use("/api/v1", routes_5.default);
      app.use("/api/v1", routes_6.default);
      app.use("/api/v1", routes_7.default);
      app.use("/api/v1", routes_8.default);
      app.use("/api/v1", routes_9.default);
      app.use("/api/v1", routes_10.default);
      app.use("/api/v1", routes_11.default);
      app.use(errorHandler_1.notFoundHandler);
      app.use(errorHandler_1.errorHandler);
      return app;
    }
  }
});

// backend/dist/db/retention.js
var require_retention = __commonJS({
  "backend/dist/db/retention.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.twoYearsAgoISO = twoYearsAgoISO;
    exports2.purgeRecordsOlderThan2Years = purgeRecordsOlderThan2Years;
    exports2.maybeRunDailyRetention = maybeRunDailyRetention;
    var RETENTION_YEARS = 2;
    var DAY_MS = 24 * 60 * 60 * 1e3;
    var lastPurgeAt = 0;
    function twoYearsAgoISO() {
      const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1e3);
      ist.setUTCFullYear(ist.getUTCFullYear() - RETENTION_YEARS);
      return ist.toISOString().slice(0, 10);
    }
    async function purgeRecordsOlderThan2Years(db) {
      const cutoffDate = twoYearsAgoISO();
      const cutoffIso = new Date(Date.now() - RETENTION_YEARS * 365 * DAY_MS).toISOString();
      return db.transaction(async (tx) => {
        const att = await tx.query(`delete from attendance where work_date < $1::date`, [cutoffDate]);
        const wl = await tx.query(`delete from work_logs where work_date < $1::date`, [cutoffDate]);
        await tx.query(`update transactions t
       set reverses_txn_id = null
       where t.reverses_txn_id is not null
         and exists (
           select 1 from transactions old_t
           where old_t.id = t.reverses_txn_id and old_t.txn_date < $1::date
         )`, [cutoffDate]);
        const txn = await tx.query(`delete from transactions where txn_date < $1::date`, [cutoffDate]);
        const slines = await tx.query(`delete from settlement_lines
       where settlement_id in (select id from settlements where period_end < $1::date)`, [cutoffDate]);
        const settle = await tx.query(`delete from settlements s
       where s.period_end < $1::date
         and not exists (select 1 from attendance a where a.settlement_id = s.id)
         and not exists (select 1 from work_logs w where w.settlement_id = s.id)
         and not exists (select 1 from transactions t where t.settlement_id = s.id)`, [cutoffDate]);
        const exp = await tx.query(`delete from exports where created_at < $1::timestamptz`, [cutoffIso]);
        const aud = await tx.query(`delete from audit_log where created_at < $1::timestamptz`, [cutoffIso]);
        const chg = await tx.query(`delete from change_log where created_at < $1::timestamptz`, [cutoffIso]);
        const syn = await tx.query(`delete from sync_ops where created_at < $1::timestamptz`, [cutoffIso]);
        const idem = await tx.query(`delete from idempotency_keys where created_at < now() - interval '72 hours'`);
        const rl = await tx.query(`delete from rate_limit_buckets where updated_at < now() - interval '1 hour'`).catch(() => ({ rowCount: 0 }));
        const tok = await tx.query(`delete from refresh_tokens
       where expires_at < now() - interval '7 days'
          or (revoked_at is not null and revoked_at < now() - interval '30 days')`);
        const inv = await tx.query(`delete from invitations
       where expires_at < $1::timestamptz
          or (accepted_at is not null and accepted_at < $1::timestamptz)
          or (revoked_at is not null and revoked_at < $1::timestamptz)`, [cutoffIso]);
        return {
          cutoffDate,
          deleted: {
            attendance: att.rowCount,
            work_logs: wl.rowCount,
            transactions: txn.rowCount,
            settlement_lines: slines.rowCount,
            settlements: settle.rowCount,
            exports: exp.rowCount,
            audit_log: aud.rowCount,
            change_log: chg.rowCount,
            sync_ops: syn.rowCount,
            idempotency_keys: idem.rowCount,
            rate_limit_buckets: rl.rowCount,
            refresh_tokens: tok.rowCount,
            invitations: inv.rowCount
          }
        };
      });
    }
    async function maybeRunDailyRetention(db) {
      const now = Date.now();
      if (now - lastPurgeAt < DAY_MS)
        return;
      lastPurgeAt = now;
      try {
        await purgeRecordsOlderThan2Years(db);
      } catch (err) {
        lastPurgeAt = 0;
        console.error("[retention] 2-year cleanup failed:", err instanceof Error ? err.message : "unknown");
      }
    }
  }
});

// backend/dist/db/securitySchema.js
var require_securitySchema = __commonJS({
  "backend/dist/db/securitySchema.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.ensureSecuritySchema = ensureSecuritySchema;
    var done = false;
    async function ensureSecuritySchema(db) {
      if (done)
        return;
      try {
        await db.exec(`
      alter table users add column if not exists failed_pin_count int not null default 0;
      alter table users add column if not exists pin_locked_until timestamptz;
      alter table idempotency_keys add column if not exists request_hash text;

      create table if not exists recovery_codes (
        id uuid primary key,
        user_id uuid not null references users(id) on delete cascade,
        code_hash text not null,
        code_lookup text,
        used_at timestamptz,
        created_at timestamptz not null default now()
      );
      alter table recovery_codes add column if not exists code_lookup text;

      create table if not exists password_resets (
        id uuid primary key,
        user_id uuid not null references users(id) on delete cascade,
        code_hash text not null,
        code_lookup text,
        expires_at timestamptz not null,
        created_by uuid references users(id),
        used_at timestamptz,
        created_at timestamptz not null default now()
      );
      alter table password_resets add column if not exists code_lookup text;

      create table if not exists rate_limit_buckets (
        bucket_key text primary key,
        window_start timestamptz not null,
        count int not null default 0,
        updated_at timestamptz not null default now()
      );

      create unique index if not exists sync_ops_org_op_uq on sync_ops (org_id, op_id);
      create index if not exists idx_recovery_codes_lookup on recovery_codes (user_id, code_lookup) where used_at is null;
      create index if not exists idx_password_resets_lookup on password_resets (user_id, code_lookup) where used_at is null;
      create index if not exists idx_rate_limit_updated on rate_limit_buckets (updated_at);
    `);
        done = true;
      } catch (err) {
        console.warn("[security-schema] Auto-ensure skipped:", err instanceof Error ? err.message : "unknown");
      }
    }
  }
});

// backend/vercel-entry.ts
var vercel_entry_exports = {};
__export(vercel_entry_exports, {
  default: () => handler
});
module.exports = __toCommonJS(vercel_entry_exports);
var appPromise = null;
function resolveDbUrl() {
  return (process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_PRISMA_URL || process.env.POSTGRES_URL_NON_POOLING || "").trim();
}
async function getHandler() {
  const databaseUrl = resolveDbUrl();
  if (!databaseUrl) {
    return (req, res) => {
      res.setHeader("Content-Type", "application/json");
      const url = (req.url ?? "/").split("?")[0];
      if (url === "/health") {
        res.statusCode = 503;
        res.end(JSON.stringify({ ok: false, service: "hazribook-api" }));
        return;
      }
      res.statusCode = 503;
      res.end(
        JSON.stringify({
          error: {
            code: "DB_NOT_CONFIGURED",
            message: "Database not configured. Add DATABASE_URL in Vercel Environment Variables and redeploy."
          }
        })
      );
    };
  }
  const hasJwtSecret = Boolean(process.env.JWT_ACCESS_SECRET && process.env.JWT_ACCESS_SECRET.length >= 16);
  const hasEncKey = Boolean(process.env.FIELD_ENCRYPTION_KEY && process.env.FIELD_ENCRYPTION_KEY.length >= 16);
  if (!hasJwtSecret || !hasEncKey) {
    return (_req, res) => {
      res.setHeader("Content-Type", "application/json");
      res.statusCode = 503;
      res.end(
        JSON.stringify({
          error: {
            code: "CONFIG_ERROR",
            message: "Server security secrets (JWT_ACCESS_SECRET / FIELD_ENCRYPTION_KEY) are not configured properly."
          }
        })
      );
    };
  }
  if (!appPromise) {
    appPromise = (async () => {
      const { initDb } = await Promise.resolve().then(() => __toESM(require_client()));
      const { createApp } = await Promise.resolve().then(() => __toESM(require_app()));
      const { maybeRunDailyRetention } = await Promise.resolve().then(() => __toESM(require_retention()));
      const { ensureSecuritySchema } = await Promise.resolve().then(() => __toESM(require_securitySchema()));
      const db = await initDb();
      await ensureSecuritySchema(db);
      void maybeRunDailyRetention(db);
      return createApp();
    })();
  }
  return appPromise;
}
async function handler(req, res) {
  const app = await getHandler();
  return app(req, res);
}
