import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { COLORS } from '../src/constants/Colors';

export default function NotFoundScreen() {
  const navigation = useNavigation();
  return (
    <>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
        <View style={styles.container}>
          <Text style={styles.text}>This screen does not exist.</Text>
          <TouchableOpacity onPress={() => navigation.navigate('MainTabs')} style={styles.link}>
            <Text style={styles.text}>Go to home screen!</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  link: {
    marginTop: 15,
    paddingVertical: 15,
  },
  text: {
    color: COLORS.textValue, 
  },
});
