import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const products = [
  { title: "Internship", portrait: "kanye", line: "Get hired." },
  { title: "Lab", portrait: "tyler", line: "Ace the viva." },
];

export default function PosterGallery() {
  return (
    <div className="collection">
      <Link className="collection-feature" href="/how-it-works">
        <Image src="/brand/frank.webp" alt="" width={451} height={679} unoptimized />
        <div><h2>Attendance <em>maxxing</em></h2><span>How it works ↗</span></div>
      </Link>
      <section aria-labelledby="collection-heading">
        <div className="collection-label"><h2 id="collection-heading">Coming soon</h2></div>
        <div className="collection-grid">
          {products.map(({title, portrait, line}) => (
            <article key={title} className={'collection-card ' + portrait}>
              <Image src={'/brand/' + portrait + '.webp'} alt="" fill unoptimized />
              <h3>{title} <em>maxxing</em></h3>
              <ArrowUpRight aria-hidden="true" />
              <p>{line}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
