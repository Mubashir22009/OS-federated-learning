import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Input } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { registerDoctor, DOCTOR_SPECIALIZATIONS } from '../services/doctorService';

const Auth: React.FC = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { login, signup, googleSignIn, isLoading, error, clearError, isAuthenticated, user } = useAuth();

    // Auth mode: 'signin' or 'signup'
    const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');

    const [role, setRole] = useState<'patient' | 'doctor'>(
        (searchParams.get('role') as 'patient' | 'doctor') || 'patient'
    );

    // Form fields
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(false);
    const [agreeToTerms, setAgreeToTerms] = useState(false);

    // Doctor-specific fields
    const [specialization, setSpecialization] = useState('');
    const [hospital, setHospital] = useState('');

    // Local validation error
    const [validationError, setValidationError] = useState('');

    // State to track if we need to register doctor after signup
    const [pendingDoctorRegistration, setPendingDoctorRegistration] = useState(false);

    // Redirect if already authenticated and register doctor if needed
    useEffect(() => {
        if (isAuthenticated && user) {
            // If this was a doctor signup, register them in the backend
            if (pendingDoctorRegistration && user.role === 'doctor' && specialization) {
                registerDoctor({
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    specialization: specialization,
                    hospital: hospital || undefined,
                    profile_image: user.profileImage,
                }).then(() => {
                    console.log('Doctor registered successfully');
                    setPendingDoctorRegistration(false);
                }).catch((err) => {
                    console.error('Failed to register doctor:', err);
                    setPendingDoctorRegistration(false);
                });
            }
            navigate(user.role === 'doctor' ? '/doctor' : '/patient');
        }
    }, [isAuthenticated, user, navigate, pendingDoctorRegistration, specialization, hospital]);

    // Clear errors when switching modes
    const handleModeSwitch = (mode: 'signin' | 'signup') => {
        setAuthMode(mode);
        clearError();
        setValidationError('');
        setPassword('');
        setConfirmPassword('');
    };

    const handleGoogleSignIn = async () => {
        try {
            // For doctors signing in with Google, we need specialization
            if (role === 'doctor' && authMode === 'signup' && !specialization) {
                setValidationError('Please select your specialization before signing up');
                return;
            }
            if (role === 'doctor' && authMode === 'signup') {
                setPendingDoctorRegistration(true);
            }
            await googleSignIn(role);
            // Navigation handled by useEffect
        } catch {
            setPendingDoctorRegistration(false);
            // Error handled in context
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setValidationError('');

        if (authMode === 'signup') {
            // Validation for signup
            if (!name.trim()) {
                setValidationError('Please enter your full name');
                return;
            }
            if (password.length < 8) {
                setValidationError('Password must be at least 8 characters');
                return;
            }
            if (password !== confirmPassword) {
                setValidationError('Passwords do not match');
                return;
            }
            if (!agreeToTerms) {
                setValidationError('Please agree to the Terms of Service');
                return;
            }
            // Doctor-specific validation
            if (role === 'doctor' && !specialization) {
                setValidationError('Please select your specialization');
                return;
            }

            try {
                // Set flag to register doctor after successful auth
                if (role === 'doctor') {
                    setPendingDoctorRegistration(true);
                }
                await signup({ name, email, password, role });
                // Navigation and doctor registration handled by useEffect
            } catch {
                setPendingDoctorRegistration(false);
                // Error handled in context
            }
        } else {
            // Sign in
            try {
                await login({ email, password, role });
                // Navigation handled by useEffect
            } catch {
                // Error is handled in context
            }
        }
    };

    const displayError = validationError || error;

    return (
        <div className="flex min-h-screen w-full flex-row overflow-hidden bg-white dark:bg-background-dark font-display">
            {/* Left Sidebar (40%) */}
            <div className="hidden lg:flex w-[40%] flex-col relative bg-[#101c22]">
                {/* Background Image with Overlay */}
                <div
                    className="absolute inset-0 z-0 h-full w-full bg-cover bg-center opacity-40 mix-blend-overlay"
                    style={{ backgroundImage: 'url("https://lh3.googleusercontent.com/aida-public/AB6AXuDrnfR-sTQdFB8KUr7L1z1bFz2yGS5D_DyOPD6iljd83CkConCqONbAmeHiuLaSKBwrqYIO12nXzFDQqTcRWPOrEz1odDiYq9xreLrT7KsK38OSlSPoc4JCjKCDMobA6dzsmDz3q6CgtZTb3up0T99a6Fv5Uvin01rhSsYrEOKtyyhtMJCCHHhdUc6ZZIU3qpFYc836hXBKLnlMAvPXAFdEtvL_ndi3I-eed1MmMGLO-4_dvXDwjkj7a4qpQHcJnOA5o2biMxGneek")' }}
                />
                {/* Gradient Overlay */}
                <div className="absolute inset-0 z-10 bg-gradient-to-b from-[#101c22]/80 via-[#101c22]/40 to-[#0aa0eb]/90"></div>

                {/* Content */}
                <div className="relative z-20 flex h-full flex-col justify-between p-12 text-white">
                    <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate('/')}>
                        <span className="material-symbols-outlined text-4xl text-white">nephrology</span>
                        <span className="text-xl font-bold tracking-tight">Nephronication</span>
                    </div>

                    <div className="flex flex-col gap-6">
                        <div className="rounded-2xl bg-white/10 p-6 backdrop-blur-md border border-white/20">
                            <div className="mb-4 flex items-center gap-2 text-primary">
                                <span className="material-symbols-outlined filled">verified</span>
                                <span className="text-sm font-bold uppercase tracking-wider text-white">
                                    {authMode === 'signin' ? 'AI Analysis' : 'Join Today'}
                                </span>
                            </div>
                            <h1 className="text-4xl font-black leading-tight tracking-[-0.033em] lg:text-5xl">
                                {authMode === 'signin'
                                    ? '98% Accuracy in Early Detection'
                                    : 'Start Your Health Journey Today'
                                }
                            </h1>
                            <p className="mt-4 text-lg font-medium leading-relaxed text-white/90">
                                {authMode === 'signin'
                                    ? 'Empowering patients and doctors with real-time AI-driven insights for better kidney health outcomes.'
                                    : 'Join thousands of patients and doctors using AI-powered kidney health monitoring. Sign up in seconds.'
                                }
                            </p>
                        </div>

                        <div className="flex gap-3">
                            <div className="flex -space-x-3 overflow-hidden">
                                <img
                                    alt="Doctor profile"
                                    className="inline-block h-10 w-10 rounded-full ring-2 ring-[#101c22] object-cover"
                                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuAgSXZu3_OAqA7SzfWFkXrquL8Vqnx-1H69TiXC4gX1wtTtEBxkPOKpS4hczTgjkTCx1PR-NMhTEqrz7uUkmQGp-AQXfhYCo3PfnSk0ySBgivKNx37062iW0My8GH0f7-6nOS6Pr3FyM56iV-on0QZP4r3ETxCkKNLF6N1aOYNNyFkeAfcAx_6RxCiGMMV2F8XisPLw5wMO17h5jnwPmvSDoEYj3yqurvW9GZpcSGwHypDDEJIjMpM3WBa_rlDA43UmbyqyY8j9ysM"
                                />
                                <img
                                    alt="Patient profile"
                                    className="inline-block h-10 w-10 rounded-full ring-2 ring-[#101c22] object-cover"
                                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuCXZ-BdlrgkSGwNX2au5AoFNmP2Yy3L5BlAPkbU5JgmpsfVrR8dvg9_0tmP7AIc4TcdDVlQq-yGAfUDEAZZ89u12QsOCOZIo2EKYP7_iD_GFwQQKG9kX7CEBKMyUMe_3EImwK4PxRSXPTXynPQ_UnFuyk3uXaA6yafOlVt9KcEBGEAxBRT9n-rLM5SlIOvWyoJlKQT4qm4fH4wDcpj_0yWTsIXi-bvYDObHvhqHh95jlp4peHb_2GVzSNsKiIbNZRjDo746OooINzM"
                                />
                                <img
                                    alt="Specialist profile"
                                    className="inline-block h-10 w-10 rounded-full ring-2 ring-[#101c22] object-cover"
                                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuBLEZNpn43hQ1S18-J0XBRGlAt1HWQENtjn03ciVBOawPuRoi__uKLJPZkq14jex0LF9wDKWqZQwGZW7dCP_PElS_hYBLfO7NOmKJJSFKaoltAH_ibSwFYMVtcP_L9FQQklMYx8CdbJSGk61eVx2pcNVCiAHRQfi8v0eK94rN_rWmFICKlv4rLPmVkyXla3Uu40XEnTWeQp41o7gHXSaprTdjXnqtNQto-53KzL9x97QoYftT21-vhek39wVb7fMbpGWh6jpJCCiDg"
                                />
                            </div>
                            <div className="flex flex-col justify-center">
                                <span className="text-sm font-bold">Trusted by 10k+ Specialists</span>
                                <div className="flex text-yellow-400 text-sm">
                                    {[...Array(5)].map((_, i) => (
                                        <span key={i} className="material-symbols-outlined text-[16px] filled">star</span>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Right Content (60%) */}
            <div className="flex flex-1 flex-col items-center justify-center bg-white px-4 py-12 dark:bg-background-dark sm:px-6 lg:px-20 xl:px-24 w-full lg:w-[60%] overflow-y-auto">
                <div className="w-full max-w-[480px] flex flex-col gap-8">
                    {/* Mobile Header Logo */}
                    <div className="flex lg:hidden items-center gap-2 mb-4 text-primary cursor-pointer" onClick={() => navigate('/')}>
                        <span className="material-symbols-outlined text-3xl">nephrology</span>
                        <span className="text-lg font-bold tracking-tight text-text-main dark:text-white">Nephronication</span>
                    </div>

                    {/* Page Heading */}
                    <div className="flex flex-col gap-2">
                        <h2 className="text-3xl font-black leading-tight tracking-tight text-text-main dark:text-white sm:text-4xl">
                            {authMode === 'signin' ? 'Welcome Back' : 'Create Account'}
                        </h2>
                        <p className="text-base font-normal text-text-sub dark:text-gray-400">
                            {authMode === 'signin'
                                ? 'Please enter your details to access your dashboard.'
                                : 'Fill in your details to create your free account.'
                            }
                        </p>
                    </div>

                    {/* Role Switcher */}
                    <div className="flex w-full rounded-xl bg-[#f0f3f5] p-1 dark:bg-[#1a2c35]">
                        <label className={`flex flex-1 cursor-pointer items-center justify-center rounded-lg py-2.5 text-sm font-medium transition-all ${role === 'patient' ? 'bg-white text-primary shadow-sm dark:bg-[#2c404a]' : 'text-gray-500 dark:text-gray-400'}`}>
                            <input
                                type="radio"
                                name="role"
                                value="patient"
                                checked={role === 'patient'}
                                onChange={() => { setRole('patient'); clearError(); setValidationError(''); }}
                                className="sr-only"
                            />
                            <span className="material-symbols-outlined mr-2 text-[18px]">personal_injury</span>
                            {authMode === 'signin' ? 'Patient Login' : 'I am a Patient'}
                        </label>
                        <label className={`flex flex-1 cursor-pointer items-center justify-center rounded-lg py-2.5 text-sm font-medium transition-all ${role === 'doctor' ? 'bg-white text-primary shadow-sm dark:bg-[#2c404a]' : 'text-gray-500 dark:text-gray-400'}`}>
                            <input
                                type="radio"
                                name="role"
                                value="doctor"
                                checked={role === 'doctor'}
                                onChange={() => { setRole('doctor'); clearError(); setValidationError(''); }}
                                className="sr-only"
                            />
                            <span className="material-symbols-outlined mr-2 text-[18px]">stethoscope</span>
                            {authMode === 'signin' ? 'Doctor Login' : 'I am a Doctor'}
                        </label>
                    </div>

                    {/* Form */}
                    <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
                        {/* Full Name Field (Sign Up only) */}
                        {authMode === 'signup' && (
                            <Input
                                label="Full Name"
                                type="text"
                                placeholder="Enter your full name"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                icon={<span className="material-symbols-outlined">person</span>}
                                required
                            />
                        )}

                        {/* Email Field */}
                        <Input
                            label="Email Address"
                            type="email"
                            placeholder="name@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            icon={<span className="material-symbols-outlined">mail</span>}
                            required
                        />

                        {/* Password Field */}
                        <div className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between">
                                <label className="text-sm font-medium text-text-main dark:text-white">Password</label>
                                {authMode === 'signin' && (
                                    <a className="text-xs font-semibold text-primary hover:text-blue-600" href="#">Forgot Password?</a>
                                )}
                            </div>
                            <div className="relative">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder={authMode === 'signin' ? 'Enter your password' : 'Create a strong password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                    minLength={authMode === 'signup' ? 8 : undefined}
                                    className="w-full rounded-xl border border-[#dbe2e6] bg-white px-4 py-3.5 text-base text-text-main placeholder:text-text-sub focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary dark:border-gray-700 dark:bg-card-dark dark:text-white pr-12"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-4 top-1/2 -translate-y-1/2 text-text-sub hover:text-text-main dark:hover:text-white"
                                >
                                    <span className="material-symbols-outlined text-[20px]">
                                        {showPassword ? 'visibility_off' : 'visibility'}
                                    </span>
                                </button>
                            </div>
                            {authMode === 'signup' && (
                                <p className="text-xs text-text-sub dark:text-gray-500">Must be at least 8 characters</p>
                            )}
                        </div>

                        {/* Confirm Password Field (Sign Up only) */}
                        {authMode === 'signup' && (
                            <div className="flex flex-col gap-1.5">
                                <label className="text-sm font-medium text-text-main dark:text-white">Confirm Password</label>
                                <div className="relative">
                                    <input
                                        type={showConfirmPassword ? 'text' : 'password'}
                                        placeholder="Re-enter your password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        required
                                        className="w-full rounded-xl border border-[#dbe2e6] bg-white px-4 py-3.5 text-base text-text-main placeholder:text-text-sub focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary dark:border-gray-700 dark:bg-card-dark dark:text-white pr-12"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        className="absolute right-4 top-1/2 -translate-y-1/2 text-text-sub hover:text-text-main dark:hover:text-white"
                                    >
                                        <span className="material-symbols-outlined text-[20px]">
                                            {showConfirmPassword ? 'visibility_off' : 'visibility'}
                                        </span>
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Doctor-specific fields (Sign Up only) */}
                        {authMode === 'signup' && role === 'doctor' && (
                            <>
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-sm font-medium text-text-main dark:text-white">
                                        Specialization <span className="text-red-500">*</span>
                                    </label>
                                    <div className="relative">
                                        <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-text-sub text-[20px]">
                                            medical_services
                                        </span>
                                        <select
                                            value={specialization}
                                            onChange={(e) => setSpecialization(e.target.value)}
                                            required
                                            className="w-full rounded-xl border border-[#dbe2e6] bg-white pl-12 pr-4 py-3.5 text-base text-text-main focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary dark:border-gray-700 dark:bg-card-dark dark:text-white appearance-none cursor-pointer"
                                        >
                                            <option value="">Select your specialization</option>
                                            {DOCTOR_SPECIALIZATIONS.map((spec) => (
                                                <option key={spec} value={spec}>{spec}</option>
                                            ))}
                                        </select>
                                        <span className="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 text-text-sub text-[20px] pointer-events-none">
                                            expand_more
                                        </span>
                                    </div>
                                </div>

                                <Input
                                    label="Hospital / Clinic (Optional)"
                                    type="text"
                                    placeholder="Enter your hospital or clinic name"
                                    value={hospital}
                                    onChange={(e) => setHospital(e.target.value)}
                                    icon={<span className="material-symbols-outlined">local_hospital</span>}
                                />
                            </>
                        )}

                        {/* Error Message */}
                        {displayError && (
                            <div className="flex items-center gap-2 text-sm text-red-500 font-medium bg-red-50 dark:bg-red-900/20 p-3 rounded-lg">
                                <span className="material-symbols-outlined text-[18px] filled">error</span>
                                <span>{displayError}</span>
                            </div>
                        )}

                        {/* Remember Me / Terms */}
                        <div className="flex items-center justify-between">
                            {authMode === 'signin' ? (
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={rememberMe}
                                        onChange={(e) => setRememberMe(e.target.checked)}
                                        className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary dark:bg-card-dark dark:border-gray-600"
                                    />
                                    <span className="text-sm text-text-sub dark:text-gray-400">Remember me</span>
                                </label>
                            ) : (
                                <label className="flex items-start gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={agreeToTerms}
                                        onChange={(e) => setAgreeToTerms(e.target.checked)}
                                        className="h-4 w-4 mt-0.5 rounded border-gray-300 text-primary focus:ring-primary dark:bg-card-dark dark:border-gray-600"
                                    />
                                    <span className="text-sm text-text-sub dark:text-gray-400">
                                        I agree to the{' '}
                                        <a href="#" className="text-primary hover:underline font-medium">Terms of Service</a>
                                        {' '}and{' '}
                                        <a href="#" className="text-primary hover:underline font-medium">Privacy Policy</a>
                                    </span>
                                </label>
                            )}
                        </div>

                        {/* Submit Button */}
                        <Button
                            type="submit"
                            size="lg"
                            isLoading={isLoading}
                            className="w-full"
                            rightIcon={!isLoading && <span className="material-symbols-outlined text-[20px] transition-transform group-hover:translate-x-1">arrow_forward</span>}
                        >
                            {authMode === 'signin' ? 'Access Dashboard' : 'Create Account'}
                        </Button>

                        {/* Divider */}
                        <div className="relative flex items-center py-2">
                            <div className="flex-grow border-t border-[#dbe2e6] dark:border-gray-700"></div>
                            <span className="mx-4 flex-shrink-0 text-sm text-text-sub dark:text-gray-500">Or continue with</span>
                            <div className="flex-grow border-t border-[#dbe2e6] dark:border-gray-700"></div>
                        </div>

                        {/* Google Login */}
                        <Button
                            type="button"
                            variant="secondary"
                            size="lg"
                            className="w-full"
                            onClick={handleGoogleSignIn}
                            leftIcon={
                                <svg className="h-5 w-5" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                                </svg>
                            }
                        >
                            Continue with Google
                        </Button>
                    </form>

                    {/* Footer Sign Up/Sign In Link */}
                    <div className="text-center text-sm text-text-sub dark:text-gray-400">
                        {authMode === 'signin' ? (
                            <>
                                Don't have an account?{' '}
                                <button
                                    type="button"
                                    onClick={() => handleModeSwitch('signup')}
                                    className="font-bold text-primary hover:text-blue-600 hover:underline"
                                >
                                    Sign up for free
                                </button>
                            </>
                        ) : (
                            <>
                                Already have an account?{' '}
                                <button
                                    type="button"
                                    onClick={() => handleModeSwitch('signin')}
                                    className="font-bold text-primary hover:text-blue-600 hover:underline"
                                >
                                    Sign in instead
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Auth;
