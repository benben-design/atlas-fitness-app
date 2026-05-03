// client/src/components/AvatarCharacter.jsx

// ── AvatarCharacter ───────────────────────────────────────────────
// Props:
//   gender   — 'male' | 'female' | anything else → defaults to male
//   color    — hex background colour (shows through transparent areas)
//   size     — circle diameter in px (default 40)
//   className — extra class(es) applied to the outer wrapper div
export default function AvatarCharacter({ gender, color = '#e8ff47', size = 40, className = '' }) {
  const isFemale = gender === 'female';

  const src = isFemale ? '/assets/avatar-female.png' : '/assets/avatar-male.png';
  const pos = isFemale ? '50% 50%' : '135% 50%';
  const zoom = isFemale ? '115%' : '115%';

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
        backgroundSize: zoom,
        backgroundPosition: pos,
        backgroundRepeat: 'no-repeat',
      }}
      role="img"
      aria-label={isFemale ? 'Female avatar' : 'Male avatar'}
    />
  );
}
