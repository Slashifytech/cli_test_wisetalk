import { createStackNavigator, TransitionSpecs } from '@react-navigation/stack';
import React from 'react';
import { Easing } from 'react-native';
import { COLORS } from '../../src/constants/Colors';
import Login from './login';
import OTPScreen from './otp';
import SignUpScreen from './signup';

export type AuthStackParamList = {
  Login: undefined;
  OTP: undefined;
  SignUp: undefined;
};

const Stack = createStackNavigator<AuthStackParamList>();

export default function AuthStack() {
  return (
    <Stack.Navigator
      detachInactiveScreens={false}
      screenOptions={{
        headerShown: false,
        gestureEnabled: true,
        cardStyle: { backgroundColor: COLORS.background },
        transitionSpec: {
          open: TransitionSpecs.TransitionIOSSpec,
          close: {
            animation: 'timing',
            config: {
              duration: 500,
              easing: Easing.out(Easing.poly(4)),
            },
          },
        },
        cardStyleInterpolator: ({ current, layouts }) => ({
          cardStyle: {
            opacity: current.progress,
            transform: [
              {
                translateX: current.progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [layouts.screen.width, 0],
                }),
              },
            ],
          },
        }),
      }}>
      <Stack.Screen name="Login" component={Login} />
      <Stack.Screen name="OTP" component={OTPScreen} />
      <Stack.Screen name="SignUp" component={SignUpScreen} />
    </Stack.Navigator>
  );
} 