export type MainTabParamList = {
    Home: undefined;
    Discover: {search?: string; focusSearch?: boolean} | undefined;
    Matches: undefined;
    Profile: undefined;
};

export type RootStackParamList = {
    Splash: undefined;
    Onboarding: undefined;
    LoginScreen: undefined;
    SignupScreen: {resumeEmail?:string} | undefined;
    OnboardingReason: undefined;
    VerifyIdentityScreen: undefined;
    IdentityVerificationScreen: {returnedAt?:number} | undefined;
    RecordIntroVideoScreen: {pickFromLibrary?:boolean} | undefined;
    SavedIntroVideoScreen: {personId?:string} | undefined;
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
    ContentScreen: {kind:import('../services/content').ContentKind;fromAuth?:boolean};
    ChatListsScreen: {view: 'likes'} | undefined;
    EditProfileScreen: undefined;
    SwipeScreen: { profiles: any[]; initialIndex?: number } | undefined;
    TrustProfile: {personId?:string} | undefined;
    UserDetailScreen: { personId: string; fromFeed?: boolean; score?: number | null; coverage?: number; matchTier?: 'BASE' | 'SCORED' };
};
