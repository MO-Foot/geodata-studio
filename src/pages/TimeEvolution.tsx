import { Link } from 'react-router-dom';
import { PageHeader } from '../components/Layout';

export function TimeEvolution() {
  return (
    <div className="page narrow">
      <PageHeader title="Evoluzione temporale" intro="Confronti cronologici e animazioni cartografiche." />
      <section className="panel">
        <div className="panel-title">In arrivo nella prossima fase</div>
        <ul className="plain">
          <li>Animazione della carta anno per anno, con classi fisse su tutto il periodo (per confronti corretti).</li>
          <li>Confronto affiancato di due anni (es. 1990 / 2020) e carta delle variazioni.</li>
          <li>Esportazione dell'animazione in video o GIF e della sequenza di immagini.</li>
        </ul>
        <p className="small muted">
          Nel frattempo: nel <Link to="/carte">Laboratorio cartografico</Link> il cursore dell'anno permette già di scorrere la serie storica,
          e in <Link to="/grafici">Grafici</Link> puoi confrontare l'evoluzione di più paesi.
        </p>
      </section>
    </div>
  );
}
