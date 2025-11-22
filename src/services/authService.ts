import { axiosInstance } from './api';
import {
  AuthResponse,
  LoginCredentials,
  RegisterCredentials,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  VerifyEmailRequest,
  UpdateProfileRequest,
  UpdatePreferencesRequest,
  ChangePasswordRequest,
  GoogleOAuthResponse,
  GitHubOAuthResponse,
  User
} from '@/types/auth';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

class AuthService {
  // Authentication endpoints
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    const response = await axiosInstance.post('/auth/login', credentials);
    return response.data;
  }

  async register(credentials: RegisterCredentials): Promise<AuthResponse> {
    const response = await axiosInstance.post('/auth/register', credentials);
    return response.data;
  }

  async loginWithGoogle(idToken: string): Promise<GoogleOAuthResponse> {
    const response = await axiosInstance.post('/auth/oauth/google', { idToken });
    return response.data;
  }

  async loginWithGitHub(code: string): Promise<GitHubOAuthResponse> {
    const response = await axiosInstance.post('/auth/oauth/github', { code });
    return response.data;
  }

  async refreshToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    const response = await axiosInstance.post('/auth/refresh', { refreshToken });
    return response.data;
  }

  async logout(refreshToken: string): Promise<void> {
    await axiosInstance.post('/auth/logout', { refreshToken });
  }

  // Password management
  async forgotPassword(email: string): Promise<{ message: string }> {
    const response = await axiosInstance.post('/auth/forgot-password', { email });
    return response.data;
  }

  async resetPassword(token: string, password: string): Promise<{ message: string }> {
    const response = await axiosInstance.post('/auth/reset-password', { token, password });
    return response.data;
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<{ message: string }> {
    const response = await axiosInstance.put('/auth/change-password', {
      currentPassword,
      newPassword
    });
    return response.data;
  }

  // Email verification
  async verifyEmail(token: string): Promise<{ message: string }> {
    const response = await axiosInstance.post('/auth/verify-email', { token });
    return response.data;
  }

  async resendVerificationEmail(email: string): Promise<{ message: string }> {
    const response = await axiosInstance.post('/auth/resend-verification', { email });
    return response.data;
  }

  // Profile management
  async getProfile(): Promise<{ user: User }> {
    const response = await axiosInstance.get('/auth/profile');
    return response.data;
  }

  async updateProfile(profileData: UpdateProfileRequest): Promise<{ user: User }> {
    const response = await axiosInstance.put('/auth/profile', profileData);
    return response.data;
  }

  async updatePreferences(preferences: UpdatePreferencesRequest): Promise<{ user: User }> {
    const response = await axiosInstance.put('/auth/preferences', preferences);
    return response.data;
  }

  async uploadAvatar(file: File): Promise<{ user: User }> {
    const formData = new FormData();
    formData.append('avatar', file);

    const response = await axiosInstance.post('/auth/avatar', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    return response.data;
  }

  // Session management
  async getSessions(): Promise<{ sessions: any[] }> {
    const response = await axiosInstance.get('/auth/sessions');
    return response.data;
  }

  async revokeSession(sessionId: string): Promise<{ message: string }> {
    const response = await axiosInstance.delete(`/auth/sessions/${sessionId}`);
    return response.data;
  }

  async revokeAllSessions(): Promise<{ message: string }> {
    const response = await axiosInstance.delete('/auth/sessions');
    return response.data;
  }

  // Two-factor authentication
  async enableTwoFactor(): Promise<{ secret: string; qrCode: string; backupCodes: string[] }> {
    const response = await axiosInstance.post('/auth/2fa/enable');
    return response.data;
  }

  async verifyTwoFactor(token: string, secret: string): Promise<{ message: string }> {
    const response = await axiosInstance.post('/auth/2fa/verify', { token, secret });
    return response.data;
  }

  async disableTwoFactor(token: string): Promise<{ message: string }> {
    const response = await axiosInstance.post('/auth/2fa/disable', { token });
    return response.data;
  }

  async generateBackupCodes(): Promise<{ backupCodes: string[] }> {
    const response = await axiosInstance.post('/auth/2fa/backup-codes');
    return response.data;
  }

  // OAuth URLs
  getGoogleOAuthUrl(): string {
    const params = new URLSearchParams({
      client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '',
      redirect_uri: `${window.location.origin}/auth/callback/google`,
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'offline',
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  getGitHubOAuthUrl(): string {
    const params = new URLSearchParams({
      client_id: process.env.NEXT_PUBLIC_GITHUB_CLIENT_ID || '',
      redirect_uri: `${window.location.origin}/auth/callback/github`,
      scope: 'user:email',
    });

    return `https://github.com/login/oauth/authorize?${params.toString()}`;
  }

  // Password strength validation
  validatePasswordStrength(password: string): {
    isValid: boolean;
    issues: string[];
    strength: number;
  } {
    const issues: string[] = [];
    let strength = 0;

    // Length check
    if (password.length < 8) {
      issues.push('Password must be at least 8 characters long');
    } else if (password.length >= 12) {
      strength += 1;
    } else {
      strength += 0.5;
    }

    // Character variety checks
    if (!/[A-Z]/.test(password)) {
      issues.push('Password must contain at least one uppercase letter');
    } else {
      strength += 1;
    }

    if (!/[a-z]/.test(password)) {
      issues.push('Password must contain at least one lowercase letter');
    } else {
      strength += 1;
    }

    if (!/\d/.test(password)) {
      issues.push('Password must contain at least one number');
    } else {
      strength += 1;
    }

    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      issues.push('Password must contain at least one special character');
    } else {
      strength += 1;
    }

    // Common patterns check
    const commonPatterns = [
      /123456/,
      /password/i,
      /qwerty/i,
      /admin/i,
      /letmein/i,
    ];

    for (const pattern of commonPatterns) {
      if (pattern.test(password)) {
        issues.push('Password contains common patterns that should be avoided');
        strength = Math.max(0, strength - 1);
      }
    }

    return {
      isValid: issues.length === 0,
      issues,
      strength: Math.min(4, Math.round(strength))
    };
  }

  // Email validation
  validateEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  // Token management helpers
  storeTokens(accessToken: string, refreshToken: string): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem('access_token', accessToken);
      localStorage.setItem('refresh_token', refreshToken);
    }
  }

  getStoredTokens(): { accessToken: string | null; refreshToken: string | null } {
    if (typeof window === 'undefined') {
      return { accessToken: null, refreshToken: null };
    }

    return {
      accessToken: localStorage.getItem('access_token'),
      refreshToken: localStorage.getItem('refresh_token'),
    };
  }

  clearStoredTokens(): void {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
    }
  }

  // Check if tokens are present
  hasValidTokens(): boolean {
    const { accessToken, refreshToken } = this.getStoredTokens();
    return !!(accessToken && refreshToken);
  }

  // User data management
  storeUser(user: User): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem('user', JSON.stringify(user));
    }
  }

  getStoredUser(): User | null {
    if (typeof window === 'undefined') {
      return null;
    }

    const userStr = localStorage.getItem('user');
    return userStr ? JSON.parse(userStr) : null;
  }

  clearStoredUser(): void {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('user');
    }
  }

  // Check authentication status
  isAuthenticated(): boolean {
    return this.hasValidTokens() && !!this.getStoredUser();
  }

  // Get current user
  getCurrentUser(): User | null {
    return this.getStoredUser();
  }

  // Auth state helpers
  isEmailVerified(): boolean {
    const user = this.getStoredUser();
    return user?.security.emailVerified || false;
  }

  isPremiumUser(): boolean {
    const user = this.getStoredUser();
    return user?.subscription.tier !== 'free';
  }

  isAdmin(): boolean {
    const user = this.getStoredUser();
    return user?.role === 'admin';
  }

  hasRole(role: User['role']): boolean {
    const user = this.getStoredUser();
    return user?.role === role;
  }

  hasPermission(permission: string): boolean {
    const user = this.getStoredUser();

    if (!user) return false;

    // Admins have all permissions
    if (user.role === 'admin') return true;

    // Premium users have additional permissions
    if (user.subscription.tier === 'premium') {
      const premiumPermissions = [
        'collaborate',
        'execute_code',
        'terminal_access',
        'advanced_features',
      ];
      return premiumPermissions.includes(permission);
    }

    // Free users have basic permissions
    const basicPermissions = [
      'view_projects',
      'create_projects',
      'basic_editing',
    ];

    return basicPermissions.includes(permission);
  }
}

export const authService = new AuthService();