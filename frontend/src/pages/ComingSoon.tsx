import { Link } from "react-router";

import { Body, Hero } from "../components/Hero";

export function ComingSoon() {
  return (
    <>
      <Hero crumbs={[{ label: "Home", to: "/" }, { label: "Coming soon" }]} title="Not built yet" />
      <Body>
        <p className="text-lg">This screen is designed, but not built yet.</p>
        <Link to="/" className="button-outline glass self-start">
          Go to Home
        </Link>
      </Body>
    </>
  );
}
