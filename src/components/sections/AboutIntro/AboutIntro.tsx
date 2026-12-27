import styles from './AboutIntro.module.scss';

const statement = 'I’m Adam — a third-year embedded systems engineering student exploring the intersection of intelligent hardware, software and robotics. I build connected systems, experiment with embedded AI and turn engineering ideas into functional experiences.';

export default function AboutIntro() {
  return (
    <section className={styles.section} id="about" aria-label="About my approach">
      <div className={styles.stage}>
        <p className={styles.statement} data-motion-headline>{statement}</p>
        <p className={styles.supportingCopy}>
          My projects include NeuroBot, a Raspberry Pi 3 Model B+ motor-imagery BCI prototype, and HomeMesh Gateway, an Embedded Linux IoT system. I’ve also contributed to industrial test automation and neuroscience research. I’m seeking a local or international internship in embedded systems, embedded software, Embedded Linux, IoT or robotics.
        </p>
      </div>
    </section>
  );
}
