import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    signInWithPopup,
    updateProfile
} from 'firebase/auth';
import type { User as FirebaseUser } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import type { User, LoginCredentials } from '../types';

interface AuthContextType {
    user: User | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    error: string | null;
    login: (credentials: LoginCredentials) => Promise<void>;
    signup: (data: { email: string; password: string; name: string; role: 'patient' | 'doctor' }) => Promise<void>;
    googleSignIn: (role: 'patient' | 'doctor') => Promise<void>;
    logout: () => Promise<void>;
    clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Use ref to track pending role changes (prevents race conditions)
    const pendingRoleRef = useRef<'patient' | 'doctor' | null>(null);

    // Generate consistent patient ID from Firebase UID
    const generatePatientId = (uid: string): string => {
        // Create a simple hash from the UID to generate a 4-digit number
        let hash = 0;
        for (let i = 0; i < uid.length; i++) {
            const char = uid.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32-bit integer
        }
        // Generate a 4-digit number from the hash
        const fourDigit = Math.abs(hash) % 10000;
        return `P${fourDigit.toString().padStart(4, '0')}`;
    };

    // Map Firebase User to App User
    const mapUser = useCallback((firebaseUser: FirebaseUser, role?: 'patient' | 'doctor'): User => {
        // Priority: explicit role > pending role > localStorage > default 'patient'
        const resolvedRole = role ||
            pendingRoleRef.current ||
            (localStorage.getItem('userRole') as 'patient' | 'doctor') ||
            'patient';

        // Clear pending role after using it
        if (pendingRoleRef.current) {
            pendingRoleRef.current = null;
        }

        // Generate patient ID for patients
        const patientId = resolvedRole === 'patient' ? generatePatientId(firebaseUser.uid) : undefined;

        return {
            id: firebaseUser.uid,
            email: firebaseUser.email || '',
            name: firebaseUser.displayName || 'User',
            role: resolvedRole,
            profileImage: firebaseUser.photoURL || undefined,
            patientId: patientId,
            createdAt: firebaseUser.metadata.creationTime || new Date().toISOString(),
        };
    }, []);

    useEffect(() => {
        // Skip if auth is not initialized
        if (!auth) {
            setIsLoading(false);
            setError("Firebase authentication is not available");
            return;
        }

        const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
            if (firebaseUser) {
                const mappedUser = mapUser(firebaseUser);
                setUser(mappedUser);
                localStorage.setItem('userRole', mappedUser.role);
            } else {
                setUser(null);
                localStorage.removeItem('userRole');
            }
            setIsLoading(false);
        });

        return () => unsubscribe();
    }, [mapUser]);

    const login = useCallback(async (credentials: LoginCredentials) => {
        if (!auth) {
            setError("Firebase authentication is not available");
            return;
        }
        setIsLoading(true);
        setError(null);
        try {
            // Set pending role BEFORE Firebase auth to prevent race condition
            pendingRoleRef.current = credentials.role;
            localStorage.setItem('userRole', credentials.role);

            const userCredential = await signInWithEmailAndPassword(auth, credentials.email, credentials.password);

            // Manually update user with correct role immediately
            const mappedUser = mapUser(userCredential.user, credentials.role);
            setUser(mappedUser);
        } catch (err: any) {
            console.error('Login error:', err);
            pendingRoleRef.current = null;
            let message = 'Login failed. Please try again.';
            if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
                message = 'Invalid email or password.';
            } else if (err.code === 'auth/invalid-email') {
                message = 'Invalid email address.';
            }
            setError(message);
            throw err;
        } finally {
            setIsLoading(false);
        }
    }, [mapUser]);

    const signup = useCallback(async (data: { email: string; password: string; name: string; role: 'patient' | 'doctor' }) => {
        if (!auth) {
            setError("Firebase authentication is not available");
            return;
        }
        setIsLoading(true);
        setError(null);
        try {
            // Set pending role BEFORE Firebase auth to prevent race condition
            pendingRoleRef.current = data.role;
            localStorage.setItem('userRole', data.role);

            const userCredential = await createUserWithEmailAndPassword(auth, data.email, data.password);
            await updateProfile(userCredential.user, {
                displayName: data.name
            });

            // Manually update user with correct role immediately
            const mappedUser = mapUser(userCredential.user, data.role);
            setUser(mappedUser);
        } catch (err: any) {
            console.error('Signup error:', err);
            pendingRoleRef.current = null;
            let message = 'Registration failed. Please try again.';
            if (err.code === 'auth/email-already-in-use') {
                message = 'Email is already in use.';
            } else if (err.code === 'auth/weak-password') {
                message = 'Password should be at least 6 characters.';
            }
            setError(message);
            throw err;
        } finally {
            setIsLoading(false);
        }
    }, [mapUser]);

    const googleSignIn = useCallback(async (role: 'patient' | 'doctor') => {
        if (!auth || !googleProvider) {
            setError("Firebase authentication is not available");
            return;
        }
        setIsLoading(true);
        setError(null);
        try {
            // Set pending role BEFORE Firebase auth to prevent race condition
            pendingRoleRef.current = role;
            localStorage.setItem('userRole', role);

            const userCredential = await signInWithPopup(auth, googleProvider);

            // Manually update user with correct role immediately
            const mappedUser = mapUser(userCredential.user, role);
            setUser(mappedUser);
        } catch (err: any) {
            console.error('Google Sign In error:', err);
            pendingRoleRef.current = null;
            setError(err.message || 'Google Sign In failed.');
            throw err;
        } finally {
            setIsLoading(false);
        }
    }, [mapUser]);

    const logout = useCallback(async () => {
        if (!auth) return;
        try {
            await signOut(auth);
            localStorage.removeItem('userRole');
            setUser(null);
        } catch (err) {
            console.error('Logout error:', err);
        }
    }, []);

    const clearError = useCallback(() => {
        setError(null);
    }, []);

    return (
        <AuthContext.Provider
            value={{
                user,
                isAuthenticated: !!user,
                isLoading,
                error,
                login,
                signup,
                googleSignIn,
                logout,
                clearError,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = (): AuthContextType => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

export default AuthContext;
