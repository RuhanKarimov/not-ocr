// Web: tarayıcı odaklanan alanı kendisi gösterir; düz ScrollView yeterli.
import React from 'react';
import { ScrollView } from 'react-native';

export function KeyboardRoot({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export const AwareScrollView = React.forwardRef<any, React.ComponentProps<typeof ScrollView>>((props, ref) => (
  <ScrollView ref={ref} {...props} />
));
