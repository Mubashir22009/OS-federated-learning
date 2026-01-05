import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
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
    googleSignIn: () => Promise<void>;
    logout: () => Promise<void>;
    clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Map Firebase User to App User
    const mapUser = useCallback((firebaseUser: FirebaseUser, role?: 'patient' | 'doctor'): User => {
        const storedRole = role || (localStorage.getItem('userRole') as 'patient' | 'doctor') || 'patient';
        return {
            id: firebaseUser.uid,
            email: firebaseUser.email || '',
            name: firebaseUser.displayName || 'User',
            role: storedRole,
            profileImage: firebaseUser.photoURL || undefined,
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
        setIsLoading(true);
        setError(null);
        try {
            await signInWithEmailAndPassword(auth, credentials.email, credentials.password);
            // Update role in local storage and state
            localStorage.setItem('userRole', credentials.role);
            // onAuthStateChanged will trigger and update the user state with the correct role
        } catch (err: any) {
            console.error('Login error:', err);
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
    }, []);

    const signup = useCallback(async (data: { email: string; password: string; name: string; role: 'patient' | 'doctor' }) => {
        setIsLoading(true);
        setError(null);
        try {
            const userCredential = await createUserWithEmailAndPassword(auth, data.email, data.password);
            await updateProfile(userCredential.user, {
                displayName: data.name
            });
            localStorage.setItem('userRole', data.role);
            // onAuthStateChanged will handle the rest
        } catch (err: any) {
            console.error('Signup error:', err);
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
    }, []);

    const googleSignIn = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            await signInWithPopup(auth, googleProvider);
            // Default to patient for Google Sign In if no role exists
            if (!localStorage.getItem('userRole')) {
                localStorage.setItem('userRole', 'patient');
            }
        } catch (err: any) {
            console.error('Google Sign In error:', err);
            setError(err.message || 'Google Sign In failed.');
            throw err;
        } finally {
            setIsLoading(false);
        }
    }, []);

    const logout = useCallback(async () => {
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
