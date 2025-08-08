// src/services/analyticsService.ts - Production-Ready, Phase 3.5 Update

/**
 * @typedef {Object} AnalyticsEventData
 * @property {string} [productId] - ID of the product involved
 * @property {string} [productName] - Name of the product
 * @property {string} [variantId] - ID of the product variant
 * @property {number} [duration] - Duration of interaction in seconds
 * @property {string} [category] - Product category
 * @property {number} [price] - Price of the product
 * @property {number} [quantity] - Quantity in cart/order
 * @property {number} [value] - Monetary value (e.g., cart total)
 * @property {string} [query] - Search query text
 * @property {string} [interactionType] - Specific interaction (e.g., "drag_start", "rotate_y")
 * @property {number[]} [position] - 3D position of an interaction
 * @property {boolean} [success] - Whether an action was successful
 * @property {string} [page_path] - Current page path
 * @property {string} [page_title] - Current page title
 * // Add more properties as needed for your specific tracking
 */

interface AnalyticsEventData {
    productId?: string;
    productName?: string;
    variantId?: string;
    duration?: number; // in seconds
    category?: string;
    price?: number;
    quantity?: number;
    value?: number; // for total cart value etc.
    query?: string;
    interactionType?: string; // e.g., "click", "drag_start", "drag_end"
    position?: number[]; // 3D position
    success?: boolean;
    page_path?: string;
    page_title?: string;
    // Specific AR interaction details
    ar_mode_active?: boolean;
    webxr_active?: boolean;
    current_layout_item_count?: number;
    current_product_id?: string;
    current_product_name?: string;
    current_room_memory_id?: string;
    collaboration_session_id?: string;
    // For offers
    offer_id?: string;
    offer_message?: string;
    offer_discount?: number;
    offer_triggered_by?: string;
    offer_action?: 'displayed' | 'accepted' | 'declined' | 'timed_out';
    // Add any other custom event data fields here
}

interface AnalyticsServiceConfig {
    backendUrl: string;
    // You could add IDs for external analytics providers here
    // gtagId?: string;
    // facebookPixelId?: string;
}

// Simple in-memory customer profile mock for client-side AI simulations
// In a real app, this would be fetched from/synced with a backend ML service
const simulatedCustomerProfile = {
    userId: 'guest_user',
    lastViewedCategory: 'none',
    recentProductInteractions: new Map<string, number>(), // productId -> view_duration_sum
    conversionPropensity: 0.2, // Simulated likelihood to buy
    lastOfferAccepted: null, // Stores the ID of the last offer accepted
};

class AnalyticsService {
    private config: AnalyticsServiceConfig;
    private userId: string | null = null;
    private token: string | null = null;
    private sessionStartTime: number = performance.now();
    private lastPageViewTime: number = performance.now();
    private currentPagePath: string = '/';
    private currentPageTitle: string = 'MatX App';

    constructor(config: AnalyticsServiceConfig) {
        this.config = config;
        console.log("AnalyticsService: Initialized.");
        // We will track initial page view from App.tsx useEffect as it's more reliable for initial load
    }

    /**
     * Sets the current user ID and authentication token.
     * Call this on user login/session refresh.
     * @param userId The ID of the logged-in user.
     * @param token The user's authentication token.
     */
    setUserInfo(userId: string, token: string) {
        this.userId = userId;
        this.token = token;
        simulatedCustomerProfile.userId = userId; // Update simulated profile
        console.log(`AnalyticsService: User ID set to ${userId}.`);
        this.trackEvent('user_logged_in', { user_id: userId });
    }

    /**
     * Clears user info on logout.
     */
    clearUserInfo() {
        if (this.userId) {
            this.trackEvent('user_logged_out', { user_id: this.userId });
        }
        this.userId = null;
        this.token = null;
        simulatedCustomerProfile.userId = 'guest_user';
        simulatedCustomerProfile.recentProductInteractions.clear(); // Clear recent interactions on logout
        simulatedCustomerProfile.conversionPropensity = 0.2; // Reset propensity
        simulatedCustomerProfile.lastOfferAccepted = null;
        console.log("AnalyticsService: User info cleared.");
    }

    /**
     * Tracks a page view event. This is typically called from a global router listener.
     * @param path The path of the page (e.g., '/products/123').
     * @param title The title of the page.
     */
    trackPageView(path: string, title: string) {
        // Track duration on previous page before logging new page view
        const durationOnPreviousPage = (performance.now() - this.lastPageViewTime) / 1000;
        if (this.currentPagePath && durationOnPreviousPage > 0.1) { // Only log if significant duration
            this.trackEvent('page_view_duration', {
                page_path: this.currentPagePath,
                page_title: this.currentPageTitle,
                duration: parseFloat(durationOnPreviousPage.toFixed(2))
            });
        }

        // Track new page view
        this.currentPagePath = path;
        this.currentPageTitle = title;
        this.lastPageViewTime = performance.now();
        this.trackEvent('page_view', { page_path: path, page_title: title });
        console.log(`AnalyticsService: Page view tracked: ${title} (${path})`);

        // --- Phase 3.5.2: Trigger dynamic offer on specific page views ---
        // This is where a backend ML system would decide to push an offer
        // based on page context and customer profile. For demo, we use simple rules.
        const profile = this.getSimulatedCustomerProfile();
        if (path === '/cart' && profile.userId !== 'guest_user' && Math.random() < 0.3 && !profile.lastOfferAccepted) { // 30% chance on cart page for logged-in users, if no recent offer accepted
            setTimeout(() => {
                const offer = { message: "Don't miss out! Get 5% OFF your entire cart NOW!", discount: 5, offer_id: 'cart_exit_5_percent', cta_message: "Complete Order!" };
                this.trackEvent('offer_displayed', { ...offer, offer_action: 'displayed', offer_triggered_by: 'cart_page_view' });
                // In a real app, this would push to a global React Context for display, like useOffer's setOffer
                // For now, it's just tracked here. The App.tsx will check useOffer context.
            }, 1000); // Small delay to simulate async offer loading
        } else if (path.startsWith('/products/') && profile.conversionPropensity > 0.6 && Math.random() < 0.1 && !profile.lastOfferAccepted) { // 10% chance on product detail page for high propensity users
             // Simulate specific product offer based on product ID (conceptual)
             const productId = path.split('/').pop();
             const offer = { message: `Hot Deal! 10% OFF this product for 30 minutes!`, productId: productId, discount: 10, offer_id: `product_flash_${productId}`, cta_message: "Claim now!" , expires_in_seconds: 1800};
             this.trackEvent('offer_displayed', { ...offer, offer_action: 'displayed', offer_triggered_by: 'product_detail_view' });
        }
    }


    /**
     * Tracks a custom event in the application. This is the core method.
     * @param eventName The name of the event (e.g., 'product_viewed_in_ar', 'add_to_cart').
     * @param eventData Specific data related to this event.
     */
    trackEvent(eventName: string, eventData: AnalyticsEventData = {}) {
        const payload: Record<string, any> = {
            user_id: this.userId || simulatedCustomerProfile.userId,
            session_id: this.getSessionId(), // Generate or retrieve a session ID
            timestamp: new Date().toISOString(),
            event_name: eventName,
            device_info: {
                user_agent: navigator.userAgent,
                screen_resolution: `${window.screen.width}x${window.screen.height}`,
                viewport_size: `${window.innerWidth}x${window.innerHeight}`,
            },
            // Add other common context here (e.g., referral source, campaign info if available)
            ...eventData, // Specific data for this event type
        };

        // --- Phase 3.5.1: Update Simulated Customer Profile for ML ---
        this.updateSimulatedCustomerProfile(eventName, eventData);


        // Send to your backend analytics endpoint
        fetch(`${this.config.backendUrl}/analytics/track`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': this.token ? `Bearer ${this.token}` : ''
            },
            body: JSON.stringify(payload),
        })
        .then(response => {
            if (!response.ok) {
                return response.json().then(errorInfo => {
                    throw new Error(errorInfo.message || `Failed to send analytics event: ${response.statusText}`);
                });
            }
            // console.log(`AnalyticsService: Event '${eventName}' sent to backend.`, payload); // Can be noisy
        })
        .catch(error => {
            console.error(`AnalyticsService: Error sending event '${eventName}':`, error);
            // In a real production app, you might queue events for retry if offline or temporary server error.
        });

        // --- Phase 3.5.3: Multi-channel Ad & Retargeting Integration Hooks ---
        // This is the primary point to dispatch events to external analytics/ad platforms.
        // Example for Google Analytics 4 (gtag.js / dataLayer.push for GTM):
        if ((window as any).dataLayer) {
            (window as any).dataLayer.push({
                event: `matx_ar_${eventName}`, // Custom event name for analytics platform
                ecommerce: { // Standard e-commerce event parameters (if applicable for purchase/add_to_cart)
                    // Populate based on eventName for GA4/enhanced ecommerce
                    ...((eventName === 'add_to_cart' || eventName === 'remove_from_cart' || eventName === 'purchase_completed') && eventData.productId) ? {
                        items: [{
                            item_id: eventData.productId,
                            item_name: eventData.productName,
                            item_category: eventData.product_category || eventData.category, // Use product_category if available from ARViewer
                            price: eventData.price,
                            quantity: eventData.quantity || 1,
                            item_variant: eventData.variantId,
                        }],
                        value: eventData.value || (eventData.price ? eventData.price * (eventData.quantity || 1) : undefined),
                        currency: 'INR', // Your default currency
                    } : {},
                },
                // Custom event parameters - send the entire payload data as custom parameters
                ...payload,
            });
            console.log(`AnalyticsService: DataLayer push for event 'matx_ar_${eventName}'.`);
        } else {
            console.warn("AnalyticsService: Google Tag Manager/dataLayer not found. Skipping external tracking.");
        }
    }

    // Helper to generate/retrieve a session ID (simple mock)
    private getSessionId(): string {
        let sessionId = localStorage.getItem('matx_session_id');
        if (!sessionId) {
            sessionId = `sess_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            localStorage.setItem('matx_session_id', sessionId);
        }
        return sessionId;
    }

    // --- Phase 3.5.1: Internal Simulated Customer Profile Update Logic ---
    // This updates the client-side profile mock, which getAIRecommendations uses.
    private updateSimulatedCustomerProfile(eventName: string, eventData: AnalyticsEventData) {
        if (eventName === 'category_browsed' && eventData.category_name) {
            simulatedCustomerProfile.lastViewedCategory = eventData.category_name;
        }

        if (eventData.productId && eventData.duration !== undefined && (eventName === 'product_viewed_in_ar_duration' || eventName === 'page_view_duration')) {
            const currentDuration = simulatedCustomerProfile.recentProductInteractions.get(eventData.productId) || 0;
            simulatedCustomerProfile.recentProductInteractions.set(eventData.productId, currentDuration + eventData.duration);
            
            // --- Phase 3.5.2: Simulate Triggering of Predictive Offers ---
            // Based on simulated engagement. This is a simplified client-side check.
            const productTotalViewDuration = simulatedCustomerProfile.recentProductInteractions.get(eventData.productId);
            if (productTotalViewDuration && productTotalViewDuration >= 30 && Math.random() < 0.1 && !simulatedCustomerProfile.lastOfferAccepted) { // If product viewed >30s, 10% chance
                // This simulates a backend ML deciding to push an offer
                const offer = {
                    message: `Special Offer: Get 10% OFF "${eventData.productName}" NOW!`,
                    productId: eventData.productId,
                    discount: 10,
                    offer_id: `flash_deal_${eventData.productId}`,
                    cta_message: "Buy now!",
                    expires_in_seconds: 300, // 5 minutes
                };
                // This would be consumed by the global OfferContext
                // We track it here, but the actual display is handled by App.tsx's DynamicOfferDisplay
            }
        }

        if (eventName === 'purchase_completed' && eventData.value) {
            simulatedCustomerProfile.conversionPropensity = Math.min(1, simulatedCustomerProfile.conversionPropensity + 0.2); // Increase propensity
            simulatedCustomerProfile.lastOfferAccepted = eventData.offer_id; // Record last offer accepted
        }
        if (eventName === 'login' || eventName === 'signup') {
            simulatedCustomerProfile.conversionPropensity = 0.3; // Give new/logged-in users a base propensity
        }
        console.log("AnalyticsService: Simulated Customer Profile Updated:", simulatedCustomerProfile);
    }

    /**
     * @returns The current simulated customer profile for AI to use.
     * In a real app, this would be a more complex ML model inference endpoint.
     */
    getSimulatedCustomerProfile() {
        return { ...simulatedCustomerProfile }; // Return a copy to prevent direct modification
    }

    /**
     * @returns Simulates fetching dynamic offers from a backend ML service.
     * This will be consumed by the global OfferContext.
     */
    async getDynamicOfferForDisplay(): Promise<any | null> {
        // In a real app, this would call your backend's ML service
        // Example: fetch(`${this.config.backendUrl}/ai/get-dynamic-offer`, { body: JSON.stringify({ userId: this.userId, currentContext: { page: this.currentPagePath }})})
        console.log("AnalyticsService: Simulating fetching dynamic offer for display.");
        const profile = this.getSimulatedCustomerProfile();

        // Simulate a few specific offer triggers for the global display
        if (profile.userId !== 'guest_user' && profile.conversionPropensity > 0.7 && Math.random() < 0.1 && !profile.lastOfferAccepted) {
            const offer = {
                message: "Last Chance! Special 15% OFF for you!",
                offer_id: `global_flash_${Date.now()}`,
                discount: 15,
                cta_message: "Don't miss out!",
                expires_in_seconds: 60, // 1 minute
            };
            return offer;
        } else if (profile.lastViewedCategory === 'Furniture' && Math.random() < 0.05 && !profile.lastOfferAccepted) {
             const offer = {
                message: "Thinking Furniture? Get FREE White Glove Delivery on your next sofa!",
                offer_id: `furniture_delivery_${Date.now()}`,
                cta_message: "Learn More",
                expires_in_seconds: 300, // 5 minutes
                offer_type: 'free_shipping',
             };
             return offer;
        }
        return null;
    }

}

// Export a singleton instance of the AnalyticsService
export const analyticsService = new AnalyticsService({
    backendUrl: 'http://localhost:7000/api', // Your backend analytics endpoint
    // Add other config here
});

// Expose a global method for easy access outside React components if needed (e.g., in plain JS modules)
(window as any).trackAppEvent = analyticsService.trackEvent.bind(analyticsService);