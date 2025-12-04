# Reflection App - React Native Boilerplate

A beautiful React Native mobile application built with Expo, featuring a modern login page design and comprehensive dashboard with authentication flow.

## Features

- **Authentication System**: Complete login/logout flow with context-based state management
- **Modern UI Design**: Clean, friendly interface with a two-section layout
- **Dashboard Screen**: Comprehensive dashboard with journal trends, reflection tracking, and mood scales
- **Responsive Layout**: Adapts to different screen sizes and orientations
- **Interactive Elements**: 
  - Password visibility toggle
  - Form validation with error handling
  - Touch feedback on buttons
  - Interactive calendar grid
  - Mood scale slider
- **Accessibility**: Proper keyboard handling and safe area support
- **Cross-platform**: Works on iOS, Android, and Web

## Design Elements

### Login Screen
- **Header**: Menu icon and "Reflection" branding
- **Illustration**: Custom-drawn friendly characters (pink and orange blobs)
- **Login Form**: Email/phone input, password input with visibility toggle
- **Call-to-Action**: Sign in button and forgot password link

### Dashboard Screen
- **Header**: "Reflection" title with user profile dropdown
- **Journal Trends**: Interactive graphs showing mood patterns
- **Reflection Countdown**: Progress bar and calendar grid with completion tracking
- **Reflection Scale**: Interactive slider for mood assessment

## Getting Started

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- Expo CLI (optional, but recommended)

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd mobile-app
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm start
```

### Running the App

- **iOS Simulator**: `npm run ios`
- **Android Emulator**: `npm run android`
- **Web Browser**: `npm run web`
- **Expo Go App**: Scan the QR code with the Expo Go app on your device

## Project Structure

```
mobile-app/
├── App.js                 # Main application component with auth routing
├── AuthContext.js         # Authentication context and state management
├── LoginScreen.js         # Login screen component
├── DashboardScreen.js     # Dashboard screen component
├── package.json           # Dependencies and scripts
├── app.json              # Expo configuration
├── assets/               # Static assets (images, fonts, etc.)
└── README.md             # This file
```

## Authentication Flow

The app uses React Context for authentication state management:

1. **Initial State**: User sees login screen
2. **Login Process**: User enters credentials and taps "Sign in"
3. **Validation**: Form validates input and shows loading state
4. **Authentication**: Context updates with user data and authentication state
5. **Navigation**: App automatically switches to dashboard screen
6. **Logout**: User can logout to return to login screen

### Demo Credentials
For testing purposes, any non-empty email and password combination will work.

## Dependencies

- **React Native**: Core framework
- **Expo**: Development platform and tools
- **@expo/vector-icons**: Icon library (Ionicons)

## Customization

### Colors
The app uses a carefully selected color palette:
- Primary Blue: `#6A8BFF`
- Pink Character: `#F472B6`
- Orange Character: `#FB923C`
- Background: `#F8FAFC`
- Top Section: `#F1F5F9`
- Success Green: `#10B981`
- Reflection Pink: `#F472B6`

### Styling
All styles are defined in the respective component files using `StyleSheet.create()`. You can easily modify colors, spacing, and typography to match your brand.

## Next Steps

This boilerplate provides a solid foundation for building a complete mobile app. Consider adding:

1. **Navigation**: React Navigation for multiple screens within authenticated flow
2. **State Management**: Redux, Zustand, or Context API for complex state
3. **Real Authentication**: Firebase Auth, Auth0, or custom backend integration
4. **API Integration**: Axios or fetch for backend communication
5. **Storage**: AsyncStorage for local data persistence
6. **Testing**: Jest and React Native Testing Library
7. **Push Notifications**: Expo notifications for reminders
8. **Data Visualization**: Charts and graphs for mood tracking
9. **Offline Support**: Service workers and local data sync

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is open source and available under the [MIT License](LICENSE).

## Support

For questions or issues, please open an issue in the repository or contact the development team. 