// SignIn.jsx
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Eye, EyeOff, ShieldCheck, Clock, ArrowLeft } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import {
    loginUser,
    verifyLoginOtp,
    resendLoginOtp,
    cancelOtpStep,
    clearError,
} from '../store/authSlice';
import jmsLogo from '../assets/jms.png';
import SignInSimpleArt from '../components/ui/SignInSimpleArt';

const SignIn = () => {
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [emailError, setEmailError] = useState('');
    const [passwordError, setPasswordError] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);

    // 2FA OTP states
    const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
    const [timeLeft, setTimeLeft] = useState(0);
    const [resendCooldown, setResendCooldown] = useState(0);
    const otpInputRefs = useRef([]);

    // Reset PIN states
    const [isResetMode, setIsResetMode] = useState(false);
    const [resetStep, setResetStep] = useState(1);
    const [resetCode, setResetCode] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [resetMessage, setResetMessage] = useState('');
    const [isResetting, setIsResetting] = useState(false);

    const dispatch = useDispatch();
    const {
        isLoading,
        isResendingOtp,
        error,
        requiresOtp,
        otpExpiryTime,
        otpMessage,
        email: authEmail,
    } = useSelector((state) => state.auth);

    // 5-minute OTP expiry countdown
    useEffect(() => {
        if (!requiresOtp || !otpExpiryTime) {
            setTimeLeft(0);
            return;
        }
        const updateTimer = () => {
            const remaining = Math.max(0, otpExpiryTime - Date.now());
            setTimeLeft(remaining);
        };
        updateTimer();
        const interval = setInterval(updateTimer, 1000);
        return () => clearInterval(interval);
    }, [requiresOtp, otpExpiryTime]);

    // 30-second resend cooldown
    useEffect(() => {
        if (resendCooldown <= 0) return;
        const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
        return () => clearTimeout(timer);
    }, [resendCooldown]);

    // Focus first OTP box when entering OTP step
    useEffect(() => {
        if (requiresOtp && otpInputRefs.current[0]) {
            otpInputRefs.current[0].focus();
        }
    }, [requiresOtp]);

    const formatTime = (ms) => {
        const totalSeconds = Math.floor(ms / 1000);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    };

    const validateEmail = (email) => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    };

    const handleLogin = async (e) => {
        e.preventDefault();

        let isValid = true;
        if (!email.trim()) {
            setEmailError('Email is required');
            isValid = false;
        } else if (!validateEmail(email)) {
            setEmailError('Please enter a valid email address');
            isValid = false;
        } else {
            setEmailError('');
        }

        if (!password.trim()) {
            setPasswordError('Password is required');
            isValid = false;
        } else {
            setPasswordError('');
        }

        if (!isValid) return;

        try {
            const result = await dispatch(loginUser({ email: email.trim(), password })).unwrap();
            if (result?.requires_otp) {
                setOtpDigits(['', '', '', '', '', '']);
                setResendCooldown(30);
            } else {
                navigate('/');
            }
        } catch (error) {
            console.error('Login error:', error);
        }
    };

    const handleOtpChange = (index, value) => {
        const cleaned = value.replace(/\D/g, '').slice(-1);
        const next = [...otpDigits];
        next[index] = cleaned;
        setOtpDigits(next);
        if (error) dispatch(clearError());
        if (cleaned && index < 5 && otpInputRefs.current[index + 1]) {
            otpInputRefs.current[index + 1].focus();
        }
    };

    const handleOtpKeyDown = (index, e) => {
        if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
            if (otpInputRefs.current[index - 1]) {
                otpInputRefs.current[index - 1].focus();
            }
        }
    };

    const handleOtpPaste = (e) => {
        e.preventDefault();
        const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
        if (!pasted) return;
        const next = ['', '', '', '', '', ''];
        for (let i = 0; i < pasted.length; i++) {
            next[i] = pasted[i];
        }
        setOtpDigits(next);
        if (error) dispatch(clearError());
        const focusIdx = Math.min(pasted.length, 5);
        if (otpInputRefs.current[focusIdx]) {
            otpInputRefs.current[focusIdx].focus();
        }
    };

    const handleVerifyOtp = async (e) => {
        e.preventDefault();
        const otp = otpDigits.join('');
        if (otp.length !== 6) return;

        try {
            await dispatch(verifyLoginOtp({ email: authEmail || email.trim(), otp })).unwrap();
            navigate('/');
        } catch (err) {
            console.error('OTP verification error:', err);
        }
    };

    const handleResendOtp = async () => {
        if (isResendingOtp || resendCooldown > 0) return;
        try {
            await dispatch(resendLoginOtp({ email: authEmail || email.trim() })).unwrap();
            setOtpDigits(['', '', '', '', '', '']);
            setResendCooldown(30);
            if (otpInputRefs.current[0]) {
                otpInputRefs.current[0].focus();
            }
        } catch (err) {
            console.error('Resend OTP error:', err);
        }
    };

    const handleBackToSignIn = () => {
        dispatch(cancelOtpStep());
        setOtpDigits(['', '', '', '', '', '']);
        setResendCooldown(0);
    };

    const handleEmailChange = (e) => {
        setEmail(e.target.value);
        if (error) dispatch(clearError());
        if (emailError) setEmailError('');
    };

    const handlePasswordChange = (e) => {
        setPassword(e.target.value);
        if (error) dispatch(clearError());
        if (passwordError) setPasswordError('');
    };

    const handleSendResetCode = async (e) => {
        e.preventDefault();
        if (!validateEmail(email)) {
            setEmailError('Please enter a valid email address');
            return;
        }

        setIsResetting(true);
        setResetMessage('');

        try {
            const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
            const url = `${API_BASE_URL}${API_BASE_URL.endsWith('/') ? '' : '/'}api/auth/reset-pin/send-code/`;
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email.trim() }),
            });

            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || data.message || 'Failed to send reset code');
            }

            setResetMessage('Reset code sent to your email!');
            setResetStep(2);
        } catch (err) {
            setEmailError(err.message);
        } finally {
            setIsResetting(false);
        }
    };

    const handleVerifyReset = async (e) => {
        e.preventDefault();
        if (!resetCode.trim()) {
            setPasswordError('Reset code is required');
            return;
        }
        if (!newPassword.trim()) {
            setPasswordError('New password is required');
            return;
        }

        setIsResetting(true);
        setPasswordError('');
        setResetMessage('');

        try {
            const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
            const url = `${API_BASE_URL}${API_BASE_URL.endsWith('/') ? '' : '/'}api/auth/reset-pin/verify-code/`;
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: email.trim(),
                    code: resetCode.trim(),
                    new_password: newPassword.trim()
                }),
            });

            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || data.message || 'Failed to reset password');
            }

            setResetMessage('Password reset successful! You can now login.');
            setTimeout(() => {
                setIsResetMode(false);
                setResetStep(1);
                setResetCode('');
                setNewPassword('');
                setPassword('');
                setResetMessage('');
            }, 2000);
        } catch (err) {
            setPasswordError(err.message);
        } finally {
            setIsResetting(false);
        }
    };

    return (
            <div className="min-h-screen w-full bg-[#FAFAFC] flex flex-col font-sans overflow-x-hidden overflow-y-auto">
                {/* Top Brand Logo - Clean, without sticky bar border/background */}
                    <div className="w-full px-6 sm:px-14 pt-6 pb-2 shrink-0">
                        <img
                            src={jmsLogo}
                            alt="JMS Logo"
                            className="h-14 sm:h-20 w-auto object-contain cursor-pointer"
                            onClick={() => navigate("/signin")}
                        />
                    </div>

                    {/* Split Screen Content - elevated and centered */}
                        <main className="flex-1 w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 items-center px-4 sm:px-12 py-4 sm:pb-8 gap-8 lg:gap-14">

                            {/* ── LEFT COLUMN: Clean Minimal Art ── */}
                            <div className="lg:col-span-6 flex flex-col items-center justify-center">
                                <SignInSimpleArt />
                            </div>

                            {/* ── RIGHT COLUMN: NWORX Style Clean Auth Form ── */}
                            <div className="lg:col-span-6 w-full max-w-[440px] mx-auto flex flex-col justify-center">
                                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-100 shadow-xl shadow-blue-500/5">

                                    {/* Title Header */}
                                    <div className="mb-5 text-left">
                                        {requiresOtp && !isResetMode ? (
                                            <>
                                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-[#165DFF] text-[11px] font-semibold mb-3">
                                                    <ShieldCheck size={14} />
                                                    <span>2-Step Verification</span>
                                                </div>
                                                <h1 className="text-2xl sm:text-3xl font-bold text-[#172033] tracking-tight">
                                                    Verify your email.
                                                </h1>
                                                <p className="text-xs sm:text-sm text-[#64748B] mt-1.5 leading-relaxed font-normal">
                                                    We sent a 6-digit verification code to{' '}
                                                    <span className="font-semibold text-[#172033]">
                                                        {authEmail || email}
                                                    </span>
                                                    . Enter it below to complete sign in.
                                                </p>
                                            </>
                                        ) : (
                                            <>
                                                <h1 className="text-2xl sm:text-3xl font-bold text-[#172033] tracking-tight">
                                                    {isResetMode ? 'Reset Password' : 'Good to have you back.'}
                                                </h1>
                                                <p className="text-xs sm:text-sm text-[#64748B] mt-1.5 leading-relaxed font-normal">
                                                    {isResetMode
                                                        ? 'Recover access to your account securely'
                                                        : 'Your leads, customer conversations, and campaign activity are all ready when you are.'}
                                                </p>
                                            </>
                                        )}
                                    </div>

                                    {error && (
                                        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-3.5 py-2.5 rounded-xl text-xs">
                                            {error}
                                        </div>
                                    )}

                                    {requiresOtp && !isResetMode ? (
                                        <form onSubmit={handleVerifyOtp} className="space-y-4">
                                            {otpMessage && !error && (
                                                <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-3.5 py-2.5 rounded-xl text-xs">
                                                    {otpMessage}
                                                </div>
                                            )}

                                            {/* 6-Digit OTP Input Boxes */}
                                            <div>
                                                <label className="text-xs font-medium text-[#172033] mb-2 block">
                                                    6-Digit Verification Code
                                                </label>
                                                <div className="flex justify-between gap-2">
                                                    {otpDigits.map((digit, idx) => (
                                                        <input
                                                            key={idx}
                                                            ref={(el) => (otpInputRefs.current[idx] = el)}
                                                            type="text"
                                                            inputMode="numeric"
                                                            maxLength={1}
                                                            value={digit}
                                                            onChange={(e) => handleOtpChange(idx, e.target.value)}
                                                            onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                                                            onPaste={idx === 0 ? handleOtpPaste : undefined}
                                                            disabled={isLoading}
                                                            className="w-11 h-12 sm:w-12 sm:h-13 text-center text-lg font-bold text-[#172033] bg-white rounded-xl border border-[#E5E7EB] focus:border-[#165DFF] focus:ring-2 focus:ring-[#165DFF]/15 outline-none transition-all"
                                                        />
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Expiry Countdown */}
                                            <div className="flex items-center justify-between text-xs pt-0.5">
                                                {timeLeft > 0 ? (
                                                    <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                                                        <Clock size={13} className="text-amber-500" />
                                                        Code expires in{' '}
                                                        <strong className="text-[#172033]">{formatTime(timeLeft)}</strong>
                                                    </span>
                                                ) : (
                                                    <span className="text-red-600 font-medium">
                                                        Code expired. Please request a new one.
                                                    </span>
                                                )}

                                                <button
                                                    type="button"
                                                    onClick={handleResendOtp}
                                                    disabled={isResendingOtp || resendCooldown > 0}
                                                    className="text-[#165DFF] hover:underline font-medium cursor-pointer disabled:text-slate-400 disabled:no-underline disabled:cursor-not-allowed"
                                                >
                                                    {isResendingOtp
                                                        ? 'Sending...'
                                                        : resendCooldown > 0
                                                        ? `Resend in ${resendCooldown}s`
                                                        : 'Resend Code'}
                                                </button>
                                            </div>

                                            {/* Verify Button */}
                                            <button
                                                type="submit"
                                                disabled={isLoading || otpDigits.join('').length !== 6 || timeLeft === 0}
                                                className="w-full !mt-3 py-3 px-4 text-xs font-semibold rounded-xl text-white bg-[#165DFF] hover:bg-[#1247CC] active:bg-[#0D38A8] transition-all shadow-md shadow-blue-500/25 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                                            >
                                                {isLoading ? (
                                                    <div className="flex items-center justify-center gap-2">
                                                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                                        <span>Verifying...</span>
                                                    </div>
                                                ) : (
                                                    <span>Verify &amp; Sign In &rarr;</span>
                                                )}
                                            </button>

                                            {/* Back to Sign In */}
                                            <div className="pt-1 text-center">
                                                <button
                                                    type="button"
                                                    onClick={handleBackToSignIn}
                                                    className="inline-flex items-center gap-1.5 text-xs text-[#64748B] hover:text-[#172033] font-medium cursor-pointer"
                                                >
                                                    <ArrowLeft size={13} />
                                                    <span>Back to Sign In</span>
                                                </button>
                                            </div>
                                        </form>
                                    ) : (
                                    <form onSubmit={handleLogin} className="space-y-4">
                                        {!isResetMode ? (
                                            <>
                                                {/* Email Address Input */}
                                                <div>
                                                    <label className="text-xs font-medium text-[#172033] mb-1.5 block">
                                                        Email Address
                                                    </label>
                                                    <div className="relative">
                                                        <input
                                                            type="email"
                                                            value={email}
                                                            onChange={handleEmailChange}
                                                            placeholder="name@company.com"
                                                            className={`w-full px-3.5 py-2.5 text-xs bg-white rounded-xl border transition-all outline-none ${emailError ? 'border-red-400 focus:border-red-500' : 'border-[#E5E7EB] focus:border-[#165DFF] focus:ring-2 focus:ring-[#165DFF]/10'
                                                                }`}
                                                            required
                                                            disabled={isLoading}
                                                        />
                                                    </div>
                                                    {emailError && (
                                                        <p className="text-xs text-red-600 mt-1">{emailError}</p>
                                                    )}
                                                </div>

                                                {/* Password */}
                                                <div>
                                                    <label className="text-xs font-medium text-[#172033] mb-1.5 block">
                                                        Password
                                                    </label>
                                                    <div className="relative">
                                                        <input
                                                            type={showPassword ? "text" : "password"}
                                                            value={password}
                                                            onChange={handlePasswordChange}
                                                            placeholder="Enter your password"
                                                            className={`w-full pl-3.5 pr-10 py-2.5 text-xs bg-white rounded-xl border transition-all outline-none tracking-normal ${passwordError ? 'border-red-400 focus:border-red-500' : 'border-[#E5E7EB] focus:border-[#165DFF] focus:ring-2 focus:ring-[#165DFF]/10'
                                                                }`}
                                                            required
                                                            disabled={isLoading}
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => setShowPassword(!showPassword)}
                                                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                                        >
                                                            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                                        </button>
                                                    </div>
                                                    {passwordError && (
                                                        <p className="text-xs text-red-600 mt-1">{passwordError}</p>
                                                    )}
                                                </div>

                                                {/* Remember Me & Forgot Password */}
                                                <div className="flex items-center justify-between pt-1">
                                                    <label className="flex items-center gap-2 cursor-pointer text-xs text-[#64748B]">
                                                        <input
                                                            type="checkbox"
                                                            defaultChecked
                                                            className="w-4 h-4 rounded text-[#165DFF] border-slate-300 focus:ring-[#165DFF]"
                                                        />
                                                        <span>Keep me signed in</span>
                                                    </label>
                                                    <button
                                                        type="button"
                                                        onClick={() => setIsResetMode(true)}
                                                        className="text-xs text-[#165DFF] hover:underline font-medium cursor-pointer"
                                                    >
                                                        Forgot password?
                                                    </button>
                                                </div>

                                                {/* Sign In Button */}
                                                <button
                                                    type="submit"
                                                    disabled={isLoading}
                                                    className="w-full !mt-3 py-3 px-4 text-xs font-semibold rounded-xl text-white bg-[#165DFF] hover:bg-[#1247CC] active:bg-[#0D38A8] transition-all shadow-md shadow-blue-500/25 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                                                >
                                                    {isLoading ? (
                                                        <div className="flex items-center justify-center gap-2">
                                                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                                            <span>Signing in...</span>
                                                        </div>
                                                    ) : (
                                                        <span>Sign In &rarr;</span>
                                                    )}
                                                </button>

                                                <div className="pt-2 text-center">
                                                    <p className="text-xs text-[#64748B]">
                                                        New to JMS?{" "}
                                                        <span
                                                            onClick={() => navigate("/signup")}
                                                            className="text-[#165DFF] font-medium cursor-pointer hover:underline"
                                                        >
                                                            Create an account
                                                        </span>
                                                    </p>
                                                </div>
                                            </>
                                        ) : (
                                            /* RESET PIN FLOW */
                                            <>
                                                {resetStep === 1 && (
                                                    <>
                                                        <div>
                                                            <label className="text-xs font-medium text-[#172033] mb-1.5 block">
                                                                Email Address
                                                            </label>
                                                            <div className="relative">
                                                                <Mail size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                                                <input
                                                                    type="email"
                                                                    value={email}
                                                                    onChange={handleEmailChange}
                                                                    placeholder="Enter registered email"
                                                                    className={`w-full pl-10 pr-4 py-2.5 text-sm bg-white rounded-xl border transition-all outline-none ${
                                                                        emailError ? 'border-red-400 focus:border-red-500' : 'border-[#E5E7EB] focus:border-[#165DFF]'
                                                                    }`}
                                                                    required
                                                                    disabled={isResetting}
                                                                />
                                                            </div>
                                                            {emailError && (
                                                                <p className="text-xs text-red-600 mt-1">{emailError}</p>
                                                            )}
                                                        </div>

                                                        <button
                                                            type="button"
                                                            onClick={handleSendResetCode}
                                                            disabled={isResetting || !email.trim() || !validateEmail(email)}
                                                            className="w-full py-2.5 px-4 rounded-xl text-sm font-medium text-white bg-[#165DFF] hover:bg-[#1247CC] transition-all shadow-md shadow-blue-500/20 disabled:bg-slate-300 cursor-pointer"
                                                        >
                                                            {isResetting ? "Sending Code..." : "Send Verification Code"}
                                                        </button>
                                                    </>
                                                )}

                                                {resetStep === 2 && (
                                                    <>
                                                        <div>
                                                            <label className="text-xs font-medium text-[#172033] mb-1.5 block">
                                                                6-Digit Code
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={resetCode}
                                                                onChange={(e) => {
                                                                    const cleaned = e.target.value.replace(/\D/g, '').slice(0, 6);
                                                                    setResetCode(cleaned);
                                                                }}
                                                                onPaste={(e) => {
                                                                    e.preventDefault();
                                                                    const pasted = e.clipboardData.getData('text');
                                                                    const cleaned = pasted.replace(/\D/g, '').slice(0, 6);
                                                                    setResetCode(cleaned);
                                                                }}
                                                                placeholder="123456"
                                                                maxLength={6}
                                                                className="w-full px-4 py-2.5 text-sm bg-white rounded-xl border border-[#E5E7EB] focus:border-[#165DFF] outline-none tracking-widest text-center font-bold"
                                                                required
                                                            />
                                                        </div>

                                                        <div>
                                                            <label className="text-xs font-medium text-[#172033] mb-1.5 block">
                                                                New PIN / Password
                                                            </label>
                                                            <div className="relative">
                                                                <input
                                                                    type={showNewPassword ? "text" : "password"}
                                                                    value={newPassword}
                                                                    onChange={(e) => setNewPassword(e.target.value)}
                                                                    placeholder="Enter new PIN"
                                                                    className={`w-full pl-4 pr-10 py-2.5 text-sm bg-white rounded-xl border transition-all outline-none ${
                                                                        passwordError ? 'border-red-400 focus:border-red-500' : 'border-[#E5E7EB] focus:border-[#165DFF]'
                                                                    }`}
                                                                    required
                                                                />
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setShowNewPassword(!showNewPassword)}
                                                                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                                                                    title={showNewPassword ? "Hide password" : "Show password"}
                                                                >
                                                                    {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                                                </button>
                                                            </div>
                                                            {passwordError && (
                                                                <p className="text-xs text-red-600 mt-1">{passwordError}</p>
                                                            )}
                                                        </div>

                                                        <button
                                                            type="button"
                                                            onClick={handleVerifyReset}
                                                            disabled={isResetting || resetCode.length !== 6 || !newPassword.trim()}
                                                            className="w-full py-2.5 px-4 rounded-xl text-sm font-medium text-white bg-[#165DFF] hover:bg-[#1247CC] transition-all shadow-md shadow-blue-500/20 disabled:bg-slate-300 cursor-pointer"
                                                        >
                                                            {isResetting ? "Updating..." : "Reset PIN"}
                                                        </button>
                                                    </>
                                                )}

                                                <div className="text-center pt-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => { setIsResetMode(false); setResetStep(1); setResetMessage(''); setPasswordError(''); setEmailError(''); }}
                                                        className="text-xs text-[#64748B] hover:text-[#172033] font-medium cursor-pointer"
                                                    >
                                                        Back to Sign In
                                                    </button>
                                                </div>
                                            </>
                                        )}

                                        {/* Notifications / Errors */}
                                        {resetMessage && (
                                            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-2.5 rounded-xl text-xs">
                                                {resetMessage}
                                            </div>
                                        )}
                                    </form>
                                    )}
                                </div>
                            </div>
                        </main>
                </div>
                );
};

                export default SignIn;
