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

function PortraitLayer({ title, portrait, line, alternate = false }) {
  return (
    <div className={'portrait-layer' + (alternate ? ' alternate' : '')} aria-hidden={alternate || undefined}>
      <Image src={'/brand/' + portrait + (alternate ? '-hover.webp' : '.webp')} alt="" fill sizes="(max-width: 767px) 100vw, 50vw" />
      <h3>{title} <em>maxxing</em></h3>
      <p>{line}</p>
    </div>
  );
}

function setRevealOrigin(event) {
  const card = event.currentTarget;
  const bounds = card.getBoundingClientRect();
  card.style.setProperty('--entry-x', (event.clientX - bounds.left) + 'px');
  card.style.setProperty('--entry-y', (event.clientY - bounds.top) + 'px');
}

export default function PosterGallery() {
  return (
    <div className="collection">
      <Link className="collection-feature" href="/how-it-works">
        <Image src="/brand/frank.webp" alt="" width={451} height={679} sizes="(max-width: 767px) 47vw, 47vw" />
        <div><h2>Attendance <em>maxxing</em></h2><span>How it works ↗</span></div>
      </Link>
      <section aria-labelledby="collection-heading">
        <div className="collection-label"><h2 id="collection-heading">Coming soon</h2></div>
        <div className="collection-grid">
          {products.map(product => (
            <article key={product.portrait} className={'collection-card ' + product.portrait}
              onPointerEnter={setRevealOrigin}>
              <PortraitLayer {...product} />
              <PortraitLayer {...product} alternate />
              <ProductArrow title={product.title} />
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
