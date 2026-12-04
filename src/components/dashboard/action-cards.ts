// The look of the dashboard's big action cards, shared by the Builder and
// Home so they read as one app: a soft lift, and a wash in the icon's colour
// fading to white, with a border and round arrow in the same hue.

export const CARD_SHADOW = "shadow-[0_1px_2px_rgba(15,17,21,0.04),0_8px_20px_-14px_rgba(15,17,21,0.18)]";
export const CARD_HOVER =
  "hover:-translate-y-0.5 hover:shadow-[0_1px_2px_rgba(15,17,21,0.04),0_14px_28px_-16px_rgba(15,17,21,0.25)] transition-all duration-200";

export const ACTION_CARD_COLORS = {
  create: "bg-[linear-gradient(135deg,#fff1e8_0%,#fff8f3_45%,#ffffff_100%)] border-[#f3cfbb] hover:border-[#eab08f]",
  // As strong as the create card's wash, so all three read as real options.
  tailor: {
    card: "bg-[linear-gradient(135deg,#d9edf5_0%,#eef7fa_50%,#ffffff_100%)] border-[#a9d2e1] hover:border-[#6fb2ca]",
    arrow: "bg-sky-600 text-white shadow-[0_4px_10px_-4px_rgba(2,132,199,0.6)] group-hover:bg-sky-700",
  },
  improve: {
    card: "bg-[linear-gradient(135deg,#e9e1fc_0%,#f4f0fe_50%,#ffffff_100%)] border-[#c7b7f0] hover:border-[#a68ce6]",
    arrow: "bg-violet-600 text-white shadow-[0_4px_10px_-4px_rgba(124,58,237,0.6)] group-hover:bg-violet-700",
  },
  track: {
    card: "bg-[linear-gradient(135deg,#dcf3e8_0%,#eff9f4_50%,#ffffff_100%)] border-[#a8dcc3] hover:border-[#6cc39c]",
    arrow: "bg-emerald-600 text-white shadow-[0_4px_10px_-4px_rgba(5,150,105,0.6)] group-hover:bg-emerald-700",
  },
  plain: {
    card: "bg-white border-neutral-200 hover:border-neutral-300",
    arrow: "bg-neutral-100 text-neutral-600 group-hover:bg-neutral-950 group-hover:text-white",
  },
} as const;
