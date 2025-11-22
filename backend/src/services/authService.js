const { OAuth2Client } = require('google-auth-library');
const axios = require('axios');

// Initialize Google OAuth client
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Verify Google ID token
const verifyGoogleToken = async (idToken) => {
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID
    });
    return ticket;
  } catch (error) {
    throw new Error('Invalid Google ID token');
  }
};

// Exchange GitHub authorization code for access token
const exchangeGithubCode = async (code) => {
  try {
    const response = await axios.post('https://github.com/login/oauth/access_token', {
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code: code
    }, {
      headers: {
        Accept: 'application/json'
      }
    });

    return response.data;
  } catch (error) {
    throw new Error('Failed to exchange GitHub authorization code');
  }
};

// Get GitHub user information
const getGithubUser = async (accessToken) => {
  try {
    const response = await axios.get('https://api.github.com/user', {
      headers: {
        Authorization: `token ${accessToken}`,
        'User-Agent': 'CodeCollab'
      }
    });

    // Get user email if it's public
    let email = response.data.email;
    if (!email) {
      const emailResponse = await axios.get('https://api.github.com/user/emails', {
        headers: {
          Authorization: `token ${accessToken}`,
          'User-Agent': 'CodeCollab'
        }
      });

      const primaryEmail = emailResponse.data.find(e => e.primary && e.verified);
      email = primaryEmail ? primaryEmail.email : null;
    }

    return {
      id: response.data.id,
      login: response.data.login,
      name: response.data.name,
      email: email,
      avatar_url: response.data.avatar_url
    };
  } catch (error) {
    throw new Error('Failed to get GitHub user information');
  }
};

// Generate secure random token
const generateSecureToken = (length = 32) => {
  const crypto = require('crypto');
  return crypto.randomBytes(length).toString('hex');
};

// Password strength validation
const validatePasswordStrength = (password) => {
  const minLength = 8;
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasNumbers = /\d/.test(password);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);

  const issues = [];

  if (password.length < minLength) {
    issues.push(`Password must be at least ${minLength} characters long`);
  }

  if (!hasUpperCase) {
    issues.push('Password must contain at least one uppercase letter');
  }

  if (!hasLowerCase) {
    issues.push('Password must contain at least one lowercase letter');
  }

  if (!hasNumbers) {
    issues.push('Password must contain at least one number');
  }

  if (!hasSpecialChar) {
    issues.push('Password must contain at least one special character');
  }

  return {
    isValid: issues.length === 0,
    issues,
    strength: calculatePasswordStrength(password)
  };
};

// Calculate password strength (0-4)
const calculatePasswordStrength = (password) => {
  let strength = 0;

  if (password.length >= 8) strength++;
  if (password.length >= 12) strength++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) strength++;
  if (/\d/.test(password)) strength++;
  if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) strength++;

  return Math.min(strength, 4);
};

// Rate limiting helper
const checkRateLimit = async (key, maxAttempts = 5, windowMs = 15 * 60 * 1000) => {
  const redis = require('../services/redisService');

  try {
    const current = await redis.incr(key);

    if (current === 1) {
      await redis.expire(key, Math.ceil(windowMs / 1000));
    }

    return {
      allowed: current <= maxAttempts,
      remaining: Math.max(0, maxAttempts - current),
      resetTime: await redis.ttl(key)
    };
  } catch (error) {
    // If Redis is not available, allow the request
    return {
      allowed: true,
      remaining: maxAttempts - 1,
      resetTime: 0
    };
  }
};

// Two-factor authentication helpers
const generateTOTPSecret = () => {
  const speakeasy = require('speakeasy');
  return speakeasy.generateSecret({
    name: process.env.APP_NAME || 'CodeCollab',
    issuer: process.env.APP_NAME || 'CodeCollab'
  });
};

const verifyTOTPToken = (token, secret) => {
  const speakeasy = require('speakeasy');
  return speakeasy.totp.verify({
    secret,
    encoding: 'base32',
    token,
    window: 2 // Allow 2 windows before and after
  });
};

const generateBackupCodes = (count = 10) => {
  const crypto = require('crypto');
  const codes = [];

  for (let i = 0; i < count; i++) {
    codes.push(crypto.randomBytes(4).toString('hex').toUpperCase());
  }

  return codes;
};

// Session management
const createSession = async (userId, deviceInfo) => {
  const crypto = require('crypto');
  const Session = require('../models/Session');

  const session = new Session({
    userId,
    sessionId: crypto.randomBytes(32).toString('hex'),
    deviceInfo,
    createdAt: new Date(),
    lastActivity: new Date()
  });

  await session.save();
  return session;
};

const invalidateSession = async (sessionId) => {
  const Session = require('../models/Session');
  await Session.deleteOne({ sessionId });
};

const invalidateAllSessions = async (userId) => {
  const Session = require('../models/Session');
  await Session.deleteMany({ userId });
};

const updateSessionActivity = async (sessionId) => {
  const Session = require('../models/Session');
  await Session.updateOne(
    { sessionId },
    { lastActivity: new Date() }
  );
};

// Security utilities
const detectSuspiciousActivity = async (req, user) => {
  const suspicious = [];

  // Check for multiple concurrent sessions from different IPs
  const Session = require('../models/Session');
  const recentSessions = await Session.find({
    userId: user._id,
    lastActivity: { $gte: new Date(Date.now() - 60 * 60 * 1000) } // Last hour
  });

  const uniqueIPs = [...new Set(recentSessions.map(s => s.deviceInfo.ip))];
  if (uniqueIPs.length > 3) {
    suspicious.push('Multiple concurrent sessions from different IPs');
  }

  // Check for login from unusual geographic location
  const geoip = require('geoip-lite');
  const location = geoip.lookup(req.ip);

  if (location && user.security.lastLoginLocation) {
    const distance = calculateDistance(
      user.security.lastLoginLocation,
      { lat: location.ll[0], lon: location.ll[1] }
    );

    // If login is from more than 1000km away in less than 1 hour
    if (distance > 1000 &&
        user.security.lastLogin &&
        Date.now() - user.security.lastLogin.getTime() < 60 * 60 * 1000) {
      suspicious.push('Login from unusual geographic location');
    }
  }

  return suspicious;
};

const calculateDistance = (loc1, loc2) => {
  const R = 6371; // Earth's radius in km
  const dLat = (loc2.lat - loc1.lat) * Math.PI / 180;
  const dLon = (loc2.lon - loc1.lon) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(loc1.lat * Math.PI / 180) * Math.cos(loc2.lat * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
};

module.exports = {
  verifyGoogleToken,
  exchangeGithubCode,
  getGithubUser,
  generateSecureToken,
  validatePasswordStrength,
  calculatePasswordStrength,
  checkRateLimit,
  generateTOTPSecret,
  verifyTOTPToken,
  generateBackupCodes,
  createSession,
  invalidateSession,
  invalidateAllSessions,
  updateSessionActivity,
  detectSuspiciousActivity
};