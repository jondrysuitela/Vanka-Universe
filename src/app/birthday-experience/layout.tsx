import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Vanka Universe · Birthday Experience",
  description:
    "A cinematic birthday journey — scenes through Vanka's own little universe.",
};

export default function BirthdayExperienceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}