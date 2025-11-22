import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';
import { authService } from './authService';
import toast from 'react-hot-toast';

// API base URL
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

// Create axios instance with default configuration
export const axiosInstance: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000, // 30 seconds timeout
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
axiosInstance.interceptors.request.use(
  async (config: AxiosRequestConfig) => {
    // Add authentication token if available
    const { accessToken } = authService.getStoredTokens();
    if (accessToken) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${accessToken}`;
    }

    // Add request timestamp for debugging
    config.metadata = { startTime: new Date() };

    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle common scenarios
axiosInstance.interceptors.response.use(
  (response: AxiosResponse) => {
    // Log response time for performance monitoring
    const endTime = new Date();
    const startTime = response.config.metadata?.startTime;
    if (startTime) {
      const duration = endTime.getTime() - startTime.getTime();

      // Log slow requests
      if (duration > 2000) {
        console.warn(`Slow API request: ${response.config.method?.toUpperCase()} ${response.config.url} took ${duration}ms`);
      }
    }

    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

    // Handle network errors
    if (!error.response) {
      toast.error('Network error. Please check your internet connection.');
      return Promise.reject(error);
    }

    const { status } = error.response;
    const errorData = error.response.data as any;

    // Handle 401 Unauthorized - token refresh logic
    if (status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const { refreshToken } = authService.getStoredTokens();

        if (refreshToken) {
          const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
            refreshToken,
          });

          const { accessToken, refreshToken: newRefreshToken } = response.data.data;

          // Update stored tokens
          authService.storeTokens(accessToken, newRefreshToken);

          // Retry original request with new token
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;

          return axiosInstance(originalRequest);
        }
      } catch (refreshError) {
        // Refresh failed, clear tokens and redirect to login
        authService.clearStoredTokens();
        authService.clearStoredUser();

        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }

        toast.error('Session expired. Please log in again.');
        return Promise.reject(refreshError);
      }
    }

    // Handle specific HTTP status codes
    switch (status) {
      case 400:
        // Bad Request
        if (errorData.error) {
          toast.error(errorData.error);
        }
        break;

      case 403:
        // Forbidden
        toast.error('Access denied. You do not have permission to perform this action.');
        break;

      case 404:
        // Not Found
        toast.error('The requested resource was not found.');
        break;

      case 409:
        // Conflict
        if (errorData.error) {
          toast.error(errorData.error);
        }
        break;

      case 422:
        // Unprocessable Entity (validation errors)
        if (errorData.details && Array.isArray(errorData.details)) {
          errorData.details.forEach((detail: string) => {
            toast.error(detail);
          });
        } else if (errorData.error) {
          toast.error(errorData.error);
        }
        break;

      case 429:
        // Too Many Requests
        const retryAfter = error.response.headers['retry-after'];
        if (retryAfter) {
          toast.error(`Rate limit exceeded. Please try again in ${retryAfter} seconds.`);
        } else {
          toast.error('Too many requests. Please try again later.');
        }
        break;

      case 500:
        // Internal Server Error
        toast.error('An unexpected error occurred. Please try again.');
        break;

      case 502:
      case 503:
      case 504:
        // Service unavailable
        toast.error('Service temporarily unavailable. Please try again later.');
        break;

      default:
        // Generic error handling
        if (errorData.error) {
          toast.error(errorData.error);
        } else {
          toast.error('An error occurred. Please try again.');
        }
    }

    return Promise.reject(error);
  }
);

// Request types
export interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: {
    items: T[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
      hasNext: boolean;
      hasPrev: boolean;
    };
  };
}

export interface ErrorApiResponse {
  success: false;
  error: string;
  details?: string[];
}

// Request wrapper functions
export const api = {
  // GET request
  async get<T>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await axiosInstance.get<ApiResponse<T>>(url, config);
    return response.data;
  },

  // POST request
  async post<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await axiosInstance.post<ApiResponse<T>>(url, data, config);
    return response.data;
  },

  // PUT request
  async put<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await axiosInstance.put<ApiResponse<T>>(url, data, config);
    return response.data;
  },

  // PATCH request
  async patch<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await axiosInstance.patch<ApiResponse<T>>(url, data, config);
    return response.data;
  },

  // DELETE request
  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await axiosInstance.delete<ApiResponse<T>>(url, config);
    return response.data;
  },

  // File upload
  async upload<T>(url: string, file: File, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const formData = new FormData();
    formData.append('file', file);

    const uploadConfig: AxiosRequestConfig = {
      ...config,
      headers: {
        'Content-Type': 'multipart/form-data',
        ...config?.headers,
      },
    };

    const response = await axiosInstance.post<ApiResponse<T>>(url, formData, uploadConfig);
    return response.data;
  },

  // Multiple file upload
  async uploadMultiple<T>(url: string, files: File[], config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const formData = new FormData();
    files.forEach((file, index) => {
      formData.append(`file${index}`, file);
    });

    const uploadConfig: AxiosRequestConfig = {
      ...config,
      headers: {
        'Content-Type': 'multipart/form-data',
        ...config?.headers,
      },
    };

    const response = await axiosInstance.post<ApiResponse<T>>(url, formData, uploadConfig);
    return response.data;
  },

  // Download request
  async download(url: string, filename?: string, config?: AxiosRequestConfig): Promise<void> {
    const downloadConfig: AxiosRequestConfig = {
      ...config,
      responseType: 'blob',
    };

    const response = await axiosInstance.get(url, downloadConfig);

    // Create blob and download
    const blob = new Blob([response.data]);
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = filename || 'download';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(downloadUrl);
  },

  // Paginated GET request
  async getPaginated<T>(
    url: string,
    page: number = 1,
    limit: number = 20,
    config?: AxiosRequestConfig
  ): Promise<PaginatedResponse<T>> {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
    });

    const requestConfig: AxiosRequestConfig = {
      ...config,
      params: {
        ...config?.params,
        ...Object.fromEntries(params),
      },
    };

    const response = await axiosInstance.get<PaginatedResponse<T>>(url, requestConfig);
    return response.data;
  },
};

// Error handling utilities
export const isApiError = (error: any): error is AxiosError => {
  return axios.isAxiosError(error);
};

export const getApiErrorMessage = (error: any): string => {
  if (isApiError(error)) {
    const errorData = error.response?.data as any;
    return errorData?.error || error.message || 'An error occurred';
  }
  return error?.message || 'An error occurred';
};

export const getApiErrorDetails = (error: any): string[] => {
  if (isApiError(error)) {
    const errorData = error.response?.data as any;
    if (Array.isArray(errorData?.details)) {
      return errorData.details;
    }
  }
  return [];
};

export default axiosInstance;