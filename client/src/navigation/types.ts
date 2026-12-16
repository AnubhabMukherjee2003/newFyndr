export type MainTabParamList = {
    Home: undefined;
    Discover: undefined;
    Matches: undefined;
    Profile: undefined;
};

export type RootStackParamList = {
    Splash: undefined;
    Onboarding: undefined;
    LoginScreen: undefined;
    SignupScreen: undefined;
    OnboardingReason: undefined;
    VerifyIdentityScreen: undefined;
    RecordIntroVideoScreen: undefined;
    CreateProfileScreen: undefined;
    MainTabNavigator: { screen?: keyof MainTabParamList; params?: object } | undefined;
    StartupOverviewScreen: undefined;
    VisionFuturePlanScreen: undefined;
    WebsiteLinksScreen: undefined;
    MessagesScreen: { matchId: number; conversationId?: number; otherUser: import('../services/api').FeedUser } | undefined;
    NotificationsScreen: undefined;
    SubscriptionHistoryScreen: undefined;
    PlansScreen: undefined;
    ChatListsScreen: undefined;
    EditProfileScreen: undefined;
    BuilderProfileScreen: undefined;
    JoinerProfileScreen: undefined;
    InvestorProfileScreen: undefined;
    SwipeScreen: { profiles: any[]; initialIndex?: number } | undefined;
    Community: {view: 'chats'|'likes'|'notices'};
    Conversation: {peer:string; name:string};
    TrustProfile: {personId?:string} | undefined;
    UserDetailScreen: { personId: string; fromFeed?: boolean; score?: number | null; coverage?: number; matchTier?: 'BASE' | 'SCORED' };
};