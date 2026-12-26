import { Link } from "react-router";

export type Card = {
  to: string;
  /** Passed to the next screen, for example a question to fill in. */
  state?: { question: string };
  title: string;
  text: string;
  icon: string;
  /** Two colours for the moving tile behind the icon. */
  colours: [string, string];
  iconColour?: string;
};

export function LinkCard({ to, state, title, text, icon, colours, iconColour = "#fff" }: Card) {
  const [first, second] = colours;
  return (
    <Link to={to} state={state} className="panel glass flex flex-col gap-2 p-5">
      <svg
        aria-hidden="true"
        className="flow-slide icon-tile rounded-[14px] p-3"
        width="54"
        height="54"
        viewBox="0 0 36 36"
        fill="none"
        stroke={iconColour}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ backgroundImage: `linear-gradient(100deg, ${first}, ${second}, ${first})` }}
      >
        <path d={icon} />
      </svg>
      <strong className="text-[19px] font-semibold">{title}</strong>
      <span className="text-mut2">{text}</span>
    </Link>
  );
}
