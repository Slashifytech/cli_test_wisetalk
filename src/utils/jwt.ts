import { jwtDecode } from 'jwt-decode';
import logger from './logger';

interface TokenPayload {
  exp: number;
  email?: string;
  id?: number;
  userId?: number;
  iss?: string;
  [key: string]: any;
}

export default function isTokenValid(token: string | null): boolean {
  if (!token) return false;
  
  try {
    const decoded: TokenPayload = jwtDecode(token);
    
    // Check if token has expiration
    if (!decoded.exp) {
      return false;
    }
    
    // Check if token is expired (exp is in seconds, Date.now() is in ms)
    const isExpired = decoded.exp < Date.now() / 1000;
    
    if (isExpired) {
      return false;
    }
    
    // For access tokens, also check if email exists and is valid
    if (decoded.iss === 'Production-Access-Token') {
      // Check if email exists and is not empty
      if (!decoded.email || decoded.email.trim() === '') {
        return false;
      }
      
      // Basic email format validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(decoded.email)) {
        return false;
      }
      
      // Also check if id exists
      if (!decoded.id) {
        return false;
      }
    }
    
    return true;
  } catch (error) {
    return false;
  }
}

// Get token expiration time in milliseconds
export function getTokenExpiration(token: string | null): number | null {
  if (!token) return null;
  
  try {
    const decoded: TokenPayload = jwtDecode(token);
    return decoded.exp ? decoded.exp * 1000 : null;
  } catch (error) {
    logger.error('Error getting token expiration', {
      component: 'utils.jwt',
      action: 'getTokenExpiration',
      hasToken: !!token,
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return null;
  }
}

// Check if token will expire within the next X minutes
export function isTokenExpiringSoon(token: string | null, minutes: number = 5): boolean {
  if (!token) return true;
  
  const expiration = getTokenExpiration(token);
  if (!expiration) return true;
  
  const now = Date.now();
  const threshold = minutes * 60 * 1000; // Convert minutes to milliseconds
  
  return expiration - now < threshold;
}

// Get token payload for debugging
export function getTokenPayload(token: string | null): TokenPayload | null {
  if (!token) return null;
  
  try {
    return jwtDecode(token);
  } catch (error) {
    logger.error('Error decoding token payload', {
      component: 'utils.jwt',
      action: 'getTokenPayload',
      hasToken: !!token,
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return null;
  }
}

// Check if token has valid email
export function hasValidEmail(token: string | null): boolean {
  if (!token) return false;
  
  try {
    const decoded: TokenPayload = jwtDecode(token);
    
    // Check if email exists and is not empty
    if (!decoded.email || decoded.email.trim() === '') {
      return false;
    }
    
    // Basic email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(decoded.email)) {
      return false;
    }
    
    return true;
  } catch (error) {
    return false;
  }
}

// Get detailed token validation result
export function getTokenValidationResult(token: string | null): {
  isValid: boolean;
  isExpired: boolean;
  hasValidEmail: boolean;
  hasValidId: boolean;
  error?: string;
} {
  if (!token) {
    return {
      isValid: false,
      isExpired: false,
      hasValidEmail: false,
      hasValidId: false,
      error: 'No token provided'
    };
  }
  
  try {
    const decoded: TokenPayload = jwtDecode(token);
    
    // Check if token has expiration
    if (!decoded.exp) {
      return {
        isValid: false,
        isExpired: false,
        hasValidEmail: false,
        hasValidId: false,
        error: 'Token has no expiration time'
      };
    }
    
    // Check if token is expired
    const isExpired = decoded.exp < Date.now() / 1000;
    
    // Check email validity
    const hasValidEmail = !!(decoded.email && decoded.email.trim() !== '' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(decoded.email));
    
    // Check ID validity
    const hasValidId = !!(decoded.id);
    
    // For access tokens, determine overall validity
    if (decoded.iss === 'Production-Access-Token') {
      const isValid = !isExpired && hasValidId;
      
      return {
        isValid,
        isExpired,
        hasValidEmail,
        hasValidId,
        error: !isValid ? (isExpired ? 'Token expired' : 'Token missing required fields') : undefined
      };
    }
    
    // For other tokens, just check expiration
    return {
      isValid: !isExpired,
      isExpired,
      hasValidEmail,
      hasValidId,
      error: isExpired ? 'Token expired' : undefined
    };
    
  } catch (error) {
    return {
      isValid: false,
      isExpired: false,
      hasValidEmail: false,
      hasValidId: false,
      error: 'Error decoding token'
    };
  }
}
