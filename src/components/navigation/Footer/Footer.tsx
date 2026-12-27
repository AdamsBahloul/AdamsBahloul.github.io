import { Github, Linkedin, Mail } from 'lucide-react';
import styles from './Footer.module.scss';

const contactEmail = 'adamsbahloul@gmail.com';
const socials = [
  { label: 'Email', href: `mailto:${contactEmail}`, Icon: Mail, external: false },
  { label: 'GitHub', href: 'https://github.com/AdamsBahloul', Icon: Github, external: true },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/bahloul-adam/', Icon: Linkedin, external: true },
];

export default function Footer() {
  return <footer className={styles.footer} id="contact">
    <h2 className={styles.heading}>
      <span className={styles.first}>nothing<br /><span>more</span></span>
      <span className={styles.second}><span>than a</span><br />sentence.</span>
    </h2>

    <div className={styles.contact}>
      <p>Available for<br />selected projects</p>
      <div className={styles.email}>
        <p>Write directly to:</p>
        <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
      </div>
    </div>

    <nav className={styles.socials} aria-label="Contact and social links">
      {socials.map(({ label, href, Icon, external }) => <a key={label} href={href}
        aria-label={label} title={label} target={external ? '_blank' : undefined}
        rel={external ? 'noreferrer' : undefined}>
        <Icon aria-hidden="true" strokeWidth={2.3} />
      </a>)}
    </nav>
  </footer>;
}
