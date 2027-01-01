/**
 * Format a number as Indian Rupee currency: ₹1,23,456
 */
export function formatCurrency(amount) {
  if (amount === null || amount === undefined || amount === '') return '';
  const num = Number(amount);
  if (isNaN(num)) return String(amount);
  return '₹' + num.toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

/**
 * Format a date string or Date object as DD/MM/YYYY
 */
export function formatDate(date) {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return String(date);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Convert a number to Indian English words (for legal amounts).
 * Supports up to 99,99,99,999 (99 crore).
 */
export function numberToWords(num) {
  if (num === null || num === undefined || num === '') return '';
  const n = Math.abs(Math.floor(Number(num)));
  if (isNaN(n)) return '';
  if (n === 0) return 'Zero';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = [
    '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety',
  ];

  function twoDigits(x) {
    if (x < 20) return ones[x];
    return tens[Math.floor(x / 10)] + (x % 10 ? ' ' + ones[x % 10] : '');
  }

  function threeDigits(x) {
    if (x >= 100) {
      return ones[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' and ' + twoDigits(x % 100) : '');
    }
    return twoDigits(x);
  }

  if (n < 1000) return threeDigits(n);

  let result = '';
  let remainder = n;

  // Crore (1,00,00,000)
  if (remainder >= 10000000) {
    result += threeDigits(Math.floor(remainder / 10000000)) + ' Crore ';
    remainder %= 10000000;
  }

  // Lakh (1,00,000)
  if (remainder >= 100000) {
    result += twoDigits(Math.floor(remainder / 100000)) + ' Lakh ';
    remainder %= 100000;
  }

  // Thousand (1,000)
  if (remainder >= 1000) {
    result += twoDigits(Math.floor(remainder / 1000)) + ' Thousand ';
    remainder %= 1000;
  }

  if (remainder > 0) {
    result += threeDigits(remainder);
  }

  return result.trim();
}

/**
 * Convert any numeric amount string or number to Indian legal English words with "Only".
 * Automatically handles formatting like "10,000/-", "₹ 25,000", "50000".
 * @param {string|number} val
 * @returns {string}
 */
export function numberToLegalWords(val) {
  if (val === null || val === undefined || val === '') return '';
  const cleanStr = String(val).replace(/[^0-9]/g, '');
  if (!cleanStr) return '';
  const num = parseInt(cleanStr, 10);
  if (isNaN(num)) return '';
  const words = numberToWords(num);
  return words ? `${words} Only` : '';
}

/**
 * Return a human-readable file size string.
 */
export function getFileSize(bytes) {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const size = bytes / Math.pow(1024, i);
  return `${size.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

/**
 * Truncate text to a maximum length with "…" appended.
 */
export function truncateText(text, maxLength = 100) {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trimEnd() + '…';
}

/**
 * Trigger a browser file download from a Blob.
 */
export function downloadBlob(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}
