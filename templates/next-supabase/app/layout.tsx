import type { Metadata } from "next";
import type { ReactNode } from "react";
// @ts-expect-error Next.js bundles this global stylesheet at build time.
import "./styles.css";

export const metadata: Metadata = {
  title: { default: {{projectNameJson}}, template: "%s" },
  description: "A focused workspace for managing projects and work."
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
