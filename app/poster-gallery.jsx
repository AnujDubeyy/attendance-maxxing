"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const products = [
  { title: "Internship", portrait: "kanye", line: "Get hired." },
  { title: "Lab", portrait: "tyler", line: "Ace the viva." },
];

function ProductArrow({ title }) {
  const [visible, setVisible] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  function announce() {
    clearTimeout(timer.current);
    setVisible(true);
    timer.current = setTimeout(() => setVisible(false), 2000);
  }
  return (
    <button type="button" className="product-arrow" onClick={announce}
      aria-label={title + " Maxxing availability"} data-visible={visible}>
      <ArrowUpRight aria-hidden="true" />
      <span role="status">{visible ? "comming soon" : ""}</span>
    </button>
  );
}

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
              <Image className="hover-portrait" src={'/brand/' + portrait + '-hover.webp'} alt="" fill unoptimized />
              <h3>{title} <em>maxxing</em></h3>
              <ProductArrow title={title} />
              <p>{line}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
