const xss = require('xss');
const rateLimit = require('express-rate-limit');
const logger = require('../services/loggerService');

// Custom XSS protection middleware
const sanitizeInput = (req, res, next) => {
  if (req.body) {
    Object.keys(req.body).forEach(key => {
      if (typeof req.body[key] === 'string') {
        req.body[key] = xss(req.body[key], {
          whiteList: {},
          stripIgnoreTag: true,
          stripIgnoreTagBody: ['script']
        });
      }
    });
  }

  if (req.query) {
    Object.keys(req.query).forEach(key => {
      if (typeof req.query[key] === 'string') {
        req.query[key] = xss(req.query[key]);
      }
    });
  }

  next();
};

// Rate limiting for specific endpoints
const createRateLimit = (options) => {
  return rateLimit({
    windowMs: options.windowMs || 15 * 60 * 1000, // 15 minutes default
    max: options.max || 100,
    message: {
      success: false,
      error: options.message || 'Too many requests, please try again later'
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      logger.warn(`Rate limit exceeded for IP: ${req.ip}, path: ${req.path}`);
      res.status(429).json({
        success: false,
        error: options.message || 'Too many requests, please try again later',
        retryAfter: Math.round(options.windowMs / 1000)
      });
    }
  });
};

// Specific rate limiters
const authRateLimit = createRateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  message: 'Too many authentication attempts, please try again later'
});

const executionRateLimit = createRateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10,
  message: 'Code execution rate limit exceeded, please wait before trying again'
});

const uploadRateLimit = createRateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 5,
  message: 'Upload rate limit exceeded, please wait before uploading more files'
});

const apiRateLimit = createRateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000,
  message: 'API rate limit exceeded, please try again later'
});

// Input validation middleware
const validateInput = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body);

    if (error) {
      logger.warn('Input validation failed:', {
        error: error.details[0].message,
        path: req.path,
        ip: req.ip
      });

      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: error.details.map(detail => detail.message)
      });
    }

    req.validatedBody = value;
    next();
  };
};

// File upload validation
const validateFileUpload = (req, res, next) => {
  const file = req.file;

  if (!file) {
    return res.status(400).json({
      success: false,
      error: 'No file provided'
    });
  }

  // File size validation (10MB max)
  const maxSize = 10 * 1024 * 1024;
  if (file.size > maxSize) {
    return res.status(400).json({
      success: false,
      error: 'File size exceeds 10MB limit'
    });
  }

  // File type validation
  const allowedTypes = [
    'text/plain',
    'text/html',
    'text/css',
    'text/javascript',
    'application/javascript',
    'application/json',
    'application/xml',
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/svg+xml'
  ];

  if (!allowedTypes.includes(file.mimetype) && !file.mimetype.startsWith('text/')) {
    return res.status(400).json({
      success: false,
      error: 'File type not allowed'
    });
  }

  // Check for malicious content in text files
  if (file.mimetype.startsWith('text/') || file.mimetype === 'application/json') {
    const content = file.buffer.toString('utf-8', 0, 1024); // Check first 1KB

    // Basic patterns for potentially malicious content
    const maliciousPatterns = [
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
      /javascript:/gi,
      /on\w+\s*=/gi,
      /<iframe\b[^>]*>/gi,
      /<object\b[^>]*>/gi,
      /<embed\b[^>]*>/gi
    ];

    for (const pattern of maliciousPatterns) {
      if (pattern.test(content)) {
        logger.warn('Potentially malicious file upload blocked:', {
          filename: file.originalname,
          mimetype: file.mimetype,
          ip: req.ip
        });

        return res.status(400).json({
          success: false,
          error: 'File contains potentially malicious content'
        });
      }
    }
  }

  next();
};

// Content Security Policy helper
const cspMiddleware = (req, res, next) => {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; " +
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
    "style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data: https:; " +
    "font-src 'self' data:; " +
    "connect-src 'self' ws: wss:; " +
    "frame-src 'self'; " +
    "object-src 'none'; " +
    "base-uri 'self'; " +
    "form-action 'self';"
  );
  next();
};

// Security headers
const securityHeaders = (req, res, next) => {
  // Prevent MIME type sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');

  // Prevent clickjacking
  res.setHeader('X-Frame-Options', 'DENY');

  // Enable XSS protection
  res.setHeader('X-XSS-Protection', '1; mode=block');

  // Referrer policy
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Strict transport security (only in production)
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  next();
};

// Request logging for security monitoring
const securityLogger = (req, res, next) => {
  const startTime = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - startTime;

    // Log suspicious activities
    if (res.statusCode >= 400 || req.path.includes('auth') || req.path.includes('admin')) {
      logger.info('Security-relevant request:', {
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        duration,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        userId: req.user ? req.user._id : 'anonymous'
      });
    }
  });

  next();
};

module.exports = {
  sanitizeInput,
  authRateLimit,
  executionRateLimit,
  uploadRateLimit,
  apiRateLimit,
  validateInput,
  validateFileUpload,
  cspMiddleware,
  securityHeaders,
  securityLogger
};