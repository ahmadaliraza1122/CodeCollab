const mongoose = require('mongoose');

const fileSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: [255, 'File name cannot exceed 255 characters']
  },
  path: {
    type: String,
    required: true
  },
  content: {
    type: String,
    default: ''
  },
  size: {
    type: Number,
    default: 0,
    min: 0
  },
  type: {
    type: String,
    enum: ['file', 'folder'],
    required: true
  },
  mimeType: {
    type: String,
    default: 'text/plain'
  },
  language: {
    type: String,
    default: null
  },
  encoding: {
    type: String,
    default: 'utf8'
  },
  parentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'File',
    default: null
  },
  isDeleted: {
    type: Boolean,
    default: false
  },
  deletedAt: {
    type: Date,
    default: null
  },
  version: {
    type: Number,
    default: 1
  },
  hash: {
    type: String,
    default: null
  },
  lastModified: {
    type: Date,
    default: Date.now
  },
  lastModifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  permissions: {
    read: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }],
    write: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }],
    execute: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }]
  }
}, {
  timestamps: true
});

const collaboratorSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  role: {
    type: String,
    enum: ['owner', 'editor', 'commenter', 'viewer'],
    required: true
  },
  permissions: {
    read: {
      type: Boolean,
      default: true
    },
    write: {
      type: Boolean,
      default: false
    },
    delete: {
      type: Boolean,
      default: false
    },
    share: {
      type: Boolean,
      default: false
    },
    execute: {
      type: Boolean,
      default: false
    },
    manageCollaborators: {
      type: Boolean,
      default: false
    }
  },
  invitedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  invitedAt: {
    type: Date,
    default: Date.now
  },
  lastActive: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

const projectSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Project name is required'],
    trim: true,
    maxlength: [100, 'Project name cannot exceed 100 characters']
  },
  description: {
    type: String,
    maxlength: [1000, 'Description cannot exceed 1000 characters'],
    default: ''
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  collaborators: [collaboratorSchema],
  files: [fileSchema],
  settings: {
    isPublic: {
      type: Boolean,
      default: false
    },
    allowAnonymousView: {
      type: Boolean,
      default: false
    },
    allowAnonymousComment: {
      type: Boolean,
      default: false
    },
    enableLivePreview: {
      type: Boolean,
      default: true
    },
    defaultLanguage: {
      type: String,
      default: 'javascript'
    },
    autoSave: {
      type: Boolean,
      default: true
    },
    autoSaveInterval: {
      type: Number,
      min: 1000,
      max: 60000,
      default: 5000 // 5 seconds
    },
    maxCollaborators: {
      type: Number,
      min: 1,
      max: 50,
      default: 15
    },
    executionEnabled: {
      type: Boolean,
      default: true
    },
    terminalEnabled: {
      type: Boolean,
      default: true
    },
    chatEnabled: {
      type: Boolean,
      default: true
    }
  },
  template: {
    type: String,
    enum: [
      'blank',
      'react',
      'vue',
      'angular',
      'nodejs',
      'python-flask',
      'python-django',
      'java-maven',
      'java-gradle',
      'php',
      'go',
      'rust',
      'static'
    ],
    default: 'blank'
  },
  tags: [{
    type: String,
    trim: true,
    maxlength: [50, 'Tag cannot exceed 50 characters']
  }],
  category: {
    type: String,
    enum: ['web', 'mobile', 'desktop', 'backend', 'ai', 'game', 'education', 'other'],
    default: 'other'
  },
  visibility: {
    type: String,
    enum: ['private', 'shared', 'public'],
    default: 'private'
  },
  sharing: {
    shareableLink: {
      type: String,
      unique: true,
      sparse: true
    },
    linkPermissions: {
      type: String,
      enum: ['view', 'comment', 'edit'],
      default: 'view'
    },
    linkPassword: {
      type: String,
      default: null
    },
    linkExpiresAt: {
      type: Date,
      default: null
    },
    allowDownload: {
      type: Boolean,
      default: true
    }
  },
  analytics: {
    views: {
      type: Number,
      default: 0
    },
    clones: {
      type: Number,
      default: 0
    },
    collaborators: {
      type: Number,
      default: 0
    },
    executions: {
      type: Number,
      default: 0
    },
    lastActivity: {
      type: Date,
      default: Date.now
    }
  },
  git: {
    enabled: {
      type: Boolean,
      default: false
    },
    remoteUrl: {
      type: String,
      default: null
    },
    branch: {
      type: String,
      default: 'main'
    },
    lastCommit: {
      hash: String,
      message: String,
      author: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      timestamp: Date
    },
    syncStatus: {
      type: String,
      enum: ['synced', 'ahead', 'behind', 'diverged', 'error'],
      default: 'synced'
    }
  },
  status: {
    type: String,
    enum: ['active', 'archived', 'deleted'],
    default: 'active'
  },
  isTemplate: {
    type: Boolean,
    default: false
  },
  templateCategory: {
    type: String,
    default: null
  },
  featured: {
    type: Boolean,
    default: false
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

// Virtuals
projectSchema.virtual('storageUsed').get(function() {
  return this.files.reduce((total, file) => total + file.size, 0);
});

projectSchema.virtual('activeCollaborators').get(function() {
  const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  return this.collaborators.filter(c => c.lastActive > oneWeekAgo).length;
});

// Indexes for performance
projectSchema.index({ owner: 1 });
projectSchema.index({ 'collaborators.user': 1 });
projectSchema.index({ name: 'text', description: 'text', tags: 'text' });
projectSchema.index({ visibility: 1, featured: 1 });
projectSchema.index({ category: 1 });
projectSchema.index({ template: 1 });
projectSchema.index({ 'sharing.shareableLink': 1 });
projectSchema.index({ status: 1 });
projectSchema.index({ createdAt: 1 });

// Pre-save middleware
projectSchema.pre('save', function(next) {
  if (this.isModified('files')) {
    // Update analytics
    this.analytics.lastActivity = new Date();
  }

  if (this.isModified('collaborators')) {
    this.analytics.collaborators = this.collaborators.length;
  }

  next();
});

// Static methods
projectSchema.statics.findByUser = function(userId, options = {}) {
  const query = {
    $or: [
      { owner: userId },
      { 'collaborators.user': userId }
    ],
    status: { $ne: 'deleted' }
  };

  if (options.category) {
    query.category = options.category;
  }

  if (options.search) {
    query.$text = { $search: options.search };
  }

  return this.find(query)
    .populate('owner', 'profile.firstName profile.lastName profile.avatar')
    .populate('collaborators.user', 'profile.firstName profile.lastName profile.avatar')
    .sort(options.sort || { updatedAt: -1 });
};

projectSchema.statics.findPublicProjects = function(options = {}) {
  const query = {
    visibility: 'public',
    status: 'active'
  };

  if (options.category) {
    query.category = options.category;
  }

  if (options.featured) {
    query.featured = true;
  }

  if (options.search) {
    query.$text = { $search: options.search };
  }

  return this.find(query)
    .populate('owner', 'profile.firstName profile.lastName profile.avatar')
    .sort(options.sort || { 'analytics.views': -1, createdAt: -1 });
};

// Instance methods
projectSchema.methods.addCollaborator = function(userId, role, invitedBy) {
  // Check if user is already a collaborator
  const existingCollaborator = this.collaborators.find(
    c => c.user.toString() === userId.toString()
  );

  if (existingCollaborator) {
    existingCollaborator.role = role;
    existingCollaborator.invitedBy = invitedBy;
    existingCollaborator.invitedAt = new Date();
  } else {
    this.collaborators.push({
      user: userId,
      role,
      invitedBy
    });
  }

  return this.save();
};

projectSchema.methods.removeCollaborator = function(userId) {
  this.collaborators = this.collaborators.filter(
    c => c.user.toString() !== userId.toString()
  );
  return this.save();
};

projectSchema.methods.updateCollaboratorActivity = function(userId) {
  const collaborator = this.collaborators.find(
    c => c.user.toString() === userId.toString()
  );

  if (collaborator) {
    collaborator.lastActive = new Date();
  }

  return this.save();
};

projectSchema.methods.getFileByPath = function(path) {
  return this.files.find(file => file.path === path && !file.isDeleted);
};

projectSchema.methods.createShareableLink = function() {
  const crypto = require('crypto');
  this.sharing.shareableLink = crypto.randomBytes(16).toString('hex');
  return this.save();
};

module.exports = mongoose.model('Project', projectSchema);