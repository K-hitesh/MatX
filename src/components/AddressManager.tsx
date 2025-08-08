import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { PlusCircle, Edit, Trash2, MapPin, CheckCircle } from 'lucide-react'; // Icons for UI
import { useAuth } from '../context/AuthContext'; // Import useAuth to get user token

// Assuming your backend URL
const BASE_URL = 'http://localhost:7000'; // Make sure this matches your backend URL

// Define the Address interface
export interface Address { // Exported for use in CheckoutPage and CustomerDashboard
  _id: string;
  userId: string; // Assuming addresses are tied to a user
  fullName: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phoneNumber: string;
  isDefault?: boolean; // Optional: to mark a default address
}

// Custom Modal component (copied for consistency)
const CustomModal: React.FC<{ message: string; onClose: () => void }> = ({ message, onClose }) => {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-[100]">
      <div className="bg-white p-6 rounded-lg shadow-xl text-center max-w-sm">
        <p className="text-lg font-semibold mb-4 text-gray-800">{message}</p>
        <button
          onClick={onClose}
          className="bg-blue-600 text-white px-5 py-2 rounded-md hover:bg-blue-700 transition duration-200"
        >
          OK
        </button>
      </div>
    </div>
  );
};

interface AddressManagerProps {
  // Prop to receive the currently selected address ID from a parent component (e.g., Checkout)
  // This allows the parent to control which address is pre-selected.
  initialSelectedAddressId?: string | null;
  // Callback function to send the selected address OBJECT back to the parent component
  onSelectAddress?: (address: Address | null) => void; // Changed to pass Address object
  // Optional: If true, the component will allow adding/editing/deleting addresses.
  // If false, it will only allow selection (e.g., during checkout).
  enableManagement?: boolean;
}

const AddressManager: React.FC<AddressManagerProps> = ({
  initialSelectedAddressId = null,
  onSelectAddress,
  enableManagement = true, // Default to true for full management
}) => {
  const { user, token } = useAuth(); // Get user and token from AuthContext

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);
  const [modalMessage, setModalMessage] = useState<string | null>(null);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(initialSelectedAddressId);

  // Form state for adding/editing addresses
  const [formData, setFormData] = useState({
    fullName: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    postalCode: '',
    country: '',
    phoneNumber: '',
    isDefault: false,
  });

  // Headers for authenticated requests
  const getAuthHeaders = useCallback(() => ({
    headers: { Authorization: `Bearer ${token}` },
  }), [token]);

  // Fetch addresses from the backend
  const fetchAddresses = useCallback(async () => {
    if (!user || !token) {
        setLoading(false);
        setError('Please log in to manage addresses.');
        return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await axios.get(`${BASE_URL}/api/addresses/user/${user._id}`, getAuthHeaders());
      setAddresses(response.data);

      // If no address is initially selected, and addresses are fetched, select the first one or default
      if (!initialSelectedAddressId && response.data.length > 0) {
        const defaultAddress = response.data.find((addr: Address) => addr.isDefault) || response.data[0];
        setSelectedAddressId(defaultAddress._id);
        onSelectAddress?.(defaultAddress); // Pass the full object
      } else if (initialSelectedAddressId) {
        // Ensure the initialSelectedAddressId is still valid in the fetched list
        const foundAddress = response.data.find((addr: Address) => addr._id === initialSelectedAddressId);
        if (foundAddress) {
          setSelectedAddressId(foundAddress._id);
          onSelectAddress?.(foundAddress); // Pass the full object
        } else {
          setSelectedAddressId(null); // Clear if initial ID is no longer valid
          onSelectAddress?.(null); // Notify parent that selection is cleared
        }
      } else {
        onSelectAddress?.(null); // No address selected initially or after fetch
      }

    } catch (err) {
      console.error('Error fetching addresses:', err);
      setError('Failed to load addresses. Please try again.');
      setModalMessage('Failed to load addresses.');
    } finally {
      setLoading(false);
    }
  }, [user, token, initialSelectedAddressId, onSelectAddress, getAuthHeaders]); // Added getAuthHeaders to dependencies

  useEffect(() => {
    fetchAddresses();
  }, [fetchAddresses]);

  // Handle form input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  // Handle submitting the address form (add or edit)
  const handleSubmitAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (editingAddress) {
        // Update existing address
        await axios.put(`${BASE_URL}/api/addresses/${editingAddress._id}`, { ...formData, userId: user?._id }, getAuthHeaders());
        setModalMessage('Address updated successfully!');
      } else {
        // Add new address
        await axios.post(`${BASE_URL}/api/addresses`, { ...formData, userId: user?._id }, getAuthHeaders());
        setModalMessage('Address added successfully!');
      }
      setShowAddressForm(false);
      setEditingAddress(null);
      setFormData({
        fullName: '', addressLine1: '', addressLine2: '', city: '',
        state: '', postalCode: '', country: '', phoneNumber: '', isDefault: false,
      });
      fetchAddresses(); // Re-fetch to update the list
    } catch (err) {
      console.error('Error saving address:', err);
      setError('Failed to save address. Please check your input.');
      setModalMessage('Failed to save address.');
    } finally {
      setLoading(false);
    }
  };

  // Handle editing an address
  const handleEditAddress = (address: Address) => {
    setEditingAddress(address);
    setFormData({
      fullName: address.fullName,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2 || '',
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      country: address.country,
      phoneNumber: address.phoneNumber,
      isDefault: address.isDefault || false,
    });
    setShowAddressForm(true);
  };

  // Handle deleting an address
  const handleDeleteAddress = async (id: string) => {
    // For critical actions like deletion, a robust confirmation dialog is recommended.
    // For now, we'll use a simple window.confirm.
    if (!window.confirm('Are you sure you want to delete this address?')) {
        return;
    }

    setLoading(true);
    setError(null);
    try {
      await axios.delete(`${BASE_URL}/api/addresses/${id}`, getAuthHeaders());
      setModalMessage('Address deleted successfully!');
      fetchAddresses(); // Re-fetch to update the list
      if (selectedAddressId === id) {
        setSelectedAddressId(null); // Clear selection if deleted
        onSelectAddress?.(null); // Notify parent
      }
    } catch (err) {
      console.error('Error deleting address:', err);
      setError('Failed to delete address.');
      setModalMessage('Failed to delete address.');
    } finally {
      setLoading(false);
    }
  };

  // Handle selecting an address for checkout
  const handleSelectAddress = (address: Address) => {
    setSelectedAddressId(address._id);
    onSelectAddress?.(address); // Notify parent component with the full address object
    // setModalMessage('Address selected.'); // Removed, toast is better for non-blocking feedback
    toast.success('Address selected for delivery!');
  };

  return (
    <div className="container mx-auto p-6 font-inter bg-white rounded-lg shadow-xl"> {/* Changed from CustomerLayout to div */}
      <h2 className="text-3xl font-bold text-gray-900 mb-6">
        {enableManagement ? 'Manage Your Addresses' : 'Select Shipping Address'}
      </h2>

      {loading && (
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
          <p className="mt-4 text-gray-700">Loading addresses...</p>
        </div>
      )}

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">
          <strong className="font-bold">Error!</strong>
          <span className="block sm:inline"> {error}</span>
        </div>
      )}

      {/* Address List */}
      {!loading && addresses.length === 0 && !showAddressForm && (
        <div className="text-center py-10 text-gray-600">
          <p className="text-xl font-semibold mb-4">No addresses found.</p>
          {enableManagement && (
            <button
              onClick={() => setShowAddressForm(true)}
              className="px-6 py-3 bg-blue-600 text-white rounded-md shadow-md hover:bg-blue-700 transition flex items-center justify-center mx-auto"
            >
              <PlusCircle className="w-5 h-5 mr-2" /> Add New Address
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {addresses.map(address => (
          <div
            key={address._id}
            className={`p-5 border rounded-lg shadow-sm cursor-pointer relative
              ${selectedAddressId === address._id ? 'border-blue-500 ring-2 ring-blue-300' : 'border-gray-200'}
              hover:shadow-md transition-all duration-200`}
            onClick={() => handleSelectAddress(address)} // Pass the full address object
          >
            {selectedAddressId === address._id && (
              <CheckCircle className="absolute top-2 right-2 text-blue-600 w-6 h-6" />
            )}
            <h3 className="font-semibold text-lg text-gray-800 mb-2">{address.fullName}</h3>
            <p className="text-gray-600 text-sm">{address.addressLine1}</p>
            {address.addressLine2 && <p className="text-gray-600 text-sm">{address.addressLine2}</p>}
            <p className="text-gray-600 text-sm">{address.city}, {address.state} {address.postalCode}</p>
            <p className="text-gray-600 text-sm">{address.country}</p>
            <p className="text-gray-600 text-sm">Phone: {address.phoneNumber}</p>
            {address.isDefault && (
              <span className="inline-block mt-2 px-3 py-1 bg-green-100 text-green-700 text-xs font-medium rounded-full">Default</span>
            )}

            {enableManagement && (
              <div className="flex space-x-2 mt-4">
                <button
                  onClick={(e) => { e.stopPropagation(); handleEditAddress(address); }}
                  className="p-2 bg-yellow-100 text-yellow-700 rounded-md hover:bg-yellow-200 transition flex items-center text-sm"
                  title="Edit Address"
                >
                  <Edit className="w-4 h-4 mr-1" /> Edit
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); handleDeleteAddress(address._id); }}
                  className="p-2 bg-red-100 text-red-700 rounded-md hover:bg-red-200 transition flex items-center text-sm"
                  title="Delete Address"
                >
                  <Trash2 className="w-4 h-4 mr-1" /> Delete
                </button>
              </div>
            )}
          </div>
        ))}

        {enableManagement && addresses.length > 0 && (
          <div className="p-5 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center cursor-pointer hover:border-blue-400 transition"
               onClick={() => { setEditingAddress(null); setFormData({ fullName: '', addressLine1: '', addressLine2: '', city: '', state: '', postalCode: '', country: '', phoneNumber: '', isDefault: false }); setShowAddressForm(true); }}>
            <PlusCircle className="w-8 h-8 text-gray-400" />
            <span className="ml-3 text-gray-600 font-semibold">Add New Address</span>
          </div>
        )}
      </div>

      {/* Address Form Modal */}
      {showAddressForm && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-[90]">
          <div className="bg-white p-8 rounded-lg shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <h3 className="text-2xl font-bold text-gray-900 mb-6">
              {editingAddress ? 'Edit Address' : 'Add New Address'}
            </h3>
            <form onSubmit={handleSubmitAddress} className="space-y-4">
              <div>
                <label htmlFor="fullName" className="block text-sm font-medium text-gray-700">Full Name</label>
                <input
                  type="text"
                  id="fullName"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleInputChange}
                  required
                  className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label htmlFor="addressLine1" className="block text-sm font-medium text-gray-700">Address Line 1</label>
                <input
                  type="text"
                  id="addressLine1"
                  name="addressLine1"
                  value={formData.addressLine1}
                  onChange={handleInputChange}
                  required
                  className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label htmlFor="addressLine2" className="block text-sm font-medium text-gray-700">Address Line 2 (Optional)</label>
                <input
                  type="text"
                  id="addressLine2"
                  name="addressLine2"
                  value={formData.addressLine2}
                  onChange={handleInputChange}
                  className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="city" className="block text-sm font-medium text-gray-700">City</label>
                  <input
                    type="text"
                    id="city"
                    name="city"
                    value={formData.city}
                    onChange={handleInputChange}
                    required
                    className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label htmlFor="state" className="block text-sm font-medium text-gray-700">State / Province</label>
                  <input
                    type="text"
                    id="state"
                    name="state"
                    value={formData.state}
                    onChange={handleInputChange}
                    required
                    className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="postalCode" className="block text-sm font-medium text-gray-700">Postal Code</label>
                  <input
                    type="text"
                    id="postalCode"
                    name="postalCode"
                    value={formData.postalCode}
                    onChange={handleInputChange}
                    required
                    className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label htmlFor="country" className="block text-sm font-medium text-gray-700">Country</label>
                  <input
                    type="text"
                    id="country"
                    name="country"
                    value={formData.country}
                    onChange={handleInputChange}
                    required
                    className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="phoneNumber" className="block text-sm font-medium text-gray-700">Phone Number</label>
                <input
                  type="tel"
                  id="phoneNumber"
                  name="phoneNumber"
                  value={formData.phoneNumber}
                  onChange={handleInputChange}
                  required
                  className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="isDefault"
                  name="isDefault"
                  checked={formData.isDefault}
                  onChange={handleInputChange}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="isDefault" className="ml-2 block text-sm text-gray-900">Set as default address</label>
              </div>
              <div className="flex justify-end space-x-3 mt-6">
                <button
                  type="button"
                  onClick={() => { setShowAddressForm(false); setEditingAddress(null); }}
                  className="px-5 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 text-white rounded-md shadow-md hover:bg-blue-700 transition"
                  disabled={loading}
                >
                  {loading ? 'Saving...' : (editingAddress ? 'Update Address' : 'Add Address')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Alert Modal */}
      {modalMessage && <CustomModal message={modalMessage} onClose={() => setModalMessage(null)} />}
    </div>
  );
};

export default AddressManager;
