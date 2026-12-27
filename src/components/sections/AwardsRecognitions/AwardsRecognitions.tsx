import styles from './AwardsRecognitions.module.scss';

// Reference entries are layout samples. Replace these with verified portfolio awards.
const awardGroups = [
  { year: "'23", project: "", entries: [
    ['Behance', 'BR'], ['Behance', 'UI'],
  ] },
  { year: "'24", project: 'insta.gallery', entries: [
    ['Awwwards', 'Typography Honor'],
  ] },
  { year: "'26", project: "", entries: [
    ['CSS Winner', 'Site of the Day'], ['GSAP', 'Site of the Day'],
    ['Awwwards', 'Portfolio Honors'], ['Awwwards', 'Developer Award'],
    ['Awwwards', 'Site of the Day'], ['CSS Design Awards', 'WOTD'],
  ] },
  { year: "'26", project: "", entries: [
    ['Awwwards', 'Site of the Day'], ['Awwwards', 'Developer Award'],
    ['Muzli', 'Muzli Picks'], ['GSAP', 'Site of the Day'],
  ] },
];

export default function AwardsRecognitions() {
  return <section className={styles.section} id="recognitions" aria-labelledby="recognitions-title">
    <h2 className={styles.heading} id="recognitions-title" aria-label="Awards & Recognitions">
      <span>Awards</span>
      <span className={styles.amp} aria-hidden="true">&amp;</span>
      <span>Recog-</span>
      <span className={styles.lastLine}>nitions</span>
    </h2>
    <div className={styles.list}>
      <div role="table" aria-label="Awards and recognitions">
        {awardGroups.map((group, groupIndex) => <div className={styles.group} role="rowgroup" key={groupIndex}>
          {group.entries.map(([organization, award], index) => <div className={styles.row} role="row" key={organization + award}>
            {[index === 0 ? group.year : '', index === 0 ? group.project : '', organization, award].map((value, column) =>
              <span role="cell" key={column}>{value}</span>)}
          </div>)}
        </div>)}
      </div>
    </div>
  </section>;
}
