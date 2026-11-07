// mobile/app/profile.js
// TEMPORARY: replaced by the profile page port in Phase 3. Keeps "Sign Out" so the sign-in
// guard can be tested end to end until then.
import { Pressable, StyleSheet, Text } from 'react-native';
import { useAuth } from '../src/hooks/useAuth';
import { placeholderScreen } from '../src/screens/Placeholder';
import { colors, fonts, textReset } from '../src/theme';

function SignOutButton() {
  const { signOut } = useAuth();
  return (
    <Pressable onPress={signOut} style={styles.button}>
      <Text style={styles.text}>Sign Out</Text>
    </Pressable>
  );
}

export default placeholderScreen('Profile', <SignOutButton />);

const styles = StyleSheet.create({
  button: { marginTop: 24, paddingVertical: 12, paddingHorizontal: 28, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
  text:   { ...textReset, fontFamily: fonts.body, fontWeight: '600', fontSize: 15, color: colors.text },
});
