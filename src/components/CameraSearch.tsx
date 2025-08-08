import React, { useRef, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { X, Camera, Search, Loader } from 'lucide-react';
import Webcam from 'react-webcam';

interface CameraSearchProps {
  onClose: () => void;
}

const CameraSearch: React.FC<CameraSearchProps> = ({ onClose }) => {
  const webcamRef = useRef<Webcam>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);

  const capture = () => {
    const imageSrc = webcamRef.current?.getScreenshot();
    if (imageSrc) {
      setCapturedImage(imageSrc);
      analyzeImage(imageSrc);
    }
  };

  const analyzeImage = async (imageData: string) => {
    setIsLoading(true);
    try {
      // Simulate AI image analysis
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Mock search results based on image analysis
      const mockResults = [
        {
          id: 1,
          name: 'Ceramic Floor Tiles',
          confidence: 95,
          category: 'Flooring',
          price: 450
        },
        {
          id: 2,
          name: 'Marble Tiles',
          confidence: 87,
          category: 'Flooring',
          price: 850
        },
        {
          id: 3,
          name: 'Wooden Flooring',
          confidence: 72,
          category: 'Flooring',
          price: 1200
        }
      ];
      
      setSearchResults(mockResults);
    } catch (error) {
      console.error('Error analyzing image:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const retake = () => {
    setCapturedImage(null);
    setSearchResults([]);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div className="flex items-center space-x-3">
            <div className="bg-blue-100 p-2 rounded-lg">
              <Camera className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Visual Search</h2>
              <p className="text-gray-600">Take a photo to find similar products</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-6 h-6 text-gray-600" />
          </button>
        </div>

        {/* Camera/Results Area */}
        <div className="p-6">
          {!capturedImage ? (
            <div className="space-y-4">
              <div className="relative rounded-xl overflow-hidden bg-gray-900">
                <Webcam
                  ref={webcamRef}
                  audio={false}
                  screenshotFormat="image/jpeg"
                  className="w-full h-64 object-cover"
                />
                <div className="absolute inset-0 border-4 border-dashed border-white/30 m-4 rounded-lg flex items-center justify-center">
                  <div className="text-white text-center">
                    <Camera className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p className="text-sm opacity-75">Position the item in the frame</p>
                  </div>
                </div>
              </div>
              
              <button
                onClick={capture}
                className="w-full bg-blue-600 text-white py-3 px-6 rounded-xl font-semibold hover:bg-blue-700 transition-colors flex items-center justify-center"
              >
                <Camera className="w-5 h-5 mr-2" />
                Capture Photo
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Captured Image */}
              <div className="relative">
                <img
                  src={capturedImage}
                  alt="Captured"
                  className="w-full h-48 object-cover rounded-xl"
                />
                <button
                  onClick={retake}
                  className="absolute top-3 right-3 bg-white/90 p-2 rounded-lg hover:bg-white transition-colors"
                >
                  <Camera className="w-4 h-4 text-gray-700" />
                </button>
              </div>

              {/* Loading State */}
              {isLoading && (
                <div className="text-center py-8">
                  <Loader className="w-8 h-8 animate-spin mx-auto mb-4 text-blue-600" />
                  <p className="text-gray-600">Analyzing image...</p>
                </div>
              )}

              {/* Search Results */}
              {searchResults.length > 0 && !isLoading && (
                <div className="space-y-3">
                  <h3 className="font-semibold text-gray-900 flex items-center">
                    <Search className="w-5 h-5 mr-2 text-blue-600" />
                    Similar Products Found
                  </h3>
                  
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {searchResults.map((result: any) => (
                      <div
                        key={result.id}
                        className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 cursor-pointer transition-colors"
                      >
                        <div className="flex-1">
                          <h4 className="font-medium text-gray-900">{result.name}</h4>
                          <div className="flex items-center space-x-3 text-sm text-gray-600">
                            <span>{result.category}</span>
                            <span className="text-green-600 font-medium">
                              {result.confidence}% match
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold text-blue-600">
                            ₹{result.price}
                          </div>
                          <button className="text-sm text-blue-600 hover:text-blue-700">
                            View Details
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

export default CameraSearch;