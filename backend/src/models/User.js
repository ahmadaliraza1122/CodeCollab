const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
  },
  password: {
    type: String,
    required: function() {
      return !this.googleId && !this.githubId; // Password not required for OAuth users
    },
    minlength: [8, 'Password must be at least 8 characters long'],
    select: false // Don't include password in queries by default
  },
  profile: {
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
      maxlength: [50, 'First name cannot exceed 50 characters']
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true,
      maxlength: [50, 'Last name cannot exceed 50 characters']
    },
    avatar: {
      type: String,
      default: null
    },
    bio: {
      type: String,
      maxlength: [500, 'Bio cannot exceed 500 characters'],
      default: ''
    },
    location: {
      type: String,
      maxlength: [100, 'Location cannot exceed 100 characters'],
      default: ''
    },
    website: {
      type: String,
      validate: {
        validator: function(v) {
          return !v || /^https?:\/\/.+/.test(v);
        },
        message: 'Please enter a valid website URL'
      },
      default: ''
    }
  },
  role: {
    type: String,
    enum: ['user', 'educator', 'premium', 'admin'],
    default: 'user'
  },
  subscription: {
    tier: {
      type: String,
      enum: ['free', 'premium', 'institutional'],
      default: 'free'
    },
    status: {
      type: String,
      enum: ['active', 'cancelled', 'expired', 'trial'],
      default: 'active'
    },
    startDate: {
      type: Date,
      default: null
    },
    endDate: {
      type: Date,
      default: null
    },
    stripeCustomerId: {
      type: String,
      default: null
    },
    paypalSubscriptionId: {
      type: String,
      default: null
    }
  },
  oauth: {
    googleId: {
      type: String,
      sparse: true
    },
    githubId: {
      type: String,
      sparse: true
    }
  },
  security: {
    emailVerified: {
      type: Boolean,
      default: false
    },
    emailVerificationToken: {
      type: String,
      select: false
    },
    passwordResetToken: {
      type: String,
      select: false
    },
    passwordResetExpires: {
      type: Date,
      select: false
    },
    twoFactorEnabled: {
      type: Boolean,
      default: false
    },
    twoFactorSecret: {
      type: String,
      select: false
    },
    backupCodes: [{
      code: String,
      used: { type: Boolean, default: false }
    }],
    lastLogin: {
      type: Date,
      default: null
    },
    loginAttempts: {
      type: Number,
      default: 0
    },
    lockUntil: {
      type: Date,
      default: null
    }
  },
  preferences: {
    theme: {
      type: String,
      enum: ['light', 'dark', 'high-contrast'],
      default: 'dark'
    },
    language: {
      type: String,
      default: 'en'
    },
    timezone: {
      type: String,
      default: 'UTC'
    },
    editor: {
      fontSize: {
        type: Number,
        min: 12,
        max: 24,
        default: 14
      },
      tabSize: {
        type: Number,
        min: 2,
        max: 8,
        default: 4
      },
      wordWrap: {
        type: Boolean,
        default: true
      },
      minimap: {
        type: Boolean,
        default: true
      },
      lineNumbers: {
        type: Boolean,
        default: true
      }
    },
    notifications: {
      email: {
        enabled: { type: Boolean, default: true },
        mentions: { type: Boolean, default: true },
      projectInvites: { type: Boolean, default: true },
        security: { type: Boolean, default: true },
        updates: { type: Boolean, default: false }
      },
      push: {
        enabled: { type: Boolean, default: true },
        mentions: { type: Boolean, default: true },
        projectInvites: { type: Boolean, default: true }
      }
    }
  },
  usage: {
    projectsCreated: {
      type: Number,
      default: 0
    },
    filesCreated: {
      type: Number,
      default: 0
    },
    codeExecutions: {
      type: Number,
      default: 0
    },
    collaborationSessions: {
      type: Number,
      default: 0
    },
    storageUsed: {
      type: Number,
      default: 0 // in bytes
    }
  },
  refreshTokens: [{
    type: String,
    select: false
  }],
  isActive: {
    type: Boolean,
    default: true
  },
  isSuspended: {
    type: Boolean,
    default: false
  },
  suspensionReason: {
    type: String,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for full name
userSchema.virtual('profile.fullName').get(function() {
  return `${this.profile.firstName} ${this.profile.lastName}`;
});

// Virtual for checking if account is locked
userSchema.virtual('security.isLocked').get(function() {
  return !!(this.security.lockUntil && this.security.lockUntil > Date.now());
});

// Indexes for performance
userSchema.index({ email: 1 });
userSchema.index({ 'oauth.googleId': 1 });
userSchema.index({ 'oauth.githubId': 1 });
userSchema.index({ role: 1 });
userSchema.index({ 'subscription.tier': 1 });
userSchema.index({ createdAt: 1 });

// Password hashing middleware
userSchema.pre('save', async function(next) {
  // Only run this function if password was actually modified
  if (!this.isModified('password')) return next();

  // Hash the password with cost of 12
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Update password reset fields
userSchema.pre('save', function(next) {
  if (this.isModified('password')) {
    // Clear password reset fields when password is changed
    this.security.passwordResetToken = undefined;
    this.security.passwordResetExpires = undefined;
  }
  next();
});

// Instance method to check password
userSchema.methods.comparePassword = async function(candidatePassword) {
  if (!this.password) {
    return false;
  }
  return await bcrypt.compare(candidatePassword, this.password);
};

// Instance method to increment login attempts
userSchema.methods.incLoginAttempts = async function() {
  // If we have a previous lock that has expired, restart at 1
  if (this.security.lockUntil && this.security.lockUntil < Date.now()) {
    return this.updateOne({
      $unset: { 'security.lockUntil': 1 },
      $set: { 'security.loginAttempts': 1 }
    });
  }

  const updates = { $inc: { 'security.loginAttempts': 1 } };

  // Lock account after 5 attempts for 2 hours
  if (this.security.loginAttempts + 1 >= 5 && !this.security.isLocked) {
    updates.$set = { 'security.lockUntil': Date.now() + 2 * 60 * 60 * 1000 }; // 2 hours
  }

  return this.updateOne(updates);
};

// Instance method to reset login attempts
userSchema.methods.resetLoginAttempts = async function() {
  return this.updateOne({
    $unset: {
      'security.loginAttempts': 1,
      'security.lockUntil': 1
    },
    $set: { 'security.lastLogin': Date.now() }
  });
};

// Static method to find by email or OAuth ID
userSchema.statics.findByEmailOrOAuth = function(identifier) {
  return this.findOne({
    $or: [
      { email: identifier },
      { 'oauth.googleId': identifier },
      { 'oauth.githubId': identifier }
    ]
  }).select('+password');
};

module.exports = mongoose.model('User', userSchema);