import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui';

const Landing: React.FC = () => {
    const navigate = useNavigate();

    return (
        <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-background-light dark:bg-background-dark text-text-main dark:text-white font-display transition-colors duration-200">
            {/* Background Mesh Gradient */}
            <div className="fixed inset-0 -z-10 w-full h-full overflow-hidden pointer-events-none">
                <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[100px] -translate-x-1/2 -translate-y-1/2"></div>
                <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-teal-400/10 rounded-full blur-[120px] translate-x-1/3 translate-y-1/3"></div>
                <div className="absolute top-1/2 left-1/2 w-[400px] h-[400px] bg-indigo-300/10 rounded-full blur-[80px] -translate-x-1/2 -translate-y-1/2"></div>
            </div>

            {/* Navigation */}
            <header className="sticky top-0 z-50 w-full backdrop-blur-md bg-white/70 dark:bg-[#111618]/80 border-b border-[#f0f3f5] dark:border-gray-800">
                <div className="w-full px-4 sm:px-6 lg:px-8">
                    <div className="flex h-16 items-center justify-between">
                        {/* Logo - Far Left */}
                        <div className="flex items-center gap-3 flex-shrink-0">
                            <div className="size-8 text-primary">
                                <span className="material-symbols-outlined !text-[32px]">nephrology</span>
                            </div>
                            <h2 className="text-xl font-bold tracking-tight text-text-main dark:text-white">Nephronication</h2>
                        </div>

                        {/* Nav Links - Center (absolute positioned) */}
                        <nav className="hidden md:flex items-center gap-8 absolute left-1/2 transform -translate-x-1/2">
                            <a className="text-sm font-medium text-text-sub dark:text-gray-300 hover:text-primary dark:hover:text-primary transition-colors" href="#">About</a>
                            <a className="text-sm font-medium text-text-sub dark:text-gray-300 hover:text-primary dark:hover:text-primary transition-colors" href="#">Contact</a>
                        </nav>

                        {/* Login Button - Far Right */}
                        <div className="flex-shrink-0">
                            <Button
                                size="sm"
                                onClick={() => navigate('/auth')}
                                rightIcon={<span className="material-symbols-outlined text-sm">login</span>}
                            >
                                Login
                            </Button>
                        </div>
                    </div>
                </div>
            </header>

            <main className="flex-grow flex flex-col justify-center w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 gap-16 md:gap-24">
                {/* Hero Section */}
                <section className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
                    <div className="flex flex-col gap-6 max-w-xl animate-fade-in-up">
                        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                            <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                            </span>
                            AI-Powered Analysis 2.0 Live
                        </div>
                        <h1 className="text-4xl md:text-5xl lg:text-6xl font-black leading-[1.1] tracking-tight text-text-main dark:text-white">
                            Early Detection, <br />
                            <span className="text-primary bg-clip-text text-transparent bg-gradient-to-r from-primary to-teal-400">Better Life.</span>
                        </h1>
                        <h2 className="text-lg md:text-xl text-text-sub dark:text-gray-300 leading-relaxed font-normal">
                            Advanced AI for Chronic Kidney Disease management. Connect with specialists and monitor your renal health in real-time.
                        </h2>
                        <div className="flex gap-4 pt-2">
                            <Button
                                size="lg"
                                onClick={() => navigate('/auth')}
                                className="shadow-lg shadow-primary/25 hover:shadow-primary/40 hover:-translate-y-0.5"
                            >
                                Get Started
                            </Button>
                            <Button
                                variant="ghost"
                                size="lg"
                                rightIcon={<span className="material-symbols-outlined transition-transform group-hover:translate-x-1">arrow_forward</span>}
                                className="group"
                            >
                                Learn More
                            </Button>
                        </div>
                    </div>

                    <div className="relative w-full h-full min-h-[300px] flex items-center justify-center">
                        <div className="absolute inset-0 bg-gradient-to-tr from-primary/20 to-teal-300/20 rounded-full blur-3xl opacity-50"></div>
                        <div
                            className="relative w-full aspect-square md:aspect-[4/3] bg-cover bg-center rounded-2xl shadow-2xl overflow-hidden ring-1 ring-white/20"
                            style={{ backgroundImage: 'url("https://lh3.googleusercontent.com/aida-public/AB6AXuAAsrqaMttMxmbK_hyX2ldzLF5QOn8A9ygSRtRiz3_62TbEngB1i7E5ZePJ7wL4DFKoN6EDy99X4zQbJnUJVYlYXGmMxplqh6GREPPv-qdS1jm16y1jryoDKEY9DeSDYp5Ie9wV7wqEUvhNT4aixkZUa-svj8doEkaBuE6YgGgrNsHi5Jjo2T_z7ibL5LWJcG_aAtxh8W9aMWnkgy_iVCsBrUolWqAp8mvAozRzFsirtyl000r9OxRdtI4dUZGyeUVYS93MogkU2r4")' }}
                        >
                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex flex-col justify-end p-8">
                                <div className="bg-white/90 backdrop-blur-sm p-4 rounded-xl max-w-[240px] shadow-lg transform translate-y-4 md:translate-y-0 md:absolute md:bottom-8 md:right-8">
                                    <div className="flex items-center gap-3 mb-2">
                                        <div className="p-2 bg-green-100 rounded-full text-green-600">
                                            <span className="material-symbols-outlined text-xl">check_circle</span>
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-gray-500 uppercase">Status</p>
                                            <p className="text-sm font-bold text-gray-900">Analysis Complete</p>
                                        </div>
                                    </div>
                                    <div className="h-1.5 w-full bg-gray-200 rounded-full overflow-hidden">
                                        <div className="h-full bg-green-500 w-[98%]"></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Role Selection Section */}
                <section className="flex flex-col gap-8 py-8" id="roles">
                    <div className="text-center max-w-2xl mx-auto mb-4">
                        <h2 className="text-3xl font-bold text-text-main dark:text-white mb-3">Select Your Role</h2>
                        <p className="text-text-sub dark:text-gray-400">Choose your portal to access personalized tools tailored to your needs.</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
                        {/* Patient Card */}
                        <Link
                            to="/auth?role=patient"
                            className="group relative glass-panel rounded-xl p-8 transition-all duration-300 hover:scale-[1.02] hover:shadow-[0_20px_40px_-15px_rgba(10,160,235,0.3)] hover:border-primary/50 flex flex-col gap-6 cursor-pointer"
                        >
                            <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                <span className="material-symbols-outlined text-primary">arrow_outward</span>
                            </div>
                            <div className="size-16 rounded-2xl bg-primary/10 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-white transition-colors duration-300">
                                <span className="material-symbols-outlined !text-[36px]">cardiology</span>
                            </div>
                            <div className="flex flex-col gap-2">
                                <h3 className="text-2xl font-bold text-text-main dark:text-white group-hover:text-primary transition-colors">I am a Patient</h3>
                                <p className="text-text-sub dark:text-gray-300 leading-relaxed group-hover:text-text-main dark:group-hover:text-white transition-colors">
                                    Upload reports, get AI insights, and manage your health QR code securely from home.
                                </p>
                            </div>
                            <div className="mt-auto pt-4 flex items-center text-sm font-bold text-primary opacity-80 group-hover:opacity-100">
                                Enter Portal
                            </div>
                        </Link>

                        {/* Doctor Card */}
                        <Link
                            to="/auth?role=doctor"
                            className="group relative glass-panel rounded-xl p-8 transition-all duration-300 hover:scale-[1.02] hover:shadow-[0_20px_40px_-15px_rgba(20,184,166,0.3)] hover:border-teal-500/50 flex flex-col gap-6 cursor-pointer"
                        >
                            <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                <span className="material-symbols-outlined text-teal-600">arrow_outward</span>
                            </div>
                            <div className="size-16 rounded-2xl bg-teal-500/10 flex items-center justify-center text-teal-600 group-hover:bg-teal-600 group-hover:text-white transition-colors duration-300">
                                <span className="material-symbols-outlined !text-[36px]">stethoscope</span>
                            </div>
                            <div className="flex flex-col gap-2">
                                <h3 className="text-2xl font-bold text-text-main dark:text-white group-hover:text-teal-600 transition-colors">I am a Doctor</h3>
                                <p className="text-text-sub dark:text-gray-300 leading-relaxed group-hover:text-text-main dark:group-hover:text-white transition-colors">
                                    Scan patient QRs, view comprehensive risk assessments, and access federated learning models.
                                </p>
                            </div>
                            <div className="mt-auto pt-4 flex items-center text-sm font-bold text-teal-600 opacity-80 group-hover:opacity-100">
                                Enter Portal
                            </div>
                        </Link>
                    </div>
                </section>
            </main>

            {/* Footer */}
            <footer className="border-t border-[#f0f3f5] dark:border-gray-800 bg-white dark:bg-[#111618] mt-auto">
                <div className="w-full px-4 sm:px-6 lg:px-8 py-8 md:py-10">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-6 text-center md:text-left">
                        {/* Logo & Copyright - Far Left */}
                        <div className="flex items-center gap-2 flex-shrink-0">
                            <div className="size-6 text-text-sub dark:text-gray-500">
                                <span className="material-symbols-outlined !text-[24px]">nephrology</span>
                            </div>
                            <p className="text-text-sub dark:text-gray-500 text-sm font-normal">© 2024 Nephronication. All rights reserved.</p>
                        </div>

                        {/* Links - Far Right */}
                        <div className="flex flex-wrap items-center justify-center md:justify-end gap-6 md:gap-8 flex-shrink-0">
                            <a className="text-text-sub dark:text-gray-400 hover:text-primary text-sm transition-colors" href="#">Privacy Policy</a>
                            <a className="text-text-sub dark:text-gray-400 hover:text-primary text-sm transition-colors" href="#">Terms of Service</a>
                            <a className="text-text-sub dark:text-gray-400 hover:text-primary text-sm transition-colors" href="#">Support</a>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default Landing;
