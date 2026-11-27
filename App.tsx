import React from 'react';
import { StatusBar } from 'expo-status-bar';
import OcrScreen from './src/screens/OcrScreen';

export default function App() {
  return (
    <>
      <OcrScreen />
      <StatusBar style="auto" />
    </>
  );
}
