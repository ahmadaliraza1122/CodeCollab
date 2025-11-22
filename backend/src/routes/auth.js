const express = require('express');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { authRateLimit, validateInput } = require('../middleware/security');
const { generateTokens } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const authService = require('../services/authService');
const emailService = require('../services/emailService');
const logger = require('../services/loggerService');

const router = express.Router();

// Input validation schemas
const Joi = require('joi');

const registerSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(8).required(),
  firstName: Joi.string().min(2).max(50).required(),
  lastName: Joi.string().min(2).max(50).required(),
  acceptTerms: Joi.boolean().valid(true).required()
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required()
});

const forgotPasswordSchema = Joi.object({
  email: Joi.string().email().required()
});

const resetPasswordSchema = Joi.object({
  token: Joi.string().required(),
  password: Joi.string().min(8).required()
});

// Register new user
router.post('/register', authRateLimit, validateInput(registerSchema), asyncHandler(async (req, res) => {
  const { email, password, firstName, lastName } = req.validatedBody;

  // Check if user already exists
  const existingUser = await User.findOne({
    $or: [
      { email },
      { 'oauth.googleId': email },
      { 'oauth.githubId': email }
    ]
  });

  if (existingUser) {
    return res.status(400).json({
      success: false,
      error: 'User with this email already exists'
    });
  }

  // Create new user
  const user = new User({
    email,
    password,
    profile: {
      firstName,
      lastName
    },
    security: {
      emailVerificationToken: crypto.randomBytes(32).toString('hex')
    }
  });

  await user.save();

  // Generate tokens
  const { accessToken, refreshToken } = generateTokens(user._id);
  user.refreshTokens.push(refreshToken);
  await user.save();

  // Send verification email
  try {
    await emailService.sendVerificationEmail(email, user.security.emailVerificationToken);
  } catch (emailError) {
    logger.error('Failed to send verification email:', emailError);
  }

  // Update usage stats
  user.usage.projectsCreated = 0; // Initialize
  await user.save();

  logger.info('User registered successfully:', { userId: user._id, email });

  res.status(201).json({
    success: true,
    data: {
      user: {
        id: user._id,
        email: user.email,
        profile: user.profile,
        role: user.role,
        subscription: user.subscription,
        security: {
          emailVerified: user.security.emailVerified
        }
      },
      accessToken,
      refreshToken
    }
  });
}));

// Login user
router.post('/login', authRateLimit, validateInput(loginSchema), asyncHandler(async (req, res) => {
  const { email, password } = req.validatedBody;

  // Find user with password
  const user = await User.findByEmailOrOAuth(email);

  if (!user) {
    return res.status(401).json({
      success: false,
      error: 'Invalid email or password'
    });
  }

  // Check if account is locked
  if (user.security.isLocked) {
    return res.status(423).json({
      success: false,
      error: 'Account is temporarily locked due to too many failed attempts'
    });
  }

  // Check if account is suspended
  if (user.isSuspended) {
    return res.status(403).json({
      success: false,
      error: 'Account is suspended',
      reason: user.suspensionReason
    });
  }

  // Verify password
  const isPasswordValid = await user.comparePassword(password);

  if (!isPasswordValid) {
    await user.incLoginAttempts();
    return res.status(401).json({
      success: false,
      error: 'Invalid email or password'
    });
  }

  // Reset login attempts on successful login
  await user.resetLoginAttempts();

  // Generate tokens
  const { accessToken, refreshToken } = generateTokens(user._id);
  user.refreshTokens.push(refreshToken);
  await user.save();

  logger.info('User logged in successfully:', { userId: user._id, email });

  res.json({
    success: true,
    data: {
      user: {
        id: user._id,
        email: user.email,
        profile: user.profile,
        role: user.role,
        subscription: user.subscription,
        preferences: user.preferences,
        security: {
          emailVerified: user.security.emailVerified,
          twoFactorEnabled: user.security.twoFactorEnabled
        }
      },
      accessToken,
      refreshToken
    }
  });
}));

// OAuth login endpoints
router.post('/oauth/google', authRateLimit, asyncHandler(async (req, res) => {
  const { idToken } = req.body;

  if (!idToken) {
    return res.status(400).json({
      success: false,
      error: 'Google ID token is required'
    });
  }

  try {
    // Verify Google ID token
    const ticket = await authService.verifyGoogleToken(idToken);
    const payload = ticket.getPayload();

    if (!payload) {
      return res.status(401).json({
        success: false,
        error: 'Invalid Google token'
      });
    }

    const { email, given_name: firstName, family_name: lastName, picture: avatar } = payload;

    // Find or create user
    let user = await User.findOne({
      $or: [
        { email },
        { 'oauth.googleId': payload.sub }
      ]
    });

    if (!user) {
      // Create new user from Google data
      user = new User({
        email,
        profile: {
          firstName,
          lastName,
          avatar
        },
        oauth: {
          googleId: payload.sub
        },
        security: {
          emailVerified: true
        }
      });

      await user.save();
    } else {
      // Update existing user with Google data if needed
      if (!user.oauth.googleId) {
        user.oauth.googleId = payload.sub;
      }

      if (!user.profile.avatar && avatar) {
        user.profile.avatar = avatar;
      }

      user.security.emailVerified = true;
      await user.save();
    }

    // Generate tokens
    const { accessToken, refreshToken } = generateTokens(user._id);
    user.refreshTokens.push(refreshToken);
    await user.save();

    logger.info('User logged in via Google OAuth:', { userId: user._id, email });

    res.json({
      success: true,
      data: {
        user: {
          id: user._id,
          email: user.email,
          profile: user.profile,
          role: user.role,
          subscription: user.subscription,
          security: {
            emailVerified: user.security.emailVerified,
            twoFactorEnabled: user.security.twoFactorEnabled
          }
        },
        accessToken,
        refreshToken
      }
    });
  } catch (error) {
    logger.error('Google OAuth error:', error);
    res.status(401).json({
      success: false,
      error: 'Google authentication failed'
    });
  }
}));

router.post('/oauth/github', authRateLimit, asyncHandler(async (req, res) => {
  const { code } = req.body;

  if (!code) {
    return res.status(400).json({
      success: false,
      error: 'GitHub authorization code is required'
    });
  }

  try {
    // Exchange code for access token
    const tokenData = await authService.exchangeGithubCode(code);

    // Get user info from GitHub
    const githubUser = await authService.getGithubUser(tokenData.access_token);

    if (!githubUser) {
      return res.status(401).json({
        success: false,
        error: 'Failed to get GitHub user information'
      });
    }

    // Find or create user
    let user = await User.findOne({
      $or: [
        { email: githubUser.email },
        { 'oauth.githubId': githubUser.id.toString() }
      ]
    });

    if (!user) {
      // Create new user from GitHub data
      user = new User({
        email: githubUser.email,
        profile: {
          firstName: githubUser.name?.split(' ')[0] || githubUser.login,
          lastName: githubUser.name?.split(' ')[1] || '',
          avatar: githubUser.avatar_url
        },
        oauth: {
          githubId: githubUser.id.toString()
        },
        security: {
          emailVerified: true
        }
      });

      await user.save();
    } else {
      // Update existing user with GitHub data if needed
      if (!user.oauth.githubId) {
        user.oauth.githubId = githubUser.id.toString();
      }

      if (!user.profile.avatar && githubUser.avatar_url) {
        user.profile.avatar = githubUser.avatar_url;
      }

      user.security.emailVerified = true;
      await user.save();
    }

    // Generate tokens
    const { accessToken, refreshToken } = generateTokens(user._id);
    user.refreshTokens.push(refreshToken);
    await user.save();

    logger.info('User logged in via GitHub OAuth:', { userId: user._id, email: user.email });

    res.json({
      success: true,
      data: {
        user: {
          id: user._id,
          email: user.email,
          profile: user.profile,
          role: user.role,
          subscription: user.subscription,
          security: {
            emailVerified: user.security.emailVerified,
            twoFactorEnabled: user.security.twoFactorEnabled
          }
        },
        accessToken,
        refreshToken
      }
    });
  } catch (error) {
    logger.error('GitHub OAuth error:', error);
    res.status(401).json({
      success: false,
      error: 'GitHub authentication failed'
    });
  }
}));

// Refresh access token
router.post('/refresh', asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(401).json({
      success: false,
      error: 'Refresh token is required'
    });
  }

  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const user = await User.findById(decoded.userId);

    if (!user || !user.refreshTokens.includes(refreshToken)) {
      return res.status(401).json({
        success: false,
        error: 'Invalid refresh token'
      });
    }

    // Generate new tokens
    const { accessToken: newAccessToken, refreshToken: newRefreshToken } = generateTokens(user._id);

    // Remove old refresh token and add new one
    user.refreshTokens = user.refreshTokens.filter(t => t !== refreshToken);
    user.refreshTokens.push(newRefreshToken);
    await user.save();

    res.json({
      success: true,
      data: {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken
      }
    });
  } catch (error) {
    logger.error('Token refresh error:', error);
    res.status(401).json({
      success: false,
      error: 'Token refresh failed'
    });
  }
}));

// Logout user
router.post('/logout', asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (refreshToken) {
    try {
      const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
      const user = await User.findById(decoded.userId);

      if (user) {
        user.refreshTokens = user.refreshTokens.filter(t => t !== refreshToken);
        await user.save();
      }
    } catch (error) {
      // Token might be expired, that's okay for logout
      logger.warn('Logout with potentially invalid token:', error.message);
    }
  }

  res.json({
    success: true,
    message: 'Logged out successfully'
  });
}));

// Forgot password
router.post('/forgot-password', authRateLimit, validateInput(forgotPasswordSchema), asyncHandler(async (req, res) => {
  const { email } = req.validatedBody;

  const user = await User.findOne({ email });

  // Always return success to prevent email enumeration
  if (!user) {
    return res.json({
      success: true,
      message: 'If an account with that email exists, a password reset link has been sent'
    });
  }

  // Generate reset token
  const resetToken = crypto.randomBytes(32).toString('hex');
  const resetExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

  user.security.passwordResetToken = resetToken;
  user.security.passwordResetExpires = resetExpires;
  await user.save();

  // Send reset email
  try {
    await emailService.sendPasswordResetEmail(email, resetToken);
  } catch (emailError) {
    logger.error('Failed to send password reset email:', emailError);
  }

  res.json({
    success: true,
    message: 'If an account with that email exists, a password reset link has been sent'
  });
}));

// Reset password
router.post('/reset-password', validateInput(resetPasswordSchema), asyncHandler(async (req, res) => {
  const { token, password } = req.validatedBody;

  const user = await User.findOne({
    'security.passwordResetToken': token,
    'security.passwordResetExpires': { $gt: Date.now() }
  }).select('+security.passwordResetToken +security.passwordResetExpires');

  if (!user) {
    return res.status(400).json({
      success: false,
      error: 'Invalid or expired reset token'
    });
  }

  // Update password
  user.password = password;
  user.security.passwordResetToken = undefined;
  user.security.passwordResetExpires = undefined;

  // Clear all refresh tokens to force re-login
  user.refreshTokens = [];

  await user.save();

  logger.info('Password reset successfully:', { userId: user._id, email: user.email });

  res.json({
    success: true,
    message: 'Password reset successfully'
  });
}));

// Verify email
router.post('/verify-email', asyncHandler(async (req, res) => {
  const { token } = req.body;

  const user = await User.findOne({
    'security.emailVerificationToken': token
  });

  if (!user) {
    return res.status(400).json({
      success: false,
      error: 'Invalid verification token'
    });
  }

  user.security.emailVerified = true;
  user.security.emailVerificationToken = undefined;
  await user.save();

  logger.info('Email verified successfully:', { userId: user._id, email: user.email });

  res.json({
    success: true,
    message: 'Email verified successfully'
  });
}));

// Resend verification email
router.post('/resend-verification', authRateLimit, asyncHandler(async (req, res) => {
  const { email } = req.body;

  const user = await User.findOne({ email });

  if (!user) {
    return res.json({
      success: true,
      message: 'If an account with that email exists, a verification email has been sent'
    });
  }

  if (user.security.emailVerified) {
    return res.status(400).json({
      success: false,
      error: 'Email is already verified'
    });
  }

  const verificationToken = crypto.randomBytes(32).toString('hex');
  user.security.emailVerificationToken = verificationToken;
  await user.save();

  try {
    await emailService.sendVerificationEmail(email, verificationToken);
  } catch (emailError) {
    logger.error('Failed to resend verification email:', emailError);
  }

  res.json({
    success: true,
    message: 'If an account with that email exists, a verification email has been sent'
  });
}));

module.exports = router;