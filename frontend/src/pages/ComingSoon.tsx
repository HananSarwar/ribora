import { Link } from "react-router";

import { Body, Hero } from "../components/Hero";

export function ComingSoon() {
  return (
    <>
      <Hero crumbs={[{ label: "Home", to: "/" }, { label: "Coming soon" }]} title="Not built yet" />
      <Body>
        <p className="text-lg">This screen is designed, but not built yet.</p>
        <div className="flex flex-wrap gap-3">
          <Link to="/tools/compare" className="button-outline glass">
            Compare sequences
          </Link>
          <Link to="/tools/similar" className="button-outline glass">
            Find similar sequences
          </Link>
          <Link to="/" className="button-outline glass">
            Go to Home
          </Link>
        </div>
      </Body>
    </>
  );
}
