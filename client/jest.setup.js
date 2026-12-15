// Basic Jest mocks for React Native native modules used in the app
jest.mock('react-native-linear-gradient', () => 'LinearGradient');
jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('react-native-image-crop-picker', () => ({
  openPicker: jest.fn(() => Promise.resolve({})),
  openCamera: jest.fn(() => Promise.resolve({})),
  openCropper: jest.fn(() => Promise.resolve({})),
}));
