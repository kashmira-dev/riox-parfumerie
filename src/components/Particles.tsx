import { useMemo } from 'react';

export default function Particles({ count = 24 }: { count?: number }) {
  const particles = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const size = 2 + Math.random() * 5;
        return {
          id: i,
          left: Math.random() * 100,
          bottom: -(10 + Math.random() * 30),
          size,
          duration: 14 + Math.random() * 18,
          delay: -Math.random() * 30,
          opacity: 0.25 + Math.random() * 0.5,
          drift: (Math.random() - 0.5) * 120,
        };
      }),
    [count],
  );

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
      {particles.map((p) => (
        <span
          key={p.id}
          className="particle"
          style={{
            left: `${p.left}%`,
            bottom: `${p.bottom}px`,
            width: p.size,
            height: p.size,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
            ['--po' as string]: p.opacity,
            ['--px' as string]: `${p.drift}px`,
          }}
        />
      ))}
    </div>
  );
}
