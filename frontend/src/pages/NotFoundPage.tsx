import { Link } from "react-router";

import { Body, Hero } from "../components/Hero";

export function NotFoundPage() {
  return (
    <>
      <Hero crumbs={[{ label: "Home", to: "/" }, { label: "Page not found" }]} title="We could not find this page" />
      <Body>
        <p className="text-lg">The address may be wrong, or the page has moved.</p>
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
