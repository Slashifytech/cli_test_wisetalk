/**
 * Extracts the most relevant error message from Apollo/GraphQL errors
 * @param error - The error object from Apollo/mutation/query
 * @returns The extracted error message or a default message
 */
export const extractErrorMessage = (error: any): string => {
  // Check graphQLErrors first (most specific)
  if (error?.graphQLErrors && error.graphQLErrors.length > 0) {
    const firstError = error.graphQLErrors[0];
    if (firstError.message) {
      return firstError.message;
    }
  }
  
  // Check networkError.result.errors (common Apollo error format)
  if (error?.networkError?.result?.errors && error.networkError.result.errors.length > 0) {
    const firstError = error.networkError.result.errors[0];
    if (firstError.message) {
      return firstError.message;
    }
  }
  
  // Check networkError directly for connection issues
  if (error?.networkError) {
    const networkError = error.networkError;
    // Handle connection errors
    if (networkError.message) {
      if (networkError.message.includes('Network request failed') || 
          networkError.message.includes('Failed to fetch') ||
          networkError.message.includes('NetworkError')) {
        return 'Network connection failed. Please check your internet connection and try again.';
      }
      // Return the network error message if it's meaningful
      if (!networkError.message.includes('Response not successful')) {
        return networkError.message;
      }
    }
    // Handle status code errors
    if ('statusCode' in networkError) {
      const statusCode = networkError.statusCode;
      if (statusCode === 404) {
        return 'Service not found. Please try again later.';
      } else if (statusCode === 500) {
        return 'Server error. Please try again later.';
      } else if (statusCode === 503) {
        return 'Service temporarily unavailable. Please try again later.';
      } else if (statusCode >= 400 && statusCode < 500) {
        return 'Request failed. Please check your input and try again.';
      }
    }
  }
  
  // Check if the error itself has the message (but exclude generic Apollo messages)
  if (error?.message && typeof error.message === 'string') {
    // Skip generic Apollo error messages
    if (error.message.includes('Response not successful') || 
        error.message.includes('Network request failed')) {
      return 'Network connection failed. Please check your internet connection and try again.';
    }
    return error.message;
  }
  
  // Handle API response errors (fallback)
  if (error?.response?.data) {
    const data = error.response.data;
    if (data.message) {
      return data.message;
    } else if (data.error) {
      return data.error;
    }
  }
  
  // Default fallback message
  return 'An unexpected error occurred. Please try again.';
};

/**
 * Extracts the error code from GraphQL errors if available
 * @param error - The error object from Apollo/mutation/query
 * @returns The error code or null
 */
export const extractErrorCode = (error: any): string | null => {
  // Check graphQLErrors first
  if (error?.graphQLErrors && error.graphQLErrors.length > 0) {
    const firstError = error.graphQLErrors[0];
    if (firstError.extensions?.code) {
      return firstError.extensions.code;
    }
  }
  
  // Check networkError.result.errors
  if (error?.networkError?.result?.errors && error.networkError.result.errors.length > 0) {
    const firstError = error.networkError.result.errors[0];
    if (firstError.extensions?.code) {
      return firstError.extensions.code;
    }
  }
  
  return null;
};

