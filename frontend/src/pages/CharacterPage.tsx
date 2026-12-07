import { useEffect } from 'react';
import { AiCharacter } from '../components/AiCharacter';
import styles from './CharacterPage.module.css';

export function CharacterPage() {
  useEffect(() => {
    document.title = 'OYUNCU KARAKTERİM · GameVault';
  }, []);
  return (
    <section className={styles.page}>
      <h1>OYUNCU KARAKTERİM</h1>
      <AiCharacter />
    </section>
  );
}
