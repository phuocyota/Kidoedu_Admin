import './ChristmasTheme.css';

// The theme ends at midnight in Vietnam.
const endsAt = new Date('2027-01-01T00:00:00+07:00');

const flakes = Array.from({ length: 10 }, (_, i) => ({
  left: `${(17 + i * 37) % 100}%`,
  '--xmas-size': `${3 + (i * 7) % 6}px`,
  '--xmas-drift': `${14 + (i * 11) % 30}px`,
  '--xmas-speed': `${9 + (i * 13) % 12}s`,
  '--xmas-start': `-${(i * 8.3) % 24}s`,
  '--xmas-opacity': (35 + (i * 17) % 35) / 100,
}));

const bulbs = Array.from({ length: 48 }, (_, i) => ({
  '--xmas-bulb': ['#c8102e', '#f5c542', '#146b3a', '#f5dd9a'][i % 4],
  animationDelay: `-${(i * 0.71) % 3.8}s`,
}));

export default function ChristmasTheme({ variant = 'light' }) {
  if (variant !== 'light') return null;
  if (new Date() >= endsAt) return null;

  return (
    <div className="xmas-theme xmas-light" aria-hidden="true" data-html2canvas-ignore="true">
      <div className="xmas-lights">
        {bulbs.map((style, i) => <span className="xmas-bulb" key={i} style={style} />)}
      </div>
      <div className="xmas-overlay">
        <div className="xmas-snow">
          {flakes.map((style, i) => <span className="xmas-flake" key={i} style={style} />)}
        </div>
      </div>
    </div>
  );
}
