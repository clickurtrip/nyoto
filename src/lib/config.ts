export const APP_NAME = process.env.APP_NAME || 'Nyoto';
export const APP_URL = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
export const SUPERADMIN_EMAIL = (process.env.SUPERADMIN_EMAIL || '').toLowerCase().trim();
export const IS_PROD = process.env.NODE_ENV === 'production';

