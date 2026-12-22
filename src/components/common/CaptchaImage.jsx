export function generateCaptcha() {
  const characters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => characters[Math.floor(Math.random() * characters.length)]).join('');
}

export default function CaptchaImage({ code }) {
  return (
    <svg role="img" aria-label={code ? `Captcha code: ${code}` : 'Loading captcha'} viewBox="0 0 180 40" width="180" height="40" style={{ maxWidth: '100%' }}>
      <rect width="180" height="40" fill="#edf3f9" />
      <path d="M0 12 Q45 30 90 11 T180 21 M0 32 Q45 12 90 29 T180 10" fill="none" stroke="#9db2c8" strokeWidth="1" />
      {code.split('').map((character, index) => (
        <text key={index} x={18 + index * 24} y={27 + (index % 2 ? 2 : -1)} transform={`rotate(${index % 2 ? 7 : -7} ${18 + index * 24} 22)`} fill="#1e3a5f" fontFamily="monospace" fontSize="23" fontWeight="700">{character}</text>
      ))}
    </svg>
  );
}
