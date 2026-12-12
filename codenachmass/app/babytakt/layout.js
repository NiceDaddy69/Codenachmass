export const metadata = {
  metadataBase: new URL("https://www.codenachmass.de"),
  title: "Babytakt",
  description: "Schlaf, Trinken, Windeln und To-dos im ersten Jahr – für beide Eltern im Blick.",
  robots: { index: false, follow: false },
  icons: { icon: "/babytakt-icon.svg", apple: "/babytakt-180.png" },
  appleWebApp: { capable: true, title: "Babytakt", statusBarStyle: "default" },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F1F3FD",
};

export default function Layout({ children }) {
  return children;
}
