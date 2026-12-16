import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, StyleSheet, ActivityIndicator } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Screen from '../components/Screen';
import AuthHeader from '../components/AuthHeader';
import apiService from '../services/api';

export default function WebsiteLinksScreen({ navigation }: { navigation: any }) {

    const [website, setWebsite] = useState('');
    const [linkedin, setLinkedin] = useState('');
    const [demo, setDemo] = useState('');
    const [github, setGithub] = useState('');
    const [notion, setNotion] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        apiService.getMyWebsiteLinks()
            .then(data => {
                if (data) {
                    setWebsite(data.website ?? '');
                    setLinkedin(data.linkedin ?? '');
                    setDemo(data.demoLink ?? '');
                    setGithub(data.githubLink ?? '');
                    setNotion(data.notionLink ?? '');
                }
            })
            .catch(() => {})
            .finally(() => setLoading(false));
    }, []);

    const handleUpdate = async () => {
        setSaving(true);
        try {
            await apiService.saveMyWebsiteLinks({
                website: website.trim(),
                linkedin: linkedin.trim(),
                demoLink: demo.trim(),
                githubLink: github.trim(),
                notionLink: notion.trim(),
            });
            Alert.alert('Saved', 'Your links have been updated.', [
                { text: 'OK', onPress: () => navigation.navigate('MainTabNavigator', { screen: 'Profile' }) },
            ]);
        } catch {
            Alert.alert('Error', 'Could not save links. Please try again.');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <Screen>
                <ActivityIndicator color="#A445FF" size="large" style={{ marginTop: 60 }} />
            </Screen>
        );
    }

    return (
            <Screen
                scroll
                contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 12, paddingBottom: 24 }}
            >
                    <AuthHeader showBack />
                    <Text style={styles.header}>Website & Links</Text>

                    <Text style={styles.label}>Website / landing page URL</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Paste link here"
                        placeholderTextColor="#A99ED5"
                        value={website}
                        onChangeText={setWebsite}
                        keyboardType="url"
                        autoCapitalize="none"
                        autoCorrect={false}
                        textContentType="URL"
                    />

                    <View style={styles.labelRow}>
                        <Icon name="linkedin" size={18} color="#0A66C2" style={{ marginRight: 6 }} />
                        <Text style={[styles.label, { marginTop: 0, marginBottom: 0 }]}>LinkedIn Profile</Text>
                    </View>
                    <TextInput
                        style={styles.input}
                        placeholder="https://linkedin.com/in/yourprofile"
                        placeholderTextColor="#A99ED5"
                        value={linkedin}
                        onChangeText={setLinkedin}
                        keyboardType="url"
                        autoCapitalize="none"
                        autoCorrect={false}
                        textContentType="URL"
                    />

                    <Text style={styles.label}>Product demo / video link</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Paste link here"
                        placeholderTextColor="#A99ED5"
                        value={demo}
                        onChangeText={setDemo}
                        keyboardType="url"
                        autoCapitalize="none"
                        autoCorrect={false}
                        textContentType="URL"
                    />

                    <Text style={styles.label}>GitHub (if tech-heavy)</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Paste link here"
                        placeholderTextColor="#A99ED5"
                        value={github}
                        onChangeText={setGithub}
                        keyboardType="url"
                        autoCapitalize="none"
                        autoCorrect={false}
                        textContentType="URL"
                    />

                    <Text style={styles.label}>Notion / doc link (optional)</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Paste link here"
                        placeholderTextColor="#A99ED5"
                        value={notion}
                        onChangeText={setNotion}
                        keyboardType="url"
                        autoCapitalize="none"
                        autoCorrect={false}
                        textContentType="URL"
                        returnKeyType="done"
                    />

                    <View style={styles.infoBox}>
                        <Icon name="lightbulb-on-outline" size={18} color="#FFC850" />
                        <Text style={styles.infoText}>
                            Strong Links Increase Response Rates.
                        </Text>
                    </View>

                    <TouchableOpacity style={styles.updateBtn} onPress={handleUpdate} disabled={saving}>
                        {saving ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <Text style={styles.updateBtnText}>Update</Text>
                        )}
                    </TouchableOpacity>

                    <Text style={styles.footerNote}>
                        🔒 Your data is encrypted and never shared.
                    </Text>
            </Screen>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        color: '#fff',
        fontFamily: 'ZenDots-Regular',
        fontSize: 28,
        textAlign: 'center',
        marginBottom: 14,
    },
    label: {
        color: '#fff',
        fontFamily: 'Inter-Medium',
        marginBottom: 8,
        marginTop: 14,
        fontSize: 14,
    },
    labelRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 14,
        marginBottom: 8,
    },
    input: {
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderRadius: 13,
        borderWidth: 1,
        borderColor: '#28234A',
        paddingVertical: 13,
        paddingHorizontal: 14,
        color: '#fff',
        fontFamily: 'Inter-Regular',
        fontSize: 16,
        marginBottom: 7,
    },
    infoBox: {
        backgroundColor: '#252140',
        borderRadius: 10,
        flexDirection: 'row',
        alignItems: 'center',
        padding: 10,
        marginTop: 12,
        marginBottom: 18,
    },
    infoText: {
        color: '#fff',
        fontSize: 13,
        fontFamily: 'Inter-Regular',
        marginLeft: 10,
        opacity: 0.85,
    },
    updateBtn: {
        width: '96%',
        alignSelf: 'center',
        borderRadius: 16,
        overflow: 'hidden',
        marginTop: 18,
        marginBottom: 12,
        backgroundColor: '#A445FF',
        paddingVertical: 16,
        alignItems: 'center',
        elevation: 2,
    },
    updateBtnText: {
        color: '#fff',
        fontSize: 18,
        fontFamily: 'Inter-Bold',
    },
    footerNote: {
        color: '#fff',
        opacity: 0.7,
        fontFamily: 'Inter-Regular',
        fontSize: 13,
        textAlign: 'center',
        marginTop: 4,
    },
});
