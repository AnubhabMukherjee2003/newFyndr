export type MainTabParamList = {
    Home: undefined;
    Discover: {search?: string} | undefined;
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
    MessagesScreen: {peer:string; name:string};
    NotificationsScreen: undefined;
    SubscriptionHistoryScreen: undefined;
    PlansScreen: undefined;
    SettingsScreen: undefined;
    ChatListsScreen: {view: 'likes'} | undefined;
    EditProfileScreen: {section?: 'commitment'} | undefined;
    SwipeScreen: { profiles: any[]; initialIndex?: number } | undefined;
    TrustProfile: {personId?:string; section?:'commitment'} | undefined;
    UserDetailScreen: { personId: string; fromFeed?: boolean; score?: number | null; coverage?: number; matchTier?: 'BASE' | 'SCORED' };
};