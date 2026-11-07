// mobile/src/components/AvatarCharacter.js
// ─────────────────────────────────────────────────────────────
// Circular avatar, the port of client/src/components/AvatarCharacter.jsx:
//   gender 'female'            -> female photo cutout on the chosen color
//   'male', null or undefined  -> male photo cutout
//   'other'                    -> initials (two words -> first letters, else first two chars)
// The photo is drawn like the web's background-size 130%, background-position 50% 20%.
// ─────────────────────────────────────────────────────────────
import { Image, StyleSheet, Text, View } from 'react-native';
import { colors, em, fonts, textReset } from '../theme';

const AVATAR_MALE   = require('../../assets/images/avatar-male.png');
const AVATAR_FEMALE = require('../../assets/images/avatar-female.png');

export default function AvatarCharacter({ gender, color = colors.accent, size = 40, username = '', style }) {
  const circle = { width: size, height: size, borderRadius: size / 2, backgroundColor: color };

  if (gender === 'other') {
    const words = (username || '').trim().split(/\s+/);
    const initials = words.length >= 2
      ? (words[0][0] + words[1][0]).toUpperCase()
      : (username || '??').slice(0, 2).toUpperCase();
    const fontSize = Math.round(size * 0.36);

    return (
      <View style={[circle, styles.initialsCircle, style]} accessibilityRole="image" accessibilityLabel="Avatar">
        <Text style={[styles.initials, { fontSize, lineHeight: fontSize, letterSpacing: em(0.04, fontSize) }]}>
          {initials}
        </Text>
      </View>
    );
  }

  const isFemale = gender === 'female';
  const imageSize = size * 1.3;

  return (
    <View
      style={[circle, styles.photoCircle, style]}
      accessibilityRole="image"
      accessibilityLabel={isFemale ? 'Female avatar' : 'Male avatar'}
    >
      <Image
        source={isFemale ? AVATAR_FEMALE : AVATAR_MALE}
        style={{
          position: 'absolute',
          width: imageSize,
          height: imageSize,
          left: (size - imageSize) * 0.5,
          top: (size - imageSize) * 0.2,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  initialsCircle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    ...textReset,
    fontFamily: fonts.display,
    color: colors.onAccent,
  },
  photoCircle: {
    overflow: 'hidden',
  },
});
