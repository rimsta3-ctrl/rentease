// Returns the Authorization header for the signed-in user, or {} when there is no token.
// The session is stored by AuthContext (localStorage, or sessionStorage without "Remember me").
export const authHeaders = () => {
    try {
        const stored = localStorage.getItem('userInfo') || sessionStorage.getItem('userInfo');
        const token = stored ? JSON.parse(stored).token : null;
        return token ? { Authorization: `Bearer ${token}` } : {};
    } catch {
        return {};
    }
};
