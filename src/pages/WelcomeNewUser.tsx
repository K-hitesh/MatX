import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ShoppingCart, Layout, Camera, Star, X, ChevronLeft, ChevronRight, SkipForward, Award, UploadCloud, Heart, MessageSquareText, CheckCircle, Circle, UserCircle, Palette, Home, Box, Gift } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js'; // Import useAuth
import toast from 'react-hot-toast'; // Ensure toast is imported

// Re-defining tourSteps here as it's now integrated
const tourSteps = [
  {
    id: 1,
    title: "Welcome to MatX!",
    description: "Your ultimate destination for building materials and interior design. Let's take a quick tour!",
    icon: <Star size={64} className="text-yellow-400" />,
    bgColor: "from-blue-500 to-purple-600"
  },
  {
    id: 2,
    title: "Explore Our Products",
    description: "Browse a vast catalog of high-quality building materials and design elements.",
    icon: <ShoppingCart size={64} className="text-green-400" />,
    bgColor: "from-green-500 to-teal-600"
  },
  {
    id: 3,
    title: "Visualize with AR",
    description: "Use our Augmented Reality feature to see products in your space before you buy.",
    icon: <Camera size={64} className="text-red-400" />,
    bgColor: "from-red-500 to-orange-600"
  },
  {
    id: 4,
    title: "Design Your Dream Space",
    description: "Create and save custom room layouts with our intuitive design tools.",
    icon: <Layout size={64} className="text-blue-400" />,
    bgColor: "from-purple-500 to-indigo-600"
  },
  {
    id: 5,
    title: "Personalized Recommendations",
    description: "Our AI learns your style to suggest products just for you.",
    icon: <Star size={64} className="text-yellow-400" />,
    bgColor: "from-yellow-500 to-orange-600"
  }
];

const WelcomeNewUser = () => {
  const navigate = useNavigate();
  const { user, loadingAuth } = useAuth(); // Get user and loadingAuth from AuthContext

  const [showTour, setShowTour] = useState(true); // State to control tour visibility
  const [currentStep, setCurrentStep] = useState(0); // 0-indexed for tour steps
  const [showQuiz, setShowQuiz] = useState(false);
  const [quizStep, setQuizStep] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState({ roomType: '', designStyle: '', colors: '' });
  const [showChecklist, setShowChecklist] = useState(false);
  const [checklistItems, setChecklistItems] = useState([
    { id: 1, text: "Complete your profile", completed: false, link: "/profile" },
    { id: 2, text: "Upload a room photo", completed: false, link: "/profile" }, // Link to profile for photo upload
    { id: 3, text: "Try AR viewer", completed: false, link: "/ar-viewer/demo" }, // Demo product AR
    { id: 4, text: "Add first item to wishlist", completed: false, link: "/products" },
    { id: 5, text: "Ask the AI Assistant", completed: false, link: "/support-chat" }, // Link to AI chat
  ]);

  // Mystery Reward / Spin Wheel State (re-integrated from CustomerRegister)
  const [showSpinWheel, setShowSpinWheel] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [prize, setPrize] = useState<string | null>(null);
  const wheelRef = useRef(null); 
  const [hasSpun, setHasSpun] = useState(() => {
    return localStorage.getItem('appTourSpinWheelSpun') === 'true'; // Separate local storage key for tour spin
  });

  // Social Proof State (re-integrated from CustomerRegister, but simplified for this page)
  const [showSocialProof, setShowSocialProof] = useState(false);
  const [socialProofMessage, setSocialProofMessage] = useState('');

  // Dynamic Background (re-integrated from CustomerRegister)
  const [backgroundUrl, setBackgroundUrl] = useState('');
  const [isDarkMode, setIsDarkMode] = useState(false); // Assuming dark mode state is needed for background


  useEffect(() => {
    // Only check localStorage for tour completion if AuthContext is not loading
    if (!loadingAuth) {
      const tourCompleted = localStorage.getItem('appTourCompleted');
      if (tourCompleted === 'true') {
        setShowTour(false);
        // If tour completed, decide whether to show quiz or checklist
        const quizCompleted = localStorage.getItem('appQuizCompleted');
        if (quizCompleted === 'true') {
          setShowQuiz(false);
          setShowChecklist(true);
        } else {
          setShowQuiz(true);
        }
      }
    }
  }, [loadingAuth]);

  // Dynamic Background (Time-based) - Re-integrated
  useEffect(() => {
    const updateBackground = () => {
      const hour = new Date().getHours();
      if (hour >= 6 && hour < 18) {
        setBackgroundUrl('https://images.pexels.com/photos/3935702/pexels-photo-3935702.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=1'); // Day: AR/interior design
      } else {
        setBackgroundUrl('https://images.pexels.com/photos/169647/pexels-photo-169647.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=1'); // Night: city lights/cozy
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

  // Update checklist based on user actions (mock logic for now)
  useEffect(() => {
    if (user && user.name && user._id) { // Check for user and _id
      setChecklistItems(prev => prev.map(item => 
        item.id === 1 ? { ...item, completed: true } : item // Mark profile complete if user exists
      ));
    }
    // More complex logic for other items would involve checking user data (e.g., hasRoomPhoto, hasWishlistItems)
    // For demo, let's mock some completions after a delay or specific actions
    const mockChecklistCompletion = setTimeout(() => {
      setChecklistItems(prev => prev.map(item => 
        item.id === 3 ? { ...item, completed: true } : item // Mock AR viewer completion
      ));
    }, 10000); // After 10 seconds

    return () => clearTimeout(mockChecklistCompletion);
  }, [user]);

  const handleTourComplete = () => {
    localStorage.setItem('appTourCompleted', 'true'); // Mark tour as completed
    setShowTour(false);
    setShowQuiz(true); // Start quiz after tour
  };

  const handleNextTourStep = () => {
    if (currentStep < tourSteps.length - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      handleTourComplete();
    }
  };

  const handlePrevTourStep = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const handleSkipTour = () => {
    handleTourComplete();
  };

  const handleQuizAnswer = (questionId, answer) => {
    setQuizAnswers(prev => ({ ...prev, [questionId]: answer }));
    if (quizStep < quizQuestions.length - 1) {
      setQuizStep(prev => prev + 1);
    } else {
      // Quiz complete
      localStorage.setItem('appQuizCompleted', 'true');
      setShowQuiz(false);
      setShowChecklist(true); // Show checklist after quiz
      // In a real app, send quiz answers to backend for personalization
      toast.success("Thanks for the info! Your recommendations are now tailored.");
    }
  };

  const getChecklistProgress = () => {
    const completedCount = checklistItems.filter(item => item.completed).length;
    return Math.round((completedCount / checklistItems.length) * 100);
  };

  const currentTourStepData = tourSteps[currentStep];

  const tourVariants = {
    enter: (direction) => ({
      x: direction > 0 ? 1000 : -1000,
      opacity: 0
    }),
    center: {
      x: 0,
      opacity: 1
    },
    exit: (direction) => ({
      x: direction < 0 ? 1000 : -1000,
      opacity: 0
    })
  };

  const welcomePageContainerVariants = {
    hidden: { opacity: 0, y: 50 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        type: "spring",
        stiffness: 100,
        damping: 10,
        when: "beforeChildren",
        staggerChildren: 0.1
      }
    },
  };

  const welcomePageItemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 },
  };

  const buttonVariants = {
    hover: { scale: 1.05, boxShadow: "0px 8px 15px rgba(0,0,0,0.2)" },
    tap: { scale: 0.95 }
  };

  const quizQuestions = [
    { id: 'roomType', question: "What type of room are you designing?", options: ['Living Room', 'Bedroom', 'Kitchen', 'Bathroom', 'Office'] },
    { id: 'designStyle', question: "What's your preferred design style?", options: ['Modern', 'Classic', 'Minimalist', 'Bohemian', 'Industrial'] },
    { id: 'colors', question: "Any preferred color palettes?", options: ['Neutrals', 'Vibrant', 'Earthy Tones', 'Cool Tones', 'Warm Tones'] },
  ];

  // Spin Wheel Logic (re-integrated from CustomerRegister)
  const prizes = [
    { name: '₹100 Coupon', value: 100, color: '#FF4500', weight: 3 },
    { name: '₹50 Coupon', value: 50, color: '#FFA500', weight: 5 },
    { name: '₹20 Coupon', value: 20, color: '#FFD700', weight: 7 },
    { name: 'Free Delivery', value: 'free_delivery', color: '#32CD32', weight: 10 },
    { name: 'Free 3D Design Service', value: 'free_design', color: '#1E90FF', weight: 10 },
    { name: 'Better Luck Next Time', value: 0, color: '#808080', weight: 65 },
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
    return prizes[0];
  }, [prizes]);

  const spinWheel = () => {
    if (isSpinning || hasSpun) {
      toast.error("You can only spin the wheel once!");
      return;
    }

    setIsSpinning(true);
    setPrize(null);

    const selectedPrize = selectRandomPrize();
    const segmentAngle = 360 / prizes.length;

    const prizeIndex = prizes.findIndex(p => p.name === selectedPrize.name && p.value === selectedPrize.value);
    const targetSegmentStartAngle = prizeIndex * segmentAngle;
    const randomAngleInSegment = targetSegmentStartAngle + (Math.random() * (segmentAngle - 2)) + 1;
    const totalSpins = 5;
    const finalDegree = totalSpins * 360 + (360 - randomAngleInSegment);

    if (wheelRef.current) {
      wheelRef.current.style.transition = 'transform 5s cubic-bezier(0.25, 0.1, 0.25, 1)';
      wheelRef.current.style.transform = `rotate(${finalDegree}deg)`;
    }

    setTimeout(() => {
      setIsSpinning(false);
      setPrize(selectedPrize.name);
      setHasSpun(true);
      localStorage.setItem('appTourSpinWheelSpun', 'true');
      toast.success(`Congratulations! You won: ${selectedPrize.name}`);
      if (typeof selectedPrize.value === 'number' && selectedPrize.value > 0) {
        toast.success(`₹${selectedPrize.value} added to your wallet! (Mock)`);
      }
      if (wheelRef.current) {
        wheelRef.current.style.transition = 'none';
        wheelRef.current.style.transform = `rotate(${finalDegree % 360}deg)`;
      }
    }, 5000);
  };

  const renderSpinWheelModal = () => (
    <motion.div
      initial={{ opacity: 0, scale: 0.5 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.5 }}
      transition={{ duration: 0.5 }}
      className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 rounded-xl p-4"
    >
      <motion.div
        className={`relative p-8 rounded-xl shadow-lg text-center w-full max-w-md bg-white text-gray-900`}
        initial={{ y: -50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 50, opacity: 0 }}
        transition={{ type: "spring", stiffness: 100, damping: 10 }}
      >
        <h3 className="text-3xl font-bold mb-6 text-blue-600">Spin to Win!</h3>
        <div className="relative w-64 h-64 mx-auto mb-6 rounded-full overflow-hidden border-4 border-blue-500 shadow-xl">
          <svg viewBox="0 0 200 200" className="w-full h-full" style={{ transform: wheelRef.current ? wheelRef.current.style.transform : 'rotate(0deg)' }} ref={wheelRef}>
            {prizes.map((p, i) => {
              const segmentAngle = 360 / prizes.length;
              const startAngle = i * segmentAngle;
              const endAngle = (i + 1) * segmentAngle;

              const startRad = (startAngle - 90) * Math.PI / 180;
              const endRad = (endAngle - 90) * Math.PI / 180;

              const largeArcFlag = segmentAngle > 180 ? 1 : 0;
              const x1 = 100 + 100 * Math.cos(startRad);
              const y1 = 100 + 100 * Math.sin(startRad);
              const x2 = 100 + 100 * Math.cos(endRad);
              const y2 = 100 + 100 * Math.sin(endRad);

              const textMidAngle = (startAngle + endAngle) / 2 - 90;
              const textX = 100 + 70 * Math.cos(textMidAngle * Math.PI / 180);
              const textY = 100 + 70 * Math.sin(textMidAngle * Math.PI / 180);

              return (
                <g key={i}>
                  <path
                    d={`M100,100 L${x1},${y1} A100,100 0 ${largeArcFlag},1 ${x2},${y2} Z`}
                    fill={p.color}
                    stroke={'#cbd5e0'}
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
                    transform={`rotate(${textMidAngle + 90}, ${textX}, ${textY})`}
                  >
                    {p.name}
                  </text>
                </g>
              );
            })}
          </svg>
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-b-[20px] border-b-red-500 z-10"></div>
        </div>

        {!isSpinning && !prize && !hasSpun && (
          <motion.button
            onClick={spinWheel}
            className="mt-4 px-8 py-3 bg-blue-600 text-white font-bold rounded-full shadow-lg hover:bg-blue-700 transition-colors flex items-center justify-center mx-auto"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <Award size={24} className="mr-2" /> Start Spin!
          </motion.button>
        )}

        {isSpinning && (
          <p className="text-lg font-semibold text-blue-500 animate-pulse">Spinning...</p>
        )}

        {hasSpun && !isSpinning && !prize && (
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
          <X size={20} />
        </button>
      </motion.div>
    </motion.div>
  );


  return (
    <>
      {/* Tour Modal */}
      <AnimatePresence>
        {showTour && (
          <motion.div
            className={`fixed inset-0 flex items-center justify-center p-4 z-50 bg-gradient-to-br ${currentTourStepData.bgColor} text-white`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="relative w-full max-w-2xl bg-white/10 backdrop-blur-md rounded-2xl shadow-2xl p-8 text-center flex flex-col items-center justify-center min-h-[400px]">
              <AnimatePresence initial={false} mode="wait">
                <motion.div
                  key={currentStep}
                  custom={currentStep}
                  variants={tourVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{
                    x: { type: "spring", stiffness: 300, damping: 30 },
                    opacity: { duration: 0.2 }
                  }}
                  className="absolute inset-0 flex flex-col items-center justify-center p-8"
                >
                  <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 200, damping: 10, delay: 0.2 }}>
                    {currentTourStepData.icon}
                  </motion.div>
                  <h2 className="text-4xl font-bold mt-6 mb-3">{currentTourStepData.title}</h2>
                  <p className="text-lg mb-8 max-w-md">{currentTourStepData.description}</p>
                </motion.div>
              </AnimatePresence>

              {/* Navigation Dots */}
              <div className="absolute bottom-24 flex space-x-2">
                {tourSteps.map((_, index) => (
                  <div
                    key={index}
                    className={`w-3 h-3 rounded-full ${index === currentStep ? 'bg-white' : 'bg-white/50'}`}
                  ></div>
                ))}
              </div>

              {/* Controls */}
              <div className="absolute bottom-8 w-full flex justify-between px-8">
                {currentStep > 0 && (
                  <motion.button
                    onClick={handlePrevTourStep}
                    className="px-6 py-2 bg-white/20 rounded-full text-white font-semibold hover:bg-white/30 transition-colors"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <ChevronLeft size={20} /> Previous
                  </motion.button>
                )}
                {currentStep === 0 && <div />} {/* Spacer for alignment */}
                
                <motion.button
                  onClick={handleSkipTour}
                  className="px-6 py-2 bg-transparent text-white font-semibold hover:underline transition-colors flex items-center"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <X size={20} className="mr-1" /> Skip Tour
                </motion.button>

                <motion.button
                  onClick={handleNextTourStep}
                  className="px-6 py-2 bg-white/20 rounded-full text-white font-semibold hover:bg-white/30 transition-colors"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  {currentStep === tourSteps.length - 1 ? 'Finish' : 'Next'} <ChevronRight size={20} />
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quiz Modal */}
      <AnimatePresence>
        {!showTour && showQuiz && (
          <motion.div
            className="fixed inset-0 flex items-center justify-center p-4 z-40 bg-gradient-to-br from-purple-600 to-indigo-700 text-white"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="relative w-full max-w-2xl bg-white/10 backdrop-blur-md rounded-2xl shadow-2xl p-8 text-center flex flex-col items-center justify-center min-h-[400px]">
              <h2 className="text-4xl font-bold mb-6">Let's Personalize Your Space!</h2>
              <p className="text-lg mb-8">Answer a few quick questions to get tailored recommendations.</p>

              <AnimatePresence mode="wait">
                <motion.div
                  key={quizStep}
                  initial={{ opacity: 0, y: 50 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -50 }}
                  transition={{ duration: 0.3 }}
                  className="w-full max-w-md"
                >
                  <h3 className="text-2xl font-semibold mb-6">{quizQuestions[quizStep].question}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {quizQuestions[quizStep].options.map(option => (
                      <motion.button
                        key={option}
                        onClick={() => handleQuizAnswer(quizQuestions[quizStep].id, option)}
                        className={`px-6 py-3 rounded-xl border-2 ${quizAnswers[quizQuestions[quizStep].id] === option ? 'bg-white text-purple-600 border-white' : 'border-white/50 text-white hover:bg-white/20'} transition-colors`}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                      >
                        {option}
                      </motion.button>
                    ))}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Spin Wheel Modal */}
      <AnimatePresence>
        {showSpinWheel && renderSpinWheelModal()}
      </AnimatePresence>

      {/* Main Welcome Content */}
      <AnimatePresence>
        {!showTour && !showQuiz && (
          <motion.div
            className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-blue-500 to-purple-600 text-white p-4 text-center"
            variants={welcomePageContainerVariants}
            initial="hidden"
            animate="visible"
            exit={{ opacity: 0, transition: { duration: 0.5 } }}
          >
            {/* Welcome Message with Avatar */}
            {user && (
              <motion.div variants={welcomePageItemVariants} className="mb-6 flex flex-col items-center justify-center">
                {user.avatar ? (
                  <img src={user.avatar} alt="User Avatar" className="w-24 h-24 rounded-full border-4 border-white shadow-lg mb-4" />
                ) : (
                  <UserCircle size={96} className="text-white/80 mb-4" />
                )}
                <h1 className="text-5xl md:text-7xl font-extrabold drop-shadow-lg">
                  Welcome, {user.name ? user.name.split(' ')[0] : 'New User'}!
                </h1>
              </motion.div>
            )}
            {!user && (
              <motion.h1 variants={welcomePageItemVariants} className="text-5xl md:text-7xl font-extrabold mb-4 drop-shadow-lg">
                Welcome to MatX!
              </motion.h1>
            )}
            <motion.p variants={welcomePageItemVariants} className="text-xl md:text-2xl mb-8 max-w-2xl">
              Your journey to visualize, design, and shop for the perfect materials begins now.
            </motion.p>

            {/* Mystery Reward Trigger */}
            {!hasSpun && (
              <motion.button
                onClick={() => setShowSpinWheel(true)}
                className="px-8 py-3 bg-yellow-500 text-purple-900 rounded-full font-bold shadow-lg hover:bg-yellow-400 transition transform hover:scale-105 flex items-center justify-center mb-8"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Award size={24} className="mr-2" /> Tap to Reveal Your Signup Gift 🎉
              </motion.button>
            )}
            {hasSpun && (
              <motion.p variants={welcomePageItemVariants} className="text-lg font-semibold text-white/80 mb-8">
                You've already claimed your gift!
              </motion.p>
            )}

            {/* Quick Action Cards */}
            <motion.div 
              variants={welcomePageContainerVariants} 
              initial="hidden" 
              animate="visible" 
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12 w-full max-w-4xl"
            >
              <motion.div variants={welcomePageItemVariants} className="bg-white/10 backdrop-blur-sm rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 cursor-pointer flex flex-col items-center text-center">
                <Camera size={48} className="text-red-400 mb-3" />
                <h3 className="text-xl font-bold mb-2">Try AR Now</h3>
                <p className="text-sm text-white/80">See products in your real space instantly.</p>
                <Link to="/ar-viewer/demo" className="mt-4 px-6 py-2 bg-red-500 text-white rounded-full font-semibold hover:bg-red-600 transition-colors">Go to AR</Link>
              </motion.div>
              <motion.div variants={welcomePageItemVariants} className="bg-white/10 backdrop-blur-sm rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 cursor-pointer flex flex-col items-center text-center">
                <ShoppingCart size={48} className="text-green-400 mb-3" />
                <h3 className="text-xl font-bold mb-2">Browse Products</h3>
                <p className="text-sm text-white/80">Discover our extensive catalog of materials.</p>
                <Link to="/products" className="mt-4 px-6 py-2 bg-green-500 text-white rounded-full font-semibold hover:bg-green-600 transition-colors">Shop Now</Link>
              </motion.div>
              <motion.div variants={welcomePageItemVariants} className="bg-white/10 backdrop-blur-sm rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 cursor-pointer flex flex-col items-center text-center">
                <Layout size={48} className="text-blue-400 mb-3" />
                <h3 className="text-xl font-bold mb-2">Plan Your Layout</h3>
                <p className="text-sm text-white/80">Design and save your dream room layouts.</p>
                <Link to="/room-layout" className="mt-4 px-6 py-2 bg-blue-500 text-white rounded-full font-semibold hover:bg-blue-600 transition-colors">Start Designing</Link>
              </motion.div>
              <motion.div variants={welcomePageItemVariants} className="bg-white/10 backdrop-blur-sm rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 cursor-pointer flex flex-col items-center text-center">
                <MessageSquareText size={48} className="text-purple-400 mb-3" />
                <h3 className="text-xl font-bold mb-2">Ask AI Assistant</h3>
                <p className="text-sm text-white/80">Get instant design advice and product help.</p>
                <button onClick={() => navigate('/support-chat')} className="mt-4 px-6 py-2 bg-purple-500 text-white rounded-full font-semibold hover:bg-purple-600 transition-colors">Chat Now</button>
              </motion.div>
              <motion.div variants={welcomePageItemVariants} className="bg-white/10 backdrop-blur-sm rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 cursor-pointer flex flex-col items-center text-center">
                <Heart size={48} className="text-pink-400 mb-3" />
                <h3 className="text-xl font-bold mb-2">Build Your Wishlist</h3>
                <p className="text-sm text-white/80">Save your favorite items for later.</p>
                <Link to="/wishlist" className="mt-4 px-6 py-2 bg-pink-500 text-white rounded-full font-semibold hover:bg-pink-600 transition-colors">My Wishlist</Link>
              </motion.div>
              <motion.div variants={welcomePageItemVariants} className="bg-white/10 backdrop-blur-sm rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 cursor-pointer flex flex-col items-center text-center">
                <UploadCloud size={48} className="text-orange-400 mb-3" />
                <h3 className="text-xl font-bold mb-2">Upload Room Photo</h3>
                <p className="text-sm text-white/80">Personalize your AR experience.</p>
                <Link to="/profile" className="mt-4 px-6 py-2 bg-orange-500 text-white rounded-full font-semibold hover:bg-orange-600 transition-colors">Upload Photo</Link>
              </motion.div>
            </motion.div>

            {/* Getting Started Checklist */}
            <motion.div 
              variants={welcomePageContainerVariants} 
              initial="hidden" 
              animate="visible" 
              className="bg-white/10 backdrop-blur-md rounded-2xl shadow-2xl p-8 w-full max-w-md text-left"
            >
              <h3 className="text-2xl font-bold mb-4 flex items-center"><CheckCircle size={28} className="text-green-400 mr-2" /> Getting Started Checklist</h3>
              <div className="w-full bg-white/30 rounded-full h-2.5 mb-4">
                <motion.div 
                  className="bg-green-400 h-2.5 rounded-full" 
                  initial={{ width: 0 }}
                  animate={{ width: `${getChecklistProgress()}%` }}
                  transition={{ duration: 0.5, ease: "easeInOut" }}
                ></motion.div>
              </div>
              <p className="text-sm text-white/80 mb-6">{getChecklistProgress()}% Complete</p>
              
              <ul className="space-y-3">
                {checklistItems.map(item => (
                  <motion.li key={item.id} variants={welcomePageItemVariants} className="flex items-center">
                    {item.completed ? <CheckCircle size={20} className="text-green-400 mr-2" /> : <Circle size={20} className="text-white/50 mr-2" />}
                    <span className={item.completed ? 'line-through text-white/70' : 'text-white'}>
                      {item.text}
                    </span>
                    {!item.completed && item.link && (
                      <Link to={item.link} className="ml-auto text-blue-300 hover:underline text-sm">
                        Go
                      </Link>
                    )}
                  </motion.li>
                ))}
              </ul>
            </motion.div>

            {/* Continue Shopping / Complete Profile Buttons */}
            <motion.div variants={welcomePageItemVariants} className="mt-12 space-y-4 md:space-y-0 md:space-x-4 flex flex-col md:flex-row">
              <motion.button
                onClick={() => navigate('/')}
                className="px-8 py-3 bg-white text-blue-600 rounded-full font-semibold shadow-lg hover:bg-gray-100 transition transform hover:scale-105 flex items-center justify-center"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <ShoppingCart size={24} className="mr-2" /> Continue Shopping
              </motion.button>
              <Link to="/profile" className="px-8 py-3 border-2 border-white text-white rounded-full font-semibold shadow-lg hover:bg-white/20 transition transform hover:scale-105 flex items-center justify-center">
                Complete Your Profile
              </Link>
            </motion.div>

            {/* Dynamic Welcome Layout Based on Role (Placeholder) */}
            {user && user.role === 'provider' && (
              <motion.div variants={welcomePageItemVariants} className="mt-8 p-4 bg-white/10 rounded-xl text-center">
                <h3 className="text-xl font-bold mb-2">Provider Dashboard</h3>
                <p className="text-white/80">Access your tools and assets to manage your listings.</p>
                <Link to="/admin" className="mt-3 px-6 py-2 bg-green-500 text-white rounded-full font-semibold hover:bg-green-600">Go to Dashboard</Link>
              </motion.div>
            )}
            {user && user.role === 'customer' && (
              <motion.div variants={welcomePageItemVariants} className="mt-8 p-4 bg-white/10 rounded-xl text-center">
                <h3 className="text-xl font-bold mb-2">Customer Exclusive Features</h3>
                <p className="text-white/80">Access personalized recommendations and saved designs.</p>
                <Link to="/customer/dashboard" className="mt-3 px-6 py-2 bg-blue-500 text-white rounded-full font-semibold hover:bg-blue-600">My Dashboard</Link>
              </motion.div>
            )}

          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default WelcomeNewUser;
