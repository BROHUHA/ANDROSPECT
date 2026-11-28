import { useState, useEffect } from 'react';

export default function AppPreloader() {
  const [isDone, setIsDone] = useState(false);
  const [isRendered, setIsRendered] = useState(true);

  useEffect(() => {
    // Show large brand name cleanly, then smoothly fade out
    const timer1 = setTimeout(() => {
      setIsDone(true);
    }, 1100);

    const timer2 = setTimeout(() => {
      setIsRendered(false);
    }, 1600);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, []);

  if (!isRendered) return null;

  return (
    <div className={`app-preloader-overlay ${isDone ? 'fade-out' : ''}`}>
      {/* Background ambient liquid glow */}
      <div className="preloader-ambient-glow" />

      {/* Brand name only in large Dark District font */}
      <div className="preloader-content minimal-brand-only">
        <h1 className="preloader-brand-title large">ANDROSPECT</h1>
      </div>
    </div>
  );
}
