import { Link } from "react-router";

import { Body, Hero } from "../components/Hero";

export function ComingSoon() {
  return (
    <>
      <Hero crumbs={[{ label: "Home", to: "/" }, { label: "Coming soon" }]} title="Not built yet" />
      <Body>
        <p className="text-lg">This screen is designed, but not built yet.</p>
        <div className="flex flex-wrap gap-3">
          <Link to="/tools" className="button-outline glass">
            See all tools
          </Link>
          <Link to="/" className="button-outline glass">
            Go to Home
          </Link>
        </div>
      </Body>
    </>
  );
}
