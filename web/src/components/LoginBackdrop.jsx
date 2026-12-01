/**
 * Animated "campus mainframe" backdrop for the login gate.
 *
 * Everything is CSS transform/opacity animation on a handful of layers — no
 * canvas, WebGL or external assets — so it stays light on phones. The whole
 * tree is aria-hidden; the motion is disabled by the global
 * prefers-reduced-motion rule in index.css.
 */

const PARTICLES = Array.from({ length: 26 }, (_, index) => ({
  left: `${(index * 37 + 11) % 100}%`,
  top: `${(index * 53 + 7) % 100}%`,
  size: index % 6 === 0 ? 3 : 2,
  delay: `${-(index * 1.35).toFixed(1)}s`,
  duration: `${12 + (index % 8) * 2.5}s`,
  drift: `${((index % 5) - 2) * 18}px`,
  color: index % 3 === 0 ? '#fbbf24' : index % 3 === 1 ? '#67e8f9' : '#a5b4fc',
}));

const CODE_STREAMS = [
  {
    left: '7%',
    delay: '-4s',
    duration: '31s',
    text: '01001110 10110101 01101001 00110101 11001010 10010110 01001101 10110010',
  },
  {
    left: '84%',
    delay: '-15s',
    duration: '38s',
    text: 'SSH::443  AES-256  SHA-256  TLS1.3  101101 010010 110101 001011',
    color: 'rgba(251,191,36,0.2)',
  },
  {
    left: '94%',
    delay: '-24s',
    duration: '44s',
    text: 'import { campus } from "./aspire";  const session = await auth(role);  0101',
  },
  {
    left: '16%',
    delay: '-9s',
    duration: '35s',
    text: 'AI/ML  DATA  CLOUD  CYBER  DESIGN  PLACEMENTS  11010101 00101010 10110011',
    color: 'rgba(165,180,252,0.18)',
  },
];

export default function LoginBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="login-tech-bg pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div className="login-tech-aurora login-tech-aurora-a" />
      <div className="login-tech-aurora login-tech-aurora-b" />
      <div className="login-tech-aurora login-tech-aurora-c" />

      <div className="login-tech-matrix" />
      <div className="login-tech-beam" />

      <div className="login-tech-rings">
        <span className="login-tech-ring login-tech-ring-1" />
        <span className="login-tech-ring login-tech-ring-2" />
        <span className="login-tech-ring login-tech-ring-3" />
      </div>

      <div className="login-tech-floor" />
      <div className="login-tech-horizon" />

      <div className="login-tech-code-rail">
        {CODE_STREAMS.map((stream) => (
          <span
            key={stream.left}
            className="login-tech-code"
            style={{
              left: stream.left,
              color: stream.color,
              animationDelay: stream.delay,
              animationDuration: stream.duration,
            }}
          >
            {stream.text}
          </span>
        ))}
      </div>

      <div className="login-tech-particles">
        {PARTICLES.map((particle, index) => (
          <span
            key={index}
            className="login-tech-particle"
            style={{
              left: particle.left,
              top: particle.top,
              width: particle.size,
              height: particle.size,
              color: particle.color,
              animationDelay: particle.delay,
              animationDuration: particle.duration,
              '--drift': particle.drift,
            }}
          />
        ))}
      </div>

      <div className="login-tech-scan" />
      <div className="login-tech-vignette" />
    </div>
  );
}
