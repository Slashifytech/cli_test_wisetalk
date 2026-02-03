import { gql } from '@apollo/client';

export const GET_OTP = gql`
  mutation GetOtpOnContactNumber($contactNumber: String!, $isWhatsapp: Boolean) {
    getOtpOnContactNumber(contactNumber: $contactNumber, isWhatsapp: $isWhatsapp) {
      contactNumber
    }
  }
`;

export const VERIFY_OTP = gql`
  mutation VerifyMobileOtp($otp: String!, $contactNumber: String!) {
    verifyMobileOtp(otp: $otp, contactNumber: $contactNumber) {
      accessToken
      refreshToken
    }
  }
`;

export const UPDATE_USER_INFO = gql`
  mutation UpdateUserInfo(
    $firstName: String
    $lastName: String
    $gender: Gender
    $email: String
    $profilePicture: String
    $dateOfBirth: DateTimeISO
    $countryId: Float
    $stateId: Float
    $cityId: Float 
  ) {
    updateUserInfo(
      firstName: $firstName
      lastName: $lastName
      gender: $gender
      email: $email
      profilePicture: $profilePicture
      dateOfBirth: $dateOfBirth
      countryId: $countryId
      stateId: $stateId
      cityId: $cityId
    ) {
      firstName
      lastName
      gender
      email
      profilePicture {
        url
        path
      }
      dateOfBirth
      countryId
      stateId
      cityId
      profileCompletion
    }
  }
`;

export const EDIT_USER_INFO = gql`
  mutation UpdateUserInfo(
    $firstName: String
    $lastName: String
    $dateOfBirth: DateTimeISO
    $gender: Gender
    $bio: String
    $cityId: Float
    $profilePicture: String
    $countryId: Float
    $stateId: Float
    $email: String
    $currentOrganization: String
    $designation: String
    $facebookLink: String
    $linkedinLink: String
    $xLink: String
    $youtubeLink: String
    $instagramLink: String
    $otherLink: String
    $contactNumber: String
    $yearsOfExperience: Float
    $chatRate: Float
    $videoRate: Float
    $expertise: [Int!]
  ) {
    updateUserInfo(
      firstName: $firstName
      lastName: $lastName
      dateOfBirth: $dateOfBirth
      gender: $gender
      bio: $bio
      cityId: $cityId
      profilePicture: $profilePicture
      countryId: $countryId
      stateId: $stateId
      email: $email
      currentOrganization: $currentOrganization
      designation: $designation
      facebookLink: $facebookLink
      linkedinLink: $linkedinLink
      xLink: $xLink
      youtubeLink: $youtubeLink
      instagramLink: $instagramLink
      otherLink: $otherLink
      contactNumber: $contactNumber
      yearsOfExperience: $yearsOfExperience
      chatRate: $chatRate
      videoRate: $videoRate
      expertise: $expertise
    ) {
      expertise {
        name
        expertiseId
      }
      firstName
      lastName
      dateOfBirth
      gender
      profileCompletion
      bio
      cityId
      stateId
      countryId
      email
      currentOrganization
      facebookLink
      linkedinLink
      xLink
      websiteLink
      youtubeLink
      contactNumber
      profilePicture {
        url
        path
      }
      instagramLink
      designation
      yearsOfExperience
      wisetalkVerified
      chatRate
      videoRate
      userId
      totalReviews
      wallet {
        walletId
        amount
        currency
        blockedAmount
        withdrawalAmount
      }
    }
  }
`;

export const GET_EXPERTISE = gql`
  query GetExpertise {
    getExpertise {
      name
      expertiseId
    }
  }
`;

export const GET_OTP_ON_EMAIL = gql`
  mutation GetOtpOnEmail($email: String!) {
    getOtpOnEmail(email: $email) {
      email
    }
  }
`;

export const VERIFY_EMAIL_OTP = gql`
  mutation VerifyEmailOtp($otp: String!, $email: String!) {
    verifyEmailOtp(otp: $otp, email: $email) {
      email
    }
  }
`;

export const ROTATE_TOKEN = gql`
  mutation RotateToken {
    rotateToken {
      accessToken
      refreshToken
    }
  }
`;

export const GET_SIGNED_UPLOAD_URL = gql`
  query GetSignedUploadUrl($contentMimeType: String!) {
    getSignedUploadUrl(contentMimeType: $contentMimeType) {
      uploadUrl
      path
      cdnUrl
    }
  }
`;

export const GET_CONNECTEION_DETAILS = gql`
  query GetConnectionDetails {
    getConnectionDetails {
      digest
      iv
      path
      payload
      statusCode
      success
    }
  }
`;

export const CREATE_USER_SESSION = gql`
  mutation CreateUserSession(
    $sessionType: SessionType!
    $startsAt: DateTimeISO
    $durationInMins: Float
    $expertId: Float
  ) {
    createUserSession(
      sessionType: $sessionType
      startsAt: $startsAt
      durationInMins: $durationInMins
      expertId: $expertId
    ) {
      expertId
      firstName
      lastName
      sessionType
      status
      userSessionId
    }
  }
`;

export const USER_PROFILE = gql`
  query UserProfile {
    me {
      userId
      firstName
      lastName
      email
      gender
      dateOfBirth
      contactNumber
      bio
      cityId
      city
      stateId
      state
      countryId
      country
      designation
      yearsOfExperience
      currentOrganization
      expertise {
        expertiseId
        name
      }
      linkedinLink
      websiteLink
      xLink
      youtubeLink
      instagramLink
      facebookLink
      chatRate
      videoRate
      totalReviews
      wisetalkVerified
      profileCompletion
      completeProfilePath
      profilePicture {
        url
        path
      }
      wallet {
        walletId
        amount
        currency
        blockedAmount
        withdrawalAmount
      }
    }
  }
`;

export const GET_USER_LIST = gql`
  query GetUserListing($page: Float, $pageSize: Float) {
    getUserListing(page: $page, pageSize: $pageSize) {
      total
      pageSize
      page
      users {
        userId
        firstName
        lastName
        profilePicture {
          url
          path
        }
        expertise {
          name
          expertiseId
        }
        city
        state
        country
        designation
        yearsOfExperience
        wisetalkVerified
        rating
        contactNumber
      }
    }
  }
`;

export const GET_EXPERT_LIST = gql`
  query GetUserListing($pageSize: Float, $ageRange: RangeGraphqlSchema, $priceRange: RangeGraphqlSchema, $yearsOfExperienceRange: RangeGraphqlSchema, $wisetalkVerified: Boolean, $expertise: [Float!], $sort: SortOption) {
  getUserListing(pageSize: $pageSize, ageRange: $ageRange, priceRange: $priceRange, yearsOfExperienceRange: $yearsOfExperienceRange, wisetalkVerified: $wisetalkVerified, expertise: $expertise, sort: $sort) {
    total
    users {
      userId
      firstName
      lastName
      profilePicture {
        url
        path
      }
      expertise {
        name
        expertiseId
      }
      city
      state
      country
      designation
      yearsOfExperience
      wisetalkVerified
      rating
    }
  }
}`

export const GET_SCHEDULED_SLOTS = gql`
  query GetUserAvailabilities {
    getUserAvailabilities {
      endTime
      startTime
      userAvailabilityId
      userId
    }
  }
`;

export const GET_SCHEDULED_SLOTS_BY_USER_ID = gql`
  query GetExpertAvailabilities($expertId: Float) {
    getExpertAvailabilities(expertId: $expertId) {
      userId
      startTime
      endTime
      userAvailabilityId
    }
  }
`;

export const DELETE_AVAILABILITY = gql`
  mutation DeleteAvailability($userAvailabilityId: Float!) {
    deleteAvailability(userAvailabilityId: $userAvailabilityId) {
      userAvailabilityId
    }
  }
`;

export const SET_AVAILABILITY = gql`
  mutation SetAvailability($endTime: DateTimeISO!, $startTime: DateTimeISO!, $deleteOverlaps: Boolean) {
    setAvailability(endTime: $endTime, startTime: $startTime, deleteOverlaps: $deleteOverlaps) {
      userId
      startTime
      endTime
      userAvailabilityId
    }
  }
`;

export const GET_USER_AVAILABILITY = gql`
  query GetUserAvailability($availabilityId: Float!) {
    getUserAvailability(availabilityId: $availabilityId) {
      usesSession {
        scheduledEndsAt
        scheduledStartsAt
      }
    }
  }
`;

export const GET_COUNTRIES = gql`
  query GetCountries {
    getCountries {
      countryId
      countryName
      countryCode
    }
  }
`;

export const GET_STATES = gql`
  query GetStates($countryId: Float!) {
    getStates(countryId: $countryId) {
      stateId
      countryId
      stateName
    }
  }
`;

export const GET_CITIES = gql`
  query GetCities($stateId: Float!) {
    getCities(stateId: $stateId) {
      cityId
      countryId
      stateId
      cityName
    }
  }
`;

export const GET_ALL_USER_SESSIONS = gql`
  query GetAllUserSessions($page: Float!, $pageSize: Float!, $upcoming: Boolean) {
    getAllUserSessions(page: $page, pageSize: $pageSize, upcoming: $upcoming) {
      page
      pageSize
      total
      sessions {
        userSessionId
        clientId
        expertId
        sessionType
        status
        scheduledStartsAt
        scheduledEndsAt
        firstName
        lastName
        totalReviews
        isExpert
        wisetalkVerified
        avatar {
          path
          url
        }
        paymentTxn {
          paymentTxnId
          amount
          platformFee
          paymentTitle
          currency
          paymentStatus
          createdAt
          updatedAt
          paymentMethod
          uniqueTxnId
        }
        refundTxn {
          paymentTxnId
          amount
          platformFee
          paymentTitle
          currency
          paymentStatus
          createdAt
          updatedAt
          paymentMethod
          uniqueTxnId
        }
      }
    }
  }
`;

export const GET_SESSION = gql`
  query GetSession($sessionId: Float!) {
    getSession(sessionId: $sessionId) {
      userSessionId
      clientId
      expertId
      sessionType
      status
      scheduledStartsAt
      scheduledEndsAt
      firstName
      lastName
      totalReviews
      isExpert
      wisetalkVerified
      avatar {
        url
        path
      }
      paymentTxn {
        paymentTxnId
        amount
        platformFee
        paymentTitle
        currency
        paymentStatus
        createdAt
        updatedAt
        paymentMethod
        uniqueTxnId
      }
      refundTxn {
        paymentTxnId
        amount
        platformFee
        paymentTitle
        currency
        paymentStatus
        createdAt
        updatedAt
        paymentMethod
        uniqueTxnId
      }
    }
  }
`;

export const GET_CHAT_LIST = gql`
  query GetChatList($active: Boolean, $pageSize: Float, $page: Float) {
    getChatList(active: $active, pageSize: $pageSize, page: $page) {
      page
      pageSize
      total
      messages {
        _id
        isExpert
        firstName
        lastName
        message
        read
        receiver
        roomCode
        sender
        sessionId
        totalUnread
        updatedAt
        isOnline
        wisetalkVerified
        avatar {
          url
          path
        }
        documents {
          name
          path
          url
        }
        images {
          url
          path
          name
        }
        voice {
          name
          path
          url
        }
      }
    }
  }
`;

export const GET_CHATS_FROM_SESSION = gql`
  query GetChatsFromSession($lastMessageId: String, $sessionId: Float!) {
    getChatsFromSession(lastMessageId: $lastMessageId, sessionId: $sessionId) {
      messages {
        _id
        sessionId
        message
        avatar {
          url
          path
        }
        images {
          name
          path
          url
        }
        documents {
          name
          path
          url
        }
        voice {
          name
          path
          url
        }
        roomCode
        read
        sender
        receiver
        createdAt
        updatedAt
      }
    }
  }
`;

export const DELETE_USER = gql`
  mutation DeleteUser($reason: String!) {
    deleteUser(reason: $reason) {
      email
    }
  }
`;

export const GET_USER_DETAILS = gql`
  query GetUserDetails($userId: Float!) {
    getUserDetails(userId: $userId) {
      expertise {
        name
        expertiseId
      }
      firstName
      lastName
      stateId
      state
      dateOfBirth
      gender
      profileCompletion
      bio
      cityId
      city
      countryId
      country
      email
      countryCode
      currentOrganization
      facebookLink
      linkedinLink
      xLink
      websiteLink
      youtubeLink
      contactNumber
      instagramLink
      designation
      yearsOfExperience
      wisetalkVerified
      chatRate
      videoRate
      userId
      totalReviews
      profilePicture {
        url
        path
      }
    }
  }
`;

export const BLOCK_USER = gql`
  mutation BlockUser($userId: Float!) {
    blockUser(userId: $userId) {
      userId
    }
  }
`;

export const GET_BLOCKED_USERS_LIST = gql`
  query GetBlockedUsersList {
    getBlockedUsers {
      users {
        firstName
        lastName
        expertise {
          name
          expertiseId
        }
        rating
        userId
        wisetalkVerified
        yearsOfExperience
        city
        country
        state
        profilePicture {
          url
          path
        }
      }
    }
  }
`;

export const UNBLOCK_USER = gql`
  mutation UnblockUser($userId: Float!) {
    unblockUser(userId: $userId) {
      userId
    }
  }
`;

export const REPORT_USER = gql`
  mutation ReportUser($reason: String!, $reportedUserId: Float!) {
    reportUser(reason: $reason, reportedUserId: $reportedUserId) {
      success
    }
  }
`;

export const GET_ALL_USER_REVIEW = gql`
  query getAllUserReview($userId: Float!) {
    getAllUserReview(userId: $userId) {
      userReviewId
      review
      stars
      createdAt
      sessionId
      posterId
      firstName
      lastName
      wisetalkVerified
      avatar {
        url
        path
      }
    }
  }
`;

export const ADD_TICKET = gql`
  mutation AddTicket($reason: String!, $path: String!, $description: String!) {
    addTicket(reason: $reason, path: $path, description: $description) {
      ticketId
    }
  }
`;

export const GET_TICKETS = gql`
  query GetTickets($pageSize: Float, $page: Float) {
    getTickets(pageSize: $pageSize, page: $page) {
      tickets {
        ticketId
        description
        resolutionDescription
        reason
        userId
        media {
          path
          url
        }
        status
        createdAt
      }
    }
  }
`;

export const GET_BUGS = gql`
  query getBugs($getBugsPageSize2: Float, $getBugsPage2: Float) {
    getBugs(pageSize: $getBugsPageSize2, page: $getBugsPage2) {
      bugs {
        bugId
        description
        reason
        userId
        media {
          path
          url
        }
        createdAt
        status
        resolutionDescription
      }
    }
  }
`;

export const ADD_BUG = gql`
  mutation AddBug($path: String!, $description: String!) {
    addBug(path: $path, description: $description) {
      bugId
      userId
    }
  }
`;

export const UPLOAD_IDENTITY_PROOF = gql`
  mutation UploadIdentityProof($panCard: String, $aadharCard: String) {
    uploadIdentityProof(panCard: $panCard, aadharCard: $aadharCard) {
      wisetalkVerified
      email
    }
  }
`;

export const GET_IDENTITY_PROOF = gql`
  mutation GetIdentityProof {
    getIdentityProof {
      aadharCard {
        path
        url
      }
      panCard {
        path
        url
      }
    }
  }
`;

export const ADD_REVIEW = gql`
  mutation addReviewToSession($stars: Float!, $userId: Float!, $review: String!, $sessionId: Float!) {
    addReviewToSession(stars: $stars, userId: $userId, review: $review, sessionId: $sessionId) {
      firstName
      lastName
      sessionId
      review
      userReviewId
      stars
    }
  }
`;

export const DEPOSIT_FROM_RAZORPAY = gql`
  mutation DepositFromRazorpay($currency: String!, $amount: Float!) {
    DepositFromRazorpay(currency: $currency, amount: $amount) {
      id
      amount
      currency
    }
  }
`;

export const REGISTER_FCM_TOKEN = gql`
  mutation RegisterFcmToken($input: FcmTokenInput!) {
    registerFcmToken(input: $input) {
      success
      message
    }
  }
`;

export const GET_USER_BANK_DETAILS = gql`
  query GetUserBankDetails {
    getUserBankDetails {
      userId
      holderName
      accountNumber
      ifsc
      bankName
      panCard
      userBankDetailsId
    }
  }
`;

export const ADD_BANK_DETAILS = gql`
  mutation AddBankDetails($panCard: String!, $bankName: String!, $ifsc: String!, $accountNumber: String!, $holderName: String!) {
    addBankDetails(panCard: $panCard, bankName: $bankName, ifsc: $ifsc, accountNumber: $accountNumber, holderName: $holderName) {
      userId
      holderName
      accountNumber
      ifsc
      bankName
      panCard
      userBankDetailsId
    }
  }
`;

export const CREATE_WITHDRAWAL_REQUEST = gql`
  mutation CreateWithdrawalRequest($userBankDetailsId: Float!, $walletId: Float!, $currency: String!, $amount: Float!) {
    createWithdrawalRequest(userBankDetailsId: $userBankDetailsId, walletId: $walletId, currency: $currency, amount: $amount) {
      success
      message
    }
  }
`;

export const GET_NOTIFICATIONS = gql`
  query GetNotifications($page: Float, $pageSize: Float) {
    getNotifications(page: $page, pageSize: $pageSize) {
      notifications {
        notificationId
        userId
        title
        body
        read
        seen
        path
        createdAt
        metadata
      }
      unseenCount
      unreadCount
      total
      page
      pageSize
    }
  }
`;

export const MARK_NOTIFICATION_AS_READ = gql`
  mutation MarkNotificationAsRead($notificationId: Float!, $markAllPastNotificationsAsRead: Boolean!) {
    markNotificationAsRead(notificationId: $notificationId, markAllPastNotificationsAsRead: $markAllPastNotificationsAsRead) {
      notificationId
      userId
      title
      body
      read
      seen
      path
      createdAt
    }
  }
`;

export const MARK_NOTIFICATION_AS_SEEN = gql`
  mutation MarkNotificationAsSeen($notificationId: Float!) {
    markNotificationAsSeen(notificationId: $notificationId) {
      notificationId
      userId
      title
      body
      read
      seen
      path
      createdAt
    }
  }
`;

export const CANCEL_SESSION = gql`
  mutation CancelSession($sessionId: Float!) {
    cancelSession(sessionId: $sessionId) {
      userSessionId
    }
  }
`;

export const GET_PAYMENT_TRANSACTION_LIST = gql`
  query GetPaymentTransactionList($endDate: String, $startDate: String, $paymentStatus: String, $pageSize: Float!, $page: Float!, $sourceType: String) {
    getPaymentTransactionList(endDate: $endDate, startDate: $startDate, paymentStatus: $paymentStatus, pageSize: $pageSize, page: $page, sourceType: $sourceType) {
      page
      pageSize
      total
      payments {
        transactionHistoryId
        senderId
        receiverId
        amount
        paymentOrderId
        paymentType
        comment
        paymentStatus
        sourceType
        paymentMethod
        paymentUniqueId
        invoiceUrl
        transactionSummaryId
        currency
        createdAt
        updatedAt
        deletedAt
        paymentTitle
        platformFee
      }
    }
  }
`;

export const GET_REVIEW_FOR_SESSION = gql`
  query GetReviewForSession($sessionId: Float!) {
    getReviewForSession(sessionId: $sessionId) {
      review
      sessionId
      userReviewId
      createdAt
    }
  }
`;

export const CREATE_REFUND_REQUEST = gql`
  mutation CreateRefundRequest($comment: String!, $sessionId: Float!) {
    createRefundRequest(comment: $comment, sessionId: $sessionId) {
      success
      message
    }
  }
`;

export const UPDATE_SESSION = gql`
  mutation UpdateSession($startsAt: DateTimeISO!, $sessionId: Float!) {
    updateSession(startsAt: $startsAt, sessionId: $sessionId) {
      userSessionId
      scheduledStartsAt
    }
  }
`;

export const GET_ANALYTICS_OF_EARNING = gql`
  query GetAnalyticsOfEarning($input: GetAnalyticsOfEarningInput) {
    getAnalyticsOfEarning(input: $input) {
      textTotalEarning
      textTotalSession
      videoTotalEarning
      videoTotalSession
    }
  }
`;

export const GET_APP_DETAILS = gql`
  query GetAppDetails($input: AppDetailsInput!) {
    getAppDetails(input: $input) {
      appDetailsId
      version
      platform
      title
      description
      createdAt
      updatedAt
      deletedAt
    }
  }
`;

const queries = {
  GET_OTP,
  VERIFY_OTP,
  UPDATE_USER_INFO,
  GET_OTP_ON_EMAIL,
  VERIFY_EMAIL_OTP,
  ROTATE_TOKEN,
  USER_PROFILE,
  EDIT_USER_INFO,
  GET_CONNECTEION_DETAILS,
  GET_EXPERTISE,
  GET_EXPERT_LIST,
  GET_USER_LIST,
  GET_SCHEDULED_SLOTS,
  GET_SCHEDULED_SLOTS_BY_USER_ID,
  DELETE_AVAILABILITY,
  SET_AVAILABILITY,
  GET_USER_AVAILABILITY,
  GET_COUNTRIES,
  GET_STATES,
  GET_CITIES,
  GET_ALL_USER_SESSIONS,
  GET_SESSION,
  CREATE_USER_SESSION,
  GET_CHAT_LIST,
  GET_CHATS_FROM_SESSION,
  DELETE_USER,
  GET_USER_DETAILS,
  BLOCK_USER,
  GET_BLOCKED_USERS_LIST,
  UNBLOCK_USER,
  REPORT_USER,
  GET_ALL_USER_REVIEW,
  ADD_TICKET,
  GET_TICKETS,
  GET_BUGS,
  ADD_BUG,
  UPLOAD_IDENTITY_PROOF,
  GET_IDENTITY_PROOF,
  ADD_REVIEW,
  DEPOSIT_FROM_RAZORPAY,
  REGISTER_FCM_TOKEN,
  GET_USER_BANK_DETAILS,
  ADD_BANK_DETAILS,
  CREATE_WITHDRAWAL_REQUEST,
  GET_NOTIFICATIONS,
  MARK_NOTIFICATION_AS_READ,
  MARK_NOTIFICATION_AS_SEEN,
  CANCEL_SESSION,
  GET_PAYMENT_TRANSACTION_LIST,
  GET_REVIEW_FOR_SESSION,
  CREATE_REFUND_REQUEST,
  UPDATE_SESSION,
  GET_ANALYTICS_OF_EARNING,
  GET_APP_DETAILS,
};

export default queries; 