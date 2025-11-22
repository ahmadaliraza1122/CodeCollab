const winston = require('winston');
const path = require('path');

// Define log levels
const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4
};

// Define colors for each level
const colors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'white'
};

winston.addColors(colors);

// Define format for logs
const format = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }),
  winston.format.colorize({ all: true }),
  winston.format.printf(
    (info) => `${info.timestamp} ${info.level}: ${info.message}` +
    (info.splat !== undefined ? `${info.splat}` : '') +
    (info.stack !== undefined ? `\n${info.stack}` : '')
  )
);

// Define which transports the logger must use
const transports = [
  // Console transport
  new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    )
  }),

  // File transport for errors
  new winston.transports.File({
    filename: path.join(process.cwd(), 'logs', 'error.log'),
    level: 'error',
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.json()
    )
  }),

  // File transport for all logs
  new winston.transports.File({
    filename: path.join(process.cwd(), 'logs', 'combined.log'),
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.json()
    )
  })
];

// Create the logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  levels,
  format,
  transports,
  exitOnError: false
});

// Security event logging
const securityLogger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({
      filename: path.join(process.cwd(), 'logs', 'security.log')
    })
  ]
});

// Performance logging
const performanceLogger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({
      filename: path.join(process.cwd(), 'logs', 'performance.log')
    })
  ]
});

// Audit logging
const auditLogger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({
      filename: path.join(process.cwd(), 'logs', 'audit.log')
    })
  ]
});

// Helper functions for structured logging
const logSecurityEvent = (event, details) => {
  securityLogger.info({
    event,
    details,
    timestamp: new Date().toISOString()
  });
};

const logPerformanceMetric = (metric, value, details = {}) => {
  performanceLogger.info({
    metric,
    value,
    details,
    timestamp: new Date().toISOString()
  });
};

const logAuditEvent = (action, userId, details = {}) => {
  auditLogger.info({
    action,
    userId,
    details,
    timestamp: new Date().toISOString()
  });
};

// Request logging middleware
const requestLogger = (req, res, next) => {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    const { method, originalUrl, ip } = req;
    const { statusCode } = res;

    logger.http(`${method} ${originalUrl} ${statusCode} - ${duration}ms - ${ip}`, {
      method,
      url: originalUrl,
      statusCode,
      duration,
      ip,
      userAgent: req.get('User-Agent'),
      userId: req.user?.id
    });

    // Log slow requests
    if (duration > 1000) {
      logPerformanceMetric('slow_request', duration, {
        method,
        url: originalUrl,
        statusCode,
        ip
      });
    }
  });

  next();
};

// Error logging helper
const logError = (error, context = {}) => {
  logger.error(error.message, {
    stack: error.stack,
    ...context
  });
};

// Create logs directory if it doesn't exist
const fs = require('fs');
const logsDir = path.join(process.cwd(), 'logs');

if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

// Log file rotation (daily)
const dailyRotateFile = require('winston-daily-rotate-file');

// Add rotating file transports for production
if (process.env.NODE_ENV === 'production') {
  // Rotate error logs
  logger.add(new dailyRotateFile({
    filename: path.join(logsDir, 'error-%DATE%.log'),
    datePattern: 'YYYY-MM-DD',
    level: 'error',
    maxSize: '20m',
    maxFiles: '14d'
  }));

  // Rotate combined logs
  logger.add(new dailyRotateFile({
    filename: path.join(logsDir, 'combined-%DATE%.log'),
    datePattern: 'YYYY-MM-DD',
    maxSize: '20m',
    maxFiles: '14d'
  }));

  // Rotate security logs
  securityLogger.add(new dailyRotateFile({
    filename: path.join(logsDir, 'security-%DATE%.log'),
    datePattern: 'YYYY-MM-DD',
    maxSize: '20m',
    maxFiles: '90d' // Keep security logs longer
  }));

  // Rotate performance logs
  performanceLogger.add(new dailyRotateFile({
    filename: path.join(logsDir, 'performance-%DATE%.log'),
    datePattern: 'YYYY-MM-DD',
    maxSize: '20m',
    maxFiles: '30d'
  }));

  // Rotate audit logs
  auditLogger.add(new dailyRotateFile({
    filename: path.join(logsDir, 'audit-%DATE%.log'),
    datePattern: 'YYYY-MM-DD',
    maxSize: '20m',
    maxFiles: '365d' // Keep audit logs for a year
  }));
}

// Stream for Morgan HTTP logger
const stream = {
  write: (message) => {
    logger.http(message.trim());
  }
};

// Performance monitoring
const startTimer = (label) => {
  const start = process.hrtime.bigint();
  return {
    end: () => {
      const end = process.hrtime.bigint();
      const duration = Number(end - start) / 1000000; // Convert to milliseconds
      logPerformanceMetric(label, duration);
      return duration;
    }
  };
};

// Rate limiting monitoring
const logRateLimitEvent = (req, res, next) => {
  const originalRateLimit = res.rateLimit;

  res.rateLimit = (limit) => {
    logSecurityEvent('rate_limit_exceeded', {
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      endpoint: req.path,
      limit,
      userId: req.user?.id
    });

    if (originalRateLimit) {
      return originalRateLimit(limit);
    }
  };

  next();
};

// Development vs Production configurations
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.simple()
  }));
}

module.exports = {
  logger,
  logSecurityEvent,
  logPerformanceMetric,
  logAuditEvent,
  requestLogger,
  logError,
  stream,
  startTimer,
  logRateLimitEvent
};