// client/src/components/AvatarCharacter.jsx
import styles from './AvatarCharacter.module.css';
import avatarMale from '../assets/avatar-male.png';
import avatarFemale from '../assets/avatar-female.png';

// ── AvatarCharacter ───────────────────────────────────────────────
// Props:
//   gender    — 'male' | 'female' | 'other' → initials fallback
//   color     — hex background colour
//   size      — circle diameter in px (default 40)
//   username  — used to derive initials when gender is 'other'
//   className — extra class(es) applied to the outer wrapper div
export default function AvatarCharacter({ gender, color = '#e8ff47', size = 40, username = '', className = '' }) {
  if (gender === 'other') {
    const words = (username || '').trim().split(/\s+/);
    const initials = words.length >= 2
      ? (words[0][0] + words[1][0]).toUpperCase()
      : (username || '??').slice(0, 2).toUpperCase();

    return (
      <div
        className={`${styles.initialsCircle} ${className}`}
        style={{ width: size, height: size, backgroundColor: color, fontSize: Math.round(size * 0.36) }}
        role="img"
        aria-label="Avatar"
      >
        {initials}
      </div>
    );
  }

  const isFemale = gender === 'female';
  const src = isFemale ? avatarFemale : avatarMale;

  return (
    <div
      className={className}
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        flexShrink: 0,
        overflow: 'hidden',
        backgroundColor: color,
        backgroundImage: `url('${src}')`,
        backgroundSize: '130%',
        backgroundPosition: '50% 20%',
        backgroundRepeat: 'no-repeat',
      }}
      role="img"
      aria-label={isFemale ? 'Female avatar' : 'Male avatar'}
    />
  );
}
