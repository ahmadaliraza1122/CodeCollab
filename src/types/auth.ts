export interface User {
  id: string;
  email: string;
  profile: {
    firstName: string;
    lastName: string;
    fullName: string;
    avatar?: string;
    bio?: string;
    location?: string;
    website?: string;
  };
  role: 'user' | 'educator' | 'premium' | 'admin';
  subscription: {
    tier: 'free' | 'premium' | 'institutional';
    status: 'active' | 'cancelled' | 'expired' | 'trial';
    startDate?: string;
    endDate?: string;
    stripeCustomerId?: string;
    paypalSubscriptionId?: string;
  };
  security: {
    emailVerified: boolean;
    twoFactorEnabled: boolean;
    lastLogin?: string;
  };
  preferences: {
    theme: 'light' | 'dark' | 'high-contrast';
    language: string;
    timezone: string;
    editor: {
      fontSize: number;
      tabSize: number;
      wordWrap: boolean;
      minimap: boolean;
      lineNumbers: boolean;
    };
    notifications: {
      email: {
        enabled: boolean;
        mentions: boolean;
        projectInvites: boolean;
        security: boolean;
        updates: boolean;
      };
      push: {
        enabled: boolean;
        mentions: boolean;
        projectInvites: boolean;
      };
    };
  };
  usage: {
    projectsCreated: number;
    filesCreated: number;
    codeExecutions: number;
    collaborationSessions: number;
    storageUsed: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  acceptTerms: boolean;
}

export interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  // Auth specific states
  loginLoading: boolean;
  loginError: string | null;
  registerLoading: boolean;
  registerError: string | null;

  // Email verification
  emailVerificationLoading: boolean;
  emailVerificationError: string | null;
  emailSent: boolean;

  // Password reset
  passwordResetLoading: boolean;
  passwordResetError: string | null;
  passwordResetEmailSent: boolean;

  // Profile management
  profileUpdateLoading: boolean;
  profileUpdateError: string | null;
  preferencesUpdateLoading: boolean;
  preferencesUpdateError: string | null;
  passwordChangeLoading: boolean;
  passwordChangeError: string | null;
}

export interface AuthResponse {
  success: boolean;
  data: {
    user: User;
    accessToken: string;
    refreshToken: string;
  };
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
}

export interface VerifyEmailRequest {
  token: string;
}

export interface UpdateProfileRequest {
  firstName?: string;
  lastName?: string;
  bio?: string;
  location?: string;
  website?: string;
}

export interface UpdatePreferencesRequest {
  theme?: 'light' | 'dark' | 'high-contrast';
  language?: string;
  timezone?: string;
  editor?: {
    fontSize?: number;
    tabSize?: number;
    wordWrap?: boolean;
    minimap?: boolean;
    lineNumbers?: boolean;
  };
  notifications?: {
    email?: {
      enabled?: boolean;
      mentions?: boolean;
      projectInvites?: boolean;
      security?: boolean;
      updates?: boolean;
    };
    push?: {
      enabled?: boolean;
      mentions?: boolean;
      projectInvites?: boolean;
    };
  };
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

// OAuth types
export interface GoogleOAuthResponse {
  success: boolean;
  data: {
    user: User;
    accessToken: string;
    refreshToken: string;
  };
}

export interface GitHubOAuthResponse {
  success: boolean;
  data: {
    user: User;
    accessToken: string;
    refreshToken: string;
  };
}

// Password strength validation
export interface PasswordStrength {
  isValid: boolean;
  issues: string[];
  strength: number; // 0-4 scale
}

// Two-factor authentication
export interface TOTPSecret {
  secret: string;
  qrCode: string;
  backupCodes: string[];
}

export interface VerifyTOTPRequest {
  token: string;
  secret: string;
}