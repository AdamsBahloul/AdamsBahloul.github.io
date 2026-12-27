import { useEffect, useState } from 'react';
import styles from './TimeStatement.module.scss';

function localTime() {
  const now = new Date();
  return {
    hours: String(now.getHours()).padStart(2, '0'),
    minutes: String(now.getMinutes()).padStart(2, '0'),
  };
}

export default function TimeStatement() {
  const [time, setTime] = useState(localTime);
  useEffect(() => {
    const timer = window.setInterval(() => setTime(localTime()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return <section className={styles.section} aria-labelledby="time-statement-title">
    <h2 id="time-statement-title" className={styles.heading}>
      <span>Everything<br />that exists</span>
      <span className={styles.second}>had first<br />existed as</span>
    </h2>
    <div className={styles.clock} role="timer" aria-label={`Local time ${time.hours}:${time.minutes}`}>
      <span className={styles.hours} aria-hidden="true"><i>(</i>{time.hours}</span>
      <span className={styles.leftColon} aria-hidden="true">:</span>
      <div className={styles.art} aria-hidden="true">
        <span>Image placeholder</span>
      </div>
      <span className={styles.rightColon} aria-hidden="true">:</span>
      <span className={styles.minutes} aria-hidden="true">{time.minutes}<i>)</i></span>
    </div>
  </section>;
}
