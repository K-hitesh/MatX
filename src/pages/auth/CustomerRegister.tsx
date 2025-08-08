import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import { User, Mail, Phone, Lock, MapPin, Building, Globe, Home, Package, Briefcase, Eye, EyeOff, CheckCircle, XCircle, Lightbulb, TrendingUp, Gift, Sparkles, Sun, Moon, ChevronLeft, ChevronRight, Camera, MessageSquare, Palette, Award, Wallet, Map, Send } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js'; // Import useAuth

// Helper component for floating label inputs
const FloatingInput = ({ id, label, type = "text", value, onChange, icon: Icon, required = false, isPassword = false, showPasswordToggle = false, toggleShowPassword = () => {}, isDarkMode, options = [], showPasswordProp }) => (
  <motion.div className="relative group" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
    {Icon && <Icon className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? 'text-gray-400' : 'text-gray-600'} group-focus-within:text-blue-500 transition-colors`} size={20} />}
    {type === "select" ? (
      <select
        id={id}
        value={value}
        onChange={onChange}
        className={`w-full pl-10 pr-4 py-3 border-2 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 shadow-sm transition-all duration-200 ${isDarkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white/70 border-gray-300 text-gray-900'} peer appearance-none`}
        required={required}
      >
        <option value="" disabled>{label}</option>
        {options.map(option => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    ) : (
      <input
        type={isPassword && showPasswordToggle ? (showPasswordProp ? 'text' : 'password') : type} // Corrected: Simplified logic
        id={id}
        placeholder=" "
        value={value}
        onChange={onChange}
        className={`w-full pl-10 pr-4 py-3 border-2 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 shadow-sm transition-all duration-200 ${isDarkMode ? 'bg-gray-700 border-gray-600 text-white placeholder-gray-500' : 'bg-white/70 border-gray-300 text-gray-900'} peer`}
        required={required}
      />
    )}
    <label htmlFor={id} className={`absolute left-10 -top-2.5 text-sm px-1 peer-placeholder-shown:top-1/2 peer-placeholder-shown:text-base peer-placeholder-shown:text-gray-400 peer-focus:-top-2.5 peer-focus:text-sm transition-all duration-200 -translate-y-1/2 ${isDarkMode ? 'bg-gray-800 text-gray-400 peer-focus:text-blue-400' : 'bg-white/70 text-gray-600 peer-focus:text-blue-600'}`}>
      {label}
    </label>
    {showPasswordToggle && (
      <button
        type="button"
        onClick={toggleShowPassword}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-900 focus:outline-none"
      >
        {showPasswordProp ? <EyeOff size={20} /> : <Eye size={20} />} {/* Corrected: Use showPasswordProp */}
      </button>
    )}
  </motion.div>
);

const Register = () => {
  const navigate = useNavigate();
  const { login } = useAuth(); // Use the login function from AuthContext

  // Initialize step from localStorage, default to 1
  const [step, setStep] = useState(() => {
    const savedStep = localStorage.getItem('registrationStep');
    return savedStep ? parseInt(savedStep, 10) : 1;
  });

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Location details
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('');

  const [role, setRole] = useState<'customer' | 'provider'>('customer'); // Role selection
  const [agreedToTerms, setAgreedToTerms] = useState(false); // Legal consent
  const [agreedToPrivacy, setAgreedToPrivacy] = useState(false); // Privacy consent
  const [ageConfirmed, setAgeConfirmed] = useState(false); // Age confirmation
  const [optInEmails, setOptInEmails] = useState(true); // Email opt-in
  const [referralCode, setReferralCode] = useState(''); // Referral code

  const [loading, setLoading] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false); // Dark mode toggle
  const [backgroundUrl, setBackgroundUrl] = useState(''); // Dynamic background
  const [showSocialProof, setShowSocialProof] = useState(false); // Social proof popup
  const [socialProofMessage, setSocialProofMessage] = useState('');
  const [showSpinWheel, setShowSpinWheel] = useState(false); // Spin the wheel
  const [roomPhoto, setRoomPhoto] = useState<File | null>(null); // Room photo upload
  const [aiAssistantMessage, setAiAssistantMessage] = useState("Hi! I'm Ava, your design buddy. Need help filling this form?");
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null); // Personality selector

  // AI Chatbot State
  const [isChatbotOpen, setIsChatbotOpen] = useState(false);
  const [chatHistory, setChatHistory] = useState<{ role: string; parts: { text: string }[] }[]>([]);
  const [userMessage, setUserMessage] = useState('');
  const chatMessagesEndRef = useRef<HTMLDivElement>(null);


  // Spin Wheel State
  const [isSpinning, setIsSpinning] = useState(false);
  const [prize, setPrize] = useState<string | null>(null);
  const wheelRef = useRef<HTMLDivElement>(null);
  const [hasSpun, setHasSpun] = useState(() => {
    // Check localStorage if the user has already spun the wheel
    return localStorage.getItem('hasSpunWheel') === 'true';
  });

  const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const BASE_URL = import.meta.env.VITE_API_BASE;

  // Static data for countries and states (for dropdowns)
  const countries = [
    { value: 'India', label: 'India' },
    { value: 'USA', label: 'United States' },
    { value: 'Canada', label: 'Canada' },
    { value: 'UK', label: 'United Kingdom' },
    { value: 'Australia', label: 'Australia' },
    { value: 'Germany', label: 'Germany' },
    { value: 'France', label: 'France' },
    { value: 'Japan', label: 'Japan' },
    { value: 'China', label: 'China' },
    { value: 'Brazil', label: 'Brazil' },
    // Add more countries as needed
  ].sort((a, b) => a.label.localeCompare(b.label)); // Sort alphabetically

  const indianStates = [
    { value: 'Andhra Pradesh', label: 'Andhra Pradesh' },
    { value: 'Arunachal Pradesh', label: 'Arunachal Pradesh' },
    { value: 'Assam', label: 'Assam' },
    { value: 'Bihar', label: 'Bihar' },
    { value: 'Chhattisgarh', label: 'Chhattisgarh' },
    { value: 'Goa', label: 'Goa' },
    { value: 'Gujarat', label: 'Gujarat' },
    { value: 'Haryana', label: 'Haryana' },
    { value: 'Himachal Pradesh', label: 'Himachal Pradesh' },
    { value: 'Jharkhand', label: 'Jharkhand' },
    { value: 'Karnataka', label: 'Karnataka' },
    { value: 'Kerala', label: 'Kerala' },
    { value: 'Madhya Pradesh', label: 'Madhya Pradesh' },
    { value: 'Maharashtra', label: 'Maharashtra' },
    { value: 'Manipur', label: 'Manipur' },
    { value: 'Meghalaya', label: 'Meghalaya' },
    { value: 'Mizoram', label: 'Mizoram' },
    { value: 'Nagaland', label: 'Nagaland' },
    { value: 'Odisha', label: 'Odisha' },
    { value: 'Punjab', label: 'Punjab' },
    { value: 'Rajasthan', label: 'Rajasthan' },
    { value: 'Sikkim', label: 'Sikkim' },
    { value: 'Tamil Nadu', label: 'Tamil Nadu' },
    { value: 'Telangana', label: 'Telangana' },
    { value: 'Tripura', label: 'Tripura' },
    { value: 'Uttar Pradesh', label: 'Uttar Pradesh' },
    { value: 'Uttarakhand', label: 'Uttarakhand' },
    { value: 'West Bengal', label: 'West Bengal' },
    { value: 'Andaman and Nicobar Islands', label: 'Andaman and Nicobar Islands' },
    { value: 'Chandigarh', label: 'Chandigarh' },
    { value: 'Dadra and Nagar Haveli and Daman and Diu', label: 'Dadra and Nagar Haveli and Daman and Diu' },
    { value: 'Lakshadweep', label: 'Lakshadweep' },
    { value: 'Delhi', label: 'National Capital Territory of Delhi' },
    { value: 'Puducherry', label: 'Puducherry' }
  ].sort((a, b) => a.label.localeCompare(b.label)); // Sort alphabetically


  // Save step to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('registrationStep', step.toString());
  }, [step]);

  // Dynamic Background (Time-based)
  useEffect(() => {
    const updateBackground = () => {
      const hour = new Date().getHours();
      // New background image for day time: modern building interior/materials
      if (hour >= 6 && hour < 18) {
        setBackgroundUrl('https://images.pexels.com/photos/3935702/pexels-photo-3935702.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=1'); // High-quality AR/interior design image
      } else {
        // Night time: cozy AR showroom / city lights
        setBackgroundUrl('https://images.pexels.com/photos/169647/pexels-photo-169647.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=1');
      }
    };
    updateBackground();
    const interval = setInterval(updateBackground, 60000 * 60); // Update every hour
    return () => clearInterval(interval);
  }, []);

  // Social Proof Popups (Mock Data)
  useEffect(() => {
    // This effect will now be triggered by a custom event from handleRegister
    // The interval for mock users is removed to avoid conflict with real-time simulation
  }, []);

  // --- AI/Smart Features ---
  // Auto-suggest full name from email (simple heuristic)
  useEffect(() => {
    if (email && !name && email.includes('@') && email.length > 5) {
      const suggestedName = email.split('@')[0].replace(/[^a-zA-Z]/g, ' ').split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
      setName(suggestedName.trim());
    }
  }, [email, name]);

  // Pre-fill city from IP location (requires external API)
  useEffect(() => {
    const fetchLocation = async () => {
      try {
        const response = await fetch('http://ip-api.com/json/');
        const data = await response.json();
        if (data.status === 'success') {
          setCity(data.city || '');
          setState(data.regionName || '');
          setCountry(data.country || '');
          setPostalCode(data.zip || '');
          toast.success('Location pre-filled from IP!');
        }
      } catch (error) {
        console.error('Failed to fetch IP location:', error);
      }
    };
    // Only fetch if location fields are empty and not loading
    if (!city && !state && !country && !postalCode && !loading) {
      fetchLocation();
    }
  }, [city, state, country, postalCode, loading]);

  // Function to get current geolocation
  const getCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          // Using OpenStreetMap Nominatim for reverse geocoding
          const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
          const data = await response.json();
          if (data && data.address) {
            setCity(data.address.city || data.address.town || data.address.village || '');
            setState(data.address.state || '');
            setCountry(data.address.country || '');
            setPostalCode(data.address.postcode || '');
            toast.success('Location filled from current GPS!');
          }
        } catch (error) {
          console.error('Failed to reverse geocode location:', error);
          toast.error('Could not determine city from GPS.');
        }
      }, (error) => {
        console.error('Geolocation error:', error);
        toast.error('Geolocation denied or unavailable.');
      });
    } else {
      toast.error('Geolocation is not supported by your browser.');
    }
  };

  // Password Strength Validation
  const validatePassword = (pw: string) => {
    const hasUpperCase = /[A-Z]/.test(pw);
    const hasLowerCase = /[a-z]/.test(pw);
    const hasDigit = /\d/.test(pw);
    const hasSpecialChar = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]+/.test(pw);
    const isLongEnough = pw.length >= 8; // Minimum 8 characters

    return {
      hasUpperCase,
      hasLowerCase,
      hasDigit,
      hasSpecialChar,
      isLongEnough,
      isStrong: hasUpperCase && hasLowerCase && hasDigit && hasSpecialChar && isLongEnough,
    };
  };

  const passwordStrength = validatePassword(password);

  // Animation variants for Framer Motion
  const containerVariants = {
    hidden: { opacity: 0, y: 50, scale: 0.8 },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        type: "spring",
        stiffness: 80,
        damping: 15,
        when: "beforeChildren",
        staggerChildren: 0.15
      }
    },
    exit: { opacity: 0, y: -50, scale: 0.8, transition: { duration: 0.3 } }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100, damping: 12 } },
  };

  const buttonVariants = {
    hover: { scale: 1.05, boxShadow: "0px 8px 15px rgba(0,0,0,0.2)" },
    tap: { scale: 0.95 }
  };

  const popupVariants = {
    hidden: { opacity: 0, x: 100 },
    visible: { opacity: 1, x: 0, transition: { type: "spring", stiffness: 100, damping: 10 } },
    exit: { opacity: 0, x: 100, transition: { duration: 0.3 } }
  };

  // Google Sign-In initialization
  useEffect(() => {
    const renderGoogleButton = () => {
      if (window.google && window.google.accounts && window.google.accounts.id && document.getElementById('googleSignUpDiv')) {
        if (! (window as any).__gsi_prompted_register__) {
          window.google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: handleGoogleResponse,
          });

          window.google.accounts.id.renderButton(
            document.getElementById('googleSignUpDiv')!,
            { theme: 'outline', size: 'large', text: 'signup_with' }
          );
          (window as any).__gsi_prompted_register__ = true;
        }
      } else {
        // Retry after a short delay if Google API is not ready
        setTimeout(renderGoogleButton, 100);
      }
    };

    if (GOOGLE_CLIENT_ID) {
      renderGoogleButton();
    } else {
      console.warn("VITE_GOOGLE_CLIENT_ID is not set. Google signup will not be available.");
      toast.error("Google signup not configured.");
    }
  }, [GOOGLE_CLIENT_ID]);

  const handleGoogleResponse = async (response: any) => {
    const tokenId = response.credential;
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/auth/google-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tokenId }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.message || 'Google sign-up failed');
        setLoading(false);
        return;
      }

      // Assuming login function exists in AuthContext and handles auto-login
      login(data.user, data.token); // Use login from AuthContext
      toast.success(`Welcome, ${data.user.name}!`);
      localStorage.removeItem('registrationStep'); // Clear step on successful registration
      navigate('/welcome-new-user'); // New welcome page route
    } catch (err) {
      toast.error('Google sign-up error. Try again.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      // Validate Step 1 fields
      if (!name || !email || !phone || !password || !confirmPassword) {
        toast.error('Please fill all required fields in Step 1.');
        return;
      }
      if (password !== confirmPassword) {
        toast.error('Passwords do not match.');
        return;
      }
      if (!passwordStrength.isStrong) {
        toast.error('Password is not strong enough. Please meet all requirements.');
        return;
      }
      setStep(2);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    if (step === 2) {
      // Validate Step 2 fields
      if (!addressLine1 || !city || !state || !postalCode || !country) {
        toast.error('Please fill all required address fields.');
        return;
      }
      if (!agreedToTerms || !agreedToPrivacy || !ageConfirmed) {
        toast.error('You must agree to all legal consents.');
        return;
      }
    }

    setLoading(true);

    try {
      const res = await fetch(`${BASE_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          name, 
          email, 
          phone, 
          password, 
          role, 
          address: { 
            addressLine1,
            addressLine2,
            city,
            state,
            postalCode,
            country
          },
          optInEmails, 
          referralCode: referralCode || undefined, 
          selectedStyle // Include selected style
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        // This is where the "something went wrong" likely originates if backend returns error
        toast.error(data.message || 'Registration failed');
        setLoading(false);
        return;
      }

      // Auto-login after register (if AuthContext.login is uncommented)
      login(data.user, data.token); // Use login from AuthContext
      toast.success(`Welcome, ${data.user.name}! Your account has been created.`);
      
      // Trigger social proof pop-up with actual registered user's info
      // Ensure data.user and data.user.address.city exist before accessing
      if (data.user && data.user.address && data.user.address.city) {
        setSocialProofMessage(`Just now: ${data.user.name} from ${data.user.address.city} registered!`);
        setShowSocialProof(true);
        setTimeout(() => setShowSocialProof(false), 5000); // Hide after 5 seconds
      } else {
        console.warn("User data or address missing in registration response for social proof.");
      }


      // Clear step from localStorage on successful registration
      localStorage.removeItem('registrationStep');
      // Post-registration flow: Redirect to a welcome page or directly home
      navigate('/welcome-new-user'); // New route for welcome/tutorial
    } catch (err) {
      // This catch block handles network errors or errors thrown before res.json()
      toast.error('Something went wrong. Please check your network and try again.');
      console.error("Frontend registration fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  const renderPasswordValidation = () => (
    <motion.div variants={itemVariants} className="text-xs text-gray-700 mt-2 space-y-1">
      <p className={`flex items-center ${passwordStrength.isLongEnough ? 'text-green-600' : 'text-red-500'}`}>
        {passwordStrength.isLongEnough ? <CheckCircle size={12} className="mr-1" /> : <XCircle size={12} className="mr-1" />}
        Min 8 characters
      </p>
      <p className={`flex items-center ${passwordStrength.hasUpperCase ? 'text-green-600' : 'text-red-500'}`}>
        {passwordStrength.hasUpperCase ? <CheckCircle size={12} className="mr-1" /> : <XCircle size={12} className="mr-1" />}
        Uppercase letter
      </p>
      <p className={`flex items-center ${passwordStrength.hasLowerCase ? 'text-green-600' : 'text-red-500'}`}>
        {passwordStrength.hasLowerCase ? <CheckCircle size={12} className="mr-1" /> : <XCircle size={12} className="mr-1" />}
        Lowercase letter
      </p>
      <p className={`flex items-center ${passwordStrength.hasDigit ? 'text-green-600' : 'text-red-500'}`}>
        {passwordStrength.hasDigit ? <CheckCircle size={12} className="mr-1" /> : <XCircle size={12} className="mr-1" />}
        Number
      </p>
      <p className={`flex items-center ${passwordStrength.hasSpecialChar ? 'text-green-600' : 'text-red-500'}`}>
        {passwordStrength.hasSpecialChar ? <CheckCircle size={12} className="mr-1" /> : <XCircle size={12} className="mr-1" />}
        Special character
      </p>
    </motion.div>
  );

  const handleRoomPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setRoomPhoto(e.target.files[0]);
      toast.success('Room photo selected!');
    }
  };

  // Updated prizes with probabilities
  const prizes = [
    { name: '₹100 Coupon', value: 100, color: '#FF4500', weight: 3 }, // 3%
    { name: '₹50 Coupon', value: 50, color: '#FFA500', weight: 5 },   // 5%
    { name: '₹20 Coupon', value: 20, color: '#FFD700', weight: 7 },   // 7%
    { name: 'Free Delivery', value: 'free_delivery', color: '#32CD32', weight: 10 }, // 10%
    { name: 'Free 3D Design Service', value: 'free_design', color: '#1E90FF', weight: 10 }, // 10%
    { name: 'Better Luck Next Time', value: 0, color: '#808080', weight: 65 }, // 65%
  ];

  const selectRandomPrize = useCallback(() => {
    const totalWeight = prizes.reduce((sum, p) => sum + p.weight, 0);
    let random = Math.random() * totalWeight;

    for (let i = 0; i < prizes.length; i++) {
      if (random < prizes[i].weight) {
        return prizes[i];
      }
      random -= prizes[i].weight;
    }
    return prizes[0]; // Fallback
  }, [prizes]);


  const spinWheel = () => {
    if (isSpinning || hasSpun) {
      toast.error("You can only spin the wheel once per account!");
      return;
    }

    setIsSpinning(true);
    setPrize(null);

    const selectedPrize = selectRandomPrize();
    const segmentAngle = 360 / prizes.length; // Angle per segment (for visual positioning)

    // Find the index of the selected prize to calculate target rotation
    const prizeIndex = prizes.findIndex(p => p.name === selectedPrize.name && p.value === selectedPrize.value);
    
    // Calculate a random degree within the target segment
    // Add a small random offset to make it less predictable, but still land in the correct segment
    // This calculation ensures the pointer lands within the selected segment, regardless of segment size
    const targetSegmentStartAngle = prizeIndex * segmentAngle;
    const targetSegmentEndAngle = (prizeIndex + 1) * segmentAngle;
    const randomAngleInSegment = targetSegmentStartAngle + (Math.random() * (segmentAngle - 2)) + 1; // 1-degree buffer from edges

    const totalSpins = 5; // Number of full rotations
    const finalDegree = totalSpins * 360 + (360 - randomAngleInSegment); // Rotate to land on the prize

    if (wheelRef.current) {
      wheelRef.current.style.transition = 'transform 5s cubic-bezier(0.25, 0.1, 0.25, 1)';
      wheelRef.current.style.transform = `rotate(${finalDegree}deg)`;
    }

    setTimeout(() => {
      setIsSpinning(false);
      setPrize(selectedPrize.name);
      setHasSpun(true); // Mark as spun
      localStorage.setItem('hasSpunWheel', 'true'); // Persist this state
      toast.success(`Congratulations! You won: ${selectedPrize.name}`);
      
      if (typeof selectedPrize.value === 'number' && selectedPrize.value > 0) {
        toast.success(`₹${selectedPrize.value} added to your wallet! (Mock)`);
      }
      if (wheelRef.current) {
        // Reset transition and transform to the final position for future spins (if allowed)
        // This prevents the wheel from "snapping" back to 0deg after the animation
        wheelRef.current.style.transition = 'none';
        wheelRef.current.style.transform = `rotate(${finalDegree % 360}deg)`;
      }
    }, 5000); // Match spin duration
  };


  const renderSpinWheel = () => (
    <motion.div 
      initial={{ opacity: 0, scale: 0.5 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.5 }}
      transition={{ duration: 0.5 }}
      className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 rounded-xl p-4"
    >
      <motion.div
        className={`relative p-8 rounded-xl shadow-lg text-center w-full max-w-md ${isDarkMode ? 'bg-gray-800 text-white' : 'bg-white text-gray-900'}`}
        initial={{ y: -50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 50, opacity: 0 }}
        transition={{ type: "spring", stiffness: 100, damping: 10 }}
      >
        <h3 className="text-3xl font-bold mb-6 text-blue-600">Spin to Win!</h3>
        <div className="relative w-64 h-64 mx-auto mb-6 rounded-full overflow-hidden border-4 border-blue-500 shadow-xl">
          {/* Wheel Container - Using SVG for better segment control */}
          <svg viewBox="0 0 200 200" className="w-full h-full" style={{ transform: wheelRef.current ? wheelRef.current.style.transform : 'rotate(0deg)' }} ref={wheelRef}>
            {prizes.map((p, i) => {
              const segmentAngle = 360 / prizes.length;
              const startAngle = i * segmentAngle;
              const endAngle = (i + 1) * segmentAngle;

              // Convert angles to radians
              const startRad = (startAngle - 90) * Math.PI / 180;
              const endRad = (endAngle - 90) * Math.PI / 180;

              // Arc path calculations
              const largeArcFlag = segmentAngle > 180 ? 1 : 0;
              const x1 = 100 + 100 * Math.cos(startRad);
              const y1 = 100 + 100 * Math.sin(startRad);
              const x2 = 100 + 100 * Math.cos(endRad);
              const y2 = 100 + 100 * Math.sin(endRad);

              // Text position (mid-point of the arc, slightly inwards)
              const textMidAngle = (startAngle + endAngle) / 2 - 90;
              const textX = 100 + 70 * Math.cos(textMidAngle * Math.PI / 180);
              const textY = 100 + 70 * Math.sin(textMidAngle * Math.PI / 180);

              return (
                <g key={i}>
                  <path
                    d={`M100,100 L${x1},${y1} A100,100 0 ${largeArcFlag},1 ${x2},${y2} Z`}
                    fill={p.color}
                    stroke={isDarkMode ? '#4a5568' : '#cbd5e0'}
                    strokeWidth="1"
                  />
                  <text
                    x={textX}
                    y={textY}
                    fill={p.value === 0 ? 'white' : 'black'}
                    fontSize="10"
                    fontWeight="bold"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    transform={`rotate(${textMidAngle + 90}, ${textX}, ${textY})`} // Rotate text to align with segment
                  >
                    {p.name}
                  </text>
                </g>
              );
            })}
          </svg>
          {/* Pointer */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-b-[20px] border-b-red-500 z-10"></div>
        </div>

        {!isSpinning && !prize && !hasSpun && (
          <motion.button
            onClick={spinWheel}
            variants={buttonVariants}
            whileHover="hover"
            whileTap="tap"
            className="mt-4 px-8 py-3 bg-blue-600 text-white font-bold rounded-full shadow-lg hover:bg-blue-700 transition-colors flex items-center justify-center mx-auto"
          >
            <Award size={24} className="mr-2" /> Start Spin!
          </motion.button>
        )}

        {isSpinning && (
          <p className="text-lg font-semibold text-blue-500 animate-pulse">Spinning...</p>
        )}

        {hasSpun && !isSpinning && !prize && ( // Show message if already spun and no current prize displayed
            <p className="text-lg font-semibold text-gray-500">You've already spun the wheel for this account!</p>
        )}

        {prize && !isSpinning && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 text-xl font-bold text-green-600"
          >
            You Won: {prize}!
            {prize.includes('Coupon') && (
              <button
                onClick={() => {
                  toast.success(`₹${prize.match(/\d+/)?.[0]} added to your wallet! (Mock)`);
                  setShowSpinWheel(false);
                  setPrize(null);
                }}
                className="mt-3 px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center justify-center mx-auto"
              >
                <Wallet size={20} className="mr-2" /> Add to Wallet
              </button>
            )}
            {!prize.includes('Coupon') && prize !== 'Better Luck Next Time' && (
              <button
                onClick={() => {
                  toast.success(`Claimed: ${prize}! (Mock)`);
                  setShowSpinWheel(false);
                  setPrize(null);
                }}
                className="mt-3 px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center justify-center mx-auto"
              >
                <Award size={20} className="mr-2" /> Claim Prize
              </button>
            )}
            {prize === 'Better Luck Next Time' && (
              <button
                onClick={() => {
                  setShowSpinWheel(false);
                  setPrize(null);
                }}
                className="mt-3 px-6 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors flex items-center justify-center mx-auto"
              >
                Close
              </button>
            )}
          </motion.div>
        )}

        <button
          onClick={() => { setShowSpinWheel(false); setPrize(null); setIsSpinning(false); }}
          className="absolute top-3 right-3 p-2 rounded-full bg-white/20 backdrop-blur-sm text-gray-600 hover:bg-white/30 transition-colors"
        >
          <XCircle size={20} />
        </button>
      </motion.div>
    </motion.div>
  );

  // Function to send message to AI assistant
  const sendMessageToAI = async () => {
    if (!userMessage.trim()) return;

    const newUserMessage = { role: "user", parts: [{ text: userMessage }] };
    setChatHistory((prev) => [...prev, newUserMessage]);
    setUserMessage(""); // Clear input

    try {
      const apiKey = ""; // Canvas will provide this at runtime
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;
      
      const payload = {
        contents: [...chatHistory, newUserMessage], // Send entire history + new message
      };

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const result = response.json();

      if (result.candidates && result.candidates.length > 0 &&
          result.candidates[0].content && result.candidates[0].content.parts &&
          result.candidates[0].content.parts.length > 0) {
        const aiResponseText = result.candidates[0].content.parts[0].text;
        setChatHistory((prev) => [...prev, { role: "model", parts: [{ text: aiResponseText }] }]);
      } else {
        setChatHistory((prev) => [...prev, { role: "model", parts: [{ text: "Sorry, I couldn't get a response." }] }]);
        console.error("Unexpected API response structure:", result);
      }
    } catch (error) {
      console.error("Error communicating with Gemini API:", error);
      setChatHistory((prev) => [...prev, { role: "model", parts: [{ text: "Error connecting to AI. Please try again." }] }]);
    }
  };

  // Scroll to bottom of chat history
  useEffect(() => {
    chatMessagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory, isChatbotOpen]);


  return (
    <div 
      className={`relative min-h-screen flex items-center justify-center p-4 bg-cover bg-center transition-all duration-1000 ease-in-out`}
      style={{ backgroundImage: `url(${backgroundUrl})` }} // Dynamic background
    >
      <div className={`absolute inset-0 transition-colors duration-500 ${isDarkMode ? 'bg-black opacity-70' : 'bg-black opacity-60'}`}></div> {/* Dark overlay */}

      {/* Dark Mode Toggle */}
      <button 
        onClick={() => setIsDarkMode(!isDarkMode)}
        className="absolute top-4 right-4 p-2 rounded-full bg-white/20 backdrop-blur-sm text-white hover:bg-white/30 transition-colors z-20"
        title="Toggle Dark Mode"
      >
        {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
      </button>

      {/* AI Assistant Avatar and Chat Window */}
      <motion.div
        className={`fixed bottom-4 right-4 z-40`} // Adjusted position to be right-4
        initial={{ x: 100, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ delay: 1, type: "spring", stiffness: 100 }}
      >
        <motion.button
          onClick={() => setIsChatbotOpen(!isChatbotOpen)}
          className={`p-3 rounded-full shadow-lg cursor-pointer flex items-center justify-center ${isDarkMode ? 'bg-blue-700 text-white' : 'bg-blue-500 text-white'}`}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          title="AI Assistant"
        >
          <MessageSquare size={24} />
        </motion.button>

        <AnimatePresence>
          {isChatbotOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8, y: 50 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8, y: 50 }}
              transition={{ type: "spring", stiffness: 100, damping: 15 }}
              className={`absolute bottom-full right-0 mb-3 w-80 h-96 rounded-xl shadow-2xl flex flex-col ${isDarkMode ? 'bg-gray-800 text-white' : 'bg-white text-gray-900'}`}
            >
              <div className={`p-4 rounded-t-xl font-bold ${isDarkMode ? 'bg-blue-700 text-white' : 'bg-blue-500 text-white'}`}>
                MatX AI Assistant
              </div>
              <div className="flex-1 p-4 overflow-y-auto custom-scrollbar" style={{ scrollBehavior: 'smooth' }}>
                {chatHistory.length === 0 && (
                  <p className="text-center text-gray-500 italic mt-10">Start a conversation with Ava!</p>
                )}
                {chatHistory.map((msg, index) => (
                  <div key={index} className={`mb-2 ${msg.role === 'user' ? 'text-right' : 'text-left'}`}>
                    <span className={`inline-block p-2 rounded-lg ${msg.role === 'user' ? 'bg-blue-500 text-white' : `${isDarkMode ? 'bg-gray-700' : 'bg-gray-200'} text-gray-800`}`}>
                      {msg.parts[0].text}
                    </span>
                  </div>
                ))}
                <div ref={chatMessagesEndRef} />
              </div>
              <div className={`p-4 border-t ${isDarkMode ? 'border-gray-700' : 'border-gray-200'} flex`}>
                <input
                  type="text"
                  value={userMessage}
                  onChange={(e) => setUserMessage(e.target.value)}
                  onKeyPress={(e) => { if (e.key === 'Enter') sendMessageToAI(); }}
                  placeholder="Type your message..."
                  className={`flex-1 p-2 rounded-l-lg focus:outline-none ${isDarkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-gray-100 border-gray-300 text-gray-900'}`}
                />
                <button
                  onClick={sendMessageToAI}
                  className={`p-2 rounded-r-lg ${isDarkMode ? 'bg-blue-700 hover:bg-blue-800' : 'bg-blue-500 hover:bg-blue-600'} text-white transition-colors`}
                >
                  <Send size={20} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>


      {/* Social Proof Popup */}
      <AnimatePresence>
        {showSocialProof && (
          <motion.div
            className={`fixed bottom-4 left-4 p-3 rounded-lg shadow-lg text-sm ${isDarkMode ? 'bg-green-700 text-white' : 'bg-green-500 text-white'}`}
            variants={popupVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            {socialProofMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Spin the Wheel Modal */}
      <AnimatePresence>
        {showSpinWheel && renderSpinWheel()}
      </AnimatePresence>

      <motion.div 
        className={`relative z-10 rounded-xl shadow-2xl p-8 max-w-2xl w-full transition-colors duration-500 ${isDarkMode ? 'bg-gray-800 text-white' : 'bg-white/90 backdrop-blur-md text-gray-900'} border border-transparent`}
        style={{
          background: isDarkMode 
            ? 'linear-gradient(145deg, rgba(55,65,81,0.95), rgba(31,41,55,0.95))' 
            : 'linear-gradient(145deg, rgba(255,255,255,0.85), rgba(240,240,240,0.85))',
          boxShadow: isDarkMode 
            ? '0 10px 30px rgba(0,0,0,0.5), 0 0 0 2px rgba(75,85,99,0.5)' 
            : '0 10px 30px rgba(0,0,0,0.2), 0 0 0 2px rgba(200,200,200,0.5)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)' // For Safari
        }}
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
      >
        {/* Short AR Demo Video */}
        <motion.div 
          initial={{ opacity: 0, y: -50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.5 }}
          className="mb-8 rounded-lg overflow-hidden shadow-lg"
        >
          <video 
            src="/videos/Register Banner.mp4" // Updated to local path in public folder
            autoPlay 
            loop 
            muted 
            playsInline 
            className="w-full h-48 object-cover"
            title="Watch how MatX brings your designs to life with AR"
          >
            Your browser does not support the video tag.
          </video>
          <p className="text-center text-sm text-gray-500 mt-2">Watch how MatX brings your designs to life with AR!</p>
        </motion.div>

        <h2 className="text-4xl font-bold mb-4 text-center text-blue-600">Join MatX</h2> {/* App Name Change */}
        <p className={`text-center mb-8 ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>Discover innovative materials, visualize them in your space, and shop confidently with MatX.</p> {/* App Name Change */}

        {/* Gamified Signup Progress */}
        <div className="w-full bg-gray-300 rounded-full h-3 mb-8 overflow-hidden relative">
          <motion.div 
            className="bg-gradient-to-r from-blue-500 to-purple-600 h-full rounded-full" 
            initial={{ width: 0 }}
            animate={{ width: `${(step / 2) * 100}%` }}
            transition={{ duration: 0.8, ease: "easeInOut" }}
          ></motion.div>
          <div className="absolute inset-0 flex items-center justify-center text-white text-xs font-bold">
            {step}/2 Complete
          </div>
        </div>

        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 100 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -100 }}
              transition={{ duration: 0.5 }}
            >
              <form onSubmit={handleNextStep} className="space-y-6">
                <h3 className={`text-2xl font-semibold mb-4 text-center ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>Step 1: Basic Account Info</h3>
                
                <FloatingInput id="name" label="Full Name" type="text" value={name} onChange={e => setName(e.target.value)} icon={User} required isDarkMode={isDarkMode} />
                <FloatingInput id="email" label="Email Address" type="email" value={email} onChange={e => setEmail(e.target.value)} icon={Mail} required isDarkMode={isDarkMode} />
                <FloatingInput id="phone" label="Phone Number (e.g., +91XXXXXXXXXX)" type="tel" value={phone} onChange={e => setPhone(e.target.value)} icon={Phone} required isDarkMode={isDarkMode} />
                
                <FloatingInput 
                  id="password" 
                  label="Create Password" 
                  type="password" 
                  value={password} 
                  onChange={e => setPassword(e.target.value)} 
                  icon={Lock} 
                  required 
                  isPassword={true} 
                  showPasswordToggle={true} 
                  toggleShowPassword={() => setShowPassword(!showPassword)} 
                  isDarkMode={isDarkMode} 
                  showPasswordProp={showPassword} // Pass showPassword state as prop
                />
                {password && renderPasswordValidation()} {/* Show validation only if password is typed */}
                <FloatingInput 
                  id="confirmPassword" 
                  label="Confirm Password" 
                  type="password" 
                  value={confirmPassword} 
                  onChange={e => setConfirmPassword(e.target.value)} 
                  icon={Lock} 
                  required 
                  isPassword={true} 
                  showPasswordToggle={true} 
                  toggleShowPassword={() => setShowPassword(!showPassword)} // Corrected: Toggle the state directly
                  isDarkMode={isDarkMode} 
                  showPasswordProp={showPassword} // Pass showPassword state as prop
                />
                {password && confirmPassword && password !== confirmPassword && (
                  <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-red-500 text-sm">Passwords do not match.</motion.p>
                )}

                <motion.button
                  variants={buttonVariants}
                  whileHover="hover"
                  whileTap="tap"
                  type="submit"
                  disabled={loading || !passwordStrength.isStrong || password !== confirmPassword}
                  className={`w-full py-3 bg-blue-600 text-white font-semibold rounded-lg shadow-md transition-colors ${
                    loading || !passwordStrength.isStrong || password !== confirmPassword ? 'opacity-60 cursor-not-allowed' : 'hover:bg-blue-700'
                  }`}
                >
                  Next Step <ChevronRight size={20} className="inline-block ml-2" />
                </motion.button>
              </form>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: -100 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 100 }}
              transition={{ duration: 0.5 }}
            >
              <form onSubmit={handleRegister} className="space-y-6">
                <h3 className={`text-2xl font-semibold mb-4 text-center ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>Step 2: Address & Account Type</h3>
                
                <FloatingInput id="addressLine1" label="Address Line 1" type="text" value={addressLine1} onChange={e => setAddressLine1(e.target.value)} icon={Home} required isDarkMode={isDarkMode} />
                <FloatingInput id="addressLine2" label="Address Line 2 (Optional)" type="text" value={addressLine2} onChange={e => setAddressLine2(e.target.value)} icon={Building} isDarkMode={isDarkMode} />
                
                {/* Grouped Address Inputs */}
                <motion.div 
                  initial={{ opacity: 0, y: 20 }} 
                  animate={{ opacity: 1, y: 0 }} 
                  transition={{ delay: 0.1, duration: 0.3 }}
                  className={`p-4 rounded-2xl border-2 ${isDarkMode ? 'border-gray-700 bg-gray-700/50' : 'bg-white/70 backdrop-blur-md border-gray-200'} space-y-4 shadow-md`}
                >
                  <h4 className={`text-lg font-semibold ${isDarkMode ? 'text-white' : 'text-gray-800'} flex items-center mb-3 pb-2 border-b ${isDarkMode ? 'border-gray-600' : 'border-gray-200'}`}>
                    <MapPin size={20} className="mr-2 text-blue-500" /> Location Details
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FloatingInput id="city" label="City" type="text" value={city} onChange={e => setCity(e.target.value)} icon={MapPin} required isDarkMode={isDarkMode} />
                    <FloatingInput id="state" label="State" type="select" value={state} onChange={e => setState(e.target.value)} icon={MapPin} required isDarkMode={isDarkMode} options={indianStates} />
                    <FloatingInput id="postalCode" label="Postal Code" type="text" value={postalCode} onChange={e => setPostalCode(e.target.value)} icon={MapPin} required isDarkMode={isDarkMode} />
                    <FloatingInput id="country" label="Country" type="select" value={country} onChange={e => setCountry(e.target.value)} icon={Globe} required isDarkMode={isDarkMode} options={countries} />
                  </div>
                  <motion.button
                    type="button"
                    onClick={getCurrentLocation}
                    variants={buttonVariants}
                    whileHover="hover"
                    whileTap="tap"
                    className={`w-full py-2 px-4 rounded-lg font-semibold flex items-center justify-center ${isDarkMode ? 'bg-blue-800 text-white hover:bg-blue-900' : 'bg-blue-200 text-blue-800 hover:bg-blue-300'}`}
                  >
                    <Map size={20} className="mr-2" /> Use Current Location
                  </motion.button>
                  {/* Placeholder for Google Places API / Pin code autofill */}
                  <p className="text-sm text-gray-500 mt-2">
                    (Auto-fill suggestions via Google Places API or Pin code lookup can be integrated here)
                  </p>
                </motion.div>

                <h3 className={`text-xl font-semibold mt-8 mb-4 text-center ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>Account Type</h3>
                {/* Role Selection */}
                <motion.div className="flex space-x-4 mb-6 justify-center" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, duration: 0.3 }}>
                  <motion.button
                    type="button"
                    onClick={() => setRole('customer')}
                    variants={buttonVariants}
                    whileHover="hover"
                    whileTap="tap"
                    className={`flex items-center px-5 py-2 rounded-lg transition-all duration-200 ${
                      role === 'customer' ? 'bg-blue-600 text-white shadow-md' : `${isDarkMode ? 'bg-gray-700 text-gray-300 hover:bg-gray-600' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`
                    }`}
                  >
                    <Package size={20} className="mr-2" /> Customer
                  </motion.button>
                  <motion.button
                    type="button"
                    onClick={() => setRole('provider')}
                    variants={buttonVariants}
                    whileHover="hover"
                    whileTap="tap"
                    className={`flex items-center px-5 py-2 rounded-lg transition-all duration-200 ${
                      role === 'provider' ? 'bg-blue-600 text-white shadow-md' : `${isDarkMode ? 'bg-gray-700 text-gray-300 hover:bg-gray-600' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`
                    }`}
                  >
                    <Briefcase size={20} className="mr-2" /> Provider
                  </motion.button>
                </motion.div>

                {/* Optional: Upload Room Photo for Smart AR Setup */}
                <h3 className={`text-xl font-semibold mt-8 mb-4 text-center ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>Personalize Your Experience</h3>
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.3 }} className="relative border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-blue-500 transition-colors">
                  <input
                    type="file"
                    id="roomPhotoUpload"
                    className="absolute inset-0 opacity-0 cursor-pointer"
                    onChange={handleRoomPhotoUpload}
                    accept="image/*"
                  />
                  <Camera size={48} className={`mx-auto mb-2 ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`} />
                  <p className={`${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                    {roomPhoto ? `Selected: ${roomPhoto.name}` : 'Upload Room Photo (Optional)'}
                  </p>
                  <p className="text-sm text-gray-500">We’ll personalize your AR experience right after signup.</p>
                </motion.div>

                {/* Optional: Personality Selector */}
                <h3 className={`text-xl font-semibold mt-8 mb-4 text-center ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>What's Your Style?</h3>
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.3 }} className="grid grid-cols-2 gap-4">
                  {['Minimal', 'Royal', 'Modern', 'Bohemian'].map(style => (
                    <motion.button
                      key={style}
                      type="button"
                      onClick={() => setSelectedStyle(style)}
                      variants={buttonVariants}
                      whileHover="hover"
                      whileTap="tap"
                      className={`flex items-center justify-center px-4 py-3 rounded-lg border-2 transition-all duration-200 ${
                        selectedStyle === style ? 'bg-blue-600 border-blue-600 text-white shadow-md' : `${isDarkMode ? 'bg-gray-700 border-gray-600 text-gray-300 hover:bg-gray-600' : 'bg-gray-200 border-gray-300 text-gray-700 hover:bg-gray-300'}`
                      }`}
                    >
                      <Palette size={18} className="mr-2" /> {style}
                    </motion.button>
                  ))}
                </motion.div>

                <h3 className={`text-xl font-semibold mt-8 mb-4 text-center ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>Legal & Consent</h3>
                {/* Legal Consent */}
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.3 }} className="flex flex-col space-y-3 mt-6">
                  <label htmlFor="agreedToTerms" className={`flex items-center text-sm cursor-pointer ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                    <input
                      type="checkbox"
                      id="agreedToTerms"
                      checked={agreedToTerms}
                      onChange={(e) => setAgreedToTerms(e.target.checked)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded mr-2"
                      required
                    />
                    I agree to the <Link to="/terms-of-service" className="text-blue-600 hover:underline ml-1">Terms & Conditions</Link>.
                  </label>
                  <label htmlFor="agreedToPrivacy" className={`flex items-center text-sm cursor-pointer ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                    <input
                      type="checkbox"
                      id="agreedToPrivacy"
                      checked={agreedToPrivacy}
                      onChange={(e) => setAgreedToPrivacy(e.target.checked)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded mr-2"
                      required
                    />
                    I agree to the <Link to="/privacy-policy" className="text-blue-600 hover:underline ml-1">Privacy Policy</Link>.
                  </label>
                  <label htmlFor="ageConfirmed" className={`flex items-center text-sm cursor-pointer ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                    <input
                      type="checkbox"
                      id="ageConfirmed"
                      checked={ageConfirmed}
                      onChange={(e) => setAgeConfirmed(e.target.checked)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded mr-2"
                      required
                    />
                    I confirm I am 18 years or older.
                  </label>
                  <label htmlFor="optInEmails" className={`flex items-center text-sm cursor-pointer ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                    <input
                      type="checkbox"
                      id="optInEmails"
                      checked={optInEmails}
                      onChange={(e) => setOptInEmails(e.target.checked)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded mr-2"
                    />
                    Opt-in to receive promotional emails and offers.
                  </label>
                  <FloatingInput id="referralCode" label="Referral Code (Optional)" type="text" value={referralCode} onChange={e => setReferralCode(e.target.value)} icon={Gift} isDarkMode={isDarkMode} />
                </motion.div>

                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.3 }} className="flex justify-between space-x-4">
                  <motion.button
                    type="button"
                    onClick={() => setStep(1)}
                    variants={buttonVariants}
                    whileHover="hover"
                    whileTap="tap"
                    className="flex-1 py-3 bg-gray-400 text-white font-semibold rounded-lg shadow-md hover:bg-gray-500 transition-colors"
                  >
                    <ChevronLeft size={20} className="inline-block mr-2" /> Previous
                  </motion.button>
                  <motion.button
                    type="submit"
                    disabled={loading || !agreedToTerms || !agreedToPrivacy || !ageConfirmed}
                    variants={buttonVariants}
                    whileHover="hover"
                    whileTap="tap"
                    className={`flex-1 py-3 bg-green-600 text-white font-semibold rounded-lg shadow-md transition-colors ${
                      loading || !agreedToTerms || !agreedToPrivacy || !ageConfirmed ? 'opacity-60 cursor-not-allowed' : 'hover:bg-green-700'
                    }`}
                  >
                    {loading ? 'Registering...' : 'Create Account'}
                  </motion.button>
                </motion.div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        <hr className="my-8 border-gray-300" />

        {/* One-Tap Secure Signup: Google Signup */}
        <motion.div variants={itemVariants} id="googleSignUpDiv" className="flex justify-center mb-4"></motion.div>
        
        {/* One-Tap Secure Signup: Phone OTP (Placeholder for UI) */}
        <motion.div variants={itemVariants} className="text-center mb-4">
          <button 
            onClick={() => toast.info("OTP signup functionality to be implemented!")}
            className={`py-2 px-4 rounded-lg font-semibold ${isDarkMode ? 'bg-blue-800 text-white hover:bg-blue-900' : 'bg-blue-200 text-blue-800 hover:bg-blue-300'}`}
          >
            Or Register with Phone OTP
          </button>
        </motion.div>

        <motion.div variants={itemVariants} className={`text-center text-sm ${isDarkMode ? 'text-gray-400' : 'text-gray-600'} mt-4`}>
          Already have an account? <Link to="/login" className="text-blue-600 hover:underline font-semibold">Login here</Link>
        </motion.div>

        {/* Why Register Benefits */}
        <motion.div 
          variants={containerVariants} 
          initial="hidden" 
          animate="visible" 
          className={`mt-10 p-6 rounded-lg shadow-inner ${isDarkMode ? 'bg-gray-700' : 'bg-gray-100'}`}
          style={{
            background: isDarkMode 
              ? 'linear-gradient(145deg, rgba(31,41,55,0.7), rgba(17,24,39,0.7))' 
              : 'linear-gradient(145deg, rgba(240,240,240,0.7), rgba(220,220,220,0.7))',
            backdropFilter: 'blur(5px)',
            WebkitBackdropFilter: 'blur(5px)'
          }}
        >
          <h3 className={`text-xl font-semibold mb-4 flex items-center ${isDarkMode ? 'text-white' : 'text-gray-800'}`}><Sparkles size={24} className="mr-2 text-yellow-500" /> Why Register?</h3>
          <ul className={`space-y-2 ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
            <motion.li variants={itemVariants} className="flex items-center"><CheckCircle size={16} className="mr-2 text-green-500" /> Save your favorite AR room layouts.</motion.li>
            <motion.li variants={itemVariants} className="flex items-center"><CheckCircle size={16} className="mr-2 text-green-500" /> Track your orders easily.</motion.li>
            <motion.li variants={itemVariants} className="flex items-center"><CheckCircle size={16} className="mr-2 text-green-500" /> Get personalized product recommendations.</motion.li>
            <motion.li variants={itemVariants} className="flex items-center"><CheckCircle size={16} className="mr-2 text-green-500" /> Access exclusive offers and discounts.</motion.li>
          </ul>
          {/* Live AR Preview Block (Placeholder) */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, duration: 0.3 }} className="mt-6 p-4 bg-blue-100 rounded-lg text-blue-800 text-center">
            <h4 className="font-semibold mb-2">Live AR Preview (Coming Soon!)</h4>
            <p className="text-sm">Use your webcam/mobile camera to see how our products look in your room *before* registering.</p>
            <button 
              onClick={() => toast.info("AR Demo functionality to be integrated!")}
              className="mt-3 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              Try AR Demo
            </button>
          </motion.div>
          {/* Spin-the-Wheel Welcome Offer (Trigger) */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7, duration: 0.3 }} className="mt-6 p-4 bg-yellow-100 rounded-lg text-yellow-800 text-center">
            <h4 className="font-semibold mb-2">Register to Spin & Win!</h4>
            <p className="text-sm">Get exclusive coupons or free services after successful registration.</p>
            <button 
              onClick={() => setShowSpinWheel(true)}
              className="mt-3 px-4 py-2 bg-yellow-600 text-white rounded-md hover:bg-yellow-700 transition-colors"
            >
              Learn More
            </button>
          </motion.div>
        </motion.div>

      </motion.div>
    </div>
  );
};

export default Register;
