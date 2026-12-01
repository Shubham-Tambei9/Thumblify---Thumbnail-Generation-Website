import axios from 'axios';

// In production the app calls its own domain (/api/...), and Vercel forwards
// those requests to the backend (see vercel.json). Keeping the API on the same
// site makes the login cookie first-party, so browsers that block third-party
// cookies (Safari, Brave, incognito) don't log users out.
// VITE_BASE_URL can still override this, e.g. to point at another backend.
const api = axios.create({
    baseURL: import.meta.env.VITE_BASE_URL || (import.meta.env.DEV ? 'http://localhost:3000' : '/'),
    withCredentials: true
})

export default api;
