import { Body, Breadcrumb, HeroBackground, HomeCells } from "../../components/Hero";
import { type Card, LinkCard } from "../../components/LinkCard";
import { useAccount } from "../../lib/account";
import { TEMPLATE_CARDS, TOOL_CARDS } from "./cards";
import { LatestProject } from "./LatestProject";
import { QuestionForm } from "./QuestionForm";
import { Section } from "./Section";

export function HomePage() {
  const { account } = useAccount();
  return (
    <>
      <div className="relative overflow-hidden">
        <HeroBackground>
          <HomeCells />
        </HeroBackground>
        <div className="enter home-hero relative mx-auto flex min-h-[clamp(398px,calc(100vh-72px),620px)] max-w-300 flex-col gap-2 px-10 pt-2 pb-17 max-[760px]:px-5">
          <Breadcrumb crumbs={[{ label: "Home" }]} />
          <div className="home-question my-auto flex max-w-170 flex-col gap-[clamp(10px,2.2vh,18px)]">
            <h1 className="font-display text-[46px] leading-[1.08] font-bold tracking-[-0.015em] text-balance max-[760px]:text-[38px]">
              What do you want to find out?
            </h1>
            <p className="max-w-[56ch] text-[17px] leading-[1.45] text-mut2">
              Write it in your own words, in English or Roman Urdu. We pick the right biology tools
              and show you every step before anything runs.
            </p>
            <QuestionForm />
          </div>
        </div>
      </div>
      <Body>
        {account && <LatestProject />}
        <Section title="Start from a ready template" more={{ to: "/templates", label: "See all templates" }}>
          <Cards cards={TEMPLATE_CARDS} minWidth="280px" />
        </Section>
        <Section title="Or do it yourself" more={{ to: "/tools", label: "See all tools" }}>
          <Cards cards={TOOL_CARDS} minWidth="230px" />
        </Section>
      </Body>
    </>
  );
}

function Cards({ cards, minWidth }: { cards: Card[]; minWidth: string }) {
  return (
    <div
      className="grid gap-4"
      style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${minWidth}, 1fr))` }}
    >
      {cards.map((card) => (
        <LinkCard key={card.title} {...card} />
      ))}
    </div>
  );
}
