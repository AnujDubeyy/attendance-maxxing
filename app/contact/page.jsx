import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { email, SiteHeader, SiteFooter } from "../site";
import CopyEmail from "./copy-email";

export const metadata = { title: "Contact · Attendance Maxxing" };

export default function Contact() {
  return (
    <>
      <SiteHeader />
      <main className="wrap contact-main">
        <div>
          <h1>
            Get in <em>touch.</em>
          </h1>
          <p>
            Found a bug, got a feature idea, or spotted a class in the wrong
            slot? Tell us what happened and what you expected.
          </p>
          <div className="email-line">
            <a href={`mailto:${email}`}>
              {email}
              <ArrowUpRight />
            </a>
            <CopyEmail address={email} />
          </div>
        </div>
        <div className="postcard" aria-hidden="true">
          <div className="stamp">
            <Image
              src="/brand/at.webp"
              width={90}
              height={90}
              alt=""
              unoptimized
            />
          </div>
          <div className="letter">
            Dear AT Max,
            <br />
            What if we could…
          </div>
          <svg
            viewBox="0 0 420 140"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path
              strokeDasharray="7 10"
              d="M15 74C75 164 229 68 144 49C91 37 128 162 287 67"
            />
            <path d="M264 48L391 8L320 99L310 66Z M310 66L391 8 M298 62L292 95L315 80" />
          </svg>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
