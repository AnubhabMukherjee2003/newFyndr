import React from 'react';
import { View, Text, Image, TouchableOpacity, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import tw from 'twrnc';
import { RootStackParamList } from '../navigation/types';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface AuthHeaderProps {
    showBack?: boolean;
    title?: string;
    subtitle?: string;
}

const AuthHeader: React.FC<AuthHeaderProps> = ({
    showBack = true,
    title,
    subtitle = 'SWIPE • MATCH • BUILD',
}) => {
    const navigation = useNavigation<NavigationProp>();
    const { width, height } = useWindowDimensions();

    // Responsive scaling factors
    const paddingTop = Math.max(12, height * 0.025);
    const paddingBottom = Math.max(18, height * 0.027);
    const iconSize = width < 350 ? 22 : 28;
    const titleFontSize = width < 350 ? 21 : 26;
    const subtitleFontSize = width < 350 ? 9 : 11;

    const handleBack = () => navigation.goBack();

    return (
        <View
            style={{
                width: '100%',
                paddingBottom,
                paddingTop,
                position: 'relative',
                backgroundColor: 'transparent',
            }}
        >
            {/* Back Button */}
            {showBack && navigation.canGoBack() && (
                <TouchableOpacity
                    style={{
                        position: 'absolute',
                        left: 12,
                        top: paddingTop,
                        zIndex: 10,
                    }}
                    onPress={handleBack}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                    <Icon
                        name="chevron-left"
                        size={iconSize}
                        color="#FFFFFF"
                    />
                </TouchableOpacity>
            )}

            {/* Logo & Subtitle */}
            <View style={{ alignItems: 'center' }}>
                {title ? <Text
                    style={{
                        color: '#fff',
                        fontSize: titleFontSize,
                        letterSpacing: 4,
                        fontFamily: 'ZenDots-Regular',
                    }}
                >
                    {title}
                </Text> : <Image source={require('../assets/images/MATCH - LOGO.png')}
                    resizeMode="contain" accessibilityLabel="Match logo" style={{width: 104, height: 28}}/>}
                <Text
                    style={{
                        color: '#aaa',
                        fontSize: subtitleFontSize,
                        marginTop: 2,
                        letterSpacing: 3,
                        fontFamily: 'Inter-Regular',
                    }}
                >
                    {subtitle}
                </Text>
            </View>
        </View>
    );
};

export default AuthHeader;
