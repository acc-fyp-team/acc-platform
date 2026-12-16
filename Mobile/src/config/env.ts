/**
 * ONE place for the API address. Never hard-code URLs in screens.
 *
 * API_BASE_URL -> the deployed API on Render (HTTPS, no port).
 * USE_MOCK     -> true = fake login responses, no server needed.
 *                 false = talk to the live API.
 */
export const API_BASE_URL = 'https://acc-fyp-api.onrender.com';
export const USE_MOCK = false;

/**
 * Request timeout in ms. The API is on a free plan: after 15 min with no
 * traffic it sleeps, and the first request takes 50-60 s to wake it.
 * 90 s leaves room for that.
 */
export const REQUEST_TIMEOUT_MS = 90000;
