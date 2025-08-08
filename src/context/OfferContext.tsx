// src/context/OfferContext.tsx - NEW FILE - Production-Ready, Phase 3.5.2

import React, { createContext, useContext, useState, ReactNode, useRef, useEffect, useCallback } from 'react';
import { analyticsService } from '../services/analyticsService'; // Import analytics service

// Define the shape of an offer
interface Offer {
    message: string;
    productId?: string;
    discount?: number;
    offer_id: string; // Unique ID for the offer
    cta_message?: string; // Call to action text
    offer_type?: 'discount' | 'free_shipping' | 'bundle' | 'bonus_gift';
    expires_in_seconds?: number; // For time-sensitive offers
}

// Define the shape of the context value
interface OfferContextType {
    offer: Offer | null;
    setOffer: (newOffer: Offer | null) => void;
    clearOffer: () => void;
}

// Create the context
const OfferContext = createContext<OfferContextType | undefined>(undefined);

interface OfferProviderProps {
    children: ReactNode;
}

/**
 * Provides a global context for managing and displaying dynamic offers across the application.
 * It handles the state of the current offer, clearing timers, and tracking offer interactions.
 */
export const OfferProvider: React.FC<OfferProviderProps> = ({ children }) => {
    const [offer, setOfferState] = useState<Offer | null>(null);
    const offerTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    /**
     * Sets a new offer to be displayed. Clears any existing offer timer.
     * If the new offer has an expiry, sets a new timer to clear it.
     * @param newOffer The offer object to display, or null to clear.
     */
    const setOffer = useCallback((newOffer: Offer | null) => {
        // Clear any existing timer to prevent offers from disappearing prematurely or too late
        if (offerTimeoutRef.current) {
            clearTimeout(offerTimeoutRef.current);
            offerTimeoutRef.current = null;
        }

        setOfferState(newOffer);
        
        // If a new offer is set and it has an expiry, set a new timeout
        if (newOffer && newOffer.expires_in_seconds !== undefined && newOffer.expires_in_seconds > 0) {
            offerTimeoutRef.current = setTimeout(() => {
                setOfferState(null); // Clear the offer from display
                // Track that the offer timed out
                analyticsService.trackEvent('offer_displayed', { ...newOffer, offer_action: 'timed_out' });
                console.log(`Offer '${newOffer.offer_id}' timed out.`);
            }, newOffer.expires_in_seconds * 1000); // Convert seconds to milliseconds
        }
    }, []);

    /**
     * Explicitly clears any currently displayed offer.
     * Also clears any active timer associated with the offer.
     */
    const clearOffer = useCallback(() => {
        if (offerTimeoutRef.current) {
            clearTimeout(offerTimeoutRef.current);
            offerTimeoutRef.current = null;
        }
        setOfferState(null);
    }, []);

    // Cleanup effect: ensures any active offer timer is cleared when the provider unmounts
    useEffect(() => {
        return () => {
            if (offerTimeoutRef.current) {
                clearTimeout(offerTimeoutRef.current);
            }
        };
    }, []);

    return (
        <OfferContext.Provider value={{ offer, setOffer, clearOffer }}>
            {children}
        </OfferContext.Provider>
    );
};

/**
 * Custom hook to consume the OfferContext.
 * Provides access to the current offer and functions to manage it.
 * @returns {OfferContextType} The context value.
 * @throws {Error} If used outside of an OfferProvider.
 */
export const useOffer = () => {
    const context = useContext(OfferContext);
    if (context === undefined) {
        throw new Error('useOffer must be used within an OfferProvider');
    }
    return context;
};