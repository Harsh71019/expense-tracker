export type AuthHeroSlide = Readonly<{
  id: string;
  darkSrc: string;
  lightSrc: string;
  quote: string;
  caption: string;
}>;

export const AUTH_HERO_SLIDES: readonly AuthHeroSlide[] = [
  {
    id: "planes",
    darkSrc: "/images/login-dark-planes.jpg",
    lightSrc: "/images/login-light-planes.jpg",
    quote: "Every rupee accounted for. Clarity you can see at a glance.",
    caption: "Your money, organized"
  },
  {
    id: "prism",
    darkSrc: "/images/login-dark-prism.jpg",
    lightSrc: "/images/login-light-prism.jpg",
    quote: "Compound clarity before you compound capital. Know where every flow lands.",
    caption: "Double-entry precision"
  },
  {
    id: "vault",
    darkSrc: "/images/login-dark-vault.jpg",
    lightSrc: "/images/login-light-vault.jpg",
    quote: "Wealth isn’t what you earn in a month—it’s what you keep with intention.",
    caption: "Quiet control, daily"
  },
  {
    id: "horizon",
    darkSrc: "/images/login-dark-horizon.jpg",
    lightSrc: "/images/login-light-horizon.jpg",
    quote: "Cash, cards, and commitments in one calm view—built for the long run.",
    caption: "Personal treasury"
  },
  {
    id: "cascade",
    darkSrc: "/images/login-dark-cascade.jpg",
    lightSrc: "/images/login-light-cascade.jpg",
    quote: "Small daily discipline, measured cleanly, becomes financial freedom.",
    caption: "Built for compounding"
  }
];
