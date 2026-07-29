export const metadata = {
  title: "Commit",
  description: "Geofenced accountability, backed by a stake.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
