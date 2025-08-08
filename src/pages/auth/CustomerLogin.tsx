import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { GoogleLogin } from '@react-oauth/google';
import { jwtDecode } from 'jwt-decode';
import { useNavigate } from 'react-router-dom';
import * as faceapi from 'face-api.js';
import axios from 'axios';

const CustomerLogin = () => {
  const [loginType, setLoginType] = useState<'email' | 'phone'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [faceMode, setFaceMode] = useState(false);
  const [suggestedName, setSuggestedName] = useState('');
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtp, setEmailOtp] = useState('');
  const [magicLink, setMagicLink] = useState(false);
  const [biometricLogin, setBiometricLogin] = useState(false);
  const [auth0Mode, setAuth0Mode] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (faceMode) loadFaceAPI();
  }, [faceMode]);

  const loadFaceAPI = async () => {
    await faceapi.nets.tinyFaceDetector.loadFromUri('/models');
    await faceapi.nets.faceLandmark68Net.loadFromUri('/models');
    await faceapi.nets.faceRecognitionNet.loadFromUri('/models');
    startVideo();
  };

  const startVideo = () => {
    navigator.mediaDevices.getUserMedia({ video: true }).then((stream) => {
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    });
  };

  const stopVideo = () => {
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
    }
  };

  const handleFaceLogin = async () => {
    const interval = setInterval(async () => {
      if (!videoRef.current) return;
      const detections = await faceapi.detectSingleFace(
        videoRef.current,
        new faceapi.TinyFaceDetectorOptions()
      );
      if (detections) {
        clearInterval(interval);
        stopVideo();
        alert('✅ Face matched (mock login success)');
        navigate('/welcome-new-user');
      }
    }, 1000);
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setEmail(val);
    const name = val.split('@')[0];
    if (name.length > 2) {
      setSuggestedName(name.charAt(0).toUpperCase() + name.slice(1));
    }
  };

  const handleEmailLogin = async () => {
    try {
      await axios.post('/api/auth/login', { email, password });
      navigate('/welcome-new-user');
    } catch {
      alert('Login failed.');
    }
  };

  const handleSendOtp = async () => {
    try {
      await axios.post('/api/auth/send-otp', { phone });
      setOtpSent(true);
      alert('OTP sent!');
    } catch {
      alert('Failed to send OTP.');
    }
  };

  const handleVerifyOtp = async () => {
    try {
      await axios.post('/api/auth/verify-otp', { phone, otp });
      navigate('/welcome-new-user');
    } catch {
      alert('OTP verification failed.');
    }
  };

  const handleSendEmailOtp = async () => {
    try {
      await axios.post('/api/auth/send-email-otp', { email });
      setEmailOtpSent(true);
      alert('Email OTP sent!');
    } catch {
      alert('Failed to send Email OTP.');
    }
  };

  const handleVerifyEmailOtp = async () => {
    try {
      await axios.post('/api/auth/verify-email-otp', { email, otp: emailOtp });
      navigate('/welcome-new-user');
    } catch {
      alert('Email OTP verification failed.');
    }
  };

  const handleGoogleSuccess = async (credentialResponse: any) => {
    try {
      const decoded: any = jwtDecode(credentialResponse.credential);
      await axios.post('/api/auth/google-login', {
        email: decoded.email,
        name: decoded.name,
        picture: decoded.picture,
        googleId: decoded.sub,
      });
      navigate('/welcome-new-user');
    } catch {
      alert('Google Sign-In failed.');
    }
  };

  const handleBiometricLogin = async () => {
    try {
      alert('🧬 Biometric (mock WebAuthn) login success');
      navigate('/welcome-new-user');
    } catch {
      alert('Biometric login failed');
    }
  };

  const handleAuth0Login = () => {
    window.location.href = `https://YOUR_AUTH0_DOMAIN/authorize?response_type=token&client_id=YOUR_AUTH0_CLIENT_ID&redirect_uri=${window.location.origin}/welcome-new-user`;
  };

  return (
    <div className="relative min-h-screen w-full bg-white flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="bg-white shadow-2xl p-8 rounded-2xl w-[90%] sm:w-[460px]"
      >
        <h2 className="text-2xl font-bold text-center text-blue-600 mb-2">
          Welcome {suggestedName ? suggestedName : 'Back'} 👋
        </h2>
        <p className="text-center text-sm text-gray-600 mb-6">
          Login to continue to MatX
        </p>

        {!faceMode && (
          <div className="flex flex-wrap justify-center gap-3 mb-6">
            <button
              onClick={() => setLoginType('email')}
              className={`px-3 py-2 rounded-xl ${
                loginType === 'email' ? 'bg-blue-600 text-white' : 'border border-gray-400'
              }`}
            >
              Email
            </button>
            <button
              onClick={() => setLoginType('phone')}
              className={`px-3 py-2 rounded-xl ${
                loginType === 'phone' ? 'bg-green-600 text-white' : 'border border-gray-400'
              }`}
            >
              Phone
            </button>
            <button
              onClick={() => setMagicLink(true)}
              className="px-3 py-2 border border-purple-500 rounded-xl"
            >
              Magic Link
            </button>
            <button
              onClick={() => setBiometricLogin(true)}
              className="px-3 py-2 border border-indigo-500 rounded-xl"
            >
              Biometric
            </button>
            <button
              onClick={() => setAuth0Mode(true)}
              className="px-3 py-2 border border-pink-500 rounded-xl"
            >
              Auth0
            </button>
          </div>
        )}

        {!faceMode && loginType === 'email' && !magicLink && !emailOtpSent && (
          <div className="flex flex-col gap-4">
            <input
              type="email"
              value={email}
              onChange={handleEmailChange}
              placeholder="Email"
              className="px-4 py-3 rounded-xl border"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="px-4 py-3 rounded-xl border"
            />
            <button
              onClick={handleEmailLogin}
              className="bg-blue-600 text-white py-3 rounded-xl"
            >
              Login
            </button>
          </div>
        )}

        {!faceMode && loginType === 'phone' && (
          <div className="flex flex-col gap-4">
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone Number"
              className="px-4 py-3 rounded-xl border"
            />
            {otpSent ? (
              <>
                <input
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="Enter OTP"
                  className="px-4 py-3 rounded-xl border"
                />
                <button
                  onClick={handleVerifyOtp}
                  className="bg-green-600 text-white py-3 rounded-xl"
                >
                  Verify OTP
                </button>
              </>
            ) : (
              <button
                onClick={handleSendOtp}
                className="bg-green-500 text-white py-3 rounded-xl"
              >
                Send OTP
              </button>
            )}
          </div>
        )}

        {!faceMode && magicLink && !emailOtpSent && (
          <div className="flex flex-col gap-4">
            <input
              type="email"
              value={email}
              onChange={handleEmailChange}
              placeholder="Enter Email for Magic Link"
              className="px-4 py-3 rounded-xl border"
            />
            <button
              onClick={handleSendEmailOtp}
              className="bg-purple-600 text-white py-3 rounded-xl"
            >
              Send Link
            </button>
          </div>
        )}

        {!faceMode && emailOtpSent && (
          <div className="flex flex-col gap-4">
            <input
              type="text"
              value={emailOtp}
              onChange={(e) => setEmailOtp(e.target.value)}
              placeholder="Enter Email OTP"
              className="px-4 py-3 rounded-xl border"
            />
            <button
              onClick={handleVerifyEmailOtp}
              className="bg-purple-700 text-white py-3 rounded-xl"
            >
              Verify
            </button>
          </div>
        )}

        {biometricLogin && (
          <div className="text-center mt-4">
            <button
              onClick={handleBiometricLogin}
              className="bg-indigo-600 text-white py-3 px-5 rounded-xl"
            >
              Scan Biometrics (Mock)
            </button>
          </div>
        )}

        {auth0Mode && (
          <div className="text-center mt-4">
            <button
              onClick={handleAuth0Login}
              className="bg-pink-600 text-white py-3 px-5 rounded-xl"
            >
              Login with Auth0
            </button>
          </div>
        )}

        {!faceMode && (
          <>
            <div className="flex items-center my-4">
              <div className="flex-grow h-px bg-gray-300"></div>
              <span className="mx-3 text-sm text-gray-500">OR</span>
              <div className="flex-grow h-px bg-gray-300"></div>
            </div>
            <div className="flex justify-center mb-4">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() => alert('Google Sign-In Failed')}
                theme="filled_black"
                width="300"
              />
            </div>
            <div className="text-center text-sm">
              <button
                onClick={() => setFaceMode(true)}
                className="underline text-blue-600"
              >
                🧑‍🦱 Face Login
              </button>
            </div>
          </>
        )}

        {faceMode && (
          <div className="flex flex-col items-center gap-4 mt-4">
            <video ref={videoRef} autoPlay muted className="rounded-xl w-64 h-48 border" />
            <button
              onClick={handleFaceLogin}
              className="bg-purple-600 hover:bg-purple-700 text-white py-2 px-4 rounded-xl"
            >
              Scan Face
            </button>
            <button
              onClick={() => {
                setFaceMode(false);
                stopVideo();
              }}
              className="text-sm text-gray-500 underline"
            >
              Cancel
            </button>
          </div>
        )}

        {!faceMode && (
          <div className="text-center text-sm text-gray-600 mt-6">
            New here?{' '}
            <a href="/register" className="text-blue-500 hover:underline">
              Create an account
            </a>
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default CustomerLogin;
