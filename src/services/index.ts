import apolloClient from '../config/apollo';
import { AnalyticsService } from './analytics.service';
import { appVersionService } from './appVersion.service';
import { AuthService } from './auth.service';
import { AvailabilityService } from './availability.service';
import { BankDetailsService } from './bankDetails.service';
import { ChatService } from './chat.service';
import { DepositService } from './deposit.service';
import { LocationService } from './location.service';
import { NotificationService } from './notification.service';
import { ProfileService } from './profile.service';
import { ReviewService } from './review.service';
import { SessionsService } from './sessions.service';
import { SupportService } from './support.service';
import { systemNotificationService } from './systemNotification.service';
import { TransactionService } from './transaction.service';
import { VerificationService } from './verification.service';

// Create service instances
const authService = new AuthService(apolloClient);
const profileService = new ProfileService(apolloClient);
const availabilityService = new AvailabilityService(apolloClient);
const locationService = new LocationService(apolloClient);
const sessionsService = new SessionsService(apolloClient);
const chatService = new ChatService(apolloClient);
const supportService = new SupportService(apolloClient);
const transactionService = new TransactionService(apolloClient);
const verificationService = new VerificationService(apolloClient);
const reviewService = new ReviewService(apolloClient);
const depositService = new DepositService(apolloClient);
const notificationService = new NotificationService(apolloClient);
const bankDetailsService = new BankDetailsService(apolloClient);
const analyticsService = new AnalyticsService(apolloClient);

// Factory functions to get service instances
export const getAuthService = () => authService;
export const getProfileService = () => profileService;
export const getAvailabilityService = () => availabilityService;
export const getLocationService = () => locationService;
export const getSessionsService = () => sessionsService;
export const getChatService = () => chatService;
export const getSupportService = () => supportService;
export const getTransactionService = () => transactionService;
export const getVerificationService = () => verificationService;
export const getReviewService = () => reviewService;
export const getDepositService = () => depositService;
export const getNotificationService = () => notificationService;
export const getBankDetailsService = () => bankDetailsService;
export const getAnalyticsService = () => analyticsService;
export const getAppVersionService = () => appVersionService;

// Export media service functions directly
export * from './mediaService';

// Export system notification service
export { systemNotificationService };

// Export app version service
    export { appVersionService };

