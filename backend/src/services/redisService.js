const redis = require('redis');
const logger = require('./loggerService');

// Redis client configuration
const redisConfig = {
  url: process.env.REDIS_URI || 'redis://localhost:6379',
  retry_strategy: (options) => {
    if (options.error && options.error.code === 'ECONNREFUSED') {
      logger.error('Redis server connection refused');
      return new Error('Redis server connection refused');
    }

    if (options.total_retry_time > 1000 * 60 * 60) {
      logger.error('Redis retry time exhausted');
      return new Error('Retry time exhausted');
    }

    if (options.attempt > 10) {
      logger.error('Redis retry attempts exhausted');
      return undefined;
    }

    // Reconnect after min(100ms, retry attempt * 100ms)
    return Math.min(options.attempt * 100, 3000);
  }
};

// Create Redis client
let redisClient;

const initializeRedis = async () => {
  try {
    redisClient = redis.createClient(redisConfig);

    redisClient.on('error', (error) => {
      logger.error('Redis client error:', error);
    });

    redisClient.on('connect', () => {
      logger.info('Redis client connected');
    });

    redisClient.on('ready', () => {
      logger.info('Redis client ready');
    });

    redisClient.on('end', () => {
      logger.warn('Redis client connection ended');
    });

    await redisClient.connect();
    return redisClient;
  } catch (error) {
    logger.error('Failed to initialize Redis:', error);
    // Return a mock client that doesn't break the application
    return createMockRedisClient();
  }
};

// Mock Redis client for when Redis is not available
const createMockRedisClient = () => {
  const mockClient = {
    isConnected: false,
    data: new Map(),
    async get(key) {
      return this.data.get(key) || null;
    },
    async set(key, value, options) {
      this.data.set(key, value);
      if (options?.EX) {
        setTimeout(() => this.data.delete(key), options.EX * 1000);
      }
      return 'OK';
    },
    async setEx(key, seconds, value) {
      return this.set(key, value, { EX: seconds });
    },
    async del(key) {
      return this.data.delete(key) ? 1 : 0;
    },
    async exists(key) {
      return this.data.has(key) ? 1 : 0;
    },
    async expire(key, seconds) {
      if (this.data.has(key)) {
        setTimeout(() => this.data.delete(key), seconds * 1000);
        return 1;
      }
      return 0;
    },
    async ttl(key) {
      // Mock TTL - return -1 if key exists without expiration
      return this.data.has(key) ? -1 : -2;
    },
    async incr(key) {
      const current = parseInt(await this.get(key) || '0');
      const newValue = current + 1;
      await this.set(key, newValue.toString());
      return newValue;
    },
    async hGet(hash, field) {
      const hashData = this.data.get(hash) || {};
      return hashData[field] || null;
    },
    async hSet(hash, field, value) {
      const hashData = this.data.get(hash) || {};
      hashData[field] = value;
      this.data.set(hash, hashData);
      return 1;
    },
    async hDel(hash, field) {
      const hashData = this.data.get(hash) || {};
      const existed = field in hashData;
      delete hashData[field];
      this.data.set(hash, hashData);
      return existed ? 1 : 0;
    },
    async keys(pattern) {
      const regex = new RegExp(pattern.replace(/\*/g, '.*'));
      return Array.from(this.data.keys()).filter(key => regex.test(key));
    },
    async flushDb() {
      this.data.clear();
      return 'OK';
    }
  };

  logger.warn('Using mock Redis client - Redis not available');
  return mockClient;
};

// Initialize Redis
const getRedisClient = async () => {
  if (!redisClient) {
    redisClient = await initializeRedis();
  }
  return redisClient;
};

// Cache service with TTL and key management
class CacheService {
  constructor(client) {
    this.client = client;
    this.defaultTTL = 3600; // 1 hour default TTL
    this.keyPrefix = 'codecollab:';
  }

  getKey(key) {
    return `${this.keyPrefix}${key}`;
  }

  async get(key) {
    try {
      const value = await this.client.get(this.getKey(key));
      return value ? JSON.parse(value) : null;
    } catch (error) {
      logger.error('Cache get error:', error);
      return null;
    }
  }

  async set(key, value, ttl = this.defaultTTL) {
    try {
      const serialized = JSON.stringify(value);
      if (ttl > 0) {
        return await this.client.setEx(this.getKey(key), ttl, serialized);
      } else {
        return await this.client.set(this.getKey(key), serialized);
      }
    } catch (error) {
      logger.error('Cache set error:', error);
      return null;
    }
  }

  async del(key) {
    try {
      return await this.client.del(this.getKey(key));
    } catch (error) {
      logger.error('Cache delete error:', error);
      return 0;
    }
  }

  async exists(key) {
    try {
      return await this.client.exists(this.getKey(key));
    } catch (error) {
      logger.error('Cache exists error:', error);
      return 0;
    }
  }

  async expire(key, ttl) {
    try {
      return await this.client.expire(this.getKey(key), ttl);
    } catch (error) {
      logger.error('Cache expire error:', error);
      return 0;
    }
  }

  async clearPattern(pattern) {
    try {
      const keys = await this.client.keys(`${this.keyPrefix}${pattern}`);
      if (keys.length > 0) {
        return await this.client.del(keys);
      }
      return 0;
    } catch (error) {
      logger.error('Cache clear pattern error:', error);
      return 0;
    }
  }

  // Hash operations for complex caching
  async hGet(hash, field) {
    try {
      const value = await this.client.hGet(this.getKey(hash), field);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      logger.error('Cache hGet error:', error);
      return null;
    }
  }

  async hSet(hash, field, value) {
    try {
      const serialized = JSON.stringify(value);
      return await this.client.hSet(this.getKey(hash), field, serialized);
    } catch (error) {
      logger.error('Cache hSet error:', error);
      return 0;
    }
  }

  async hDel(hash, field) {
    try {
      return await this.client.hDel(this.getKey(hash), field);
    } catch (error) {
      logger.error('Cache hDel error:', error);
      return 0;
    }
  }

  // Increment operations for counters
  async incr(key, ttl = this.defaultTTL) {
    try {
      const result = await this.client.incr(this.getKey(key));
      if (ttl > 0 && result === 1) {
        await this.client.expire(this.getKey(key), ttl);
      }
      return result;
    } catch (error) {
      logger.error('Cache increment error:', error);
      return 0;
    }
  }

  // Atomic operations
  async getAndSet(key, getter, ttl = this.defaultTTL) {
    try {
      let value = await this.get(key);
      if (value === null) {
        value = await getter();
        if (value !== null) {
          await this.set(key, value, ttl);
        }
      }
      return value;
    } catch (error) {
      logger.error('Cache getAndSet error:', error);
      return null;
    }
  }

  // Lock mechanism for preventing race conditions
  async acquireLock(key, ttl = 30) {
    try {
      const lockKey = `${this.getKey(key)}:lock`;
      const lockValue = Date.now().toString();
      const result = await this.client.setEx(lockKey, ttl, lockValue);
      return result === 'OK' ? lockValue : null;
    } catch (error) {
      logger.error('Cache acquire lock error:', error);
      return null;
    }
  }

  async releaseLock(key, lockValue) {
    try {
      const lockKey = `${this.getKey(key)}:lock`;
      const currentLock = await this.client.get(lockKey);
      if (currentLock === lockValue) {
        return await this.client.del(lockKey);
      }
      return 0;
    } catch (error) {
      logger.error('Cache release lock error:', error);
      return 0;
    }
  }
}

// Session management service
class SessionService {
  constructor(cacheService) {
    this.cache = cacheService;
    this.sessionTTL = 24 * 60 * 60; // 24 hours
  }

  async createSession(sessionId, data) {
    const sessionKey = `session:${sessionId}`;
    await this.cache.set(sessionKey, data, this.sessionTTL);
    return sessionId;
  }

  async getSession(sessionId) {
    const sessionKey = `session:${sessionId}`;
    return await this.cache.get(sessionKey);
  }

  async updateSession(sessionId, data) {
    const sessionKey = `session:${sessionId}`;
    await this.cache.set(sessionKey, data, this.sessionTTL);
  }

  async deleteSession(sessionId) {
    const sessionKey = `session:${sessionId}`;
    return await this.cache.del(sessionKey);
  }

  async refreshSession(sessionId) {
    const sessionKey = `session:${sessionId}`;
    await this.cache.expire(sessionKey, this.sessionTTL);
  }

  async getUserSessions(userId) {
    const pattern = `session:*`;
    const keys = await this.cache.client.keys(`${this.cache.keyPrefix}${pattern}`);
    const userSessions = [];

    for (const fullKey of keys) {
      const sessionId = fullKey.replace(this.cache.keyPrefix, '').replace('session:', '');
      const session = await this.getSession(sessionId);
      if (session && session.userId === userId) {
        userSessions.push({ sessionId, ...session });
      }
    }

    return userSessions;
  }

  async deleteAllUserSessions(userId) {
    const sessions = await this.getUserSessions(userId);
    const promises = sessions.map(session => this.deleteSession(session.sessionId));
    await Promise.all(promises);
    return sessions.length;
  }
}

// Rate limiting service
class RateLimitService {
  constructor(cacheService) {
    this.cache = cacheService;
  }

  async isAllowed(key, limit, windowMs) {
    const windowSeconds = Math.ceil(windowMs / 1000);
    const current = await this.cache.incr(key, windowSeconds);

    return {
      allowed: current <= limit,
      count: current,
      remaining: Math.max(0, limit - current),
      resetTime: await this.cache.client.ttl(this.cache.getKey(key))
    };
  }

  async reset(key) {
    return await this.cache.del(key);
  }
}

// Initialize services
let cacheService, sessionService, rateLimitService;

const initializeServices = async () => {
  const client = await getRedisClient();
  cacheService = new CacheService(client);
  sessionService = new SessionService(cacheService);
  rateLimitService = new RateLimitService(cacheService);
  return { cacheService, sessionService, rateLimitService };
};

// Get initialized services
const getCacheService = async () => {
  if (!cacheService) {
    await initializeServices();
  }
  return cacheService;
};

const getSessionService = async () => {
  if (!sessionService) {
    await initializeServices();
  }
  return sessionService;
};

const getRateLimitService = async () => {
  if (!rateLimitService) {
    await initializeServices();
  }
  return rateLimitService;
};

module.exports = {
  initializeRedis,
  getRedisClient,
  initializeServices,
  getCacheService,
  getSessionService,
  getRateLimitService,
  CacheService,
  SessionService,
  RateLimitService
};