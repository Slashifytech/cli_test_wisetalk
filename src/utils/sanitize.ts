/**
 * Sanitizes user input to prevent XSS attacks
 * Removes or escapes potentially dangerous HTML/script tags and characters
 * Preserves all spaces including leading/trailing spaces
 */
export function sanitizeInput(input: string): string {
  if (!input) return '';
  
  // Remove HTML tags
  let sanitized = input.replace(/<[^>]*>/g, '');
  
  // Escape special characters that could be used in script injection
  sanitized = sanitized
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
  
  // Remove javascript: protocol
  sanitized = sanitized.replace(/javascript:/gi, '');
  
  // Remove on* event handlers (onclick, onerror, etc.)
  sanitized = sanitized.replace(/on\w+\s*=/gi, '');
  
  // Preserve all spaces - do not trim
  return sanitized;
}

/**
 * Sanitizes input but preserves line breaks and all spaces for multiline text
 */
export function sanitizeMultilineInput(input: string): string {
  if (!input) return '';
  
  // First, preserve line breaks by replacing them with a placeholder
  const lineBreakPlaceholder = '___LINE_BREAK___';
  const withPlaceholders = input.replace(/\n/g, lineBreakPlaceholder);
  
  // Sanitize the input (preserves spaces)
  let sanitized = sanitizeInput(withPlaceholders);
  
  // Restore line breaks
  sanitized = sanitized.replace(new RegExp(lineBreakPlaceholder, 'g'), '\n');
  
  // Preserve all spaces including leading/trailing
  return sanitized;
}

/**
 * Masks account number for security - shows only last 4 digits
 * Example: "1234567890" -> "****7890"
 */
export function maskAccountNumber(accountNumber: string): string {
  if (!accountNumber) return '';
  
  const accountStr = accountNumber.toString();
  if (accountStr.length <= 4) {
    // If account number is 4 digits or less, mask all but last digit
    return '*'.repeat(accountStr.length - 1) + accountStr.slice(-1);
  }
  
  // Show last 4 digits, mask the rest
  const last4 = accountStr.slice(-4);
  const masked = '*'.repeat(accountStr.length - 4);
  return masked + last4;
}